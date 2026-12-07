import { describe, expect, it } from "vitest";
import { botReviewScenarioToGameState, captureBotReviewScenario, serializeBotReviewScenario } from "@/bots/botReview";
import { getBotProfile } from "@/bots/profiles";
import { chooseExperimentalCard } from "@/bots/strategy/advancedRulesCard";
import { chooseProfileCardToPlay } from "@/bots/strategy/cardStrategy";
import { prepareConstrainedDeal } from "@/bots/strategy/constrainedDeal";
import { auditLegacyWorlds, chooseAdvancedMonteCarloCardToPlay, chooseMonteCarloCardToPlay,
  type ConstrainedMonteCarloTrace } from "@/bots/strategy/monteCarloCardStrategy";
import { createDeck, cardId } from "@/engine/cards";
import { legacyTrump } from "@/engine/contractMode";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import type { Card, ContractMode, GameState, PlayerId } from "@/engine/types";
import { publicAnnouncements } from "@/engine/views";
import {
  createTestRuleset, freeDiscardVariant, mustTrumpBehindPartnerVariant, mustUndertrumpVariant,
  noRaiseAtTrumpVariant, relaxedFollowSuitVariant, rulesetWithAnnouncements,
} from "@/tests/helpers/rulesets";

const hearts = { kind: "suit", suit: "hearts" } as const;
const c = (rank: Card["rank"], suit: Card["suit"]) => ({ rank, suit });
const seats = [0, 1, 2, 3] as const;

function round(seed: number, mode: ContractMode = hearts, ruleset?: GameState["settings"]["ruleset"], generale = false) {
  let state = createInitialGame(createSeededRandom(seed), { ruleset });
  state = makeBid(state, state.currentPlayerId, generale
    ? { action: "generale", contractMode: mode } : { action: "bid", value: 100, contractMode: mode });
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  return state;
}

function publicPosition(cards: Card[], ruleset?: GameState["settings"]["ruleset"], mode: ContractMode = hearts): GameState {
  const state = round(23, mode, ruleset);
  const currentPlayerId = cards.length as PlayerId;
  const hand = createDeck().filter(card => (mode.kind === "all-trump" ? card.suit !== "hearts" : card.suit === "spades")
    && !cards.some(seen => cardId(seen) === cardId(card))).slice(0, 8);
  return { ...state, trump: legacyTrump(mode), currentPlayerId, hands: { ...state.hands, [currentPlayerId]: hand },
    announcements: undefined, belote: undefined,
    currentTrick: { leaderId: 0 as const, cards: cards.map((card, i) => ({ playerId: i as PlayerId, card })) } };
}

function owners(state: GameState, card: Card) {
  return prepareConstrainedDeal(state).possibleOwners.get(cardId(card)) ?? [];
}

describe("certain facts from the rules actually in force", () => {
  it("uses a failure to raise to exclude higher trumps only when raising is mandatory", () => {
    const cards = [c("A", "hearts"), c("7", "hearts")];
    const state = publicPosition(cards);
    expect(owners(state, c("9", "hearts"))).not.toContain(1);
    expect(owners(state, c("8", "hearts"))).toContain(1);
    expect(owners(publicPosition(cards, noRaiseAtTrumpVariant), c("9", "hearts"))).toContain(1);
    expect(owners(publicPosition(cards, createTestRuleset({ bidding: { allowAllTrump: true } }),
      { kind: "all-trump" }), c("9", "hearts"))).not.toContain(1);
  });

  it("distinguishes a proven side void, compulsory cutting, and a free discard", () => {
    const cards = [c("A", "clubs"), c("7", "diamonds")];
    const classic = publicPosition(cards);
    expect(owners(classic, c("K", "clubs"))).not.toContain(1);
    expect(owners(classic, c("7", "hearts"))).not.toContain(1);
    const free = publicPosition(cards, freeDiscardVariant);
    expect(owners(free, c("K", "clubs"))).not.toContain(1);
    expect(owners(free, c("7", "hearts"))).toContain(1);
    const nt = publicPosition(cards, createTestRuleset({ bidding: { allowNoTrump: true } }), { kind: "no-trump" });
    expect(owners(nt, c("K", "clubs"))).not.toContain(1);
    expect(owners(nt, c("7", "hearts"))).toContain(1);
  });

  it("knows the difference between a discard behind partner and inability to overtrump", () => {
    const behindPartner = [c("A", "clubs"), c("7", "clubs"), c("7", "diamonds")];
    expect(owners(publicPosition(behindPartner), c("J", "hearts"))).toContain(2);
    expect(owners(publicPosition(behindPartner, mustTrumpBehindPartnerVariant), c("J", "hearts"))).not.toContain(2);

    const overtrump = [c("A", "clubs"), c("A", "hearts"), c("7", "diamonds")];
    const state = publicPosition(overtrump);
    expect(owners(state, c("J", "hearts"))).not.toContain(2);
    expect(owners(state, c("8", "hearts"))).toContain(2);
    expect(owners(publicPosition(overtrump, mustUndertrumpVariant), c("8", "hearts"))).not.toContain(2);
  });

  it("does not prune reversible rule branches if following is optional", () => {
    const state = publicPosition([c("A", "clubs"), c("7", "diamonds")], relaxedFollowSuitVariant);
    const deals = prepareConstrainedDeal(state);
    expect(owners(state, c("K", "clubs"))).toContain(1);
    const worlds = Array.from({ length: 24 }, (_, i) => deals.sample(createSeededRandom(100 + i))).filter(w => w !== null);
    expect(worlds.length).toBeGreaterThan(0);
    expect(worlds.some(w => w.hands[1].some(card => card.suit === "clubs")
      && w.hands[1].some(card => card.suit === "hearts"))).toBe(true);
    expect(worlds.every(w => w.hands[1].some(card => card.suit === "clubs")
      || w.hands[1].every(card => card.suit !== "hearts"))).toBe(true);
  });
});

describe("constrained worlds and explicit fallbacks", () => {
  it("keeps all 32 cards accounted for and uses identical worlds after a secret permutation", () => {
    const state = publicPosition([c("A", "clubs"), c("7", "diamonds")]);
    const deals = prepareConstrainedDeal(state);
    const first = deals.sample(createSeededRandom(156))!;
    const second = deals.sample(createSeededRandom(157))!;
    expect(first).not.toEqual(second);
    expect(first.hands[1].every(card => card.suit !== "hearts" && card.suit !== "clubs")).toBe(true);
    expect(seats.map(id => first.hands[id].length)).toEqual([7, 7, 8, 8]);
    const knownAndRemaining = [...Object.values(first.hands).flat(), ...state.currentTrick.cards.map(p => p.card)];
    expect(new Set(knownAndRemaining.map(cardId)).size).toBe(32);
    for (const purge of [false, true]) {
      const before = chooseExperimentalCard({ ...state, hands: first.hands }, purge, true);
      expect(before).toEqual(chooseExperimentalCard({ ...state, hands: second.hands }, purge, true));
      expect(before.monteCarlo?.validWorlds).toBeGreaterThan(0);
    }
    expect(prepareConstrainedDeal({ ...state, hands: second.hands }).sample(createSeededRandom(156))).toEqual(first);
    expect(auditLegacyWorlds(state, 16).invalid).toBeGreaterThan(0);
  });

  it("does not inspect the inactive partner's cards or their length behind the public contract", () => {
    let state = round(23, hearts, createTestRuleset({ bidding: { allowGenerale: true } }), true);
    state = playCard(state, state.currentPlayerId, playableCardsForCurrentPlayer(state)[0]);
    const inactive = ((state.contract!.playerId + 2) % 4) as PlayerId;
    const world = prepareConstrainedDeal({ ...state, hands: { ...state.hands, [inactive]: [] } }).sample(createSeededRandom(42));
    expect(world?.hands[inactive]).toHaveLength(8);
  });

  it("pins a publicly declared Belote and rejects worlds with the other honor elsewhere", () => {
    const state = publicPosition([c("K", "hearts")]);
    state.belote = { declaration: { playerId: 0, teamId: 0, firstRank: "K", completed: false }, pointsByTeam: { 0: 0, 1: 0 } };
    const deals = prepareConstrainedDeal(state);
    expect(owners(state, c("Q", "hearts"))).toEqual([0]);
    const world = deals.sample(createSeededRandom(1))!;
    expect(world.hands[0]).toContainEqual(c("Q", "hearts"));
    const other = world.hands[3][0];
    const hands = { ...world.hands,
      0: world.hands[0].map(card => cardId(card) === "Q-hearts" ? other : card),
      3: [c("Q", "hearts"), ...world.hands[3].slice(1)] };
    expect(deals.validate(hands)).toBeNull();
  });

  it("reconstructs public announcements, ignores masked details and round-trips Bot Review", () => {
    let fixture: GameState | undefined;
    for (let seed = 1; seed <= 80 && !fixture; seed++) {
      let state = round(seed, hearts, rulesetWithAnnouncements);
      while (state.phase === "playing" && state.completedTricks.length === 0) {
        state = playCard(state, state.currentPlayerId, playableCardsForCurrentPlayer(state)[0]);
      }
      if (state.announcements?.winningTeam !== null
        && new Set(state.announcements?.declarations.map(d => d.teamId)).size === 2) fixture = state;
    }
    expect(fixture).toBeDefined();
    const state = fixture!;
    const evidence = publicAnnouncements(state.announcements!);
    const deals = prepareConstrainedDeal(state);
    expect(deals.validate(state.hands)).not.toBeNull();
    const samples = Array.from({ length: 128 }, (_, i) => deals.sample(createSeededRandom(156 + i)));
    const valid = samples.filter(sample => sample !== null);
    expect(valid.length).toBeGreaterThan(0);
    for (const world of valid) expect(publicAnnouncements(world.announcements!)).toEqual(evidence);
    const changed = { ...state, announcements: { ...state.announcements!, declarations: state.announcements!.declarations
      .map(d => d.teamId === evidence.winningTeam ? d : { ...d, highestRank: "7" as const, suit: "diamonds" as const }) } };
    expect(prepareConstrainedDeal(changed).sample(createSeededRandom(156))).toEqual(samples[0]);
    const decision = chooseExperimentalCard(state, false, true);
    expect(chooseExperimentalCard(changed, false, true)).toEqual(decision);
    const report = captureBotReviewScenario(state, { decisionNumber: 1, elapsedMs: 0, chosenCard: decision.card,
      monteCarlo: decision.monteCarlo, botProfile: "advanced_rules_v4_constrained" });
    const saved = JSON.parse(serializeBotReviewScenario(report)) as typeof report;
    expect(saved).not.toHaveProperty("hands");
    expect(saved.announcements).toEqual(evidence);
    expect(chooseExperimentalCard(botReviewScenarioToGameState(saved), false, true)).toEqual(decision);
  });

  it("accepts deals behind genuine public histories across card-play settings", () => {
    const special = createTestRuleset({ bidding: { allowAllTrump: true, allowNoTrump: true },
      belote: { allowInAllTrump: true }, announcements: { enabled: true } });
    const cases = [
      { ruleset: undefined, mode: hearts },
      { ruleset: relaxedFollowSuitVariant, mode: hearts },
      { ruleset: mustUndertrumpVariant, mode: hearts },
      { ruleset: special, mode: { kind: "all-trump" } as const },
      { ruleset: special, mode: { kind: "no-trump" } as const },
    ];
    for (const [index, { mode, ruleset }] of cases.entries()) {
      const random = createSeededRandom(156 + index);
      let state = round(156 + index, mode, ruleset);
      for (let turn = 0; state.phase === "playing"; turn++) {
        if (turn % 3 === 0) {
          const prepared = prepareConstrainedDeal(state);
          expect(prepared.hasAssignments).toBe(true);
          // A real legal history cannot contradict the deal that produced it.
          // This assertion is confined to the test, not the sampler.
          expect(prepared.validate(state.hands)).not.toBeNull();
        }
        const legal = playableCardsForCurrentPlayer(state);
        state = playCard(state, state.currentPlayerId, legal[Math.floor(random() * legal.length)]);
      }
    }
  });

  it("returns the legal heuristic with a reason when the public evidence cannot be satisfied", () => {
    const state = publicPosition([], rulesetWithAnnouncements);
    const trace: ConstrainedMonteCarloTrace[] = [];
    const heuristic = chooseProfileCardToPlay(state, getBotProfile("main"));
    const options = { totalBudget: 6, constrained: (t: ConstrainedMonteCarloTrace) => trace.push(t) };
    const contradictory = { ...state, currentTrick: { ...state.currentTrick, cards: [
      { playerId: 1 as const, card: state.hands[0][0] },
    ] } };
    expect(chooseMonteCarloCardToPlay(contradictory, options)).toEqual(chooseProfileCardToPlay(contradictory, getBotProfile("main")));
    expect(trace[0]).toMatchObject({ attemptedWorlds: 0, validWorlds: 0, fallback: "no-feasible-assignment" });

    const missingWorld = { ...state, announcements: { declaredPlayerIds: [1 as const], winningTeam: null,
      pointsByTeam: { 0: 0, 1: 0 }, declarations: [{ playerId: 1 as const, teamId: 1 as const, type: "tierce" as const, value: 200 as const }] } };
    expect(chooseMonteCarloCardToPlay(missingWorld, options)).toEqual(heuristic);
    expect(trace[1]).toMatchObject({ validWorlds: 0, fallback: "no-valid-world-in-budget" });
    expect(trace[1].rejectedWorlds).toBe(trace[1].attemptedWorlds);
    expect(trace[1].attemptedWorlds).toBeLessThanOrEqual(12);
  });

  it("uses validated worlds and a bounded fallback in the advanced All Trump path", () => {
    const rules = createTestRuleset({ bidding: { allowAllTrump: true }, announcements: { enabled: true } });
    const state = publicPosition([c("A", "hearts"), c("7", "hearts")], rules, { kind: "all-trump" });
    const trace: ConstrainedMonteCarloTrace[] = [];
    const options = { totalBudget: 6, constrained: (t: ConstrainedMonteCarloTrace) => trace.push(t) };
    const card = chooseAdvancedMonteCarloCardToPlay(state, options);
    expect(playableCardsForCurrentPlayer(state)).toContainEqual(card);
    expect(trace[0].validWorlds).toBeGreaterThan(0);
    const impossible: GameState = { ...state, announcements: { declaredPlayerIds: [1], winningTeam: null,
      pointsByTeam: { 0: 0, 1: 0 }, declarations: [{ playerId: 1, teamId: 1, type: "tierce", value: 200 }] } };
    const fallback = chooseAdvancedMonteCarloCardToPlay(impossible, options);
    expect(playableCardsForCurrentPlayer(state)).toContainEqual(fallback);
    expect(trace[1]).toMatchObject({ validWorlds: 0, fallback: "no-valid-world-in-budget" });
    expect(trace[1].attemptedWorlds).toBeLessThanOrEqual(12);
  });
});
