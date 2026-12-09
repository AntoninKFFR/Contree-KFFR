"use client";
/* eslint-disable react/no-unescaped-entities -- French dependency explanations use apostrophes. */

import React, { useEffect, useId, useRef, useState } from "react";

import { buildCustomRuleset, mergeRulesetDraft, rulesetToCustomInput, type CustomRulesetInput, type RulesetOverrides } from "@/engine/rulesets/custom";
import { CONTREE_KFFR_RULESET } from "@/engine/rulesets/presets";

const RULE_SECTIONS = [
  ["game", "Partie"], ["contracts", "Contrats"], ["announcements", "Annonces"], ["belote", "Belote"],
  ["card-play", "Jeu"], ["success", "Réussite du contrat"], ["score", "Score"], ["advanced", "Avancé"],
] as const;
type RuleSection = typeof RULE_SECTIONS[number][0];

const MIN_TARGET_SCORE = 100;
const MAX_TARGET_SCORE = 100_000;
const TARGET_SCORE_STEP = 500;

export function parseTargetScoreInput(input: string) {
  if (!input.trim()) return null;
  const score = Number(input);
  return Number.isFinite(score) && score >= MIN_TARGET_SCORE && score <= MAX_TARGET_SCORE
    ? score
    : null;
}

type Props = { value: CustomRulesetInput; onChange: (value: CustomRulesetInput) => void; disabled?: boolean };

function Toggle({ label, description, checked, disabled, why, onChange }: { label: string; description: string; checked: boolean; disabled?: boolean; why?: string; onChange: (checked: boolean) => void }) {
  const labelId = useId();
  const descriptionId = useId();
  return <label className="club-rules-row club-rules-toggle" title={disabled ? why : undefined}>
    <span><span id={labelId}>{label}</span><small id={descriptionId}>{disabled && why ? why : description}</small></span>
    <span className="club-rules-switch">
      <input aria-describedby={descriptionId} aria-labelledby={labelId} type="checkbox" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" />
    </span>
  </label>;
}

export function RulesetConfigurator({ value, onChange, disabled = false }: Props) {
  const [active, setActive] = useState<RuleSection>("game");
  const [confirmReset, setConfirmReset] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const rules = buildCustomRuleset(value);
  const [targetScoreInput, setTargetScoreInput] = useState(() => String(rules.game.targetScore));
  const update = (patch: RulesetOverrides) => onChange(mergeRulesetDraft(value, patch));
  const toggle = (section: keyof RulesetOverrides, key: string, checked: boolean) => update({ [section]: { [key]: checked } } as RulesetOverrides);
  const announcementsDisabled = disabled || !rules.announcements.enabled;
  const coincheDisabled = disabled || !rules.bidding.allowCoinche;
  const beloteDisabled = disabled || !rules.belote.enabled;
  const resetRules = () => { onChange(rulesetToCustomInput(CONTREE_KFFR_RULESET)); setConfirmReset(false); };
  useEffect(() => setTargetScoreInput(String(rules.game.targetScore)), [rules.game.targetScore]);
  const applyTargetScore = (input: string) => {
    const score = parseTargetScoreInput(input);
    if (score === null) {
      setTargetScoreInput(String(rules.game.targetScore));
      return;
    }
    setTargetScoreInput(String(score));
    if (score !== rules.game.targetScore) update({ game: { targetScore: score } });
  };
  const stepTargetScore = (direction: 1 | -1) => {
    const current = parseTargetScoreInput(targetScoreInput) ?? rules.game.targetScore;
    const score = Math.min(MAX_TARGET_SCORE, Math.max(MIN_TARGET_SCORE, current + direction * TARGET_SCORE_STEP));
    setTargetScoreInput(String(score));
    if (score !== rules.game.targetScore) update({ game: { targetScore: score } });
  };
  return <div className="coinche-rules-configurator">
    <div className="club-rules-toolbar">
      <label>Variante
        <select disabled={disabled} value={rules.id === "contree-kffr" ? "contree-kffr" : "custom"}
          onChange={(event) => event.target.value === "contree-kffr" && (rules.id === "custom" ? setConfirmReset(true) : resetRules())}>
          <option value="contree-kffr">Contrée KFFR</option>
          <option value="custom">Personnalisée</option>
        </select>
      </label>
      <button aria-expanded={confirmReset} className="club-multi-link club-rules-reset" ref={resetButton} type="button" disabled={disabled}
        onClick={() => rules.id === "custom" ? setConfirmReset(true) : resetRules()}>Réinitialiser</button>
      {confirmReset ? <span className="club-rules-confirm" role="group" aria-label="Confirmer la réinitialisation">
        <span>Confirmer ?</span>
        <button className="club-multi-button" onClick={() => { resetRules(); resetButton.current?.focus(); }} type="button">Oui</button>
        <button className="club-multi-link" onClick={() => { setConfirmReset(false); resetButton.current?.focus(); }} type="button">Non</button>
      </span> : null}
    </div>
    <div className="club-rules-layout">
      <nav aria-label="Sections des règles" className="club-rules-nav">
        {RULE_SECTIONS.map(([id, label]) => <button aria-current={active === id ? "page" : undefined}
          aria-controls={`panel-rules-${id}`} key={id} onClick={() => { setActive(id); content.current?.scrollTo(0, 0); }} type="button">{label}</button>)}
      </nav>
      <div className="club-rules-content" ref={content}>
        <section aria-labelledby="rules-game" hidden={active !== "game"} id="panel-rules-game">
          <h3 className="sr-only" id="rules-game">Partie</h3>
          <div className="club-rules-row">
            <label htmlFor="rules-target-score">Score cible</label>
            <div className="club-rules-fields">
              <select id="rules-target-score" disabled={disabled}
                value={[500, 1000, 1500, 2000].includes(rules.game.targetScore) ? rules.game.targetScore : "custom"}
                onChange={(event) => event.target.value !== "custom" && update({ game: { targetScore: Number(event.target.value) } })}>
                {[500, 1000, 1500, 2000].map((score) => <option key={score}>{score}</option>)}
                <option value="custom">Personnalisé</option>
              </select>
              <input aria-label="Score cible personnalisé" disabled={disabled} max={MAX_TARGET_SCORE} step={TARGET_SCORE_STEP}
                type="number" value={targetScoreInput} onBlur={(event) => applyTargetScore(event.currentTarget.value)}
                onChange={(event) => {
                  const input = event.target.value;
                  setTargetScoreInput(input);
                  const score = parseTargetScoreInput(input);
                  if (score !== null && score !== rules.game.targetScore) update({ game: { targetScore: score } });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyTargetScore(event.currentTarget.value);
                    event.currentTarget.blur();
                  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    stepTargetScore(event.key === "ArrowUp" ? 1 : -1);
                  }
                }}
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="rules-contracts" hidden={active !== "contracts"} id="panel-rules-contracts">
          <h3 className="sr-only" id="rules-contracts">Contrats</h3>
          <Toggle label="Capot" description="Permet d'annoncer les huit plis." checked={rules.bidding.allowCapot} disabled={disabled} onChange={(v) => toggle("bidding","allowCapot",v)} />
          <Toggle label="Générale" description="Un joueur s'engage à remporter seul les 8 plis. Son partenaire ne joue pas la donne." checked={rules.bidding.allowGenerale} disabled={disabled} onChange={(v) => toggle("bidding","allowGenerale",v)} />
          <Toggle label="Coinche" description="La défense peut contrer le contrat." checked={rules.bidding.allowCoinche} disabled={disabled} onChange={(v) => toggle("bidding","allowCoinche",v)} />
          <Toggle label="Surcoinche" description="Le camp preneur peut répondre à la Coinche." checked={rules.bidding.allowSurcoinche} disabled={coincheDisabled} why="Activez d'abord la Coinche." onChange={(v) => toggle("bidding","allowSurcoinche",v)} />
          <Toggle label="Sans Atout" description="Ordre et points hors-atout dans les quatre couleurs." checked={rules.bidding.allowNoTrump} disabled={disabled} onChange={(v) => toggle("bidding","allowNoTrump",v)} />
          <Toggle label="Tout Atout" description="Ordre et points d'atout dans les quatre couleurs." checked={rules.bidding.allowAllTrump} disabled={disabled} onChange={(v) => toggle("bidding","allowAllTrump",v)} />
        </section>

        <section aria-labelledby="rules-announcements" hidden={active !== "announcements"} id="panel-rules-announcements">
          <h3 className="sr-only" id="rules-announcements">Annonces</h3>
          <Toggle label="Jouer avec les annonces" description="Active les combinaisons annoncées." checked={rules.announcements.enabled} disabled={disabled} onChange={(v) => toggle("announcements","enabled",v)} />
          <Toggle label="Tierce" description="3 cartes consécutives." checked={rules.announcements.tierce} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("announcements","tierce",v)} />
          <Toggle label="Cinquante" description="4 cartes consécutives." checked={rules.announcements.fifty} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("announcements","fifty",v)} />
          <Toggle label="Cent" description="5 cartes consécutives ou plus." checked={rules.announcements.hundred} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("announcements","hundred",v)} />
          <Toggle label="Carrés" description="4 cartes de même hauteur selon le barème." checked={rules.announcements.squares} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("announcements","squares",v)} />
        </section>

        <section aria-labelledby="rules-belote" hidden={active !== "belote"} id="panel-rules-belote">
          <h3 className="sr-only" id="rules-belote">Belote</h3>
          <Toggle label="Belote / Rebelote" description="Roi et Dame d'atout." checked={rules.belote.enabled} disabled={disabled} onChange={(v) => toggle("belote","enabled",v)} />
          <label className="club-rules-row"><span>Valeur{beloteDisabled ? <small>Activez d'abord la Belote / Rebelote.</small> : null}</span><input aria-label="Valeur" type="number" min={0} disabled={beloteDisabled} value={rules.belote.points} onChange={(e) => update({ belote: { points: Number(e.target.value) } })} /></label>
          <Toggle label="Compte pour réussir le contrat" description="Ajoute la Belote aux points du preneur." checked={rules.belote.countsForContractSuccess} disabled={beloteDisabled} why="Activez d'abord la Belote." onChange={(v) => toggle("belote","countsForContractSuccess",v)} />
          <Toggle label="Compte pour faire chuter le contrat" description="Ajoute la Belote aux points de la défense." checked={rules.belote.countsForContractFailure} disabled={beloteDisabled} why="Activez d'abord la Belote." onChange={(v) => toggle("belote","countsForContractFailure",v)} />
          <Toggle label="Belote/Rebelote en Tout Atout" description="Chaque couleur peut produire une Belote." checked={rules.belote.allowInAllTrump} disabled={beloteDisabled || !rules.bidding.allowAllTrump} why="Activez d'abord Tout Atout et Belote / Rebelote." onChange={(v) => toggle("belote","allowInAllTrump",v)} />
        </section>

        <section aria-labelledby="rules-card-play" hidden={active !== "card-play"} id="panel-rules-card-play">
          <h3 className="sr-only" id="rules-card-play">Jeu</h3>
          {[
            ["mustFollowSuit", "Obligation de fournir", "Jouer la couleur demandée si possible."],
            ["mustTrumpWhenVoid", "Obligation de couper", "Couper lorsqu'on n'a pas la couleur demandée."],
            ["mustOvertrump", "Obligation de surcouper", "Monter sur l'atout adverse si possible."],
            ["mustRaiseAtTrump", "Obligation de monter à l'atout", "Monter lorsque l'atout est demandé."],
            ["allowDiscardWhenPartnerWinning", "Défausse autorisée si le partenaire est maître", "Permet de ne pas couper derrière son partenaire."],
            ["allowDiscardWhenCannotOvertrump", "Défausse autorisée si je ne peux pas surcouper", "Permet de jeter une autre couleur."],
          ].map(([key, label, description]) =>
            <Toggle key={key} label={label} description={description} checked={rules.cardPlay[key as keyof typeof rules.cardPlay]}
              disabled={disabled} onChange={(value) => toggle("cardPlay", key, value)} />
          )}
        </section>

        <section aria-labelledby="rules-success" hidden={active !== "success"} id="panel-rules-success">
          <h3 className="sr-only" id="rules-success">Réussite du contrat</h3>
          <Toggle label="Le preneur doit atteindre son contrat" description="Ses points doivent atteindre la valeur annoncée." checked={rules.contractSuccess.mustReachBid} disabled={disabled} onChange={(v) => toggle("contractSuccess","mustReachBid",v)} />
          <Toggle label="Le preneur doit battre la défense" description="Une égalité ne suffit pas." checked={rules.contractSuccess.mustBeatDefense} disabled={disabled} onChange={(v) => toggle("contractSuccess","mustBeatDefense",v)} />
          <Toggle label="Les annonces comptent pour réussir le contrat" description="Exemple : 88 aux plis + tierce = 108." checked={rules.contractSuccess.announcementsCount} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("contractSuccess","announcementsCount",v)} />
        </section>

        <section aria-labelledby="rules-score" hidden={active !== "score"} id="panel-rules-score">
          <h3 className="sr-only" id="rules-score">Score</h3>
          <label className="club-rules-row"><span>Mode de score</span><select disabled={disabled} value={rules.scoring.mode} onChange={(e) => update({ scoring: { mode: e.target.value as typeof rules.scoring.mode } })}><option value="ffb">Officiel</option><option value="contract-only">Contrat uniquement</option><option value="contract-only-160-failure">Contrat uniquement / base de chute</option><option value="points-only">Points réalisés</option></select></label>
          <Toggle label="Arrondir à la dizaine" description="Arrondi réglementaire en fin de manche." checked={rules.scoring.roundToTen} disabled={disabled} onChange={(v) => toggle("scoring","roundToTen",v)} />
          <Toggle label="Doubler tous les points en cas de Coinche" description="Applique le coefficient au score complet." checked={rules.scoring.doubleAllPointsOnCoinche} disabled={coincheDisabled} why="Activez d'abord la Coinche." onChange={(v) => toggle("scoring","doubleAllPointsOnCoinche",v)} />
          <Toggle label="Transférer les annonces en cas de chute" description="La défense récupère les annonces du preneur." checked={rules.scoring.announcementsLostOnFailure} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("scoring","announcementsLostOnFailure",v)} />
          <Toggle label="Transférer les annonces en cas de capot" description="Le camp du capot récupère les annonces." checked={rules.scoring.announcementsLostOnCapot} disabled={announcementsDisabled} why="Activez d'abord les annonces." onChange={(v) => toggle("scoring","announcementsLostOnCapot",v)} />
        </section>

        <section aria-labelledby="rules-advanced" hidden={active !== "advanced"} id="panel-rules-advanced">
          <h3 className="sr-only" id="rules-advanced">Avancé</h3>
          <label className="club-rules-row"><span>Valeur de la Générale{!rules.bidding.allowGenerale ? <small>Activez d'abord la Générale.</small> : null}</span><input aria-label="Valeur de la Générale" type="number" min={1} disabled={disabled || !rules.bidding.allowGenerale} value={rules.scoring.generaleBasePoints} onChange={(e) => update({ scoring: { generaleBasePoints: Number(e.target.value) } })} /></label>
          <Toggle label="Générale Sans Atout" description="Autorise explicitement ce mode pour la Générale." checked={rules.bidding.generaleAllowNoTrump} disabled={disabled || !rules.bidding.allowGenerale || !rules.bidding.allowNoTrump} why="Activez d'abord Générale et Sans Atout." onChange={(v) => toggle("bidding","generaleAllowNoTrump",v)} />
          <Toggle label="Générale Tout Atout" description="Autorise explicitement ce mode pour la Générale." checked={rules.bidding.generaleAllowAllTrump} disabled={disabled || !rules.bidding.allowGenerale || !rules.bidding.allowAllTrump} why="Activez d'abord Générale et Tout Atout." onChange={(v) => toggle("bidding","generaleAllowAllTrump",v)} />
          {([["coincheMultiplier", "Multiplicateur Coinche"], ["surcoincheMultiplier", "Multiplicateur Surcoinche"]] as const).map(([key, label]) =>
            <label key={key} className="club-rules-row">
              <span>{label}</span>
              <input type="number" min={1} disabled={coincheDisabled} value={rules.scoring[key]}
                onChange={(event) => update({ scoring: { [key]: Number(event.target.value) } })} />
            </label>
          )}
        </section>
      </div>
    </div>
  </div>;
}
