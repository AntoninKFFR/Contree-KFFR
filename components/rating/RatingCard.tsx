import Link from "next/link";
import { RankEmblem } from "@/components/rating/RankEmblem";
import { ProfileRows } from "@/components/profile/ProfileStatsLayout";
import { getRatingProgress } from "@/lib/rating/formulaV1";
import type { RatingSummary } from "@/lib/rating/queries";

export type RatingCardProps =
  | { state: "loading" | "error"; summary?: never }
  | { state: "ready"; summary: RatingSummary };

const elo = new Intl.NumberFormat("fr-FR");
const placementTarget = 5;

function ProgressBar({ label, max, value }: { label: string; max: number; value: number }) {
  return <div aria-label={label} aria-valuemax={max} aria-valuemin={0} aria-valuenow={value} className="club-profile-bar" role="progressbar">
    <span style={{ width: `${(value / max) * 100}%` }} />
  </div>;
}

export function RatingCard(props: RatingCardProps) {
  const summary = props.state === "ready" ? props.summary : null;
  const progress = summary?.isRanked ? getRatingProgress(summary.rating) : null;
  const inPlacement = Boolean(summary && !summary.isRanked && summary.ratedGames < placementTarget);

  return <section className="club-profile-section" aria-labelledby="profile-elo">
    <h2 id="profile-elo">Elo officiel <small>· Contrée classique</small></h2>
    {props.state === "loading" ? <p className="club-profile-note" role="status">Chargement du classement…</p> : null}
    {props.state === "error" ? <p className="club-profile-note" role="alert">Impossible de charger le classement pour le moment.</p> : null}
    {summary ? <>
      <div className="club-profile-principal"><strong>{elo.format(summary.rating)}</strong><span> Elo</span></div>
      {summary.isRanked ? <div className="club-profile-rank"><RankEmblem decorative rating={summary.rating} showDivision={false} size="xs" />{summary.rank}</div>
        : inPlacement ? <p className="club-profile-note">En placement</p> : null}
      {summary.pendingMatches > 0 ? <p className="club-profile-note" role="status">Mise à jour du classement en cours</p> : null}
      {inPlacement ? <>
        <ProgressBar label="Progression du placement" max={placementTarget} value={summary.placementGames} />
        <p className="club-profile-note">{summary.placementGames} / {placementTarget} parties</p>
        <p className="club-profile-note">{summary.ratedGames === 0 ? "Joue 5 parties de Contrée classique pour obtenir ton rang."
          : `Encore ${placementTarget - summary.ratedGames} partie${placementTarget - summary.ratedGames > 1 ? "s" : ""} classée${placementTarget - summary.ratedGames > 1 ? "s" : ""} pour apparaître au classement.`}</p>
      </> : !summary.isRanked ? <>
        <p className="club-profile-note">Ajoute un pseudo pour apparaître dans le classement.</p>
        <a className="club-profile-link" href="#profile-username">Modifier mon pseudo</a>
      </> : <>
        {progress?.nextRank && progress.pointsIntoRank !== null && progress.pointsToNextRank !== null
          ? <ProgressBar label={`Progression vers ${progress.nextRank}`} max={progress.pointsToNextRank} value={progress.pointsIntoRank} />
          : null}
        {progress?.nextRank ? <p className="club-profile-note">{progress.pointsRemaining} Elo avant {progress.nextRank}</p>
          : <p className="club-profile-note">Rang maximal</p>}
      </>}
      <ProfileRows items={[
        ...(summary.isRanked && summary.position !== null ? [["Position", `#${summary.position}`] as const] : []),
        ["Meilleur Elo", elo.format(summary.peakRating)], ["Parties classées", summary.ratedGames],
        ["Victoires / défaites", `${summary.wins} / ${summary.losses}`],
      ]} />
    </> : null}
    <Link className="club-profile-link" href="/leaderboard">Voir le classement <span aria-hidden="true">→</span></Link>
  </section>;
}
