import { planPartnerLead, type PartnerLeadPlan } from "./partnerLeadPlan";
import { chooseAdvancedMonteCarloCardToPlay, chooseMonteCarloCardToPlay, type RolloutLead, type ConstrainedMonteCarloTrace } from "@/bots/strategy/monteCarloCardStrategy";
import { buildTrickKnowledge, getMasterCardsStillOutBySuit, getRemainingTrumps } from "@/bots/strategy/trickKnowledge";
import { playableCardsForCurrentPlayer } from "@/engine/game";
import { resolveContractMode } from "@/engine/contractMode";
import { cardPoints, cardStrength, playerTeam } from "@/engine/rules";
import type { Card, GameState, Suit } from "@/engine/types";
import { assessControlledTrumpLead, type TrumpLeadTrace } from "@/bots/strategy/controlledTrumpLead";
import { tacticalCardPreference, type TacticalPreference } from "@/bots/strategy/tacticalCardPreference";

function sameCard(a: Card, b: Card | null): boolean {
  return Boolean(b && a.rank === b.rank && a.suit === b.suit);
}

function justifiedDefensiveTrumpLead(state: GameState, trump: Suit, chosen: Card): boolean {
  if (state.completedTricks.length < 5) return false;
  const masters = getMasterCardsStillOutBySuit(state);
  const trumpCards = state.hands[state.currentPlayerId].filter((card) => card.suit === trump);
  const remainingOutsideHand = getRemainingTrumps(state).length - trumpCards.length;
  // With J/9 control late in the round and at most one unseen enemy trump,
  // a master lead can cash our atouts instead of gifting a free purge.
  return sameCard(chosen, masters[trump]) && trumpCards.length >= 2 && remainingOutsideHand <= 1;
}

function bestDefensiveAlternative(state: GameState, cards: Card[], trump: Suit): Card {
  const masters = getMasterCardsStillOutBySuit(state);
  const hand = state.hands[state.currentPlayerId];
  return [...cards].sort((a, b) => {
    const score = (card: Card) => {
      const master = sameCard(card, masters[card.suit]);
      const length = hand.filter((held) => held.suit === card.suit).length;
      return (master ? 16 : 0)
        + (length === 1 ? 4 : 0)
        - (cardPoints(card, { kind: "suit", suit: trump }) >= 10 && !master ? 12 : 0)
        - cardStrength(card, { kind: "suit", suit: trump }) * 0.3;
    };
    return score(b) - score(a) || a.suit.localeCompare(b.suit);
  })[0];
}

export function avoidLeadingUnderSafeOwnAce(state: GameState, chosen: Card): Card {
  const mode = resolveContractMode(state);
  const contract = state.contract;
  if (state.phase !== "playing" || mode?.kind !== "suit" || !contract
    || state.currentTrick.cards.length !== 0
    || contract.kind === "capot" || contract.kind === "generale"
    || contract.status !== "normal"
    || contract.teamId !== playerTeam(state.currentPlayerId)
    || chosen.suit === mode.suit || chosen.rank === "A") return chosen;

  const ace = playableCardsForCurrentPlayer(state).find(
    (card) => card.suit === chosen.suit && card.rank === "A",
  );
  if (!ace) return chosen;

  const knowledge = buildTrickKnowledge(state);
  const risk = knowledge.cutRiskBySuit[chosen.suit];
  if (!sameCard(ace, knowledge.masterCardsBySuit[chosen.suit])
    || risk.level === "high" || risk.knownVoidOpponents.length > 0) return chosen;

  return ace;
}

/** Experimental card choice, preserving the proven V1 path for ordinary suit contracts. */
function chooseCard(
  state: GameState, constrained?: (trace: ConstrainedMonteCarloTrace) => void,
  explain = false, prudent = false, tactic?: TacticalPreference, rolloutLead?: RolloutLead,
): Card {
  const mode = resolveContractMode(state);
  if (state.phase !== "playing" || !mode) throw new Error("Playing contract required.");
  const contract = state.contract;
  if (mode.kind === "suit" && contract && state.currentTrick.cards.length === 0
    && (contract.kind === "capot" || contract.kind === "generale")
    && contract.teamId === playerTeam(state.currentPlayerId)
    && (contract.kind !== "generale" || contract.playerId === state.currentPlayerId)) {
    const trumps = state.hands[state.currentPlayerId].filter((card) => card.suit === mode.suit);
    const remainingOutsideHand = getRemainingTrumps(state).length - trumps.length;
    const master = getMasterCardsStillOutBySuit(state)[mode.suit];
    // With an all-tricks objective, cash the certain master trump first until
    // opposing trumps are exhausted; otherwise a side master can be cut.
    if (remainingOutsideHand > 0 && master
      && playableCardsForCurrentPlayer(state).some((card) => sameCard(card, master))) return master;
  }
  if (mode.kind === "suit" && contract && state.currentTrick.cards.length === 0
    && contract.teamId !== playerTeam(state.currentPlayerId)) {
    const master = getMasterCardsStillOutBySuit(state)[mode.suit];
    if (master && playableCardsForCurrentPlayer(state).some((card) => sameCard(card, master))
      && justifiedDefensiveTrumpLead(state, mode.suit, master)) return master;
  }
  const objectiveIsSpecial = contract?.kind === "capot" || contract?.kind === "generale"
    || contract?.status === "coinched" || contract?.status === "surcoinched";
  const options = { constrained, explain, prudent, tactic, rolloutLead };
  const chosen = mode.kind !== "suit" || objectiveIsSpecial
    ? chooseAdvancedMonteCarloCardToPlay(state, options)
    : chooseMonteCarloCardToPlay(state, options);
  const attackingLead = avoidLeadingUnderSafeOwnAce(state, chosen);
  if (!sameCard(attackingLead, chosen)) return attackingLead;
  if (mode.kind !== "suit" || !contract || state.currentTrick.cards.length !== 0
    || contract.teamId === playerTeam(state.currentPlayerId) || chosen.suit !== mode.suit) return chosen;

  const alternatives = playableCardsForCurrentPlayer(state).filter((card) => card.suit !== mode.suit);
  if (alternatives.length === 0 || justifiedDefensiveTrumpLead(state, mode.suit, chosen)) return chosen;
  return bestDefensiveAlternative(state, alternatives, mode.suit);
}

export function chooseAdvancedRulesCard(state: GameState): Card {
  return chooseCard(state);
}

export type V4CardMode = "v4" | "constrained" | "constrained-with-purge";

export function chooseV4CardMode(state: GameState, mode: V4CardMode): Card {
  if (mode === "v4") return chooseAdvancedRulesCard(state);
  return chooseExperimentalCard(state, mode === "constrained-with-purge", true).card;
}

export type ExperimentalCardDecision = {
  card: Card; trumpLead?: TrumpLeadTrace; monteCarlo?: ConstrainedMonteCarloTrace;
  tactic?: TacticalPreference;
  plan?: PartnerLeadPlan;
};

export function chooseAdvancedRulesTrumpCandidate(state: GameState): ExperimentalCardDecision {
  return chooseExperimentalCard(state, true, false);
}

export function chooseExperimentalCard(state: GameState, purge: boolean, constrained: boolean, explain = false): ExperimentalCardDecision {
  return chooseExperimentalPolicy(state, purge, constrained, explain, false);
}

export function chooseTacticalCard(state: GameState, explain = false): ExperimentalCardDecision {
  return chooseExperimentalPolicy(state, true, true, explain, true);
}

export function choosePartnerPlanCard(state: GameState, withRollout: boolean, explain = false): ExperimentalCardDecision {
  return chooseExperimentalPolicy(state, true, true, explain, true, planPartnerLead, withRollout ? plannedRolloutLead : undefined);
}

function plannedRolloutLead(state: GameState): Card | undefined {
  const purge = assessControlledTrumpLead(state);
  if (purge?.card) return purge.card;
  if (purge?.trace.reason === "no-opposing-trump" && state.trump) {
    const sideMaster = sideMasterAfterPurge(state, state.trump);
    if (sideMaster) return sideMaster;
  }
  const plan = planPartnerLead(state);
  return plan?.evidence === "certain" ? plan.card : undefined;
}

function chooseExperimentalPolicy(
  state: GameState, purge: boolean, constrained: boolean, explain: boolean, prudent: boolean,
  planLead?: typeof planPartnerLead, rolloutLead?: RolloutLead,
): ExperimentalCardDecision {
  const lead = purge ? assessControlledTrumpLead(state) : null;
  if (lead?.card) return { card: lead.card, trumpLead: lead.trace };
  let monteCarlo: ConstrainedMonteCarloTrace | undefined;
  const plan = planLead?.(state);
  const tactic = (prudent ? tacticalCardPreference(state) : undefined) ?? plan;
  const card = chooseCard(state, constrained ? trace => { monteCarlo = trace; } : undefined, explain, prudent, tactic, rolloutLead);
  const decision = { card, trumpLead: lead?.trace, ...(monteCarlo ? { monteCarlo } : {}),
    ...(tactic ? { tactic } : {}), ...(plan ? { plan } : {}) };
  if (lead?.trace.reason === "no-opposing-trump" && card.suit === state.trump && state.trump) {
    const sideMaster = sideMasterAfterPurge(state, state.trump);
    if (sideMaster) return { ...decision, card: sideMaster, trumpLead: { ...lead.trace, stoppedOnSideMaster: true } };
  }
  return decision;
}

function sideMasterAfterPurge(state: GameState, trump: Suit): Card | null {
  const masters = getMasterCardsStillOutBySuit(state);
  return playableCardsForCurrentPlayer(state)
    .filter(card => card.suit !== trump && sameCard(card, masters[card.suit]))
    .sort((a, b) => cardPoints(b, trump) - cardPoints(a, trump))[0] ?? null;
}
