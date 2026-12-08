import { chooseStrategicBid } from "@/bots/strategy/strategicBidding";
import { BOT_PROFILES, getBotProfile, type BotProfileId } from "@/bots/profiles";
import { chooseProfileBid, chooseProfileBidFromHand } from "@/bots/strategy/biddingStrategy";
import { chooseBiddingV2 } from "@/bots/strategy/biddingStrategyV2";
import { chooseMonteCarloBid } from "@/bots/strategy/monteCarloBiddingStrategy";
import { chooseHumanDoctrineBid, type HumanDoctrineOptions } from "@/bots/strategy/humanDoctrine";
import { chooseHumanDoctrineV2Bid, type HumanDoctrineV2Options } from "@/bots/strategy/humanDoctrineV2";
import { chooseHumanDoctrineV3Bid } from "@/bots/strategy/humanDoctrineV3";
import { chooseHumanDoctrineV31Bid } from "@/bots/strategy/humanDoctrineV31";
import { chooseAdvancedRulesBid } from "@/bots/strategy/advancedRulesBidding";
import { chooseAdvancedRulesCard, chooseAdvancedRulesTrumpCandidate, chooseExperimentalCard, chooseTacticalCard, choosePartnerPlanCard,
  type ExperimentalCardDecision } from "@/bots/strategy/advancedRulesCard";
import { chooseV31RulesBaselineBid, chooseV31RulesBaselineCard } from "@/bots/simpleBot";
import { chooseProfileCardToPlay } from "@/bots/strategy/cardStrategy";
import { chooseMonteCarloCardToPlay, chooseMonteCarloV2CardToPlay } from "@/bots/strategy/monteCarloCardStrategy";
import { chooseMonteCarloV3Decision, V3_1_OPTIONS, type BotDecisionTraceV3, type MonteCarloV3Options } from "@/bots/strategy/monteCarloV3CardStrategy";
import { chooseCardToPlay as chooseLegacyCard, chooseSimpleBid as chooseLegacyBid } from "@/bots/legacyHeuristicBot";
import type { BidValue, Card, ContractMode, GameState, Suit } from "@/engine/types";

export type StrategyBid = {
  action: "pass" | "bid" | "capot" | "generale" | "coinche" | "surcoinche";
  value?: BidValue;
  trump?: Suit;
  contractMode?: ContractMode;
};

export type BotBiddingStrategyId =
  | "main"
  | "legacy"
  | "bidding_v2"
  | "monte_carlo"
  | "human_doctrine_v1"
  | "human_doctrine_v2_no110"
  | "human_doctrine_v2_110"
  | "human_doctrine_v2_comm"
  | "human_doctrine_v2_1_conservative"
  | "human_doctrine_v2_1_balanced"
  | "human_doctrine_v2_1_aggressive"
  | "human_doctrine_v3_conversation"
  | "human_doctrine_v3_1_conversation"
  | "prudent"
  | "balanced"
  | "aggressive"
  | "legacy_balanced_simple";

export type BotCardStrategyId =
  | "main"
  | "monte_carlo_v1"
  | "monte_carlo_v2"
  | "monte_carlo_v3"
  | "monte_carlo_v3_1"
  | "legacy"
  | "prudent"
  | "balanced"
  | "aggressive";

export type BiddingEngine =
  | { kind: "heuristic"; profile: BotProfileId }
  | { kind: "monte-carlo"; profile: BotProfileId }
  | { kind: "legacy-balanced-simple" }
  | { kind: "bidding-v2" }
  | { kind: "human-doctrine-v1"; options?: HumanDoctrineOptions }
  | { kind: "human-doctrine-v2"; options: HumanDoctrineV2Options }
  | { kind: "human-doctrine-v3" }
  | { kind: "human-doctrine-v3-1" }
  | { kind: "strategic-bidding" }
  | { kind: "advanced-rules" }
  | { kind: "official-rules-baseline" }
  | { kind: "legacy" };

export type CardEngine =
  | { kind: "heuristic"; profile: BotProfileId }
  | { kind: "monte-carlo-v1" }
  | { kind: "monte-carlo-v2" }
  | { kind: "monte-carlo-v3"; options?: MonteCarloV3Options }
  | { kind: "advanced-rules" }
  | { kind: "advanced-rules-trump-candidate" }
  | { kind: "advanced-rules-constrained"; purge: boolean }
  | { kind: "advanced-rules-tactical" }
  | { kind: "partner-plan"; rollout: boolean }
  | { kind: "official-rules-baseline" }
  | { kind: "legacy" };

export type BotStrategyDefinition = {
  id: string;
  label: string;
  status: "active" | "experimental" | "legacy" | "diagnostic";
  bidding: BiddingEngine;
  card: CardEngine;
  biddingStrategyId?: BotBiddingStrategyId;
  cardStrategyId?: BotCardStrategyId;
};

export const BIDDING_ENGINES: Record<BotBiddingStrategyId, { label: string; engine: BiddingEngine }> = {
  main: { label: "Main heuristic bidding", engine: { kind: "heuristic", profile: "main" } },
  legacy: { label: "Legacy heuristic bidding", engine: { kind: "legacy" } },
  bidding_v2: { label: "Conservative bidding V2", engine: { kind: "bidding-v2" } },
  monte_carlo: { label: "Monte Carlo bidding", engine: { kind: "monte-carlo", profile: "main" } },
  human_doctrine_v1: { label: "Human doctrine V1 bidding (experimental)", engine: { kind: "human-doctrine-v1" } },
  human_doctrine_v2_no110: { label: "Human doctrine V2 bidding, no 110 (experimental)", engine: { kind: "human-doctrine-v2", options: { allow110: false, communication: false } } },
  human_doctrine_v2_110: { label: "Human doctrine V2 bidding, 110 enabled (experimental)", engine: { kind: "human-doctrine-v2", options: { allow110: true, communication: false } } },
  human_doctrine_v2_comm: { label: "Human doctrine V2 communicative bidding (experimental)", engine: { kind: "human-doctrine-v2", options: { allow110: true, communication: true } } },
  human_doctrine_v2_1_conservative: { label: "Human doctrine V2.1 selective probe conservative", engine: { kind: "human-doctrine-v2", options: { allow110: true, communication: true, selectiveProbePolicy: "selective-probe-conservative" } } },
  human_doctrine_v2_1_balanced: { label: "Human doctrine V2.1 selective probe balanced", engine: { kind: "human-doctrine-v2", options: { allow110: true, communication: true, selectiveProbePolicy: "selective-probe-balanced" } } },
  human_doctrine_v2_1_aggressive: { label: "Human doctrine V2.1 selective probe aggressive", engine: { kind: "human-doctrine-v2", options: { allow110: true, communication: true, selectiveProbePolicy: "selective-probe-aggressive" } } },
  human_doctrine_v3_conversation: { label: "Auction Doctrine V3 conversation", engine: { kind: "human-doctrine-v3" } },
  human_doctrine_v3_1_conversation: { label: "Auction Doctrine V3.1 conversation", engine: { kind: "human-doctrine-v3-1" } },
  prudent: { label: "Prudent bidding", engine: { kind: "heuristic", profile: "prudent" } },
  balanced: { label: "Balanced bidding", engine: { kind: "heuristic", profile: "balanced" } },
  aggressive: { label: "Aggressive bidding", engine: { kind: "heuristic", profile: "aggressive" } },
  legacy_balanced_simple: { label: "Legacy balanced bidding without context", engine: { kind: "legacy-balanced-simple" } },
};

export const CARD_ENGINES: Record<BotCardStrategyId, { label: string; engine: CardEngine }> = {
  main: { label: "Main heuristic cards", engine: { kind: "heuristic", profile: "main" } },
  monte_carlo_v1: { label: "Monte Carlo V1 cards", engine: { kind: "monte-carlo-v1" } },
  monte_carlo_v2: { label: "Monte Carlo V2 cards", engine: { kind: "monte-carlo-v2" } },
  monte_carlo_v3: { label: "Monte Carlo V3 cards", engine: { kind: "monte-carlo-v3" } },
  monte_carlo_v3_1: { label: "Monte Carlo V3.1 cards", engine: { kind: "monte-carlo-v3", options: V3_1_OPTIONS } },
  legacy: { label: "Legacy heuristic cards", engine: { kind: "legacy" } },
  prudent: { label: "Prudent cards", engine: { kind: "heuristic", profile: "prudent" } },
  balanced: { label: "Balanced cards", engine: { kind: "heuristic", profile: "balanced" } },
  aggressive: { label: "Aggressive cards", engine: { kind: "heuristic", profile: "aggressive" } },
};

export const BIDDING_ENGINE_IDS = Object.keys(BIDDING_ENGINES) as BotBiddingStrategyId[];
export const CARD_ENGINE_IDS = Object.keys(CARD_ENGINES) as BotCardStrategyId[];

export function createHybridStrategy(
  biddingStrategyId: BotBiddingStrategyId,
  cardStrategyId: BotCardStrategyId,
  options: { id?: string; label?: string; status?: BotStrategyDefinition["status"] } = {},
): BotStrategyDefinition {
  return {
    id: options.id ?? `hybrid_${biddingStrategyId}__${cardStrategyId}`,
    label: options.label ?? `${BIDDING_ENGINES[biddingStrategyId].label} + ${CARD_ENGINES[cardStrategyId].label}`,
    status: options.status ?? "diagnostic",
    bidding: BIDDING_ENGINES[biddingStrategyId].engine,
    card: CARD_ENGINES[cardStrategyId].engine,
    biddingStrategyId,
    cardStrategyId,
  };
}

function activeDefinition(profileId: BotProfileId): BotStrategyDefinition {
  const profile = getBotProfile(profileId);
  if (profileId === "hybrid_legacy_v1") {
    return { id: profileId, label: profile.label, status: "active", bidding: { kind: "legacy" }, card: { kind: "monte-carlo-v1" }, biddingStrategyId: "legacy", cardStrategyId: "monte_carlo_v1" };
  }
  if (profileId === "hybrid_legacy_v2") {
    return { id: profileId, label: profile.label, status: "experimental", bidding: { kind: "legacy" }, card: { kind: "monte-carlo-v2" }, biddingStrategyId: "legacy", cardStrategyId: "monte_carlo_v2" };
  }
  if (profileId === "hybrid_legacy_v3") {
    return { id: profileId, label: profile.label, status: "experimental", bidding: { kind: "legacy" }, card: { kind: "monte-carlo-v3" }, biddingStrategyId: "legacy", cardStrategyId: "monte_carlo_v3" };
  }
  if (profileId === "main_montecarlo") {
    return { id: profileId, label: profile.label, status: "active", bidding: { kind: "heuristic", profile: "main" }, card: { kind: "monte-carlo-v1" } };
  }
  if (profileId === "main_montecarlo_v2") {
    return { id: profileId, label: profile.label, status: "active", bidding: { kind: "heuristic", profile: "main" }, card: { kind: "monte-carlo-v2" } };
  }
  if (profileId === "main_montecarlo_v3") {
    return { id: profileId, label: profile.label, status: "experimental", bidding: { kind: "heuristic", profile: "main" }, card: { kind: "monte-carlo-v3" } };
  }
  if (profileId === "main_montecarlo_v3_1") {
    return { id: profileId, label: profile.label, status: "experimental", bidding: { kind: "heuristic", profile: "main" }, card: { kind: "monte-carlo-v3", options: V3_1_OPTIONS } };
  }
  if (profileId === "main_montecarlo_bidding") {
    return { id: profileId, label: profile.label, status: "experimental", bidding: { kind: "monte-carlo", profile: "main" }, card: { kind: "monte-carlo-v2" } };
  }
  return { id: profileId, label: profile.label, status: "active", bidding: { kind: "heuristic", profile: profileId }, card: { kind: "heuristic", profile: profileId } };
}

export const HUMAN_DOCTRINE_V1_STRATEGY = createHybridStrategy("human_doctrine_v1", "monte_carlo_v1", {
  id: "human_doctrine_v1_mc_v1",
  label: "Human Doctrine V1 + Monte Carlo V1",
  status: "active",
});

export const HUMAN_DOCTRINE_V2_COMM_STRATEGY = createHybridStrategy("human_doctrine_v2_comm", "monte_carlo_v1", {
  id: "human_doctrine_v2_comm_mc_v1",
  label: "Human Doctrine V2 communication + Monte Carlo V1",
  status: "experimental",
});

export const HUMAN_DOCTRINE_V2_1_STRATEGIES = [
  createHybridStrategy("human_doctrine_v2_1_conservative", "monte_carlo_v1", { id: "human_doctrine_v2_1_conservative_mc_v1", status: "experimental" }),
  createHybridStrategy("human_doctrine_v2_1_balanced", "monte_carlo_v1", { id: "human_doctrine_v2_1_balanced_mc_v1", status: "experimental" }),
  createHybridStrategy("human_doctrine_v2_1_aggressive", "monte_carlo_v1", { id: "human_doctrine_v2_1_aggressive_mc_v1", status: "experimental" }),
];

export const HUMAN_DOCTRINE_V3_STRATEGY = createHybridStrategy("human_doctrine_v3_conversation", "monte_carlo_v1", {
  id: "human_doctrine_v3_conversation_mc_v1",
  label: "Auction Doctrine V3 conversation + Monte Carlo V1",
  status: "active",
});

export const HUMAN_DOCTRINE_V3_1_STRATEGY = createHybridStrategy("human_doctrine_v3_1_conversation", "monte_carlo_v1", {
  id: "human_doctrine_v3_1_conversation_mc_v1",
  label: "Auction Doctrine V3.1 conversation + Monte Carlo V1",
  status: "active",
});

export const ADVANCED_RULES_STRATEGY: BotStrategyDefinition = {
  id: "advanced_rules_v4_experimental",
  label: "V3.1 étendue aux règles avancées (expérimental)",
  status: "experimental",
  bidding: { kind: "advanced-rules" },
  card: { kind: "advanced-rules" },
};

export const ADVANCED_RULES_V4_STRATEGY: BotStrategyDefinition = {
  id: "advanced_rules_v4",
  label: "V4 règles avancées",
  status: "active",
  bidding: { kind: "advanced-rules" },
  card: { kind: "advanced-rules" },
};

export const ADVANCED_RULES_TRUMP_CANDIDATE: BotStrategyDefinition = {
  ...ADVANCED_RULES_V4_STRATEGY,
  id: "advanced_rules_v4_trump_candidate",
  label: "V4.1 avec purge d’atout contrôlée",
  status: "experimental",
  card: { kind: "advanced-rules-trump-candidate" },
};

export const ADVANCED_RULES_CONSTRAINED: BotStrategyDefinition = {
  ...ADVANCED_RULES_V4_STRATEGY,
  id: "advanced_rules_v4_constrained",
  label: "V4.1 avec simulations contraintes",
  status: "experimental",
  card: { kind: "advanced-rules-constrained", purge: false },
};

export const ADVANCED_RULES_CONSTRAINED_TRUMP: BotStrategyDefinition = {
  ...ADVANCED_RULES_CONSTRAINED,
  id: "advanced_rules_v4_constrained_trump",
  label: "V4.1 avec simulations contraintes et purge",
  card: { kind: "advanced-rules-constrained", purge: true },
};

export const ADVANCED_RULES_TACTICAL: BotStrategyDefinition = {
  ...ADVANCED_RULES_CONSTRAINED_TRUMP,
  id: "advanced_rules_v4_tactical",
  label: "V4.1 avec départage tactique",
  card: { kind: "advanced-rules-tactical" },
};

export const ADVANCED_RULES_V5_STRATEGY: BotStrategyDefinition = {
  ...ADVANCED_RULES_TACTICAL,
  id: "advanced_rules_v5",
  label: "V5",
};

export const STRATEGIC_BIDDING_EXPERIMENT: BotStrategyDefinition = {
  ...ADVANCED_RULES_TACTICAL, id: "advanced_rules_strategic_bidding",
  label: "Cartes E et enchères stratégiques", bidding: { kind: "strategic-bidding" },
};

export const PARTNER_PLAN_EXPERIMENT: BotStrategyDefinition = {
  ...ADVANCED_RULES_TACTICAL, id: "advanced_rules_partner_plan",
  label: "Cartes E et entames vers le partenaire", card: { kind: "partner-plan", rollout: false },
};

export const PARTNER_ROLLOUT_EXPERIMENT: BotStrategyDefinition = {
  ...PARTNER_PLAN_EXPERIMENT, id: "advanced_rules_partner_rollout",
  label: "Entames vers le partenaire et continuations", card: { kind: "partner-plan", rollout: true },
};

export const OFFICIAL_RULES_BASELINE_STRATEGY: BotStrategyDefinition = {
  id: "official_rules_baseline",
  label: "Baseline historique V3.1 + rules dispatch",
  status: "diagnostic",
  bidding: { kind: "official-rules-baseline" },
  card: { kind: "official-rules-baseline" },
};

export const ACTIVE_BOT_STRATEGIES: BotStrategyDefinition[] = [
  ...(Object.keys(BOT_PROFILES) as BotProfileId[]).map(activeDefinition),
  HUMAN_DOCTRINE_V1_STRATEGY,
  HUMAN_DOCTRINE_V3_STRATEGY,
  HUMAN_DOCTRINE_V3_1_STRATEGY,
  ADVANCED_RULES_V4_STRATEGY,
  ADVANCED_RULES_TRUMP_CANDIDATE,
  ADVANCED_RULES_CONSTRAINED,
  ADVANCED_RULES_CONSTRAINED_TRUMP,
  ADVANCED_RULES_TACTICAL,
  ADVANCED_RULES_V5_STRATEGY,
  ADVANCED_RULES_STRATEGY,
  OFFICIAL_RULES_BASELINE_STRATEGY,
];

export const LEGACY_BOT_STRATEGIES: BotStrategyDefinition[] = [
  {
    id: "legacy_heuristic_v0",
    label: "Legacy heuristic standalone",
    status: "legacy",
    bidding: { kind: "legacy" },
    card: { kind: "legacy" },
  },
  {
    id: "legacy_balanced_no_double",
    label: "Legacy simple (balanced, no coinche)",
    status: "legacy",
    bidding: { kind: "legacy-balanced-simple" },
    card: { kind: "heuristic", profile: "balanced" },
  },
];

export const ALL_BOT_STRATEGIES = [
  ...ACTIVE_BOT_STRATEGIES,
  STRATEGIC_BIDDING_EXPERIMENT, PARTNER_PLAN_EXPERIMENT, PARTNER_ROLLOUT_EXPERIMENT,
  HUMAN_DOCTRINE_V2_COMM_STRATEGY,
  ...HUMAN_DOCTRINE_V2_1_STRATEGIES,
  ...LEGACY_BOT_STRATEGIES,
];

export function findBotStrategy(id: string): BotStrategyDefinition {
  const strategy = ALL_BOT_STRATEGIES.find((candidate) => candidate.id === id);
  if (!strategy) throw new Error(`Stratégie bot inconnue: ${id}`);
  return strategy;
}

export function createV3Variant(id: string, label: string, options: MonteCarloV3Options): BotStrategyDefinition {
  return {
    id,
    label,
    status: "diagnostic",
    bidding: { kind: "heuristic", profile: "main" },
    card: { kind: "monte-carlo-v3", options },
  };
}

export function composeStrategy(
  id: string,
  label: string,
  biddingFrom: BotStrategyDefinition,
  cardFrom: BotStrategyDefinition,
): BotStrategyDefinition {
  return { id, label, status: "diagnostic", bidding: biddingFrom.bidding, card: cardFrom.card };
}

export function chooseStrategyBid(state: GameState, strategy: BotStrategyDefinition): StrategyBid {
  if (strategy.bidding.kind === "official-rules-baseline") return chooseV31RulesBaselineBid(state);
  if (strategy.bidding.kind === "strategic-bidding") return chooseStrategicBid(state).bid;
  if (strategy.bidding.kind === "advanced-rules") return chooseAdvancedRulesBid(state);
  if (strategy.bidding.kind === "legacy") return chooseLegacyBid(state.hands[state.currentPlayerId]);
  if (strategy.bidding.kind === "bidding-v2") return chooseBiddingV2(state);
  if (strategy.bidding.kind === "human-doctrine-v1") {
    return chooseHumanDoctrineBid(state, strategy.bidding.options);
  }
  if (strategy.bidding.kind === "human-doctrine-v2") {
    return chooseHumanDoctrineV2Bid(state, strategy.bidding.options);
  }
  if (strategy.bidding.kind === "human-doctrine-v3") {
    return chooseHumanDoctrineV3Bid(state);
  }
  if (strategy.bidding.kind === "human-doctrine-v3-1") {
    return chooseHumanDoctrineV31Bid(state);
  }
  if (strategy.bidding.kind === "legacy-balanced-simple") {
    return chooseProfileBidFromHand(state.hands[state.currentPlayerId], getBotProfile("balanced"), null);
  }
  const profile = getBotProfile(strategy.bidding.profile);
  return strategy.bidding.kind === "monte-carlo"
    ? chooseMonteCarloBid(state, { profile })
    : chooseProfileBid(state, profile);
}

export function chooseStrategyCard(state: GameState, strategy: BotStrategyDefinition): Card {
  return chooseStrategyCardWithTrace(state, strategy).card;
}

export function chooseStrategyCardWithTrace(
  state: GameState,
  strategy: BotStrategyDefinition,
): ExperimentalCardDecision & { trace?: BotDecisionTraceV3 } {
  switch (strategy.card.kind) {
    case "official-rules-baseline": return { card: chooseV31RulesBaselineCard(state) };
    case "advanced-rules": return { card: chooseAdvancedRulesCard(state) };
    case "advanced-rules-trump-candidate": return chooseAdvancedRulesTrumpCandidate(state);
    case "advanced-rules-constrained": return chooseExperimentalCard(state, strategy.card.purge, true);
    case "advanced-rules-tactical": return chooseTacticalCard(state);
    case "partner-plan": return choosePartnerPlanCard(state, strategy.card.rollout);
    case "legacy": return { card: chooseLegacyCard(state) };
    case "monte-carlo-v1": return { card: chooseMonteCarloCardToPlay(state) };
    case "monte-carlo-v2": return { card: chooseMonteCarloV2CardToPlay(state) };
    case "monte-carlo-v3": {
      const trace = chooseMonteCarloV3Decision(state, strategy.card.options);
      return { card: trace.card, trace };
    }
    case "heuristic": return { card: chooseProfileCardToPlay(state, getBotProfile(strategy.card.profile)) };
  }
}
