import { TableResultLine, TableResultScores } from "@/components/TableResult";
import type { FinishedRatingState } from "@/components/multiplayer/useFinishedRatingResult";
import type { FinishedRoomPresentation } from "@/lib/multiplayerPostgame";

function RatingResult({ state }: { state: FinishedRatingState }) {
  if (state.kind === "hidden") return null;
  let content;
  if (state.kind === "loading") content = <p>Lecture du résultat Elo…</p>;
  else if (state.kind === "unrated") content = <p>Partie non classée</p>;
  else if (state.kind === "error") content = <p>Résultat Elo indisponible pour le moment.</p>;
  else if (state.result.status === "pending") content = <p>Calcul Elo en cours…</p>;
  else if (state.result.status === "void") content = <p>Résultat Elo annulé.</p>;
  else {
    const { delta, ratingBefore, ratingAfter } = state.result;
    const signedDelta = delta! > 0 ? `+${delta}` : String(delta);
    content = <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <strong aria-label={`Variation Elo KFFR : ${delta! > 0 ? `plus ${delta}` : delta! < 0 ? `moins ${Math.abs(delta!)}` : "zéro"} points`}
        className="club-table-rating-delta">{signedDelta}</strong>
      <span className="text-sm font-semibold tabular-nums text-[color:var(--text-secondary)]">{ratingBefore} → {ratingAfter}</span>
    </div>;
  }
  return <section aria-label="Elo KFFR" className="club-table-rating">
    <h2 className="font-semibold">Elo KFFR</h2>
    {content}
  </section>;
}

export function FinishedRoomCard({
  isHost, isResettingRoom, onRematch, presentation, rating, roundScore, targetScore,
}: {
  isHost: boolean;
  isResettingRoom: boolean;
  onRematch: () => void;
  presentation: FinishedRoomPresentation;
  rating: FinishedRatingState;
  roundScore?: Record<0 | 1, number>;
  targetScore?: number;
}) {
  const outcome = presentation.title.startsWith("Victoire") ? "win" : presentation.title.startsWith("Défaite") ? "loss" : "neutral";
  const [ours, theirs] = presentation.teams;
  return <section aria-label="Résultat de la partie" className="club-table-result club-table-result--finished" data-outcome={outcome}>
    <header className="club-table-result-header"><p>Partie terminée</p><h1>{presentation.title}</h1></header>
    <TableResultScores sides={[
      { score: ours.score, label: ours.name, caption: ours.players.join(" · "), winner: ours.isWinner },
      { score: theirs.score, label: theirs.name, caption: theirs.players.join(" · "), winner: theirs.isWinner },
    ]} />
    {targetScore !== undefined && <TableResultLine label="Objectif">{targetScore.toLocaleString("fr-FR")} points</TableResultLine>}
    <RatingResult state={rating} />
    {isHost ? <button className="club-table-result-action" disabled={isResettingRoom} onClick={onRematch} type="button">
      {isResettingRoom ? "Retour en cours…" : "Retour au lobby"}
    </button> : <p className="club-table-result-wait">En attente de l’hôte pour revenir au lobby.</p>}
    {roundScore && <details className="club-table-result-details">
      <summary>Détails de la partie</summary>
      <TableResultLine label="Dernière manche">{roundScore[0]} — {roundScore[1]}</TableResultLine>
    </details>}
  </section>;
}
