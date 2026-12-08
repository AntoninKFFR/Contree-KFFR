import { chooseAdvancedRulesCard } from "@/bots/strategy/advancedRulesCard";
import { chooseAdvancedRulesBidWithTrace } from "@/bots/strategy/advancedRulesBidding";
import { chooseExperimentalDefenseBid } from "@/bots/strategy/openingLeadDefenseBid";
import { canCoinche } from "@/engine/bidding";
import { createInitialGame, makeBid, playCard } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { GameState } from "@/engine/types";
import { defensiveAuction, seededBidHand } from "@/tests/helpers/biddingPlaytest";

const seedBase = 52600001;
const deals = 10_000;
const offers: Record<string, number> = {};
const challenges: Record<string, number> = {};
const finalContracts: Record<string, number> = {};
const support: Record<string, number> = {};
let classicEligible = 0;
let classicWithBothMajors = 0;
let classicMeetsEstimate = 0;
let overbidEligible = 0;
let overbidQualifies = 0;
let naturalCoinches = 0;
let naturalSurcoinches = 0;
let experimentalChanges = 0;
let passesOut = 0;
for (let seed = seedBase; seed < seedBase + deals; seed++) {
  let state = createInitialGame(createSeededRandom(seed));
  const rules = resolveGameRules(state.settings);
  while (state.phase === "bidding") {
    const { bid, trace } = chooseAdvancedRulesBidWithTrace(state);
    const contract = trace.currentContract;
    const assessment = trace.defensiveAssessment;
    if (contract && canCoinche(state.currentPlayerId, contract, rules.bidding)) {
      const key = contract.kind && contract.kind !== "points" ? contract.kind : String(contract.value);
      challenges[key] = (challenges[key] ?? 0) + 1;
      if (assessment && contract.value >= 120) {
        classicEligible++;
        if (assessment.trumpControl === "both") {
          classicWithBothMajors++;
          if (assessment.estimatedTricks >= 4.5) classicMeetsEstimate++;
        }
      }
      if (assessment && contract.value >= 140) {
        overbidEligible++;
        if (assessment.overbidQualifies) overbidQualifies++;
      }
      if (state.currentPlayerId === state.startingPlayerId && bid.action === "pass"
        && chooseExperimentalDefenseBid(state).bid.action === "coinche") experimentalChanges++;
    }
    if (bid.action === "coinche") naturalCoinches++;
    if (bid.action === "surcoinche") naturalSurcoinches++;
    if (bid.action === "bid") offers[bid.value] = (offers[bid.value] ?? 0) + 1;
    if (trace.reasonCode === "partner-fit" || trace.reasonCode === "strong-partner-fit" || trace.reasonCode === "rebid-after-support") {
      const key = trace.reasonCode;
      support[key] = (support[key] ?? 0) + 1;
    }
    state = makeBid(state, state.currentPlayerId, bid);
  }
  if (state.contract) {
    const key = state.contract.kind && state.contract.kind !== "points" ? state.contract.kind : String(state.contract.value);
    finalContracts[key] = (finalContracts[key] ?? 0) + 1;
  } else passesOut++;
}

const targetSeeds = [52700001, 52700002, 52700003, 52700004];
const target = [
  ["master-run", "JH 9H AH 10H AC 7C 7D 8S", 120, true],
  ["possible-belote", "JH 9H AH 10H 7C 8C 7D 8S", 120, true],
  ["no-opening-lead", "JH 9H AH 10H AC 7C 7D 8S", 120, false],
  ["existing-overbid", "JH 9H AH 10H 7C 8C 7D 8S", 160, true],
] as const;
function score(state: GameState, bid: ReturnType<typeof chooseExperimentalDefenseBid>["bid"]) {
  const actingTeam = state.currentPlayerId % 2 as 0 | 1;
  state = makeBid(state, state.currentPlayerId, bid);
  while (state.phase === "bidding") {
    state = makeBid(state, state.currentPlayerId, chooseAdvancedRulesBidWithTrace(state).bid);
  }
  while (state.phase === "playing") state = playCard(state, state.currentPlayerId, chooseAdvancedRulesCard(state));
  const result = state.result;
  if (result?.kind !== "played") return null;
  return { success: result.contractSucceeded, takerPoints: result.takerPoints,
    coinches: state.bids.filter(item => item.action === "coinche").length,
    surcoinches: state.bids.filter(item => item.action === "surcoinche").length,
    value: result.contract.value, status: result.contract.status, taker: result.contract.teamId,
    differential: result.roundScore[actingTeam] - result.roundScore[actingTeam === 0 ? 1 : 0] };
}
function compare(label: string, seed: number, state: GameState) {
  const old = chooseAdvancedRulesBidWithTrace(state);
  const experiment = chooseExperimentalDefenseBid(state);
  return { label, seed, playerId: state.currentPlayerId, cards: state.hands[state.currentPlayerId],
    bids: state.bids, old: old.bid, candidate: experiment.bid, reason: old.trace.reasonCode,
    assessment: old.trace.defensiveAssessment, proof: experiment.proof,
    baselineRound: score(state, old.bid), candidateRound: score(state, experiment.bid) };
}
const targeted = target.flatMap(([label, cards, value, onLead]) => targetSeeds.map(seed =>
  compare(label, seed, defensiveAuction(seed, cards, value, onLead))));
for (const seed of targetSeeds) {
  let supported = seededBidHand(seed, 0, "9H AH 7H 10S 10D KD 7D 8C");
  supported = makeBid(supported, 0, { action: "bid", value: 80, trump: "hearts" });
  supported = makeBid(supported, 1, { action: "pass" });
  supported = makeBid(supported, 2, { action: "bid", value: 90, trump: "hearts" });
  supported = makeBid(supported, 3, { action: "pass" });
  targeted.push(compare("partner-confirmed", seed, supported));
  let redouble = seededBidHand(seed, 2, "JH 9H AH 10H KH AC AD AS");
  redouble = makeBid(redouble, 0, { action: "bid", value: 120, trump: "hearts" });
  redouble = makeBid(redouble, 1, { action: "coinche" });
  targeted.push(compare("existing-redouble", seed, redouble));
}
console.log(JSON.stringify({ seedBase, deals, passesOut, offers, challenges, finalContracts, support,
  classicEligible, classicWithBothMajors, classicMeetsEstimate, overbidEligible, overbidQualifies,
  naturalCoinches, naturalSurcoinches, experimentalChanges, targeted }, null, 2));
