import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { createTestRuleset } from "./rulesets";

const specialRuleset = createTestRuleset({ bidding: { allowCapot: true, allowGenerale: true } });

export function replayTacticalPosition(seed: number, turns: number, contract: "classic" | "coinched" | "surcoinched" | "capot" | "generale" = "classic") {
  const ruleset = contract === "capot" || contract === "generale" ? specialRuleset : undefined;
  let state = createInitialGame(createSeededRandom(seed), { ruleset });
  const special = contract === "capot" || contract === "generale";
  state = makeBid(state, state.currentPlayerId, special
    ? { action: contract, contractMode: { kind: "suit", suit: "hearts" } }
    : { action: "bid", value: 100, trump: "hearts" });
  if (contract === "coinched" || contract === "surcoinched") state = makeBid(state, state.currentPlayerId, { action: "coinche" });
  if (contract === "surcoinched") state = makeBid(state, state.currentPlayerId, { action: "surcoinche" });
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  const random = createSeededRandom(seed + 50000);
  for (let i = 0; i < turns && state.phase === "playing"; i++) {
    const legal = playableCardsForCurrentPlayer(state);
    state = playCard(state, state.currentPlayerId, legal[Math.floor(random() * legal.length)]);
  }
  return state;
}
