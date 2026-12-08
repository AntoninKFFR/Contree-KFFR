import { describe, expect, it } from "vitest";
import { chooseAdvancedRulesBidWithTrace } from "@/bots/strategy/advancedRulesBidding";
import { chooseExperimentalDefenseBid } from "@/bots/strategy/openingLeadDefenseBid";
import { makeBid } from "@/engine/game";
import type { GameState } from "@/engine/types";
import { defensiveAuction, seededBidHand } from "./helpers/biddingPlaytest";
import { createTestRuleset } from "./helpers/rulesets";

const seed = 52700001;
const run = "JH 9H AH 10H AC 7C 7D 8S";
const masters = "JH 9H AH 10H KH AC AD AS";

function firstPartnerBid(state: GameState, value: 80 | 90 | 100 | 110, trump: "hearts" | "clubs") {
  state = makeBid(state, 0, { action: "pass" });
  state = makeBid(state, 1, { action: "pass" });
  state = makeBid(state, 2, { action: "bid", value, trump });
  return makeBid(state, 3, { action: "pass" });
}

function expectSharedDecision(state: GameState, action: ReturnType<typeof chooseExperimentalDefenseBid>["bid"]) {
  expect(chooseAdvancedRulesBidWithTrace(state).bid).toEqual(action);
  expect(chooseExperimentalDefenseBid(state).bid).toEqual(action);
  expect(() => makeBid(state, state.currentPlayerId, action)).not.toThrow();
}

describe("Phase 5 public auction cases", () => {
  it.each(["JH", "9H"])("passes a bare %s without another control", (major) => {
    expectSharedDecision(seededBidHand(seed, 0, `${major} 7C 8C QC 7D 8D 7S 8S`), { action: "pass" });
  });

  it.each(["JH", "9H"])("probes at 80 with %s and length", (major) => {
    expectSharedDecision(seededBidHand(seed, 0, `${major} AH 7H 10S 10D KD 7D 8C`),
      { action: "bid", value: 80, trump: "hearts" });
  });

  it("supports, rebids with confirmation, and passes above its ceiling", () => {
    const support = firstPartnerBid(seededBidHand(seed, 0, "JH KH 7H AC 8C 7D 8D 7S"), 80, "hearts");
    expectSharedDecision(support, { action: "bid", value: 100, trump: "hearts" });
    for (const [partnerValue, action] of [[90, { action: "bid", value: 100, trump: "hearts" }],
      [110, { action: "bid", value: 120, trump: "hearts" }], [130, { action: "pass" }]] as const) {
      let state = seededBidHand(seed, 0, "9H AH 7H 10S 10D KD 7D 8C");
      state = makeBid(state, 0, { action: "bid", value: 80, trump: "hearts" });
      state = makeBid(state, 1, { action: "pass" });
      state = makeBid(state, 2, { action: "bid", value: partnerValue, trump: "hearts" });
      state = makeBid(state, 3, { action: "pass" });
      expectSharedDecision(state, action);
    }
  });

  it("changes the partner's suit with an autonomous alternative", () => {
    const state = firstPartnerBid(seededBidHand(seed, 0, "JH 9H AH KH AD 7C 8C 7S"), 80, "clubs");
    expectSharedDecision(state, { action: "bid", value: 90, trump: "hearts" });
  });

  it("finds a certain line to set a 120 that V4.1 passes and ignores hidden hands", () => {
    const state = defensiveAuction(seed, run, 120);
    const old = chooseAdvancedRulesBidWithTrace(state);
    const candidate = chooseExperimentalDefenseBid(state);
    expect(old.bid).toEqual({ action: "pass" });
    expect(candidate).toMatchObject({ bid: { action: "coinche" },
      proof: { maxTakerPoints: 109, securedDefensivePoints: 73, drawsAllTrumps: true } });
    const permuted = { ...state, hands: { ...state.hands, 1: state.hands[2], 2: state.hands[3], 3: state.hands[1] } };
    expect(chooseExperimentalDefenseBid(permuted)).toEqual(candidate);
    expect(() => makeBid(state, state.currentPlayerId, candidate.bid)).not.toThrow();
  });

  it("preserves the known overbid Coinche and considers a possible Belote at the boundary", () => {
    const bare = "JH 9H AH 10H 7C 8C 7D 8S";
    expectSharedDecision(defensiveAuction(seed, bare, 160), { action: "coinche" });
    const risky = defensiveAuction(seed, bare, 120);
    expectSharedDecision(risky, { action: "pass" });
    expect(chooseExperimentalDefenseBid(risky).proof?.maxTakerPoints).toBe(120);
    expectSharedDecision(defensiveAuction(seed, run, 120, false), { action: "pass" });
  });

  it("requires compulsory following and excludes tables where announcements count", () => {
    const state = defensiveAuction(seed, run, 120);
    for (const ruleset of [createTestRuleset({ cardPlay: { mustFollowSuit: false } }),
      createTestRuleset({ announcements: { enabled: true }, contractSuccess: { announcementsCount: true } })]) {
      const altered = { ...state, settings: { ...state.settings, ruleset } };
      expect(chooseExperimentalDefenseBid(altered)).toMatchObject({ bid: { action: "pass" }, proof: null });
    }
  });

  it("retains a justified Surcoinche and the hand with eight masters for Capot", () => {
    let state = seededBidHand(seed, 2, masters);
    state = makeBid(state, 0, { action: "bid", value: 120, trump: "hearts" });
    state = makeBid(state, 1, { action: "coinche" });
    expectSharedDecision(state, { action: "surcoinche" });
    expectSharedDecision(seededBidHand(seed, 0, masters), { action: "capot", contractMode: { kind: "suit", suit: "hearts" } });
  });
});
