"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppPage, AppPageHeader } from "@/components/ui/AppShell";
import { ClubPageTabs } from "@/components/ui/ClubPageTabs";
import { getProfileUsername } from "@/lib/profiles";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { readAccountTrainingRecords, type AccountTrainingRecord } from "@/lib/trainingRecordsClient";
import { exerciseLevels, trainingCatalogue, trainingCategories, type TrainingCategory } from "./TrainingCatalogue";
import { TrainingFriendsLeaderboard } from "./TrainingFriendsLeaderboard";
import { isTrickValueChallengeUnlocked, PASSING_SCORE, readTrainingProgress, type TrainingProgress } from "./progress";

const tabs = [
  { id: "exercises", label: "Exercices" }, { id: "records", label: "Mes records" }, { id: "friends", label: "Classement entre amis" },
] as const;
type Tab = typeof tabs[number]["id"];
type Selection = typeof trainingCatalogue[number] | "challenges" | null;
const challenges = [
  { id: "survival", title: "Survie", description: "3 vies. Le temps diminue à mesure que tu progresses.", unit: "plis", singular: "pli" },
  { id: "blitz", title: "Blitz", description: "60 secondes pour obtenir le meilleur score.", unit: "bonnes réponses", singular: "bonne réponse" },
] as const;
const button = "club-multi-button";
const primary = "club-multi-button club-multi-primary";
const quiet = "club-multi-link";
const seconds = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const accountScore = (record: AccountTrainingRecord) => `${record.bestScore} / 10${record.bestDurationMs === null ? "" : ` · ${seconds.format(record.bestDurationMs / 1000)} s`}`;

function TrainingRecords({ progress, records, signedIn, failed, onReturn }: {
  progress: TrainingProgress | null; records: AccountTrainingRecord[]; signedIn: boolean | null; failed: boolean; onReturn: () => void;
}) {
  const localRows = trainingCatalogue.flatMap(exercise => exerciseLevels(exercise, progress).flatMap(level => level.record
    ? [{ exercise: exercise.title, level: level.name, score: level.record, source: "Local" }] : []));
  for (const mode of challenges) {
    const saved = progress?.axes["trick-value"].challenges[mode.id];
    if (saved?.completedRuns) localRows.push({ exercise: "Valeur d’un pli", level: mode.title, score: `${saved.bestScore} · Série max. ${saved.bestStreak}`, source: "Local" });
  }
  const verified = records.flatMap(record => {
    const exercise = trainingCatalogue.find(item => item.id === record.axisId);
    if (!exercise) return [];
    return [{ exercise: exercise.title, level: exercise.names?.[record.level] ?? `Niveau ${record.level}`,
      score: accountScore(record), source: "Compte vérifié" }];
  });
  const rows = [...localRows, ...verified];
  return <section className="club-training-config" aria-label="Records d’entraînement">
    <h2>Mes records</h2>
    <p>Résultats sauvegardés par exercice et par niveau. Les records des annonces restent locaux.</p>
    {signedIn === false ? <p>Connecte-toi pour synchroniser les records éligibles.</p> : null}
    {signedIn === null ? <p role="status">Chargement des records du compte…</p> : null}
    {failed ? <p role="status">Records du compte indisponibles pour le moment.</p> : null}
    {rows.length ? <table className="club-training-table" aria-label="Records par exercice et niveau">
      <thead><tr><th scope="col">Exercice</th><th scope="col">Niveau ou mode</th><th scope="col">Record</th><th scope="col">Source</th></tr></thead>
      <tbody>{rows.map(row => <tr key={`${row.exercise}:${row.level}:${row.source}`}>
        <th scope="row">{row.exercise}</th><td>{row.level}</td><td>{row.score}</td><td>{row.source}</td>
      </tr>)}</tbody>
    </table> : signedIn !== null ? <div className="club-training-row"><p>Aucun record enregistré.</p><button className={primary} onClick={onReturn} type="button">S’entraîner</button></div> : null}
    <details className="club-training-unlocks"><summary>Niveaux débloqués</summary>
      <ul>{trainingCatalogue.map(exercise => <li className="club-training-row" key={exercise.id}>
        <strong>{exercise.title}</strong><span>{exerciseLevels(exercise, progress).filter(level => level.unlocked).length} / {exercise.total}</span>
      </li>)}</ul>
    </details>
  </section>;
}

export function TrainingHubClient() {
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const [tab, setTab] = useState<Tab>("exercises");
  const [category, setCategory] = useState<TrainingCategory>("calculer");
  const [anchorRequest, setAnchorRequest] = useState(0);
  const [selection, setSelection] = useState<Selection>(null);
  const [levelIndex, setLevelIndex] = useState(0);
  const [authEpoch, setAuthEpoch] = useState(0);
  const [account, setAccount] = useState<(Awaited<ReturnType<typeof readAccountTrainingRecords>> & { username: string | null }) | null>(null);
  const refreshGeneration = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);

  useEffect(() => setProgress(readTrainingProgress()), []);
  useEffect(() => {
    function openFragment(hash: string) {
      const match = trainingCategories.find(item => "#" + item.id === hash);
      if (!match) return;
      setTab("exercises");
      setSelection(null);
      setCategory(match.id);
      setAnchorRequest(request => request + 1);
    }
    const onHash = () => openFragment(location.hash);
    const onLink = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a");
      if (link?.origin !== location.origin || link.pathname !== location.pathname
        || !trainingCategories.some(item => "#" + item.id === link.hash)) return;
      event.preventDefault();
      if (location.hash !== link.hash) window.history.pushState(null, "", link.hash);
      openFragment(link.hash);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
      document.removeEventListener("click", onLink, true);
    };
  }, []);
  useEffect(() => {
    if (!anchorRequest || tab !== "exercises" || selection) return;
    let active = true;
    const align = () => {
      if (!active || location.hash !== "#" + category) return;
      const anchor = document.getElementById(category);
      const header = document.querySelector(".coinche-global-header");
      if (anchor && header) window.scrollTo({
        top: window.scrollY + anchor.getBoundingClientRect().top - header.getBoundingClientRect().bottom - 12,
        behavior: "instant",
      });
    };
    // Align after React commits the selected category and after the browser
    // restores its initial fragment position or swaps the downloaded font.
    const frame = requestAnimationFrame(align);
    const settle = window.setTimeout(align, 220);
    void document.fonts.ready.then(align);
    window.addEventListener("load", align, { once: true });
    const cancelOnInput = () => { active = false; };
    for (const event of ["pointerdown", "wheel", "keydown"]) window.addEventListener(event, cancelOnInput, { once: true, passive: true });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("load", align);
      for (const event of ["pointerdown", "wheel", "keydown"]) window.removeEventListener(event, cancelOnInput);
    };
  }, [anchorRequest, category, selection, tab]);
  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    heading.current?.focus();
  }, [selection]);
  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();
    const refresh = () => {
      const generation = ++refreshGeneration.current;
      setAuthEpoch(generation);
      const username = client?.auth.getSession().then(({ data }) => data.session ? getProfileUsername(client, data.session.user.id) : null).catch(() => null);
      void Promise.all([readAccountTrainingRecords(), username]).then(([result, name]) => {
        if (active && generation === refreshGeneration.current) setAccount({ ...result, username: name ?? null });
      });
    };
    refresh();
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const listener = client?.auth.onAuthStateChange((_event, session) => {
      setAuthEpoch(++refreshGeneration.current);
      if (refreshTimer !== null) clearTimeout(refreshTimer);
      if (!session) setAccount({ signedIn: false, records: [], failed: false, username: null });
      else { setAccount(null); refreshTimer = setTimeout(refresh, 0); }
    });
    return () => { active = false; if (refreshTimer !== null) clearTimeout(refreshTimer); listener?.data.subscription.unsubscribe(); };
  }, []);

  const open = (exercise: Selection) => {
    shouldFocus.current = true;
    setSelection(exercise);
    setLevelIndex(exercise && exercise !== "challenges" && exercise.id !== "pile-count"
      ? exerciseLevels(exercise, progress).filter(level => level.unlocked).length - 1 : 0);
  };
  const changeTab = (next: Tab) => { setTab(next); setSelection(null); };
  const records = account?.records ?? [];
  const levels = selection && selection !== "challenges" ? exerciseLevels(selection, progress) : [];
  const level = levels[levelIndex];
  const verified = selection && selection !== "challenges" ? records.find(record => record.axisId === selection.id && record.level === levelIndex + 1) : undefined;
  const challengesUnlocked = progress ? isTrickValueChallengeUnlocked(progress) : false;

  return <AppPage width="wide" className="training-page club-training-page">
    <AppPageHeader title="Entraînement" description="Séries courtes pour progresser en Contrée." />
    <ClubPageTabs tabs={tabs} label="Rubriques d’entraînement" active={tab} onChange={changeTab}>
      {tab === "records" ? <TrainingRecords progress={progress} records={records} signedIn={account?.signedIn ?? null} failed={account?.failed ?? false} onReturn={() => changeTab("exercises")} />
        : tab === "friends" ? <TrainingFriendsLeaderboard signedIn={account?.signedIn ?? null} username={account?.username ?? null} authEpoch={authEpoch} authGeneration={refreshGeneration} />
        : selection ? <section className="club-training-config" aria-label="Configuration de l’exercice">
          <button className={quiet} type="button" onClick={() => open(null)}>← Tous les exercices</button>
          {selection === "challenges" ? <>
            <h2 ref={heading} tabIndex={-1}>Défis</h2>
            <p>{challengesUnlocked ? "Deux façons de tester tes réflexes." : "Réussis 8/10 en Confirmé pour débloquer ce mode."}</p>
            {challenges.map(mode => {
              const saved = progress?.axes["trick-value"].challenges[mode.id];
              return <article className="club-training-row" key={mode.id}>
                <div><h3>{mode.title}</h3><p>{mode.description}</p>
                  {saved?.completedRuns ? <p>Record local : {saved.bestScore} {saved.bestScore === 1 ? mode.singular : mode.unit}</p> : null}</div>
                {challengesUnlocked ? <Link className={button} href={`/training/puzzle/trick-value?mode=${mode.id}`}>Jouer en {mode.title}</Link>
                  : <button className={button} type="button" disabled aria-label={`${mode.title} verrouillé`}>Verrouillé</button>}
              </article>;
            })}
          </> : <>
            <h2 ref={heading} tabIndex={-1}>{selection.title}</h2><p>{selection.description}</p>
            <h3 className="club-training-difficulty">{selection.id === "pile-count" ? "Mode de jeu" : "Difficulté"}</h3>
            <div className="club-training-levels" role="group" aria-label={`Niveaux de ${selection.title}`}>
              {levels.map((item, index) => <button key={item.href} className={button} type="button" disabled={!item.unlocked}
                aria-pressed={index === levelIndex} onClick={() => setLevelIndex(index)}>
                {item.name}<small>{!item.unlocked ? "Verrouillé" : item.record ? `Record local · ${item.record}` : "Disponible"}</small>
              </button>)}
            </div>
            {levels.find(item => !item.unlocked) ? <p className="club-training-note">{levels.find(item => !item.unlocked)?.lock}</p> : null}
            {level ? <div className="club-training-row">
              <div><h3>{level.name}</h3><p>{selection.id === "pile-count" ? level.description : "Série de 10 exercices."}</p>
                {verified ? <p>Record compte : {accountScore(verified)}</p> : null}
                {selection.category === "annoncer" ? <Link className={quiet} href="/training/conventions/bidding">Voir les conventions V4.1</Link> : null}
              </div></div> : null}
            <div className="club-training-actions">
              {level?.unlocked ? <Link className={primary} href={level.href}>{selection.id === "pile-count" ? "Commencer" : "Commencer la série"}</Link> : null}
              <button className={quiet} type="button" onClick={() => changeTab("records")}>Mes records →</button>
            </div>
          </>}
        </section> : <div className="club-training-grid">
          <section aria-labelledby="training-skills-title">
            <h2 id="training-skills-title" ref={heading} tabIndex={-1}>Choisir une compétence</h2>
            <p>Séries courtes, difficulté progressive.</p>
            <div className="club-training-categories" aria-label="Compétences d’entraînement" role="group">
              {trainingCategories.map(item => <button className={button} key={item.id} type="button" aria-pressed={category === item.id} onClick={() => { setAnchorRequest(0); setCategory(item.id); }}>{item.label}</button>)}
            </div>
            <section id={category} aria-label={trainingCategories.find(item => item.id === category)?.label} className="club-training-category" data-anchor={Boolean(anchorRequest) || undefined}>
              {trainingCatalogue.filter(exercise => exercise.category === category).map(exercise => {
                const options = exerciseLevels(exercise, progress);
                const unlocked = options.filter(item => item.unlocked);
                const record = unlocked.findLast(item => item.record)?.record;
                const accountRecord = records.findLast(item => item.axisId === exercise.id);
                return <article className="club-training-row" key={exercise.id}>
                  <div><h3>{exercise.title}</h3><p>{exercise.description}</p></div>
                  <div className="club-training-row-actions">
                    <small>{unlocked.length} / {exercise.total} {exercise.id === "pile-count" ? "modes" : "niv."}
                      {record ? ` · ${record} local` : accountRecord ? ` · ${accountRecord.bestScore}/10 compte` : ""}</small>
                    <button className={button} type="button" aria-label={`Choisir ${exercise.title}`} onClick={() => open(exercise)}>Choisir</button>
                  </div>
                </article>;
              })}
              <p className="club-training-note">Réussis {PASSING_SCORE}/10 pour débloquer le niveau suivant.</p>
              {category === "annoncer" ? <Link className={quiet} href="/training/conventions/bidding">Consulter les conventions KFFR →</Link> : null}
            </section>
          </section>
          <aside className="club-training-aside">
            <section><h2>Continuer</h2><p>Entraîne-toi à calculer la valeur d’un pli.</p>
              <button className={primary} type="button" onClick={() => open(trainingCatalogue[0])}>S’entraîner</button>
            </section>
            <section><h2>Autres façons de jouer</h2>
              <div className="club-training-side-link"><span>Survie et Blitz</span><button className={quiet} type="button" onClick={() => open("challenges")}>Défis →</button></div>
              <div className="club-training-side-link"><span>Entraînement en partie</span><Link className={quiet} href="/training/game">Configurer →</Link></div>
              <div className="club-training-side-link"><span>Lire les enchères à deux</span><Link className={quiet} href="/training/duo">Jouer à deux →</Link></div>
            </section>
            <section><h2>Mes records</h2><button className={quiet} type="button" onClick={() => changeTab("records")}>Voir mes records →</button></section>
          </aside>
        </div>}
    </ClubPageTabs>
  </AppPage>;
}
