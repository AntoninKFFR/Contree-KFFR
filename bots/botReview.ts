import { V5_BOT_PROFILE } from "@/bots/gameBotProfile";
import { OFFICIAL_BOT_PROFILE_ID } from "@/bots/profiles";
import { buildTrickKnowledge } from "@/bots/strategy/trickKnowledge";
import type { HumanDoctrineV2Trace } from "@/bots/strategy/humanDoctrineV2";
import type { HumanDoctrineV3Trace } from "@/bots/strategy/humanDoctrineV3";
import type { HumanDoctrineV31Trace } from "@/bots/strategy/humanDoctrineV31";
import type { AdvancedRulesBidTrace } from "@/bots/strategy/advancedRulesBidding";
import type { TrumpLeadTrace } from "@/bots/strategy/controlledTrumpLead";
import type { ConstrainedMonteCarloTrace } from "@/bots/strategy/monteCarloCardStrategy";
import { publicAnnouncements } from "@/engine/views";
import { cardId, createDeck } from "@/engine/cards";
import { getCurrentContract, playableCardsForCurrentPlayer } from "@/engine/game";
import { normalizeGameSettings, resolveGameRules } from "@/engine/rulesets/resolve";
import type { GameRulesetSnapshot } from "@/engine/rulesets/types";
import type {
  Bid,
  Card,
  CompletedTrick,
  Contract,
  ContractMode,
  GameSettings,
  GameState,
  PlayerId,
  Suit,
  TeamId,
  Trick,
} from "@/engine/types";
import { resolveContractMode } from "@/engine/contractMode";
import { inactivePlayerId, tricksWonByPlayer } from "@/engine/activePlayers";

export function isBotReviewModeEnabled(value = process.env.NEXT_PUBLIC_BOT_REVIEW_MODE): boolean {
  return value === "true";
}

export const BOT_REVIEW_MODE_ENABLED = isBotReviewModeEnabled();

export type BotReviewBidDecision =
  | { action: "pass" | "coinche" | "surcoinche" }
  | { action: "bid"; value: NonNullable<Extract<Bid, { action: "bid" }>["value"]>; trump?: Suit; contractMode?: ContractMode }
  | { action: "capot"; contractMode: ContractMode }
  | { action: "generale"; contractMode: ContractMode };

export type BotReviewKnowledgeV1 = {
  voidSuitsByPlayer: Record<PlayerId, Suit[]>;
  playedTrumps: Card[];
  masterCardsBySuit: Record<Suit, Card | null>;
  cutRiskBySuit: Record<Suit, { level: string; knownVoidOpponents: PlayerId[]; knownVoidPartner: boolean }>;
};

export type BotReviewScenarioV1 = {
  version: 1;
  decisionId: string;
  capturedAt: string;
  botProfile: string;
  playerId: PlayerId;
  phase: "bidding" | "playing";
  roundNumber: number;
  trickNumber: number;
  startingPlayerId: PlayerId;
  settings: GameSettings;
  ownHand: Card[];
  trump: Suit | null;
  contractMode?: ContractMode | null;
  contract: Contract | null;
  announcements?: GameState["announcements"];
  belote?: GameState["belote"];
  bids: Bid[];
  currentTrick: Trick;
  completedTricks: CompletedTrick[];
  totalScore: Record<TeamId, number>;
  trickPoints: Record<TeamId, number>;
  roundScore: Record<TeamId, number>;
  legalCards: Card[];
  chosenCard: Card | null;
  chosenBid: BotReviewBidDecision | null;
  inactivePlayerId?: PlayerId | null;
  tricksWonByPlayer?: Record<PlayerId, number>;
  decisionEngine: "legacy_heuristic" | "human_doctrine_v2_comm" | "auction_doctrine_v3" | "auction_doctrine_v3_1" | "montecarlo_v1" | "advanced_rules_v4" | "advanced_rules_v5";
  elapsedMs: number;
  trace: {
    source: "legacy-heuristic" | "human-doctrine-v2-communication" | "auction-doctrine-v3-conversation" | "monte-carlo-v1" | "advanced-rules-v4";
    knowledge?: BotReviewKnowledgeV1;
    bidding?: HumanDoctrineV2Trace | HumanDoctrineV3Trace | HumanDoctrineV31Trace | AdvancedRulesBidTrace;
    trumpLead?: TrumpLeadTrace;
    monteCarlo?: ConstrainedMonteCarloTrace;
  };
  humanComment?: string;
};

export const BOT_REVIEW_HISTORY_LIMIT = 300;

export function createEmptyBotReviewHistory(): BotReviewScenarioV1[] {
  return [];
}

export type BotReviewCurrentStateV2 = {
  roundNumber: number;
  phase: GameState["phase"];
  startingPlayerId: PlayerId;
  playerNames?: Record<PlayerId, string>;
  trump: Suit | null;
  contractMode?: ContractMode | null;
  contract: Contract | null;
  bids: Bid[];
  currentTrick: Trick;
  completedTricks: CompletedTrick[];
  totalScore: Record<TeamId, number>;
  trickPoints: Record<TeamId, number>;
  roundScore: Record<TeamId, number>;
  inactivePlayerId?: PlayerId | null;
  tricksWonByPlayer?: Record<PlayerId, number>;
};

export type BotReviewPublicAuctionV2 = {
  roundNumber: number;
  bids: Bid[];
};

export type BotReviewBundleV2 = {
  version: 2;
  type: "solo-analysis-bundle";
  exportedAt: string;
  gameId: string;
  botProfile: string;
  /** Optional so previously exported V2 JSON remains structurally compatible. */
  rulesetId?: string;
  rulesetVersion?: number;
  ruleset?: GameRulesetSnapshot;
  selectedDecisionId: string | null;
  current: BotReviewCurrentStateV2;
  publicAuctions: BotReviewPublicAuctionV2[];
  decisions: BotReviewScenarioV1[];
  humanComment?: string;
};

type CaptureOptions = {
  decisionNumber: number;
  elapsedMs: number;
  chosenCard?: Card;
  chosenBid?: BotReviewBidDecision;
  botProfile?: string;
  biddingTrace?: HumanDoctrineV2Trace | HumanDoctrineV3Trace | HumanDoctrineV31Trace | AdvancedRulesBidTrace;
  trumpLead?: TrumpLeadTrace;
  monteCarlo?: ConstrainedMonteCarloTrace;
  capturedAt?: string;
};

function cloneCards(cards: Card[]): Card[] {
  return cards.map((card) => ({ ...card }));
}

function cloneTrick<T extends Trick | CompletedTrick>(trick: T): T {
  return {
    ...trick,
    cards: trick.cards.map((played) => ({ playerId: played.playerId, card: { ...played.card } })),
  };
}

function cloneScenario(scenario: BotReviewScenarioV1): BotReviewScenarioV1 {
  return {
    ...scenario,
    settings: normalizeGameSettings(scenario.settings),
    ownHand: cloneCards(scenario.ownHand),
    contract: scenario.contract ? { ...scenario.contract } : null,
    announcements: scenario.announcements ? publicAnnouncements(scenario.announcements) : undefined,
    belote: scenario.belote ? structuredClone(scenario.belote) : undefined,
    bids: scenario.bids.map((bid) => ({ ...bid })),
    currentTrick: cloneTrick(scenario.currentTrick),
    completedTricks: scenario.completedTricks.map(cloneTrick),
    totalScore: { ...scenario.totalScore },
    trickPoints: { ...scenario.trickPoints },
    roundScore: { ...scenario.roundScore },
    legalCards: cloneCards(scenario.legalCards),
    chosenCard: scenario.chosenCard ? { ...scenario.chosenCard } : null,
    chosenBid: scenario.chosenBid ? { ...scenario.chosenBid } : null,
    tricksWonByPlayer: scenario.tricksWonByPlayer ? { ...scenario.tricksWonByPlayer } : undefined,
  };
}

function reviewContractMode(state: GameState): ContractMode | null {
  return resolveContractMode(state) ?? resolveContractMode(getCurrentContract(state) ?? {});
}

export function appendBotReviewHistory(
  history: BotReviewScenarioV1[],
  scenario: BotReviewScenarioV1,
  limit = BOT_REVIEW_HISTORY_LIMIT,
): BotReviewScenarioV1[] {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Bot review: la limite d'historique doit etre positive.");
  }
  return [...history, cloneScenario(scenario)].slice(-limit);
}

export function updateBotReviewPublicAuctions(
  auctions: BotReviewPublicAuctionV2[],
  state: GameState,
): BotReviewPublicAuctionV2[] {
  const currentAuction = {
    roundNumber: state.roundNumber,
    bids: state.bids.map((bid) => ({ ...bid })),
  };
  const existingIndex = auctions.findIndex((auction) => auction.roundNumber === state.roundNumber);
  if (existingIndex < 0) return [...auctions, currentAuction];
  return auctions.map((auction, index) => index === existingIndex ? currentAuction : auction);
}

export function createBotReviewBundle(
  state: GameState,
  decisions: BotReviewScenarioV1[],
  options: {
    gameId: string;
    selectedDecisionId?: string | null;
    humanComment?: string;
    exportedAt?: string;
    botProfile?: string;
    publicAuctions?: BotReviewPublicAuctionV2[];
  },
): BotReviewBundleV2 {
  const humanComment = options.humanComment?.trim();
  const ruleset = resolveGameRules(state.settings);
  return {
    version: 2,
    type: "solo-analysis-bundle",
    exportedAt: options.exportedAt ?? new Date().toISOString(),
    gameId: options.gameId,
    botProfile: options.botProfile ?? state.botProfile ?? OFFICIAL_BOT_PROFILE_ID,
    rulesetId: ruleset.id,
    rulesetVersion: ruleset.version,
    ruleset: normalizeGameSettings({ ruleset }).ruleset,
    selectedDecisionId: options.selectedDecisionId ?? null,
    current: {
      roundNumber: state.roundNumber,
      phase: state.phase,
      startingPlayerId: state.startingPlayerId,
      playerNames: state.playerNames ? { ...state.playerNames } : undefined,
      trump: state.trump,
      contractMode: reviewContractMode(state),
      contract: getCurrentContract(state) ? { ...getCurrentContract(state)! } : null,
      bids: state.bids.map((bid) => ({ ...bid })),
      currentTrick: cloneTrick(state.currentTrick),
      completedTricks: state.completedTricks.map(cloneTrick),
      totalScore: { ...state.totalScore },
      trickPoints: { ...state.trickPoints },
      roundScore: { ...state.roundScore },
      inactivePlayerId: inactivePlayerId(state),
      tricksWonByPlayer: tricksWonByPlayer(state.completedTricks),
    },
    publicAuctions: (options.publicAuctions ?? updateBotReviewPublicAuctions([], state)).map((auction) => ({
      roundNumber: auction.roundNumber,
      bids: auction.bids.map((bid) => ({ ...bid })),
    })),
    decisions: decisions.map(cloneScenario),
    ...(humanComment ? { humanComment } : {}),
  };
}

export function serializeBotReviewBundle(bundle: BotReviewBundleV2): string {
  return JSON.stringify(bundle, null, 2);
}

function reviewKnowledge(state: GameState): BotReviewKnowledgeV1 | undefined {
  if (state.phase !== "playing") return undefined;
  const knowledge = buildTrickKnowledge(state);
  return {
    voidSuitsByPlayer: knowledge.voidSuitsByPlayer,
    playedTrumps: cloneCards(knowledge.playedTrumps),
    masterCardsBySuit: Object.fromEntries(
      Object.entries(knowledge.masterCardsBySuit).map(([suit, card]) => [suit, card ? { ...card } : null]),
    ) as Record<Suit, Card | null>,
    cutRiskBySuit: Object.fromEntries(
      Object.entries(knowledge.cutRiskBySuit).map(([suit, risk]) => [suit, {
        level: risk.level,
        knownVoidOpponents: [...risk.knownVoidOpponents],
        knownVoidPartner: risk.knownVoidPartner,
      }]),
    ) as BotReviewKnowledgeV1["cutRiskBySuit"],
  };
}

export function captureBotReviewScenario(
  state: GameState,
  options: CaptureOptions,
): BotReviewScenarioV1 {
  if (state.phase !== "bidding" && state.phase !== "playing") {
    throw new Error("Bot review: la capture exige une decision active.");
  }
  const isCardDecision = state.phase === "playing";
  if (isCardDecision !== Boolean(options.chosenCard)) {
    throw new Error("Bot review: la decision ne correspond pas a la phase.");
  }
  if (!isCardDecision && !options.chosenBid) {
    throw new Error("Bot review: annonce choisie manquante.");
  }
  if (isCardDecision && options.biddingTrace) {
    throw new Error("Bot review: une trace d'enchere ne peut pas accompagner une decision carte.");
  }
  if (!isCardDecision && (options.trumpLead || options.monteCarlo)) {
    throw new Error("Bot review: une trace de carte exige une décision carte.");
  }
  const playerId = state.currentPlayerId;
  const trickNumber = state.completedTricks.length + 1;
  const isV3Bidding = Boolean(
    options.biddingTrace
    && "version" in options.biddingTrace
    && options.biddingTrace.version === 3,
  );
  const isV31Bidding = Boolean(
    options.biddingTrace
    && "doctrineVersion" in options.biddingTrace
    && options.biddingTrace.doctrineVersion === "3.1",
  );
  const botProfile = options.botProfile ?? state.botProfile ?? OFFICIAL_BOT_PROFILE_ID;
  const usesAdvancedRules = botProfile.startsWith("advanced_rules_v4") || botProfile === V5_BOT_PROFILE;
  return {
    version: 1,
    decisionId: `r${state.roundNumber}-t${trickNumber}-p${playerId}-d${options.decisionNumber}`,
    capturedAt: options.capturedAt ?? new Date().toISOString(),
    botProfile,
    playerId,
    phase: state.phase,
    roundNumber: state.roundNumber,
    trickNumber,
    startingPlayerId: state.startingPlayerId,
    settings: normalizeGameSettings(state.settings),
    ownHand: cloneCards(state.hands[playerId]),
    trump: state.trump,
    contractMode: reviewContractMode(state),
    contract: getCurrentContract(state) ? { ...getCurrentContract(state)! } : null,
    announcements: state.announcements ? publicAnnouncements(state.announcements) : undefined,
    belote: state.belote ? structuredClone(state.belote) : undefined,
    bids: state.bids.map((bid) => ({ ...bid })),
    currentTrick: cloneTrick(state.currentTrick),
    completedTricks: state.completedTricks.map(cloneTrick),
    totalScore: { ...state.totalScore },
    trickPoints: { ...state.trickPoints },
    roundScore: { ...state.roundScore },
    legalCards: isCardDecision ? cloneCards(playableCardsForCurrentPlayer(state)) : [],
    chosenCard: options.chosenCard ? { ...options.chosenCard } : null,
    chosenBid: options.chosenBid ? { ...options.chosenBid } : null,
    inactivePlayerId: inactivePlayerId(state),
    tricksWonByPlayer: tricksWonByPlayer(state.completedTricks),
    decisionEngine: botProfile === V5_BOT_PROFILE && isCardDecision
      ? V5_BOT_PROFILE
      : usesAdvancedRules
      ? "advanced_rules_v4"
      : isCardDecision
      ? "montecarlo_v1"
      : isV3Bidding
        ? isV31Bidding ? "auction_doctrine_v3_1" : "auction_doctrine_v3"
        : options.biddingTrace
          ? "human_doctrine_v2_comm"
          : "legacy_heuristic",
    elapsedMs: options.elapsedMs,
    trace: {
      source: usesAdvancedRules
        ? "advanced-rules-v4"
        : isCardDecision
        ? "monte-carlo-v1"
        : isV3Bidding
          ? "auction-doctrine-v3-conversation"
          : options.biddingTrace
            ? "human-doctrine-v2-communication"
            : "legacy-heuristic",
      knowledge: reviewKnowledge(state),
      bidding: options.biddingTrace,
      ...(options.trumpLead ? { trumpLead: { ...options.trumpLead } } : {}),
      ...(options.monteCarlo ? { monteCarlo: { ...options.monteCarlo } } : {}),
    },
  };
}

function assertCard(card: Card, label: string): void {
  if (!createDeck().some((candidate) => cardId(candidate) === cardId(card))) {
    throw new Error(`Bot review: ${label} invalide.`);
  }
}

export function validateBotReviewScenario(scenario: BotReviewScenarioV1): void {
  if (scenario.version !== 1) throw new Error("Bot review: version non supportee.");
  if (![0, 1, 2, 3].includes(scenario.playerId)) throw new Error("Bot review: playerId invalide.");
  if (!scenario.decisionId) throw new Error("Bot review: decisionId manquant.");
  scenario.ownHand.forEach((card) => assertCard(card, "carte de la main"));
  scenario.legalCards.forEach((card) => assertCard(card, "carte legale"));
  if (scenario.phase === "playing") {
    if (!scenario.chosenCard || scenario.chosenBid) throw new Error("Bot review: decision carte invalide.");
    assertCard(scenario.chosenCard, "carte choisie");
    const handIds = new Set(scenario.ownHand.map(cardId));
    const legalIds = new Set(scenario.legalCards.map(cardId));
    if (!handIds.has(cardId(scenario.chosenCard)) || !legalIds.has(cardId(scenario.chosenCard))) {
      throw new Error("Bot review: la carte choisie n'est pas legale.");
    }
  } else if (!scenario.chosenBid || scenario.chosenCard || scenario.legalCards.length > 0) {
    throw new Error("Bot review: decision d'annonce invalide.");
  }
}

export function botReviewScenarioToGameState(scenario: BotReviewScenarioV1): GameState {
  validateBotReviewScenario(scenario);
  const hands: GameState["hands"] = { 0: [], 1: [], 2: [], 3: [] };
  hands[scenario.playerId] = cloneCards(scenario.ownHand);
  const state: GameState = {
    settings: normalizeGameSettings(scenario.settings),
    phase: scenario.phase,
    roundNumber: scenario.roundNumber,
    startingPlayerId: scenario.startingPlayerId,
    totalScore: { ...scenario.totalScore },
    roundHistory: [],
    winnerTeam: null,
    trump: scenario.trump,
    contractMode: scenario.contractMode ?? resolveContractMode(scenario.contract ?? {}),
    hands,
    currentPlayerId: scenario.playerId,
    currentTrick: cloneTrick(scenario.currentTrick),
    completedTricks: scenario.completedTricks.map(cloneTrick),
    bids: scenario.bids.map((bid) => ({ ...bid })),
    contract: scenario.contract ? { ...scenario.contract } : null,
    announcements: scenario.announcements ? publicAnnouncements(scenario.announcements) : undefined,
    belote: scenario.belote ? structuredClone(scenario.belote) : undefined,
    result: null,
    trickPoints: { ...scenario.trickPoints },
    roundScore: { ...scenario.roundScore },
    message: `Bot review ${scenario.decisionId}`,
  };
  if (scenario.phase === "playing") {
    const computedLegal = playableCardsForCurrentPlayer(state).map(cardId).sort();
    const capturedLegal = scenario.legalCards.map(cardId).sort();
    if (JSON.stringify(computedLegal) !== JSON.stringify(capturedLegal)) {
      throw new Error("Bot review: legalCards ne correspond pas a la position.");
    }
  }
  return state;
}

export function serializeBotReviewScenario(
  scenario: BotReviewScenarioV1,
  humanComment?: string,
): string {
  return JSON.stringify({
    ...scenario,
    ...(humanComment?.trim() ? { humanComment: humanComment.trim() } : {}),
  }, null, 2);
}
