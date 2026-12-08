import { getMasterCardsStillOutBySuit, getPlayedCards, getRemainingTrumps, inferVoidSuitsByPlayer } from "./trickKnowledge";
import { PLAYER_IDS } from "@/engine/activePlayers";
import { cardId, createDeck, sameCard } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { cardPoints, cardStrength, playerTeam } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { Card, GameState } from "@/engine/types";

export type PartnerLeadPlan = {
  card: Card;
  reason: "partner-ruff" | "partner-established-suit" | "partner-suit-return";
  evidence: "certain" | "probable";
};

/** A public lead preference. A bid and an earlier lead never prove ownership. */
export function planPartnerLead(state: GameState): PartnerLeadPlan | undefined {
  const mode = resolveContractMode(state);
  const contract = state.contract;
  if (state.phase !== "playing" || !contract || mode?.kind !== "suit" || contract.kind !== "points"
    || state.currentTrick.cards.length || !state.completedTricks.length) return undefined;
  const rules = resolveGameRules(state.settings);
  if (!rules.cardPlay.mustFollowSuit || !rules.cardPlay.mustTrumpWhenVoid) return undefined;
  const actor = state.currentPlayerId;
  const hand = state.hands[actor];
  const partner = PLAYER_IDS.find(id => id !== actor && playerTeam(id) === playerTeam(actor))!;
  const opponents = PLAYER_IDS.filter(id => playerTeam(id) !== playerTeam(actor));
  const voids = inferVoidSuitsByPlayer(state);
  const outsideTrumps = getRemainingTrumps(state).length - hand.filter(card => card.suit === mode.suit).length;
  const noOpposingTrumps = outsideTrumps === 0 || opponents.every(id => voids[id].includes(mode.suit));
  const masters = getMasterCardsStillOutBySuit(state);
  // Cash a proven side winner before handing over a safe entry.
  const isMaster = (card: Card) => {
    const master = masters[card.suit];
    return master !== null && sameCard(card, master);
  };
  if (noOpposingTrumps && hand.some(card => card.suit !== mode.suit && isMaster(card))) return undefined;
  const safeDiscards = hand.filter(card => card.suit !== mode.suit && cardPoints(card, mode) === 0
    && !isMaster(card));
  const low = [...safeDiscards].sort((a, b) => cardStrength(a, mode) - cardStrength(b, mode));
  if (noOpposingTrumps && outsideTrumps > 0) {
    const card = low.find(candidate => voids[partner].includes(candidate.suit));
    // With no opposing trumps the partner can ruff. If already winning
    // through the lead, the defense does not need to spend that trump.
    if (card) return { card, reason: "partner-ruff", evidence: "certain" };
  }
  if (outsideTrumps === 0 && low.some(card => opponents.every(id => voids[id].includes(card.suit)))) {
    const visible = new Set([...hand, ...getPlayedCards(state)].map(cardId));
    const unknown = createDeck().filter(card => !visible.has(cardId(card)));
    const card = low.find(candidate => opponents.every(id => voids[id].includes(candidate.suit))
      && unknown.some(other => other.suit === candidate.suit
        && cardStrength(other, mode) > cardStrength(candidate, mode)));
    if (card) return { card, reason: "partner-established-suit", evidence: "certain" };
  }
  const message = state.bids.filter(bid => bid.playerId === partner && (bid.action === "bid" || bid.action === "capot")).at(-1);
  const announced = message && (message.action === "bid" || message.action === "capot")
    ? resolveContractMode(message) : undefined;
  if (announced?.kind !== "suit" || announced.suit === mode.suit || voids[partner].includes(announced.suit)
    || (!noOpposingTrumps && opponents.some(id => voids[id].includes(announced.suit) && !voids[id].includes(mode.suit)))
    || !state.completedTricks.some(trick => trick.leaderId === partner && trick.cards[0].card.suit === announced.suit)) return undefined;
  const card = low.find(candidate => candidate.suit === announced.suit);
  return card ? { card, reason: "partner-suit-return", evidence: "probable" } : undefined;
}
