import type { PartnerLeadPlan } from "./partnerLeadPlan";
import { nextActivePlayer } from "@/engine/activePlayers";
import { cardId, createDeck, sameCard } from "@/engine/cards";
import { isTrumpSuit, resolveContractMode } from "@/engine/contractMode";
import { playableCardsForCurrentPlayer } from "@/engine/game";
import { cardPoints, cardStrength, compareCards, getTrickWinner, playerTeam } from "@/engine/rules";
import type { Card, GameState, PlayerId } from "@/engine/types";
import { getMasterCardsStillOutBySuit, getPlayedCards, inferVoidSuitsByPlayer } from "./trickKnowledge";

export type TacticalPreference = {
  card: Card;
  reason: "save-points" | "cheap-cut" | "secure-partner" | "provisional-partner" | "take-control";
} | PartnerLeadPlan;

/** Conservative initiative and point preferences using only public plays and the acting hand. */
export function tacticalCardPreference(state: GameState): TacticalPreference | undefined {
  const mode = resolveContractMode(state);
  const trick = state.currentTrick;
  if (!mode || trick.cards.length === 0) return undefined;
  const actor = state.currentPlayerId;
  const team = playerTeam(actor);
  const legal = playableCardsForCurrentPlayer(state);
  if (legal.length < 2) return undefined;
  const led = trick.cards[0].card.suit;
  const winner = getTrickWinner(trick, mode);
  const winningCard = trick.cards.find(played => played.playerId === winner)!.card;
  const wins = (card: Card) => compareCards(card, winningCard, led, mode) > 0;
  const future: PlayerId[] = [];
  for (let id = nextActivePlayer(state, actor); id !== trick.leaderId && id !== actor; id = nextActivePlayer(state, id)) {
    future.push(id);
  }
  const voids = future.length ? inferVoidSuitsByPlayer(state) : undefined;
  const unknown = future.length ? (() => {
    const seen = new Set([...getPlayedCards(state), ...state.hands[actor]].map(cardId));
    return createDeck().filter(card => !seen.has(cardId(card)));
  })() : [];
  // Overestimates what a future opponent may hold or play. An excluded
  // possibility must come from the public history, never from a sampled hand.
  const secure = (card: Card, owner: PlayerId) => !future.some(id =>
    playerTeam(id) !== playerTeam(owner) && unknown.some(other =>
      compareCards(other, card, led, mode) > 0 && !voids![id].includes(other.suit),
    ),
  );
  const currentSecure = secure(winningCard, winner);
  const winning = legal.filter(wins);
  const losing = legal.filter(card => !wins(card));
  const masters = getMasterCardsStillOutBySuit(state);
  const isMaster = (card: Card) => masters[card.suit] !== null && sameCard(card, masters[card.suit]!);
  const spend = (card: Card) => cardPoints(card, mode) + (isMaster(card) ? 5 : 0)
    + (isTrumpSuit(card.suit, mode) ? 2 : 0);
  const cheapest = (cards: Card[]) => [...cards].sort((a, b) => spend(a) - spend(b))[0];
  const hasMeaningfulCost = (card: Card, alternatives: Card[]) => alternatives.some(other => spend(other) - spend(card) >= 5);

  if (mode.kind === "suit" && led !== mode.suit && playerTeam(winner) !== team) {
    const safeCuts = winning.filter(card => card.suit === mode.suit && secure(card, actor));
    if (safeCuts.length > 1) {
      const card = [...safeCuts].sort((a, b) => cardStrength(a, mode) - cardStrength(b, mode))[0];
      return { card, reason: "cheap-cut" };
    }
  }

  if (playerTeam(winner) === team && losing.length) {
    if (currentSecure) {
      const feed = (card: Card) => cardPoints(card, mode) - (isMaster(card) ? 4 : 0)
        - (isTrumpSuit(card.suit, mode) ? 12 : 0);
      const card = [...losing].sort((a, b) => feed(b) - feed(a) || spend(a) - spend(b))[0];
      if (feed(card) >= 4) return { card, reason: "secure-partner" };
    } else {
      const cover = winning.filter(card => secure(card, actor));
      const pot = trick.cards.reduce((total, played) => total + cardPoints(played.card, mode), 0);
      if (cover.length && pot >= 10) return { card: cheapest(cover), reason: "take-control" };
      const card = cheapest(losing);
      if (hasMeaningfulCost(card, losing)) return { card, reason: "provisional-partner" };
    }
  }
  if (playerTeam(winner) !== team && currentSecure && winning.length === 0) {
    const card = cheapest(losing);
    if (hasMeaningfulCost(card, losing)) return { card, reason: "save-points" };
  }
  return undefined;
}
