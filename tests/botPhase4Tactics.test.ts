import { describe, expect, it } from "vitest";
import { botReviewScenarioToGameState, captureBotReviewScenario, serializeBotReviewScenario } from "@/bots/botReview";
import { chooseExperimentalCard, chooseTacticalCard, chooseV4CardMode } from "@/bots/strategy/advancedRulesCard";
import { prepareConstrainedDeal } from "@/bots/strategy/constrainedDeal";
import { chooseTacticalScore } from "@/bots/strategy/monteCarloCardStrategy";
import { tacticalCardPreference } from "@/bots/strategy/tacticalCardPreference";
import { playersRequiredForTrick } from "@/engine/activePlayers";
import { cardId } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { cardPoints } from "@/engine/rules";
import { decisionRegret, oracleCardValues } from "@/simulation/offlineOracle";
import { replayTacticalPosition } from "./helpers/tacticalReplay";

describe("Phase 4 experimental tactical policy", () => {
  it.each([
    [31971049, 11, "7-diamonds", "A-diamonds", "7-diamonds", "save-points", 1.25, 11],
    [31971008, 3, "10-hearts", "10-hearts", "8-hearts", "cheap-cut", 3.75, 10],
  ] as const)("replays seed %i at turn %i with public Bot Review", (seed, turn, a, d, e, reason, gap, savedPoints) => {
    const state = replayTacticalPosition(seed, turn);
    const previous = chooseExperimentalCard(state, true, true, true);
    const next = chooseTacticalCard(state, true);
    expect([chooseV4CardMode(state, "v4"), chooseV4CardMode(state, "constrained"), previous.card, next.card]
      .map(cardId)).toEqual([a, d, d, e]);
    expect(next.tactic?.reason).toBe(reason);
    expect(next.monteCarlo).toMatchObject({ validWorlds: 40, selection: { reason: "tactical-near-tie", gap } });
    expect(next.monteCarlo?.scores?.map(score => cardId(score.card))).toEqual(expect.arrayContaining([d, e]));

    const lastTrick = (card: typeof next.card) => playCard(state, state.currentPlayerId, card).completedTricks.at(-1)!;
    expect(lastTrick(next.card).winnerId).toBe(lastTrick(previous.card).winnerId);
    expect(cardPoints(previous.card, resolveContractMode(state)!) - cardPoints(next.card, resolveContractMode(state)!))
      .toBe(savedPoints);

    const scenario = captureBotReviewScenario(state, { decisionNumber: turn, elapsedMs: 0,
      chosenCard: next.card, monteCarlo: next.monteCarlo, botProfile: "advanced_rules_v4_tactical" });
    const saved = JSON.parse(serializeBotReviewScenario(scenario)) as typeof scenario;
    expect(saved).not.toHaveProperty("hands");
    const publicState = botReviewScenarioToGameState(saved);
    expect(chooseTacticalCard(publicState, true)).toEqual(next);
    const deals = prepareConstrainedDeal(publicState);
    const first = deals.sample(createSeededRandom(4421))!;
    const second = deals.sample(createSeededRandom(4422))!;
    expect(first.hands).not.toEqual(second.hands);
    for (const world of [first, second]) expect(chooseTacticalCard({ ...publicState, hands: world.hands }, true)).toEqual(next);
  });

  it.each([
    ["classic", 31971000, 6, 2, "provisional-partner", "9-clubs", "9-clubs"],
    ["classic", 31971019, 22, 2, "take-control", "10-hearts", "7-spades"],
    ["classic", 31971001, 22, 2, "secure-partner", "A-diamonds", "A-diamonds"],
    ["classic", 31971001, 19, 3, "secure-partner", "10-clubs", "10-clubs"],
    ["generale", 31971001, 13, 1, "provisional-partner", "9-clubs", "9-clubs"],
    ["generale", 31971002, 13, 1, "secure-partner", "10-diamonds", "10-diamonds"],
    ["generale", 31971000, 17, 2, "secure-partner", "A-spades", "A-spades"],
  ] as const)("%s seed %i turn %i distinguishes secure and provisional partners", (contract, seed, turn, alreadyPlayed, reason, key, chosenKey) => {
    const state = replayTacticalPosition(seed, turn, contract);
    expect(playersRequiredForTrick(state)).toBe(contract === "generale" ? 3 : 4);
    expect(state.currentTrick.cards).toHaveLength(alreadyPlayed);
    const tactic = tacticalCardPreference(state)!;
    expect([tactic.reason, cardId(tactic.card)]).toEqual([reason, key]);
    const chosen = chooseTacticalCard(state).card;
    expect(cardId(chosen)).toBe(chosenKey);
    expect(playableCardsForCurrentPlayer(state)).toContainEqual(chosen);
  });

  it.each([
    [31971006, 7, "8-spades"],
    [31971007, 15, "A-hearts"],
    [31971001, 19, "10-clubs"],
  ] as const)("keeps a phase 3 improvement at seed %i turn %i", (seed, turn, key) => {
    expect(cardId(chooseTacticalCard(replayTacticalPosition(seed, turn)).card)).toBe(key);
  });

  it("uses a tactical fallback with very few worlds and preserves a materially better sacrifice", () => {
    const candidates = [{ rank: "7", suit: "diamonds" }, { rank: "A", suit: "diamonds" }] as const;
    const preferred = { card: candidates[0], reason: "save-points" } as const;
    expect(chooseTacticalScore([...candidates], [[0, 0], [100, 100]], 1, preferred, 2, 40).reason).toBe("few-worlds");
    expect(chooseTacticalScore([...candidates], [[0, 0, 0, 0], [50, 50, 50, 50]], 1, preferred, 4, 4))
      .toMatchObject({ reason: "simulated-best", gap: 50, tolerance: 4 });
  });

  it.each([
    ["classic", 31971010, 20, 3, 430],
    ["classic", 31971001, 24, 2, 0],
    ["coinched", 31971010, 20, 3, 1040],
    ["surcoinched", 31971010, 24, 2, 0],
    ["capot", 31971020, 24, 2, 0],
    ["generale", 31971000, 17, 3, 0],
  ] as const)("%s seed %i turn %i can be evaluated against exact compatible endings", (contract, seed, turn, remaining, officialGap) => {
    const state = replayTacticalPosition(seed, turn, contract);
    const decision = chooseTacticalCard(state);
    const publicState = botReviewScenarioToGameState(captureBotReviewScenario(state, {
      decisionNumber: turn, elapsedMs: 0, chosenCard: decision.card, botProfile: "advanced_rules_v4_tactical",
    }));
    expect(publicState.hands[state.currentPlayerId]).toHaveLength(remaining);
    expect(publicState.contract?.status).toBe(contract === "coinched" || contract === "surcoinched" ? contract : "normal");
    const deals = prepareConstrainedDeal(publicState);
    const cards = ([ "v4", "constrained", "constrained-with-purge" ] as const)
      .map(mode => chooseV4CardMode(publicState, mode));
    cards.push(decision.card);
    const gaps = cards.map(() => 0);
    for (let i = 0; i < 3; i++) {
      const world = deals.sample(createSeededRandom(43901 + i))!;
      const solved = oracleCardValues({ ...publicState, ...world }, { nodeCap: 6_000 });
      expect(solved.exact).toBe(true);
      expect(solved.values).toHaveLength(playableCardsForCurrentPlayer(publicState).length);
      cards.forEach((card, j) => { gaps[j] += decisionRegret(solved, card); });
    }
    expect(gaps).toEqual([officialGap, 0, 0, 0]);
  });
});
