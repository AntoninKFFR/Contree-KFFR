import type { ReactNode } from "react";

type ScoreSide = { score: number; label: string; caption?: string; winner?: boolean };

export function TableResultScores({ sides }: { sides: readonly [ScoreSide, ScoreSide] }) {
  return <div className="club-table-result-scores">
    {sides.map((side, index) => <div className={index === 0 ? "club-table-result-left" : "club-table-result-right"} key={index}>
      <strong>{side.score.toLocaleString("fr-FR")}</strong>
      <span title={side.label}>{side.label}</span>
      {side.caption && <small title={side.caption}>{side.caption}</small>}
      {side.winner && <small>Équipe gagnante</small>}
    </div>)}
    <span aria-hidden="true" className="club-table-result-dash">—</span>
  </div>;
}

export function TableResultLine({ label, children }: { label: string; children: ReactNode }) {
  return <div className="club-table-result-line"><span>{label}</span><strong>{children}</strong></div>;
}
