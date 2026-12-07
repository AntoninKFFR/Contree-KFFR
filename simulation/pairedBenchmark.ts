import { createSeededRandom } from "@/engine/random";
import type { TeamId } from "@/engine/types";

export type PairedGameResult = {
  seed: number;
  candidateTeam: TeamId;
  won: boolean;
  differential: number;
  score: Record<TeamId, number>;
};

/** Bootstrap whole deal seeds so the two team inversions stay together. */
export function pairedBootstrap95(games: PairedGameResult[], randomSeed: number) {
  const grouped = new Map<number, PairedGameResult[]>();
  for (const game of games) {
    const pair = grouped.get(game.seed) ?? [];
    pair.push(game);
    grouped.set(game.seed, pair);
  }
  const pairs = [...grouped.values()];
  if (!pairs.length || pairs.some(pair => pair.length !== 2 || pair[0].candidateTeam === pair[1].candidateTeam)) {
    throw new Error("Every seed must have exactly one game per camp.");
  }
  const random = createSeededRandom(randomSeed);
  const wins: number[] = [];
  const differential: number[] = [];
  for (let i = 0; i < 5000; i++) {
    let won = 0;
    let score = 0;
    for (let j = 0; j < pairs.length; j++) {
      for (const game of pairs[Math.floor(random() * pairs.length)]) {
        won += Number(game.won);
        score += game.differential;
      }
    }
    wins.push(won / games.length);
    differential.push(score / games.length);
  }
  const interval = (values: number[]) => {
    const sorted = values.sort((a, b) => a - b);
    return [sorted[Math.ceil(sorted.length * 0.025) - 1], sorted[Math.ceil(sorted.length * 0.975) - 1]];
  };
  return { candidateWinRate: interval(wins), candidateDifferential: interval(differential) };
}
