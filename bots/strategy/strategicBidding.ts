import { chooseExperimentalDefenseBid } from "./openingLeadDefenseBid";
import { playerTeam } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { GameState } from "@/engine/types";

export function chooseStrategicBid(state: GameState) {
  const prior = chooseExperimentalDefenseBid(state);
  const { base, proof } = prior;
  const contract = base.currentContract;
  const suit = base.suitTrace;
  const rules = resolveGameRules(state.settings);
  if (prior.bid.action === "coinche" && base.finalAction.action === "pass") {
    return { ...prior, reason: "opening-control" as const };
  }
  if (prior.bid.action === "pass" && proof && rules.contractSuccess.mustBeatDefense
    && proof.securedDefensivePoints >= proof.maxTakerPoints) {
    return { ...prior, bid: { action: "coinche" } as const, reason: "opening-majority" as const };
  }
  // An exploratory 80 and the partner's jump may still describe one
  // combined fit. The opener's own ceiling is the independent evidence.
  if (contract?.kind === "points" && contract.teamId === playerTeam(state.currentPlayerId)
    && contract.playerId !== state.currentPlayerId && contract.value >= 100
    && prior.bid.action === "bid" && suit?.communicationIntent === "rebid-after-support"
    && suit.ownPreviousMessage?.value === 80 && suit.trumpFoundation === "one-major"
    && suit.dependency !== "autonomous" && prior.bid.value > (suit.intrinsicCeiling ?? 0)) {
    return { ...prior, bid: { action: "pass" } as const, reason: "avoid-repeating-probe" as const };
  }
  return { ...prior, reason: "v4.1" as const };
}
