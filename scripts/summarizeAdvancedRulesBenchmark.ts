import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pairedBootstrap95, type PairedGameResult } from "@/simulation/pairedBenchmark";

type Count = { requested: number; succeeded: number };
type Timing = { mean: number; p95: number; p99: number };
type Metrics = {
  wins: number;
  contracts: Record<string, Count>;
  coinches: Record<string, number>;
  successfulCoinches: Record<string, number>;
  surcoinches: Record<string, number>;
  successfulSurcoinches: Record<string, number>;
  cardMs: Timing;
  bidMs: Timing;
  simulation: {
    decisions: number; validWorlds: number; rejectedWorlds: number; partial: number; belowHalf: number;
    targetWorlds: number; noAssignment: number; budgetFallback: number;
    tacticalNearTie?: number; fewWorlds?: number;
  };
};
type Group = { seedBase: number; gamesDetail: PairedGameResult[]; official: Metrics; candidate: Metrics };
type Dataset = { reference: string; candidate: string; variants: Record<string, Group> };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function aggregate(parts: Metrics[]) {
  const counts = (kind: "coinches" | "successfulCoinches" | "surcoinches" | "successfulSurcoinches") =>
    sum(parts.flatMap(part => Object.values(part[kind])));
  const contracts = Object.fromEntries(Object.keys(parts[0].contracts).map(kind => [kind, {
    requested: sum(parts.map(part => part.contracts[kind].requested)),
    succeeded: sum(parts.map(part => part.contracts[kind].succeeded)),
  }])) as Record<string, Count>;
  const sim = (key: keyof Metrics["simulation"]) => sum(parts.map(part => part.simulation[key] ?? 0));
  const calls = sim("decisions");
  return {
    wins: sum(parts.map(part => part.wins)), contracts,
    contractSuccess: { requested: sum(Object.values(contracts).map(i => i.requested)),
      succeeded: sum(Object.values(contracts).map(i => i.succeeded)) },
    coinches: { requested: counts("coinches"), succeeded: counts("successfulCoinches") },
    surcoinches: { requested: counts("surcoinches"), succeeded: counts("successfulSurcoinches") },
    simulation: calls ? {
      calls, valid: sim("validWorlds"), rejected: sim("rejectedWorlds"), target: sim("targetWorlds"),
      validPerDecision: sim("validWorlds") / calls,
      rejectionRate: sim("rejectedWorlds") / Math.max(1, sim("validWorlds") + sim("rejectedWorlds")),
      partial: sim("partial"), belowHalf: sim("belowHalf"), fallback: sim("noAssignment") + sim("budgetFallback"),
      tacticalNearTie: sim("tacticalNearTie"), fewWorlds: sim("fewWorlds"),
    } : null,
    timingsBySeed: parts.map(part => ({ cardMs: part.cardMs, bidMs: part.bidMs })),
  };
}

const directory = process.argv[2] ?? "reports/bot-v4-phase3-data";
const groups = new Map<string, { variant: string; reference: string; arm: string; parts: Group[] }>();
for (const name of readdirSync(directory).filter(name => /-(?:A[CD]|[AD]E)(-group\d+)?\.json$/.test(name)).sort()) {
  const { reference, candidate, variants } = JSON.parse(readFileSync(join(directory, name), "utf8")) as Dataset;
  for (const [variant, group] of Object.entries(variants)) {
    const key = `${variant}:${reference}:${candidate}`;
    const target = groups.get(key) ?? { variant, reference, arm: candidate, parts: [] };
    target.parts.push(group);
    groups.set(key, target);
  }
}
const result = [...groups.values()].map(({ variant, reference, arm, parts }) => {
  parts.sort((a, b) => a.seedBase - b.seedBase);
  const games = parts.flatMap(part => part.gamesDetail);
  return {
    variant, reference, arm, games: games.length, seeds: parts.map(part => part.seedBase),
    differential: sum(games.map(game => game.differential)) / games.length,
    intervals: pairedBootstrap95(games, parts[0].seedBase ^ 0x156),
    official: aggregate(parts.map(part => part.official)),
    candidate: aggregate(parts.map(part => part.candidate)),
  };
});
console.log(JSON.stringify(result, null, 2));
