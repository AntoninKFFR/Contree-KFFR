import Link from "next/link";
import { getRatingProgress } from "@/lib/rating/formulaV1";
import type { RatingHistoryPoint } from "@/lib/rating/history";
import type { RatingSummary } from "@/lib/rating/queries";
import { appSecondaryActionClass } from "@/components/ui/AppShell";
import { RatingHistory } from "./RatingHistory";

const number = new Intl.NumberFormat("fr-FR");

export function PersonalRating({ summary, failed, history, onRetry }: {
  summary: RatingSummary | null;
  failed: boolean;
  history: RatingHistoryPoint[] | "loading" | "error";
  onRetry: () => void;
}) {
  const progress = summary?.isRanked ? getRatingProgress(summary.rating) : null;
  return <aside className="club-personal-elo" aria-labelledby="personal-elo-title">
    <h2 id="personal-elo-title">Mon classement</h2>
    {failed ? <><p role="alert">Ton Elo est momentanément indisponible.</p>
      <button className={appSecondaryActionClass} onClick={onRetry} type="button">Réessayer mon Elo</button></>
      : summary ? <>
        <p className="club-elo-number">{number.format(summary.rating)} <small>Elo</small></p>
        <p>{summary.rank ?? (summary.placementGames < 5 ? "En placement" : "Pseudo requis")}</p>
        {summary.isRanked ? <>
          {progress?.nextRank && progress.pointsRemaining !== null ? <div className="club-rank-progress">
            {progress.progress !== null ? <progress aria-label={`Progression vers ${progress.nextRank}`} max={1} value={progress.progress} /> : null}
            <p>{number.format(progress.pointsRemaining)} pts avant {progress.nextRank}</p>
          </div> : null}
        </> : summary.placementGames < 5 ? <div className="club-rank-progress">
          <progress aria-label="Parties de placement" max={5} value={summary.placementGames} />
          <p>{summary.placementGames} / 5 parties de placement</p>
        </div> : <Link className="club-text-action" href="/profile#profile-username">Choisir mon pseudo</Link>}
        <dl className="club-elo-stats">
          <div><dt>Position</dt><dd>{summary.position === null ? "—" : `#${number.format(summary.position)}`}</dd></div>
          <div><dt>Meilleur Elo</dt><dd>{number.format(summary.peakRating)}</dd></div>
        </dl>
        {history === "loading" ? <p role="status">Chargement de l’évolution Elo…</p>
          : history === "error" ? <p role="status">L’évolution Elo est momentanément indisponible. <button className="club-text-action" onClick={onRetry} type="button">Réessayer</button></p>
          : history.length >= 2 ? <RatingHistory points={history} />
          : <p className="club-elo-empty">La courbe apparaît après deux parties classées disponibles dans ton historique récent.</p>}
      </> : <p role="status">Chargement de ton Elo…</p>}
  </aside>;
}
