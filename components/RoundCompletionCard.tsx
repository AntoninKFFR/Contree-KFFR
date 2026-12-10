import React, { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { TableResultLine, TableResultScores } from "@/components/TableResult";
import { SUIT_SYMBOLS } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { playerName, teamName } from "@/engine/players";
import { playerTeam } from "@/engine/rules";
import type { Contract, GameState, PlayerId } from "@/engine/types";
import type { PlayerGameView } from "@/engine/views";
import { usePlayerPreferences } from "@/components/settings/PlayerPreferencesProvider";
import { isPreferenceAnimationEnabled } from "@/lib/preferences/presentation";

type RoundCompletionState = GameState | PlayerGameView;

type RoundCompletionCardProps = {
  actionLabel: "Manche suivante" | "Nouvelle partie";
  disabled?: boolean;
  onAction: () => void;
  state: RoundCompletionState;
  viewerPlayerId?: PlayerId;
};

function compactContractLabel(contract: Contract): string {
  const value = contract.kind === "capot" ? "Capot" : contract.kind === "generale" ? "Générale" : String(contract.value);
  const mode = resolveContractMode(contract);
  const modeLabel = mode?.kind === "suit" ? SUIT_SYMBOLS[mode.suit] : mode?.kind === "no-trump" ? "SA" : mode?.kind === "all-trump" ? "TA" : "";
  return `${value} ${modeLabel}`;
}

export function RoundCompletionCard({ actionLabel, disabled = false, onAction, state, viewerPlayerId }: RoundCompletionCardProps) {
  const { effectiveReducedMotion, preferences } = usePlayerPreferences();
  const result = state.result?.kind === "played" ? state.result : null;
  const gameOver = state.phase === "game-over";
  const scope = `${state.roundNumber}:${state.phase}`;
  const [dismissedScope, setDismissedScope] = useState<string>();
  const dismissed = dismissedScope === scope;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reopenRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (dismissed ? reopenRef.current : headingRef.current)?.focus({ preventScroll: true });
  }, [dismissed, scope]);
  const allPass = state.result?.kind === "all-pass";
  const viewer = viewerPlayerId ?? ("viewerPlayerId" in state ? state.viewerPlayerId : 0);
  const us = playerTeam(viewer);
  const them = us === 0 ? 1 : 0;
  const outcome = gameOver ? (state.winnerTeam === null ? "neutral" : state.winnerTeam === us ? "win" : "loss")
    : result ? (result.contractSucceeded ? "win" : "loss") : "neutral";
  const title = gameOver ? (outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Partie terminée")
    : allPass ? "Tous ont passé" : result ? (result.contractSucceeded ? "Contrat réussi" : "Contrat chuté") : "Manche terminée";
  const headlineScore = gameOver ? state.totalScore : state.roundScore;
  const names = state.playerNames;
  const matchTeams = `${teamName(us, names)} contre ${teamName(them, names)}`;
  const lastTrick = state.completedTricks.at(-1);
  const animated = isPreferenceAnimationEnabled(preferences, "trick", effectiveReducedMotion);
  const lastRound = state.roundHistory.at(-1);
  const previousTotal = state.roundHistory.at(-2)?.totalScoreAfterRound ?? (state.roundNumber === 1 ? { 0: 0, 1: 0 } : null);
  const rows = result ? [
    { label: "Points de plis", points: result.trickPointsByTeam },
    { label: "Points détaillés", points: result.totalPointsByTeam },
    ...(result.belotePointsByTeam[0] || result.belotePointsByTeam[1] ? [{ label: "Belote", points: result.belotePointsByTeam }] : []),
    ...(result.announcementPointsByTeam[0] || result.announcementPointsByTeam[1] ? [{ label: "Annonces", points: result.announcementPointsByTeam }] : []),
    { label: "Score marqué", points: state.roundScore },
  ] : [];
  const details = rows.length > 0 || (gameOver && lastRound);
  const label = gameOver ? "Résultat de la partie" : "Résultat de la manche";

  function handleDialogKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      setDismissedScope(scope);
    } else if (event.key === "Tab") {
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), summary"));
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === headingRef.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  if (dismissed) return <button className="club-table-result-reopen" onClick={() => setDismissedScope(undefined)} ref={reopenRef} type="button">Voir le résultat</button>;

  return (
    <div className="coinche-round-overlay coinche-fullscreen-safe club-table-result-overlay fixed inset-0 z-[70]">
      <section
        aria-label={label}
        aria-modal="true"
        onKeyDown={handleDialogKey}
        role="dialog"
        className={`club-table-result coinche-round-completion ${animated ? "coinche-card-enter" : ""}`}
        data-outcome={outcome}
      >
        <header className="club-table-result-header">
          <div className="club-table-result-top"><span>{gameOver ? "Partie terminée" : `Manche ${state.roundNumber}`}</span><button aria-label="Fermer le résultat" onClick={() => setDismissedScope(scope)} type="button">×</button></div>
          <h2 ref={headingRef} tabIndex={-1}>{title}</h2>
          {gameOver ? <p title={matchTeams}>{matchTeams}</p>
            : allPass ? <p>Nouvelle donne · aucun point marqué</p>
            : result ? <p>{compactContractLabel(result.contract)} · {playerName(result.contract.playerId, names)}</p> : null}
        </header>

        <TableResultScores sides={[
          { score: headlineScore[us], label: "Nous" },
          { score: headlineScore[them], label: "Eux" },
        ]} />

        <div className="club-table-result-meta">
          {gameOver ? <>
            <TableResultLine label="Objectif">{state.settings.targetScore.toLocaleString("fr-FR")} points</TableResultLine>
            <TableResultLine label="Dernière manche">{state.roundScore[us]} — {state.roundScore[them]}</TableResultLine>
          </> : <TableResultLine label="Score de la partie">{state.totalScore[us]} — {state.totalScore[them]}</TableResultLine>}
        </div>

        <button className="club-table-result-action" disabled={disabled} onClick={onAction} type="button">{actionLabel}</button>

        {details ? (
          <details className="club-table-result-details">
            <summary>{gameOver ? "Détails" : "Détails de la manche"}</summary>
            <table>
              <thead><tr><th scope="col">Décompte</th><th scope="col">Nous</th><th scope="col">Eux</th></tr></thead>
              <tbody>
                {gameOver && previousTotal ? <tr><th scope="row">Avant la dernière manche</th><td>{previousTotal[us]}</td><td>{previousTotal[them]}</td></tr> : null}
                {rows.map(({ label, points }) => <tr key={label}><th scope="row">{label}</th><td>{points[us]}</td><td>{points[them]}</td></tr>)}
              </tbody>
            </table>
            {result && result.multiplier > 1 ? <p>Multiplicateur ×{result.multiplier}</p> : null}
            {lastTrick ? <p>Dernier pli · {playerName(lastTrick.winnerId, names)} · {lastTrick.points} points</p> : null}
          </details>
        ) : null}
      </section>
    </div>
  );
}
