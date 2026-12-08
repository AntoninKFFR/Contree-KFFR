import { createDeck, cardId } from "@/engine/cards";
import { createInitialGame, makeBid } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import type { BidValue, Card, GameState, PlayerId } from "@/engine/types";

const suits = { C: "clubs", D: "diamonds", H: "hearts", S: "spades" } as const;

export function parseBidHand(cards: string): Card[] {
  return cards.split(" ").map(key => ({
    suit: suits[key.at(-1) as keyof typeof suits],
    rank: key.slice(0, -1) as Card["rank"],
  }));
}

export function seededBidHand(seed: number, seat: PlayerId, cards: string): GameState {
  const state = createInitialGame(createSeededRandom(seed));
  const hand = parseBidHand(cards);
  const known = new Set(hand.map(cardId));
  const shuffled = Object.values(state.hands).flat().filter(card => !known.has(cardId(card)));
  if (hand.length !== 8 || shuffled.length !== createDeck().length - 8) throw new Error("Invalid fixture hand");
  const hands = { ...state.hands };
  let cursor = 0;
  for (const id of [0, 1, 2, 3] as const) {
    hands[id] = id === seat ? hand : shuffled.slice(cursor, cursor += 8);
  }
  return { ...state, startingPlayerId: 0, currentPlayerId: 0, currentTrick: { leaderId: 0, cards: [] }, hands };
}

export function defensiveAuction(seed: number, cards: string, value: BidValue, onLead = true): GameState {
  let state = seededBidHand(seed, onLead ? 0 : 1, cards);
  if (!onLead) return makeBid(state, 0, { action: "bid", value, trump: "hearts" });
  state = makeBid(state, 0, { action: "pass" });
  state = makeBid(state, 1, { action: "bid", value, trump: "hearts" });
  state = makeBid(state, 2, { action: "pass" });
  return makeBid(state, 3, { action: "pass" });
}
