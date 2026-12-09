import type { ReactNode } from "react";
import type { DetailedPlayerStats } from "@/lib/detailedPlayerStats";

type Item = readonly [label: string, value: ReactNode];

export const profileRate = (value: number | null) => value === null ? "—" : `${value} %`;
export const profileNumber = (value: number | null) => value === null ? "—" : value;

export function ProfileRows({ items }: { items: readonly Item[] }) {
  return <dl className="club-profile-rows">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function ProfileMetrics({ items }: { items: readonly Item[] }) {
  return <dl className="club-profile-metrics">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function profileCounts(stats: DetailedPlayerStats): readonly Item[] {
  return [
    ["Manches jouées", profileNumber(stats.rounds)],
    ["Série actuelle", stats.currentStreak],
    ["Meilleure série", stats.bestStreak],
    ["Capots réalisés", profileNumber(stats.capotsMade)],
  ];
}

export function ProfileRecentForm({ stats }: { stats: DetailedPlayerStats }) {
  const { results, sampleSize, winrate } = stats.recentForm;
  return <>
    <h3>Forme récente</h3>
    {results.length ? <>
      <div aria-label={`Résultats des ${sampleSize} dernières parties, de la plus ancienne à la plus récente : ${results.map(won => won ? "victoire" : "défaite").join(", ")}`}
        className="club-profile-form" role="img">
        {results.map((won, index) => <span aria-hidden="true" data-loss={!won || undefined} key={index} title={won ? "Victoire" : "Défaite"}>{won ? "V" : "D"}</span>)}
      </div>
      <p className="club-profile-note">{profileRate(winrate)} de victoires · {sampleSize} {sampleSize === 1 ? "dernière partie" : "dernières parties"} · ancienne → récente</p>
    </> : <p className="club-profile-note">Aucune partie enregistrée.</p>}
  </>;
}
