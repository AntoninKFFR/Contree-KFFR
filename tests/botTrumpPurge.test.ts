import { describe, expect, it, vi } from "vitest";
import { botReviewScenarioToGameState, captureBotReviewScenario, serializeBotReviewScenario } from "@/bots/botReview";
import { getBotProfile } from "@/bots/profiles";
import { chooseAdvancedRulesCard, chooseAdvancedRulesTrumpCandidate, chooseExperimentalCard, chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { chooseProfileCardToPlay } from "@/bots/strategy/cardStrategy";
import { assessControlledTrumpLead } from "@/bots/strategy/controlledTrumpLead";
import { cardId, createDeck } from "@/engine/cards";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { playerTeam } from "@/engine/rules";
import type { Card, GameState, PlayerId } from "@/engine/types";
import type { RoomPlayerRow } from "@/lib/roomTypes";
import { applySingleBotTurn } from "@/lib/server/multiplayerGame";
import { advanceSoloState } from "@/lib/server/soloGame";
import {
  ADVANCED_RULES_TRUMP_CANDIDATE, ADVANCED_RULES_V4_STRATEGY, chooseStrategyBid, chooseStrategyCardWithTrace,
} from "@/simulation/botRegistry";
import { relaxedFollowSuitVariant } from "@/tests/helpers/rulesets";

vi.mock("server-only", () => ({}));

function openAuction(seed: number) {
  let state = createInitialGame(createSeededRandom(seed));
  const taker = ((state.currentPlayerId + (seed % 2 === 0 ? 2 : 0)) % 4) as PlayerId;
  while (state.currentPlayerId !== taker) state = makeBid(state, state.currentPlayerId, { action: "pass" });
  return makeBid(state, taker, { action: "bid", value: 100, trump: "hearts" });
}

function playAuction(state: GameState) {
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  return state;
}

function replay(seed: number, completed: number, policy: "random" | "heuristic") {
  const rng = createSeededRandom(seed + 50000);
  let state = playAuction(openAuction(seed));
  while (state.phase === "playing" && state.completedTricks.length < completed) {
    const cards = playableCardsForCurrentPlayer(state);
    const card = policy === "random" ? cards[Math.floor(rng() * cards.length)] : chooseProfileCardToPlay(state, getBotProfile("main"));
    state = playCard(state, state.currentPlayerId, card);
  }
  expect(state.completedTricks).toHaveLength(completed);
  return state;
}

describe("controlled trump leads, experimental V4.1 card play", () => {
  it("draws with a taker holding J, 9, A, a small trump and outside aces", () => {
    const open = openAuction(23);
    const ownHand: Card[] = [
      { suit: "hearts", rank: "J" }, { suit: "hearts", rank: "9" }, { suit: "hearts", rank: "A" },
      { suit: "hearts", rank: "7" }, { suit: "clubs", rank: "A" }, { suit: "spades", rank: "A" },
      { suit: "clubs", rank: "10" }, { suit: "diamonds", rank: "8" },
    ];
    const deck = createDeck().filter(card => !ownHand.some(own => cardId(card) === cardId(own)));
    const hands = { ...open.hands, 0: ownHand, 1: deck.slice(0, 8), 2: deck.slice(8, 16), 3: deck.slice(16) };
    const state = playAuction({ ...open, hands });
    expect(state.currentPlayerId).toBe(state.contract?.playerId);
    expect(chooseAdvancedRulesTrumpCandidate(state)).toMatchObject({
      card: { suit: "hearts", rank: "J" },
      trumpLead: { reason: "protect-side-masters", ownTrumps: 4, outsideTrumps: 4, consecutiveMasterTrumps: 3 },
    });
  });

  it.each([
    { seed: 275, completed: 3, policy: "heuristic", old: "9-clubs", next: "J-hearts", near: "taker regains the lead" },
    { seed: 735, completed: 5, policy: "heuristic", old: "10-diamonds", next: "J-hearts", near: "taker keeps control late" },
    { seed: 102, completed: 4, policy: "heuristic", old: "8-clubs", next: "J-hearts", near: "partner regains the lead" },
    { seed: 4, completed: 0, policy: "random", old: "A-diamonds", next: "J-hearts", near: "partner can start the purge" },
    { seed: 878, completed: 4, policy: "random", old: "10-spades", next: "K-hearts", near: "the last trump is demonstrably opposing" },
  ] as const)("changes the lead when $near (seed $seed)", ({ seed, completed, policy, old, next }) => {
    const state = replay(seed, completed, policy);
    const baseline = chooseAdvancedRulesCard(state);
    const candidate = chooseStrategyCardWithTrace(state, ADVANCED_RULES_TRUMP_CANDIDATE);
    expect(cardId(baseline)).toBe(old);
    expect(cardId(candidate.card)).toBe(next);
    expect(playableCardsForCurrentPlayer(state)).toContainEqual(candidate.card);
    expect(candidate.trumpLead?.reason).toBe(seed === 878 ? "draw-last-opposing-trump" : "protect-side-masters");

    const report = captureBotReviewScenario(state, {
      botProfile: ADVANCED_RULES_TRUMP_CANDIDATE.id, chosenCard: candidate.card,
      trumpLead: candidate.trumpLead, decisionNumber: 1, elapsedMs: 0,
    });
    const saved = JSON.parse(serializeBotReviewScenario(report)) as typeof report;
    expect(saved).not.toHaveProperty("hands");
    const reconstructed = botReviewScenarioToGameState(saved);
    expect(chooseAdvancedRulesTrumpCandidate(reconstructed)).toEqual(candidate);
    expect(chooseAdvancedRulesCard(reconstructed)).toEqual(baseline);
  });

  it.each([
    { seed: 51, completed: 3, policy: "random", reason: "no-opposing-trump", outside: 1, min: 0, max: 0 },
    { seed: 23, completed: 0, policy: "random", reason: "insufficient-control", outside: 6, min: 0, max: 6 },
    { seed: 7, completed: 6, policy: "random", reason: "keep-cut", outside: 1, min: 0, max: 1 },
    { seed: 1, completed: 1, policy: "random", reason: "defending", outside: 6, min: 0, max: 6 },
  ] as const)("leaves V4's side lead in place when $reason", ({ seed, completed, policy, reason, outside, min, max }) => {
    const state = replay(seed, completed, policy);
    const candidate = chooseAdvancedRulesTrumpCandidate(state);
    expect(candidate.card).toEqual(chooseAdvancedRulesCard(state));
    expect(candidate.card.suit).not.toBe("hearts");
    expect(candidate.trumpLead).toMatchObject({ reason, outsideTrumps: outside, opposingTrumpsMin: min, opposingTrumpsMax: max });
  });

  it("draws the known last opposing trump, retains the lead and then stops purging", () => {
    let state = replay(878, 4, "random");
    const attacker = state.currentPlayerId;
    const decision = chooseAdvancedRulesTrumpCandidate(state);
    state = playCard(state, attacker, decision.card);
    expect(assessControlledTrumpLead(state)).toBeNull();
    while (state.currentTrick.cards.length > 0) {
      state = playCard(state, state.currentPlayerId, playableCardsForCurrentPlayer(state)[0]);
    }
    expect(state.currentPlayerId).toBe(attacker);
    const trick = state.completedTricks.at(-1)!;
    expect(trick.cards.filter(played => played.card.suit === "hearts" && playerTeam(played.playerId) !== playerTeam(attacker))).toHaveLength(1);
    expect(assessControlledTrumpLead(state)).toMatchObject({ card: null, trace: { reason: "no-opposing-trump" } });
    expect(chooseAdvancedRulesTrumpCandidate(state).card.suit).not.toBe("hearts");
    expect(chooseExperimentalCard(state, true, true).card.suit).not.toBe("hearts");
  });

  it.each([
    { seed: 16, completed: 5, outsideTrumps: 0, cash: "A-spades" },
    { seed: 235, completed: 2, outsideTrumps: 2, cash: "A-clubs" },
  ])("plays a side master instead of drawing again after seed $seed", ({ seed, completed, outsideTrumps, cash }) => {
    const state = replay(seed, completed, "random");
    expect(chooseAdvancedRulesCard(state).suit).toBe("hearts");
    const decisions = [chooseExperimentalCard(state, true, false), chooseExperimentalCard(state, true, true),
      chooseTacticalCard(state)];
    for (const decision of decisions) {
      expect(decision.trumpLead).toMatchObject({ opposingTrumpsMax: 0, outsideTrumps });
      expect(cardId(decision.card)).toBe(cash);
      const played = playCard(state, state.currentPlayerId, decision.card).currentTrick.cards[0];
      expect(played.card.suit).not.toBe("hearts");
    }
  });

  it.each([
    [102, "heuristic", "8-clubs", "J-hearts"],
    [878, "random", "9-spades", "K-hearts"],
  ] as const)("isolates the effect of purge on constrained decisions for seed %s", (seed, policy, c, d) => {
    const state = replay(seed, 4, policy);
    expect(cardId(chooseExperimentalCard(state, false, true).card)).toBe(c);
    expect(cardId(chooseExperimentalCard(state, true, true).card)).toBe(d);
  });

  it("reproduces a master trump lead overruled by Monte Carlo V1", () => {
    const state = replay(302, 4, "random");
    const heuristic = chooseProfileCardToPlay(state, getBotProfile("main"));
    expect(cardId(heuristic)).toBe("J-hearts");
    expect(cardId(chooseAdvancedRulesCard(state))).toBe("10-diamonds");
  });

  it("leaves games with optional following suit to V4", () => {
    const state = replay(51, 3, "random");
    const variant = { ...state, settings: { ...state.settings, ruleset: relaxedFollowSuitVariant } };
    expect(assessControlledTrumpLead(variant)).toBeNull();
    expect(chooseAdvancedRulesTrumpCandidate(variant).card).toEqual(chooseAdvancedRulesCard(variant));
  });
});

describe("Solo and Multiplayer use the same official V4 decisions", () => {
  it.each([["bidding", 4], ["playing", 878]] as const)("matches in %s, including bot takeover", (phase, seed) => {
    const state = phase === "bidding" ? openAuction(seed) : replay(seed, 4, "random");
    expect(state.currentPlayerId).not.toBe(0);
    const seat = { seat_index: state.currentPlayerId } as RoomPlayerRow;
    const solo = advanceSoloState(state, { type: "advance-bot" });
    expect(applySingleBotTurn(state, [{ ...seat, kind: "bot" }])).toEqual(solo);
    expect(applySingleBotTurn(state, [{ ...seat, kind: "human", bot_takeover: true }])).toEqual(solo);
    if (phase === "bidding") {
      expect(chooseStrategyBid(state, ADVANCED_RULES_TRUMP_CANDIDATE)).toEqual(chooseStrategyBid(state, ADVANCED_RULES_V4_STRATEGY));
    }
  });
});
