"use client";

import Link from "next/link";
import { ProgressionBar } from "@/components/progression/ProgressionCard";
import { useProgression } from "@/components/progression/ProgressionProvider";
import { ResetLabel, WeeklyProgressBar } from "@/components/progression/WeeklyMissionsCard";
import { formatProgressionNumber, formatXp } from "@/lib/progression/format";
import { weeklyMissionCopy } from "@/lib/progression/weeklyMissions";
import { ProfileRows } from "./ProfileStatsLayout";

export function ProfileProgressionPanel({ profileId }: { profileId: string | undefined }) {
  const { status, summary, userId, error, refresh, weeklySnapshot, weeklyError } = useProgression();
  const isCurrent = Boolean(profileId && profileId === userId);

  return <div className="club-profile-grid">
    <section className="club-profile-section">
      <h2>Niveau et XP</h2>
      {isCurrent && status === "ready" && summary ? <>
        <div className="club-profile-principal"><strong>{summary.level}</strong><span>Niveau</span></div>
        <ProgressionBar summary={summary} mini />
        <p className="club-profile-note">{formatProgressionNumber(summary.xpIntoLevel)} / {formatXp(summary.xpForNextLevel)} · Niveau {summary.level + 1} suivant</p>
        <ProfileRows items={[["XP total", formatXp(summary.totalXp)], ["XP restant", formatXp(summary.xpRemaining)]]} />
      </> : isCurrent && status === "error" ? <>
        <p role="status">{error}</p>
        <button className="club-profile-link" onClick={refresh} type="button">Réessayer</button>
      </> : <p className="club-profile-note" role="status">Chargement de la progression…</p>}
      <Link className="club-profile-link" href="/progression">Voir ma progression <span aria-hidden="true">→</span></Link>
    </section>
    <section className="club-profile-section">
      <h2>Missions hebdomadaires</h2>
      {!isCurrent || status === "loading" ? <p className="club-profile-note" role="status">Chargement des missions hebdomadaires…</p>
        : weeklyError || !weeklySnapshot ? <p className="club-profile-note">Les missions hebdomadaires sont momentanément indisponibles.</p>
          : <>
            <ResetLabel at={weeklySnapshot.nextResetAt} serverNow={weeklySnapshot.serverNow} />
            {weeklySnapshot.missions.length ? <ul className="club-profile-missions" aria-label="Missions hebdomadaires">
              {weeklySnapshot.missions.map(mission => <li key={mission.key}>
                <div><h3>{weeklyMissionCopy[mission.key].title}</h3><span>{mission.progress} / {mission.target}</span></div>
                <WeeklyProgressBar mission={mission} mini />
                <p className="club-profile-note" data-complete={mission.completed || undefined}>{mission.completed ? "Terminée" : "En cours"}</p>
              </li>)}
            </ul> : <p className="club-profile-note">Aucune mission disponible cette semaine.</p>}
          </>}
    </section>
  </div>;
}
