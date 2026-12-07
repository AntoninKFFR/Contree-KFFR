import { performance } from "node:perf_hooks";
import { chooseAdvancedRulesCard, chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import type { GameState } from "@/engine/types";

const seedBase = 42310001;
const positions: GameState[] = [];
for (let seed = seedBase; seed < seedBase + 12; seed++) {
  let state = createInitialGame(createSeededRandom(seed));
  state = makeBid(state, state.currentPlayerId, { action: "bid", value: 100, trump: "hearts" });
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  const random = createSeededRandom(seed + 50000);
  for (let turn = 0; state.phase === "playing"; turn++) {
    const legal = playableCardsForCurrentPlayer(state);
    if (turn % 3 === 0 && legal.length > 1) positions.push(state);
    state = playCard(state, state.currentPlayerId, legal[Math.floor(random() * legal.length)]);
  }
}

const policies = { A: chooseAdvancedRulesCard, E: (state: GameState) => chooseTacticalCard(state).card };
function summarize(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / sorted.length,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    p99: sorted[Math.ceil(sorted.length * 0.99) - 1],
  };
}

const trials = [];
for (const [arm, decide] of Object.entries(policies)) {
  for (const state of positions.slice(0, 12)) decide(state);
  for (const concurrency of [1, 4]) {
    const rows = [];
    for (let offset = 0; offset < positions.length; offset += concurrency) {
      // Like simultaneous requests to one Node worker, all admitted calls share one event loop.
      const admitted = performance.now();
      const batch = positions.slice(offset, offset + concurrency);
      rows.push(...await Promise.all(batch.map(state => new Promise<{ serviceMs: number; responseMs: number }>(resolve => {
        setImmediate(() => {
          const start = performance.now();
          decide(state);
          const end = performance.now();
          resolve({ serviceMs: end - start, responseMs: end - admitted });
        });
      }))));
    }
    trials.push({ arm, concurrency, n: rows.length, service: summarize(rows.map(row => row.serviceMs)),
      response: summarize(rows.map(row => row.responseMs)), rows });
  }
}
console.log(JSON.stringify({ seedBase, node: process.version, trials }, null, 2));
