import { describe, expect, it } from "vitest";
import { chooseBotCard, OFFICIAL_V4_CARD_MODE } from "@/bots/simpleBot";
import { chooseV4CardMode } from "@/bots/strategy/advancedRulesCard";
import { cardId } from "@/engine/cards";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";

function replay(seed: number, turns: number) {
  let state = createInitialGame(createSeededRandom(seed));
  state = makeBid(state, state.currentPlayerId, { action: "bid", value: 100, trump: "hearts" });
  while (state.phase === "bidding") state = makeBid(state, state.currentPlayerId, { action: "pass" });
  const random = createSeededRandom(seed + 50000);
  for (let i = 0; i < turns; i++) {
    const legal = playableCardsForCurrentPlayer(state);
    state = playCard(state, state.currentPlayerId, legal[Math.floor(random() * legal.length)]);
  }
  return state;
}

describe("Phase 3 public tactical replays", () => {
  it.each([
    ["feed a partner's certain trick", 31971001, 19, "10-clubs", "10-clubs", "10-clubs"],
    ["avoid giving a ten to an opponent's certain trick", 31971006, 7, "10-spades", "8-spades", "8-spades"],
    ["overtrump with the cheapest winner", 31971007, 15, "A-hearts", "A-hearts", "A-hearts"],
    ["track an expensive compulsory cut for later review", 31971008, 3, "10-hearts", "10-hearts", "10-hearts"],
    ["use a public void of the defender's partner", 31971008, 16, "A-diamonds", "A-diamonds", "A-diamonds"],
    ["track competing leads with three cards left", 31971010, 20, "10-clubs", "J-spades", "J-spades"],
    ["track a two-card all-trump-in-hand ending", 31971001, 24, "A-hearts", "A-hearts", "A-hearts"],
    ["expose the constrained policy's ace loss on an opponent's certain trick", 31971049, 11, "7-diamonds", "A-diamonds", "A-diamonds"],
  ] as const)("%s", (_label, seed, turn, a, c, d) => {
    const state = replay(seed, turn);
    const cards = (["v4", "constrained", "constrained-with-purge"] as const)
      .map(mode => chooseV4CardMode(state, mode));
    expect(cards.map(cardId)).toEqual([a, c, d]);
    for (const card of cards) expect(playableCardsForCurrentPlayer(state)).toContainEqual(card);
    expect(OFFICIAL_V4_CARD_MODE).toBe("v4");
    expect(chooseBotCard(state)).toEqual(cards[0]);
  });
});
