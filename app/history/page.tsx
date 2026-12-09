"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  didViewerWin,
  getUserMultiplayerGames,
  multiplayerEndLabel,
  opponentNames,
  opposingTeamScore,
  partnerNames,
  viewerTeamScore,
  type MultiplayerHistoryGame,
} from "@/lib/multiplayerHistory";
import { getUserGames, scoringModeLabel, type GameRow } from "@/lib/stats";
import { calculateDetailedPlayerStats, multiplayerGamesForDetailedStats, soloGamesForDetailedStats } from "@/lib/detailedPlayerStats";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { RulesetSummary } from "@/components/rules/RulesetSummary";
import { validateRuleset } from "@/engine/rulesets/validation";
import type { GameRulesetSnapshot } from "@/engine/rulesets/types";
import { formatContractLabel } from "@/engine/contractMode";
import type { GameState, PlayerId } from "@/engine/types";
import { ClubPageTabs } from "@/components/ui/ClubPageTabs";
import { appPrimaryActionClass } from "@/components/ui/AppShell";

type PageState = "loading" | "ready" | "signed-out" | "unavailable";
const historyFilters = [{ id: "all", label: "Toutes" }, { id: "solo", label: "Solo" }, { id: "multiplayer", label: "Multijoueur" }] as const;
type HistoryFilter = typeof historyFilters[number]["id"];
const historyPageSize = 10;
const historyNumber = new Intl.NumberFormat("fr-FR");
const day = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });
const hour = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const points = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? historyNumber.format(value) : "—";
const time = (value: string | null) => Date.parse(value ?? "");
type HistoryEntry =
  | { kind: "solo"; date: string | null; game: GameRow }
  | { kind: "multiplayer"; date: string | null; game: MultiplayerHistoryGame };

export default function HistoryPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [games, setGames] = useState<GameRow[]>([]);
  const [multiplayerGames, setMultiplayerGames] = useState<MultiplayerHistoryGame[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [page, setPage] = useState(0);
  const [revision, retry] = useState(0);
  const [pageState, setPageState] = useState<PageState>("loading");

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setPageState("unavailable");
      return;
    }
    const client = supabase;
    let isCancelled = false;

    async function loadHistory() {
      setPageState("loading");
      setErrorMessage(null);
      const { data: sessionData } = await client.auth.getSession();
      const session = sessionData.session;
      if (isCancelled) return;
      if (!session) {
        setPageState("signed-out");
        return;
      }
      const [soloResult, multiplayerResult] = await Promise.all([
        getUserGames(client, session.user.id),
        getUserMultiplayerGames(client),
      ]);
      if (isCancelled) return;
      const error = soloResult.error ?? multiplayerResult.error;
      if (error) {
        setErrorMessage(error.message);
        setGames([]);
        setMultiplayerGames([]);
      } else {
        setGames((soloResult.data ?? []) as GameRow[]);
        setMultiplayerGames(multiplayerResult.data);
      }
      setPageState("ready");
    }

    void loadHistory();
    const { data: { subscription } } = client.auth.onAuthStateChange(() => void loadHistory());
    return () => {
      isCancelled = true;
      subscription.unsubscribe();
    };
  }, [revision]);

  const entries = useMemo(() => {
    const all: HistoryEntry[] = [
      ...games.map((game): HistoryEntry => ({ kind: "solo", date: game.created_at, game })),
      ...multiplayerGames.map((game): HistoryEntry => ({ kind: "multiplayer", date: game.finished_at, game })),
    ];
    return all
      .filter((entry) => filter === "all" || entry.kind === filter)
      .sort((first, second) => (time(second.date) || 0) - (time(first.date) || 0));
  }, [filter, games, multiplayerGames]);

  const summary = useMemo(() => {
    const solo = soloGamesForDetailedStats(games);
    const multiplayer = multiplayerGamesForDetailedStats(multiplayerGames);
    return calculateDetailedPlayerStats(filter === "solo" ? solo : filter === "multiplayer" ? multiplayer : [...solo, ...multiplayer]);
  }, [filter, games, multiplayerGames]);
  const counts = { all: games.length + multiplayerGames.length, solo: games.length, multiplayer: multiplayerGames.length };

  const ready = pageState === "ready" && !errorMessage;
  const last = Math.max(0, Math.ceil(entries.length / historyPageSize) - 1);
  const currentPage = Math.min(page, last);
  const offset = currentPage * historyPageSize;

  return <main className="coinche-app-page club-social-page club-history-page">
    <div>
      <header className="club-social-header">
        <div><Link className="club-multi-link" href="/profile">← Mon profil</Link><h1>Historique</h1><p>Toutes mes parties terminées.</p></div>
      </header>
      <ClubPageTabs label="Filtrer les parties" active={filter}
        tabs={historyFilters.map(tab => ({ ...tab, count: ready ? counts[tab.id] : undefined }))}
        onChange={value => { setFilter(value); setPage(0); }}>
        {pageState === "unavailable" ? <p className="club-social-empty">Supabase est indisponible. Vérifie la configuration dans .env.local.</p> : null}
        {pageState === "signed-out" ? <div className="club-social-empty">
          <p>Connecte-toi pour voir ton historique.</p>
          <Link className={appPrimaryActionClass} href="/login">Se connecter</Link>
        </div> : null}
        {pageState === "loading" ? <p className="club-social-empty" role="status">Chargement de l’historique…</p> : null}
        {errorMessage ? <div className="club-social-empty">
          <p role="alert">Impossible de charger l’historique : {errorMessage}</p>
          <button className="club-multi-button" onClick={() => retry(value => value + 1)} type="button">Réessayer</button>
        </div> : null}
        {ready ? <>
          <dl aria-label="Résumé du filtre" className="club-history-stats">
            <div><dt>Parties</dt><dd>{summary.total}</dd></div><div><dt>Victoires</dt><dd>{summary.wins}</dd></div>
            <div><dt>Défaites</dt><dd>{summary.losses}</dd></div><div><dt>Taux de victoire</dt><dd>{summary.winrate === null ? "—" : summary.winrate + " %"}</dd></div>
          </dl>
          {entries.length ? <>
            <div aria-hidden="true" className="club-history-labels">
              <span>Résultat</span><span>Score</span><span>Mode / partenaire</span><span className="club-history-opponents">Adversaires</span><span>Date</span>
            </div>
            <ul aria-label="Parties enregistrées" className="club-history-list" key={filter + "-" + currentPage}>
              {entries.slice(offset, offset + historyPageSize).map(entry => <HistoryItem entry={entry} key={entry.kind + "-" + entry.game.id} />)}
            </ul>
            <nav aria-label="Pagination de l’historique" className="club-history-pagination">
              <button className="club-multi-button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} type="button">Précédent</button>
              <p aria-live="polite">{offset + 1}–{Math.min(entries.length, offset + historyPageSize)} sur {entries.length}</p>
              <button className="club-multi-button" disabled={currentPage === last} onClick={() => setPage(currentPage + 1)} type="button">Suivant</button>
            </nav>
          </> : <p className="club-social-empty">Aucune partie enregistrée pour ce filtre.</p>}
        </> : null}
      </ClubPageTabs>
    </div>
  </main>;
}

function HistoryItem({ entry }: { entry: HistoryEntry }) {
  const multiplayer = entry.kind === "multiplayer" ? entry.game : null;
  const solo = entry.kind === "solo" ? entry.game : null;
  const { game } = entry;
  const won = multiplayer ? didViewerWin(multiplayer) : solo?.won;
  const result = won == null ? "—" : won ? "Victoire" : "Défaite";
  const forfeit = multiplayer?.end_reason === "forfeit";
  const ours = points(multiplayer ? viewerTeamScore(multiplayer) : solo?.player_score);
  const theirs = points(multiplayer ? opposingTeamScore(multiplayer) : solo?.bot_score);
  const partner = multiplayer ? partnerNames(multiplayer).join(", ") : solo?.player_names?.[2];
  const opponents = multiplayer ? opponentNames(multiplayer).join(", ") : [solo?.player_names?.[1], solo?.player_names?.[3]].filter(Boolean).join(", ");
  const finisher = forfeit ? multiplayer.players.find(player => player.seat_index === multiplayer.forfeiting_seat_index)?.display_name : null;
  const instant = time(entry.date);
  const date = Number.isFinite(instant) ? { day: day.format(instant), hour: hour.format(instant) } : null;
  const variant = game.ruleset_snapshot?.id ?? game.ruleset_id;
  const mode = game.scoring_mode === "ffb" ? "FFB · Contrée classique" : scoringModeLabel(game.scoring_mode);
  const target = points(game.target_score);

  return <li className="club-history-item">
    <details>
      <summary>
        <span className="club-history-result" data-result={won == null ? undefined : won ? "win" : "loss"}>
          {result}{forfeit ? <small>Abandon</small> : null}
        </span>
        <strong className="club-history-score">{ours} – {theirs}</strong>
        <span className="club-history-player">{multiplayer ? "Multijoueur" : "Solo"}<small>{partner || (solo ? "Avec bots" : "—")}</small></span>
        <span className="club-history-opponents">{opponents || "—"}</span>
        <span className="club-history-date">{date ? <time dateTime={entry.date!}>{date.day}<small>{date.hour}</small></time> : "Date inconnue"}</span>
        <span aria-hidden="true" className="club-history-disclosure" />
      </summary>
      <div className="club-history-detail">
        <div>
          <h3>Résultat de la partie</h3>
          <HistoryFacts rows={[["Nous", ours], ["Eux", theirs], ["Manches", points(multiplayer?.round_count ?? solo?.round_history?.length)],
            ["Fin", multiplayer?.end_reason ? multiplayerEndLabel(multiplayer) : "—"], ["Objectif", target === "—" ? target : target + " pts"],
            ...(finisher ? [["Abandon", finisher] as const] : [])]} />
        </div>
        <div>
          <h3>Joueurs et règlement</h3>
          <HistoryFacts rows={[["Partenaire", partner || "—"], ["Adversaires", opponents || "—"], ["Système de score", mode],
            ["Variante", variant === "contree-kffr" ? "Contrée KFFR" : variant === "custom" ? "Variante personnalisée" : variant ?? "—"],
            ...(solo?.bot_summary ? [["Bots affrontés", solo.bot_summary] as const] : [])]} />
          <HistoryRules snapshot={game.ruleset_snapshot} />
          <GeneraleHistory rounds={game.round_history} names={multiplayer
            ? Object.fromEntries(multiplayer.players.map(player => [player.seat_index, player.display_name]))
            : solo?.player_names} />
        </div>
      </div>
    </details>
  </li>;
}

function HistoryFacts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function GeneraleHistory({ rounds, names }: { rounds?: GameState["roundHistory"]; names?: Partial<Record<PlayerId, string>> }) {
  const generales = (rounds ?? []).filter(round => round.result.kind === "played" && round.result.contract.kind === "generale");
  if (!generales.length) return null;
  return <div className="club-history-events">{generales.map(round => round.result.kind === "played" ? <p key={round.roundNumber}>
    {formatContractLabel(round.result.contract)} par {names?.[round.result.contract.playerId] ?? ("Joueur " + (round.result.contract.playerId + 1))} · {round.result.contractSucceeded ? "réussie" : "chutée"}
  </p> : null)}</div>;
}

function HistoryRules({ snapshot }: { snapshot?: GameRulesetSnapshot | null }) {
  if (snapshot) {
    try {
      validateRuleset(snapshot);
      return <details className="club-history-rules">
        <summary>Voir les règles de la partie</summary>
        <RulesetSummary ruleset={snapshot} compact showDifferences />
      </details>;
    } catch { /* Leave incomplete archives without a synthesized ruleset. */ }
  }
  return <p className="club-history-events">Règles détaillées non archivées.</p>;
}
