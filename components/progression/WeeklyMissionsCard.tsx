"use client";

import { useEffect, useState } from "react";
import { useProgression } from "./ProgressionProvider";
import { AppSurface } from "@/components/ui/AppShell";
import { formatXp } from "@/lib/progression/format";
import { weeklyMissionCopy, resetRemainingLabel, type WeeklyMission } from "@/lib/progression/weeklyMissions";

export function WeeklyProgressBar({mission,mini = false}: {mission: WeeklyMission; mini?: boolean}) {
  const progress = Math.max(0,Math.min(mission.progress,mission.target));
  return <div className={`progression-bar${mini ? " progression-bar--mini" : ""}`} role="progressbar"
    aria-label={`${weeklyMissionCopy[mission.key].title} : ${progress} sur ${mission.target}`}
    aria-valuemin={0} aria-valuemax={mission.target} aria-valuenow={progress}>
    <span style={{width:`${100*progress/mission.target}%`}} /></div>;
}
export function ResetLabel({at,serverNow}: {at: string; serverNow: string}) {
  const [now,setNow] = useState<number | null>(null);
  useEffect(() => {
    const started = performance.now(), serverTime = Date.parse(serverNow);
    const update = () => setNow(serverTime + performance.now() - started);
    update();
    const timer = setInterval(update,60000);
    return () => clearInterval(timer);
  },[at,serverNow]);
  return <p className="mt-2 text-xs text-[var(--text-secondary)]">{now === null ? "Reset lundi à 00:00 · Europe/Paris" : resetRemainingLabel(at,now)}</p>;
}
export function WeeklyMissionsCard({compact = false}: {compact?: boolean}) {
  const {status,weeklySnapshot,weeklyError} = useProgression();
  const missions = weeklySnapshot?.missions ?? [];
  if (compact) return <details className="club-home-missions">
    <summary><span>Cette semaine</span>{weeklySnapshot && !weeklyError ? <small>{missions.filter(m => m.completed).length} / {missions.length} terminées</small> : null}</summary>
    {weeklyError || !weeklySnapshot ? <p>Les missions hebdomadaires sont momentanément indisponibles.</p> : <>
      <ul aria-label="Missions hebdomadaires">
        {[...missions].sort((a, b) => Number(a.completed) - Number(b.completed)).map(mission => <li key={mission.key}>
          <div className="club-home-mission-title"><h3>{weeklyMissionCopy[mission.key].title}</h3>
            <span>{mission.completed ? "✓ Terminé" : `${mission.progress} / ${mission.target}`}</span></div>
          <WeeklyProgressBar mission={mission} mini />
        </li>)}
      </ul>
      <ResetLabel at={weeklySnapshot.nextResetAt} serverNow={weeklySnapshot.serverNow} />
    </>}
  </details>;
  return <AppSurface className="weekly-missions-card"><h2 className="font-black text-[var(--text-primary)]">Cette semaine</h2>
    {status !== "ready" ? <p className="mt-3 text-sm text-[var(--text-secondary)]">Chargement des missions hebdomadaires…</p>
      : weeklyError || !weeklySnapshot ? <p className="mt-3 text-sm text-[var(--text-secondary)]">Les missions hebdomadaires sont momentanément indisponibles.</p>
        : <><ResetLabel at={weeklySnapshot.nextResetAt} serverNow={weeklySnapshot.serverNow} /><ul aria-label="Missions hebdomadaires" className="mt-4 grid gap-4 md:grid-cols-3">
          {missions.map(m => <li key={m.key} className="min-w-0 rounded-2xl border border-[var(--border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-[var(--text-primary)]">{weeklyMissionCopy[m.key].title}</h3>
              <span className={m.completed ? "text-xs font-bold text-[var(--accent)]" : "text-xs text-[var(--text-secondary)]"}>{m.progress} / {m.target}</span></div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{weeklyMissionCopy[m.key].description.replace("{target}",String(m.target))}</p>
            <div className="mt-3"><WeeklyProgressBar mission={m} /></div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm font-bold"><span className="text-[var(--text-primary)]">+{formatXp(m.rewardXp)}</span>{m.completed ? <span className="text-[var(--accent)]">✓ Terminé</span> : null}</div>
          </li>)}
        </ul></>}
  </AppSurface>;
}
