import { describe, expect, it } from "vitest";
import { botReviewScenarioToGameState, captureBotReviewScenario } from "@/bots/botReview";
import { choosePartnerPlanCard, chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { planPartnerLead } from "@/bots/strategy/partnerLeadPlan";
import { chooseStrategicBid } from "@/bots/strategy/strategicBidding";
import { prepareConstrainedDeal } from "@/bots/strategy/constrainedDeal";
import { cardId, createDeck } from "@/engine/cards";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { STRATEGIC_BIDDING_EXPERIMENT, ADVANCED_RULES_TACTICAL } from "@/simulation/botRegistry";
import type { GameState } from "@/engine/types";
import { createTestRuleset } from "./helpers/rulesets";
import { defensiveAuction, parseBidHand, seededBidHand } from "./helpers/biddingPlaytest";

function play(state: GameState, cards: string) {
  for (const card of parseBidHand(cards)) state = playCard(state, state.currentPlayerId, card);
  return state;
}

function handoffDeal() {
  const opening = createInitialGame(() => 0.1);
  const own = parseBidHand("JH 9H AH AC 7C 7D 8D 7S");
  const partner = parseBidHand("10H KH QH 8H AD KD AS KS");
  const opponent = parseBidHand("7H KC QC JC 8C QD QS 9S");
  const seen = new Set([...own, ...partner, ...opponent].map(cardId));
  const other = createDeck().filter(card => !seen.has(cardId(card)));
  let state = makeBid({ ...opening, hands: { 0: own, 1: other, 2: partner, 3: opponent } },
    0, { action: "bid", value: 100, trump: "hearts" });
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  return play(state, "AC 10C KD 8C JH JD 8H 7H 9H 9D QH 9S");
}

describe("Phase 6 strategic experiments", () => {
  it("limits the second announcement of a dependent probe after a partner jump", () => {
    const replay = (value: 90 | 110) => {
      let state = seededBidHand(52700001, 0, "9H AH 7H 10S 10D KD 7D 8C");
      state = makeBid(state, 0, { action: "bid", value: 80, trump: "hearts" });
      state = makeBid(state, 1, { action: "pass" });
      state = makeBid(state, 2, { action: "bid", value, trump: "hearts" });
      return makeBid(state, 3, { action: "pass" });
    };
    expect(chooseStrategicBid(replay(90)).bid).toEqual({ action: "bid", value: 100, trump: "hearts" });
    const experiment = chooseStrategicBid(replay(110));
    expect(experiment).toMatchObject({ bid: { action: "pass" }, reason: "avoid-repeating-probe",
      base: { finalAction: { action: "bid", value: 120, trump: "hearts" }, intrinsicCeiling: 100 } });
    expect(STRATEGIC_BIDDING_EXPERIMENT.card).toBe(ADVANCED_RULES_TACTICAL.card);
  });

  it.each([80, 90, 100, 110, 120, 130] as const)("forces a real defensive route or preserves a competing bid against %i", (value) => {
    const state = defensiveAuction(52700001, "JH 9H AH 10H AC 7C 7D 8S", value);
    const result = chooseStrategicBid(state);
    if (value <= 100) {
      expect(result.bid.action).toBe("bid");
      expect(result.bid).toEqual(result.base.finalAction);
    } else {
      expect(result).toMatchObject({ bid: { action: "coinche" }, proof: { maxTakerPoints: 109 } });
    }
    expect(() => makeBid(state, state.currentPlayerId, result.bid)).not.toThrow();
  });

  it("recognizes a forced defensive majority at the last legal bid of 80", () => {
    const state = defensiveAuction(52700001, "JH 9H AH 10H AC 10C AD 7S", 80);
    const ruleset = createTestRuleset({ bidding: { maxBid: 80 } });
    const tailored = { ...state, settings: { ...state.settings, ruleset } };
    expect(chooseStrategicBid(tailored)).toMatchObject({ bid: { action: "coinche" },
      base: { finalAction: { action: "pass" } }, reason: "opening-majority",
      proof: { securedDefensivePoints: 94, maxTakerPoints: 88 } });
    const noMajority = createTestRuleset({ bidding: { maxBid: 80 }, contractSuccess: { mustBeatDefense: false } });
    expect(chooseStrategicBid({ ...state, settings: { ...state.settings, ruleset: noMajority } }).bid).toEqual({ action: "pass" });
  });

  it("draws the last opposing trumps, hands the lead over to the partner's last trump, then cashes an ace", () => {
    const before = handoffDeal();
    const after = play(before, "AH 10D KH QS");
    const e = chooseTacticalCard(after);
    const g = choosePartnerPlanCard(after, false, true);
    expect([cardId(e.card), cardId(g.card)]).toEqual(["7-spades", "7-clubs"]);
    expect(g.plan).toMatchObject({ reason: "partner-ruff", evidence: "certain" });

    const taken = play(after, "7C 9C 10H QC");
    expect(taken.completedTricks.at(-1)?.winnerId).toBe(2);
    const cashed = play(taken, "AD QD 7D 10S");
    expect(cashed.completedTricks.at(-1)?.winnerId).toBe(2);
    expect(cashed.completedTricks.slice(-2).reduce((sum, trick) => sum + trick.points, 0)).toBe(37);

    const review = captureBotReviewScenario(after, { chosenCard: g.card, decisionNumber: 16, elapsedMs: 0 });
    const view = botReviewScenarioToGameState(review);
    const world = prepareConstrainedDeal(view).sample(createSeededRandom(17))!;
    expect(choosePartnerPlanCard(view, false, true)).toEqual(g);
    expect(choosePartnerPlanCard({ ...view, ...world }, false, true)).toEqual(g);
  });

  it("uses planned continuations without increasing the number of worlds", () => {
    const state = handoffDeal();
    const g = choosePartnerPlanCard(state, false, true);
    const h = choosePartnerPlanCard(state, true, true);
    expect(h.monteCarlo?.targetWorlds).toBe(g.monteCarlo?.targetWorlds);
    expect(h.monteCarlo?.validWorlds).toBe(g.monteCarlo?.validWorlds);
    expect(h.monteCarlo?.plannedRolloutLeads).toBeGreaterThan(0);
    expect(h.monteCarlo?.scores).not.toEqual(g.monteCarlo?.scores);
    expect(g.monteCarlo?.plannedRolloutLeads).toBeUndefined();
  });

  it("treats a bid backed by an actual lead as a probabilistic suit return", () => {
    const seed = 62630016;
    let state = createInitialGame(createSeededRandom(seed));
    state = makeBid(state, state.currentPlayerId, { action: "bid", value: 80, trump: "clubs" });
    state = makeBid(state, state.currentPlayerId, { action: "bid", value: 100, trump: "hearts" });
    while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
    const random = createSeededRandom(seed + 50500);
    for (let turn = 0; turn < 8; turn++) {
      const legal = playableCardsForCurrentPlayer(state);
      state = playCard(state, state.currentPlayerId, legal[Math.floor(random() * legal.length)]);
    }
    expect(planPartnerLead(state)).toMatchObject({ reason: "partner-suit-return", evidence: "probable" });
    const g = choosePartnerPlanCard(state, false, true);
    expect([cardId(chooseTacticalCard(state).card), cardId(g.card)]).toEqual(["A-diamonds", "9-clubs"]);
    expect(g.monteCarlo?.selection?.reason).toBe("tactical-near-tie");
    expect(planPartnerLead({ ...state, bids: [] })).toBeUndefined();
  });
});
