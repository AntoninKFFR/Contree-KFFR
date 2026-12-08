import { getMasterCardsStillOutBySuit, getRemainingTrumps, inferVoidSuitsByPlayer } from "@/bots/strategy/trickKnowledge";
import { PLAYER_IDS } from "@/engine/activePlayers";
import { sameCard, SUITS } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { playerTeam } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { Card, GameState } from "@/engine/types";

export type TrumpLeadTrace = {
  reason: "defending" | "no-opposing-trump" | "keep-cut" | "no-master-trump"
    | "no-exposed-master" | "insufficient-control" | "protect-side-masters" | "draw-last-opposing-trump";
  ownTrumps: number;
  outsideTrumps: number;
  opposingTrumpsMin: number;
  opposingTrumpsMax: number;
  consecutiveMasterTrumps: number;
  sideMasters: number;
  exposedSideMasters: number;
  stoppedOnSideMaster?: true;
};

/** Evaluates only voluntary suit leads. The decision uses the actor's hand and public plays. */
export function assessControlledTrumpLead(state: GameState): { card: Card | null; trace: TrumpLeadTrace } | null {
  const mode = resolveContractMode(state);
  const contract = state.contract;
  if (state.phase !== "playing" || !contract || mode?.kind !== "suit" || state.currentTrick.cards.length > 0
    || contract.kind === "capot" || contract.kind === "generale"
    || !resolveGameRules(state.settings).cardPlay.mustFollowSuit) return null;

  const actor = state.currentPlayerId;
  const team = playerTeam(actor);
  const hand = state.hands[actor];
  const remaining = getRemainingTrumps(state);
  const isHeld = (card: Card) => hand.some(held => sameCard(held, card));
  const ownTrumps = hand.filter(card => card.suit === mode.suit).length;
  const outsideTrumps = remaining.filter(card => !isHeld(card)).length;
  const firstOutside = remaining.findIndex(card => !isHeld(card));
  const consecutiveMasterTrumps = firstOutside < 0 ? remaining.length : firstOutside;
  const voids = inferVoidSuitsByPlayer(state);
  const opponentsWithPossibleTrump = PLAYER_IDS.filter(id => playerTeam(id) !== team && !voids[id].includes(mode.suit));
  const partner = PLAYER_IDS.find(id => id !== actor && playerTeam(id) === team)!;
  const cardsPerSeat = 8 - state.completedTricks.length;
  const partnerCapacity = voids[partner].includes(mode.suit) ? 0 : cardsPerSeat;
  const opposingTrumpsMin = Math.max(0, outsideTrumps - partnerCapacity);
  const opposingTrumpsMax = Math.min(outsideTrumps, opponentsWithPossibleTrump.length * cardsPerSeat);
  const masters = getMasterCardsStillOutBySuit(state);
  const sideMasters = SUITS.filter(suit => suit !== mode.suit && masters[suit] && isHeld(masters[suit]));
  const exposedSideMasters = sideMasters.filter(suit => opponentsWithPossibleTrump.some(id => voids[id].includes(suit))).length;

  const decision = (reason: TrumpLeadTrace["reason"], card: Card | null = null) => ({
    card, trace: { reason, ownTrumps, outsideTrumps, opposingTrumpsMin, opposingTrumpsMax,
      consecutiveMasterTrumps, sideMasters: sideMasters.length, exposedSideMasters },
  });
  if (contract.teamId !== team) return decision("defending");
  if (opposingTrumpsMax === 0) return decision("no-opposing-trump");
  if (ownTrumps === 1) return decision("keep-cut");
  if (consecutiveMasterTrumps === 0) return decision("no-master-trump");
  if (exposedSideMasters > 0 && outsideTrumps === 1 && opposingTrumpsMin === 1) {
    return decision("draw-last-opposing-trump", remaining[0]);
  }
  // Two sure winners keep the initiative. Before a void is visible, require
  // more length and multiple side winners to justify drawing proactively.
  if (exposedSideMasters === 0 && sideMasters.length < 2) return decision("no-exposed-master");
  if (consecutiveMasterTrumps < 2 || (exposedSideMasters === 0 && ownTrumps < 3)) {
    return decision("insufficient-control");
  }
  return decision("protect-side-masters", remaining[0]);
}
