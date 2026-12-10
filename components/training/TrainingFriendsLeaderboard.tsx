"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { formatDuration } from "@/components/training/pileCountCopy";
import { MEMORY_AXIS_IDS, MEMORY_LABELS, MEMORY_LEVELS } from "@/engine/training/memory";
import { OPPONENT_VOIDS_LEVELS } from "@/engine/training/opponentVoids";
import { isPersistablePuzzleAxisId, type PersistablePuzzleAxisId } from "@/engine/training/seriesContract";
import { readFriendsTrainingLeaderboard, type TrainingLeaderboardResult } from "@/lib/trainingLeaderboardClient";

const AXES: { id: PersistablePuzzleAxisId; label: string; levels: number }[] = [
  { id: "trick-value", label: "Valeur d’un pli", levels: 2 },
  ...MEMORY_AXIS_IDS.map((id) => ({ id, label: MEMORY_LABELS[id], levels: MEMORY_LEVELS[id] })),
  { id: "opponent-voids", label: "Jeu des autres", levels: OPPONENT_VOIDS_LEVELS },
];

type QueryResult = { key: string; result: TrainingLeaderboardResult };
const scoreFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

export function TrainingFriendsLeaderboard({ signedIn, username, authEpoch, authGeneration }: {
  signedIn: boolean | null;
  username?: string | null;
  authEpoch: number;
  authGeneration: RefObject<number>;
}) {
  const [axisId, setAxisId] = useState<PersistablePuzzleAxisId>("trick-value");
  const [level, setLevel] = useState(1);
  const [query, setQuery] = useState<QueryResult | null>(null);
  const requestGeneration = useRef(0);
  const selectedAxis = AXES.find((axis) => axis.id === axisId)!;
  const key = `${authEpoch}:${axisId}:${level}`;

  useEffect(() => {
    const generation = ++requestGeneration.current;
    if (signedIn !== true) return;
    let active = true;
    const actorGeneration = authGeneration.current;
    const requestKey = `${authEpoch}:${axisId}:${level}`;
    void readFriendsTrainingLeaderboard(axisId, level).then((result) => {
      if (active && generation === requestGeneration.current
        && actorGeneration === authGeneration.current) setQuery({ key: requestKey, result });
    });
    return () => { active = false; };
  }, [signedIn, authEpoch, authGeneration, axisId, level]);

  const current = query?.key === key ? query.result : null;
  return <section className="club-training-config" aria-label="Classement entre amis">
    <h2>Classement entre amis</h2>
    <p>Compare les séries vérifiées du même exercice et du même niveau.</p>
    {signedIn === false ? <p className="mt-3 text-sm text-[var(--text-secondary)]">Connecte-toi pour comparer tes records avec ceux de tes amis.</p>
      : signedIn === null ? <p className="mt-3 text-sm text-[var(--text-secondary)]" role="status">Chargement du compte…</p>
        : <>
          <div className="club-training-filters">
            <label >Exercice
              <select aria-label="Axe du classement" className="club-training-select"
                value={axisId} onChange={(event) => {
                  if (isPersistablePuzzleAxisId(event.target.value)) {
                    setAxisId(event.target.value);
                    setLevel(1);
                  }
                }}>
                {AXES.map((axis) => <option key={axis.id} value={axis.id}>{axis.label}</option>)}
              </select>
            </label>
            <label >Niveau
              <select aria-label="Niveau du classement" className="club-training-select"
                value={level} onChange={(event) => setLevel(Number(event.target.value))}>
                {Array.from({ length: selectedAxis.levels }, (_, index) => index + 1)
                  .map((availableLevel) => <option key={availableLevel} value={availableLevel}>Niveau {availableLevel}</option>)}
              </select>
            </label>
          </div>
          {!current ? <p className="mt-4 text-sm text-[var(--text-secondary)]" role="status">Chargement du classement…</p>
            : current.status === "failed" ? <p className="mt-4 text-sm text-[var(--text-secondary)]" role="status">Classement indisponible pour le moment.</p>
              : current.status === "signed-out" ? <p className="mt-4 text-sm text-[var(--text-secondary)]" role="status">Connecte-toi pour comparer tes records avec ceux de tes amis.</p>
                : current.entries.length === 0 ? <p className="mt-4 text-sm text-[var(--text-secondary)]" role="status">Aucun record à afficher pour ce niveau.</p>
                  : <table className="club-training-table" aria-label="Classement entre amis">
                    <thead><tr><th scope="col">#</th><th scope="col">Joueur</th><th scope="col">Score</th><th scope="col">Temps</th></tr></thead>
                    <tbody>{current.entries.map((entry, index) => <tr key={`${entry.username}:${index}`} data-viewer={entry.username === username || undefined}>
                      <td>{index + 1}</td>
                      <th scope="row">{entry.username}{entry.username === username ? <small> · Moi</small> : null}</th>
                      <td>{scoreFormat.format(entry.bestScore)} / 10</td>
                      <td>{entry.bestDurationMs !== null ? formatDuration(entry.bestDurationMs) : "—"}</td>
                    </tr>)}</tbody>
                  </table>}
        </>}
  </section>;
}
