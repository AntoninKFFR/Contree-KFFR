import Link from "next/link";
import { getRatingProgress } from "@/lib/rating/formulaV1";
import { getRatingPresentation, type RatingPresentation } from "@/lib/rating/presentation";
import type { RatingHistoryPoint } from "@/lib/rating/history";
import type { RatingSummary } from "@/lib/rating/queries";
import { RankEmblem } from "./RankEmblem";
import { RatingHistory } from "./RatingHistory";

const number = new Intl.NumberFormat("fr-FR");
const placementTotal = 5;

function rankFamilies() {
  const ranges = new Map<RatingPresentation["family"], { label: string; minimum: number; maximum: number | null }>();
  let threshold: number | null = 0;
  while (threshold !== null) {
    const { family, familyLabel } = getRatingPresentation(threshold);
    const next: number | null = getRatingProgress(threshold).nextThreshold;
    const range = ranges.get(family);
    ranges.set(family, { label: familyLabel, minimum: range?.minimum ?? threshold, maximum: next === null ? null : next - 1 });
    threshold = next;
  }
  return [...ranges.entries()].reverse();
}

const families = rankFamilies();

export function PersonalRating({ summary, failed, history, onRetry, locate }: {
  summary: RatingSummary | null;
  failed: boolean;
  history: RatingHistoryPoint[] | "loading" | "error";
  onRetry: () => void;
  locate?: { pending: boolean; notice: string; onClick: () => void };
}) {
  const progress = summary?.isRanked ? getRatingProgress(summary.rating) : null;
  const family = summary?.isRanked ? getRatingPresentation(summary.rating).family : null;
  return <aside className="club-personal-elo" aria-labelledby="personal-elo-title">
    <h2 id="personal-elo-title">Mon classement</h2>
    {failed ? <><p role="alert">Ton Elo est momentanément indisponible.</p>
      <button className="club-multi-button" onClick={onRetry} type="button">Réessayer mon Elo</button></>
      : summary ? <>
        <p className="club-elo-number">{number.format(summary.rating)} <small>Elo</small></p>
        {progress ? <>
          <div className="club-personal-rank">
            <RankEmblem decorative rating={summary.rating} size="xs" showDivision={false} />
            <strong>{progress.currentRank}</strong>
          </div>
          {progress.nextRank && progress.pointsRemaining !== null ? <div className="club-rank-progress">
            {progress.progress !== null ? <progress aria-label={`Progression vers ${progress.nextRank}`} max={1} value={progress.progress} /> : null}
            <p>{number.format(progress.pointsRemaining)} pts avant {progress.nextRank}</p>
          </div> : <p className="club-elo-empty">Rang maximal atteint.</p>}
        </> : summary.placementGames < placementTotal ? <div className="club-rank-progress">
          <p>En placement</p>
          <div className="club-placement" role="progressbar" aria-label="Parties de placement"
            aria-valuemin={0} aria-valuemax={placementTotal} aria-valuenow={summary.placementGames}>
            {Array.from({ length: placementTotal }, (_, index) => <span aria-hidden="true" data-done={index < summary.placementGames || undefined} key={index} />)}
          </div>
          <p>{summary.placementGames} / {placementTotal} parties de placement</p>
          <p>Ta position sera disponible après cinq parties de placement, si tu es éligible.</p>
        </div> : <>
          <p>Pseudo requis</p>
          <Link className="club-multi-link" href="/profile#profile-username">Choisir mon pseudo</Link>
        </>}
        {summary.isRanked ? <dl className="club-elo-stats">
          <div><dt>Position</dt><dd>{summary.position === null ? "—" : `#${number.format(summary.position)}`}</dd></div>
          <div><dt>Meilleur Elo</dt><dd>{number.format(summary.peakRating)}</dd></div>
        </dl> : null}
        {locate ? <>
          <button className="club-multi-button club-find-me" disabled={locate.pending} onClick={locate.onClick} type="button">
            {locate.pending ? "Recherche de ta position…" : "Me trouver"}
          </button>
          {locate.notice ? <p className="club-leaderboard-notice" role="status">{locate.notice}</p> : null}
        </> : null}
        {history === "loading" ? <p role="status">Chargement de l’évolution Elo…</p>
          : history === "error" ? <p role="status">L’évolution Elo est momentanément indisponible. <button className="club-text-action" onClick={onRetry} type="button">Réessayer</button></p>
          : history.length >= 2 ? <RatingHistory points={history} />
          : <p className="club-elo-empty">La courbe apparaît après deux parties classées disponibles dans ton historique récent.</p>}
      </> : <p role="status">Chargement de ton Elo…</p>}
    <details className="club-rank-guide">
      <summary>Les rangs</summary>
      <dl>
        {families.map(([key, { label, minimum, maximum }]) => <div data-current={key === family || undefined} key={key}>
          <dt>{label}{key === family ? <span className="sr-only"> (ton rang actuel)</span> : null}</dt>
          <dd>{maximum === null ? `${number.format(minimum)}+` : `${number.format(minimum)}–${number.format(maximum)}`}</dd>
        </div>)}
      </dl>
      <p>Chaque famille comprend cinq divisions, de V à I.</p>
    </details>
  </aside>;
}
