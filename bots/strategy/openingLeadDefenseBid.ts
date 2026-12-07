import { chooseAdvancedRulesBidWithTrace, type AdvancedRulesBidTrace, type AdvancedBotBid } from "./advancedRulesBidding";
import { canCoinche } from "@/engine/bidding";
import { cardId, createDeck } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { cardPoints, cardStrength } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { GameState } from "@/engine/types";

type LeadDefense = { maxTakerPoints: number; securedDefensivePoints: number; drawsAllTrumps: boolean };

/** A sufficient condition conditional on cashing the masters from the opening lead. */
export function assessOpeningLeadDefense(state: GameState, trace: AdvancedRulesBidTrace): LeadDefense | null {
  const contract = trace.currentContract;
  const mode = contract && resolveContractMode(contract);
  const assessment = trace.defensiveAssessment;
  const rules = resolveGameRules(state.settings);
  if (!contract || contract.kind && contract.kind !== "points" || mode?.kind !== "suit" || !assessment
    || state.currentPlayerId !== state.startingPlayerId || !canCoinche(state.currentPlayerId, contract, rules.bidding)
    || !rules.cardPlay.mustFollowSuit || !rules.contractSuccess.mustReachBid
    || (rules.announcements.enabled && rules.contractSuccess.announcementsCount)) return null;

  const deck = createDeck();
  const hand = new Set(state.hands[state.currentPlayerId].map(cardId));
  const trumps = deck.filter(card => card.suit === mode.suit);
  const masters = trumps.sort((a, b) => cardStrength(b, mode) - cardStrength(a, mode))
    .slice(0, assessment.declaredTrump.topSequenceLength);
  if (!masters.length) return null;
  const drawsAllTrumps = masters.length >= trumps.length - assessment.declaredTrump.count;
  const points = (cards: typeof deck) => cards.reduce((sum, card) => sum + cardPoints(card, mode), 0);
  let securedDefensivePoints = points(drawsAllTrumps ? trumps : masters);
  if (drawsAllTrumps) {
    for (const suit of ["clubs", "diamonds", "hearts", "spades"] as const) {
      if (suit === mode.suit) continue;
      const run = deck.filter(card => card.suit === suit).sort((a, b) => cardStrength(b, mode) - cardStrength(a, mode));
      for (const card of run) {
        if (!hand.has(cardId(card))) break;
        securedDefensivePoints += cardPoints(card, mode);
      }
    }
  }
  const possibleBelote = rules.belote.enabled && rules.belote.countsForContractSuccess
    && !hand.has(cardId({ suit: mode.suit, rank: "K" })) && !hand.has(cardId({ suit: mode.suit, rank: "Q" }))
    ? rules.belote.points : 0;
  return { securedDefensivePoints, drawsAllTrumps,
    maxTakerPoints: points(deck) + rules.trickScoring.lastTrickBonus + possibleBelote - securedDefensivePoints };
}

export function chooseExperimentalDefenseBid(state: GameState): {
  bid: AdvancedBotBid; base: AdvancedRulesBidTrace; proof: LeadDefense | null;
} {
  const { bid, trace } = chooseAdvancedRulesBidWithTrace(state);
  // Preserve the alternative contract V4.1 would take when available.
  const proof = bid.action === "pass" ? assessOpeningLeadDefense(state, trace) : null;
  return { bid: proof && proof.maxTakerPoints < trace.currentContract!.value ? { action: "coinche" } : bid,
    base: trace, proof };
}
