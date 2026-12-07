import { createDeck, sameCard } from "@/engine/cards";
import { playableCardsForCurrentPlayer, playCard } from "@/engine/game";
import { cardPoints, compareCards, getTrickWinner, playerTeam } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import { resolveContractMode } from "@/engine/contractMode";
import type { Card, GameState, PlayerId, Suit, TeamId } from "@/engine/types";
import { getBotProfile } from "@/bots/profiles";
import { chooseProfileCardToPlay } from "@/bots/strategy/cardStrategy";
import { chooseAdvancedModeCard } from "@/bots/strategy/advancedModeCard";
import { buildTrickKnowledge, type TrickKnowledge } from "@/bots/strategy/trickKnowledge";
import { inactivePlayerId } from "@/engine/activePlayers";
import { prepareConstrainedDeal } from "@/bots/strategy/constrainedDeal";
import type { TacticalPreference } from "@/bots/strategy/tacticalCardPreference";

const PLAYERS: PlayerId[] = [0, 1, 2, 3];
const MONTE_CARLO_TOTAL_BUDGET = 80;
const MONTE_CARLO_V2_TOTAL_BUDGET = 96;
const MAX_CANDIDATES = 4;
const MAX_V2_CANDIDATES = 5;

export type RolloutLead = (state: GameState) => Card | undefined;

type MonteCarloOptions = {
  totalBudget?: number;
  constrained?: (trace: ConstrainedMonteCarloTrace) => void;
  explain?: boolean;
  tactic?: TacticalPreference;
  prudent?: boolean;
  rolloutLead?: RolloutLead;
};

export type CandidateScore = {
  card: Card;
  utility: number;
  trickDifferential: number;
  nextTricksWon: number;
  contractWins: number;
};

export type ConstrainedMonteCarloTrace = {
  candidates: number;
  targetWorlds: number;
  attemptedWorlds: number;
  validWorlds: number;
  rejectedWorlds: number;
  fallback?: "no-feasible-assignment" | "no-valid-world-in-budget";
  scores?: CandidateScore[];
  plannedRolloutLeads?: number;
  selection?: {
    reason: "simulated-best" | "tactical-near-tie" | "few-worlds";
    simulatedBest: Card;
    preferred?: TacticalPreference;
    gap?: number;
    tolerance?: number;
    pairedStandardError?: number;
  };
};

export function chooseTacticalScore(
  candidates: Card[], values: number[][], best: number, preferred: TacticalPreference | undefined,
  valid: number, target: number,
): NonNullable<ConstrainedMonteCarloTrace["selection"]> {
  const simulatedBest = candidates[best];
  const minimum = Math.min(target, Math.max(4, Math.ceil(target / 4)));
  if (valid < minimum) return { reason: "few-worlds", simulatedBest, preferred };
  const preferredIndex = preferred ? candidates.findIndex(card => sameCard(card, preferred.card)) : -1;
  if (preferredIndex < 0 || preferredIndex === best) return { reason: "simulated-best", simulatedBest, preferred };
  const differences = values[best].map((score, i) => score - values[preferredIndex][i]);
  const gap = differences.reduce((sum, score) => sum + score, 0) / valid;
  const pairedStandardError = Math.sqrt(differences.reduce((sum, score) => sum + (score - gap) ** 2, 0)
    / (valid * Math.max(1, valid - 1)));
  const tolerance = Math.max(4, Math.min(12, 1.96 * pairedStandardError));
  return { reason: gap <= tolerance ? "tactical-near-tie" : "simulated-best",
    simulatedBest, preferred, gap, tolerance, pairedStandardError };
}

function tacticalFallback(tactic: TacticalPreference | undefined, heuristic: Card): Card {
  return tactic && !("evidence" in tactic && tactic.evidence === "probable") ? tactic.card : heuristic;
}

function includeTacticalCandidate(candidates: Card[], tactic?: TacticalPreference): Card[] {
  if (!tactic || candidates.some(card => sameCard(card, tactic.card))) return candidates;
  return [...candidates.slice(0, MAX_CANDIDATES - 1), tactic.card];
}

function cardKey(card: Card): string {
  return `${card.rank}-${card.suit}`;
}

function containsCard(cards: Card[], card: Card): boolean {
  return cards.some((knownCard) => sameCard(knownCard, card));
}

function createSeededRandom(seed: number): () => number {
  let value = seed;

  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function hashVisibleState(state: GameState): number {
  const currentPlayerHand = state.hands[state.currentPlayerId].map(cardKey).sort().join("|");
  const currentTrick = state.currentTrick.cards
    .map((played) => `${played.playerId}:${cardKey(played.card)}`)
    .join("|");
  const completedTricks = state.completedTricks
    .flatMap((trick) => trick.cards.map((played) => `${played.playerId}:${cardKey(played.card)}`))
    .join("|");
  const mode = resolveContractMode(state);
  const text = [
    state.currentPlayerId,
    mode?.kind,
    mode?.kind === "suit" ? mode.suit : "",
    state.completedTricks.length,
    currentPlayerHand,
    currentTrick,
    completedTricks,
    state.trickPoints[0],
    state.trickPoints[1],
  ].join("::");

  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function shuffleCards(cards: Card[], random: () => number): Card[] {
  const shuffled = [...cards];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function knownCardsForCurrentPlayer(state: GameState): Card[] {
  return [
    ...state.hands[state.currentPlayerId],
    ...state.currentTrick.cards.map((played) => played.card),
    ...state.completedTricks.flatMap((trick) => trick.cards.map((played) => played.card)),
  ];
}

function publicRemainingCardCount(state: GameState, playerId: PlayerId): number {
  // The inactive partner of a Générale never plays a card. Their full quota
  // is public, including in a Bot Review replay without the original hand.
  if (playerId === inactivePlayerId(state)) return 8;
  const alreadyPlayedCurrentTrick = state.currentTrick.cards.some(
    (played) => played.playerId === playerId,
  );
  return Math.max(0, 8 - state.completedTricks.length - (alreadyPlayedCurrentTrick ? 1 : 0));
}

function createPlausibleState(state: GameState, random: () => number): GameState | null {
  const knownCards = knownCardsForCurrentPlayer(state);
  const unknownCards = createDeck().filter((card) => !containsCard(knownCards, card));
  const shuffledUnknownCards = shuffleCards(unknownCards, random);
  let cursor = 0;

  const hands: GameState["hands"] = {
    0: [],
    1: [],
    2: [],
    3: [],
  };

  for (const playerId of PLAYERS) {
    if (playerId === state.currentPlayerId) {
      hands[playerId] = [...state.hands[playerId]];
      continue;
    }

    const cardCount = publicRemainingCardCount(state, playerId);
    hands[playerId] = shuffledUnknownCards.slice(cursor, cursor + cardCount);
    cursor += cardCount;
  }

  if (cursor !== shuffledUnknownCards.length) {
    return null;
  }

  return {
    ...state,
    hands,
  };
}

function emptyVoidSuits(): Record<PlayerId, Set<Suit>> {
  return {
    0: new Set<Suit>(),
    1: new Set<Suit>(),
    2: new Set<Suit>(),
    3: new Set<Suit>(),
  };
}

function addVoidSuitsFromTrick(
  voidSuits: Record<PlayerId, Set<Suit>>,
  trick: GameState["currentTrick"],
): void {
  if (trick.cards.length < 2) return;

  const leadSuit = trick.cards[0].card.suit;

  for (const played of trick.cards.slice(1)) {
    if (played.card.suit !== leadSuit) {
      voidSuits[played.playerId].add(leadSuit);
    }
  }
}

function inferVoidSuits(state: GameState): Record<PlayerId, Set<Suit>> {
  const voidSuits = emptyVoidSuits();

  // Off-suit cards do not reveal hand distribution when following suit is optional.
  if (!resolveGameRules(state.settings).cardPlay.mustFollowSuit) return voidSuits;

  for (const trick of state.completedTricks) {
    addVoidSuitsFromTrick(voidSuits, trick);
  }

  addVoidSuitsFromTrick(voidSuits, state.currentTrick);

  return voidSuits;
}

function playerWeightForCard(state: GameState, playerId: PlayerId, card: Card): number {
  if (!state.contract || !state.trump) return 1;

  const isContractTeam = playerTeam(playerId) === state.contract.teamId;
  const isTaker = playerId === state.contract.playerId;
  let weight = 1;

  if (card.suit === state.trump) {
    if (isContractTeam) weight += 0.45;
    if (isTaker) weight += 0.25;
    if (!isContractTeam && state.contract.status !== "normal") weight += 0.15;
  }

  if (card.suit !== state.trump && (card.rank === "A" || card.rank === "10")) {
    weight += isContractTeam ? 0.2 : 0.1;
  }

  return weight;
}

function chooseWeightedPlayer(
  state: GameState,
  card: Card,
  players: PlayerId[],
  random: () => number,
): PlayerId {
  const weightedPlayers = players.map((playerId) => ({
    playerId,
    weight: playerWeightForCard(state, playerId, card),
  }));
  const totalWeight = weightedPlayers.reduce((total, player) => total + player.weight, 0);
  let cursor = random() * totalWeight;

  for (const player of weightedPlayers) {
    cursor -= player.weight;
    if (cursor <= 0) return player.playerId;
  }

  return weightedPlayers[weightedPlayers.length - 1].playerId;
}

function possiblePlayersForCard(
  state: GameState,
  card: Card,
  quotas: Record<PlayerId, number>,
  voidSuits: Record<PlayerId, Set<Suit>>,
): PlayerId[] {
  return PLAYERS.filter(
    (playerId) =>
      playerId !== state.currentPlayerId &&
      quotas[playerId] > 0 &&
      !voidSuits[playerId].has(card.suit),
  );
}

function dealPlausibleHandsV2(
  state: GameState,
  unknownCards: Card[],
  random: () => number,
): GameState["hands"] | null {
  const voidSuits = inferVoidSuits(state);
  const quotas: Record<PlayerId, number> = {
    0: state.currentPlayerId === 0 ? 0 : publicRemainingCardCount(state, 0),
    1: state.currentPlayerId === 1 ? 0 : publicRemainingCardCount(state, 1),
    2: state.currentPlayerId === 2 ? 0 : publicRemainingCardCount(state, 2),
    3: state.currentPlayerId === 3 ? 0 : publicRemainingCardCount(state, 3),
  };
  const hands: GameState["hands"] = {
    0: state.currentPlayerId === 0 ? [...state.hands[0]] : [],
    1: state.currentPlayerId === 1 ? [...state.hands[1]] : [],
    2: state.currentPlayerId === 2 ? [...state.hands[2]] : [],
    3: state.currentPlayerId === 3 ? [...state.hands[3]] : [],
  };
  const constrainedCards = shuffleCards(unknownCards, random).sort((first, second) => {
    const firstOptions = possiblePlayersForCard(state, first, quotas, voidSuits).length;
    const secondOptions = possiblePlayersForCard(state, second, quotas, voidSuits).length;
    return firstOptions - secondOptions;
  });

  for (const card of constrainedCards) {
    const eligiblePlayers = possiblePlayersForCard(state, card, quotas, voidSuits);
    const fallbackPlayers = PLAYERS.filter(
      (playerId) => playerId !== state.currentPlayerId && quotas[playerId] > 0,
    );
    const players = eligiblePlayers.length > 0 ? eligiblePlayers : fallbackPlayers;

    if (players.length === 0) return null;

    const playerId = chooseWeightedPlayer(state, card, players, random);
    hands[playerId].push(card);
    quotas[playerId] -= 1;
  }

  return PLAYERS.every((playerId) => quotas[playerId] === 0) ? hands : null;
}

function createPlausibleStateV2(state: GameState, random: () => number): GameState | null {
  const knownCards = knownCardsForCurrentPlayer(state);
  const unknownCards = createDeck().filter((card) => !containsCard(knownCards, card));

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const hands = dealPlausibleHandsV2(state, unknownCards, random);

    if (hands) {
      return {
        ...state,
        hands,
      };
    }
  }

  return createPlausibleState(state, random);
}

function currentWinnerCard(state: GameState): Card | null {
  if (!state.trump || state.currentTrick.cards.length === 0) return null;

  const winnerId = getTrickWinner(state.currentTrick, state.trump);
  return state.currentTrick.cards.find((played) => played.playerId === winnerId)?.card ?? null;
}

function wouldWinCurrentTrick(card: Card, state: GameState): boolean {
  if (!state.trump || state.currentTrick.cards.length === 0) return true;

  const currentWinner = currentWinnerCard(state);
  if (!currentWinner) return true;

  return compareCards(card, currentWinner, state.currentTrick.cards[0].card.suit, state.trump) > 0;
}

function lowestPointCard(cards: Card[], trump: Suit): Card {
  return [...cards].sort((first, second) => cardPoints(first, trump) - cardPoints(second, trump))[0];
}

function highestPointCard(cards: Card[], trump: Suit): Card {
  return [...cards].sort((first, second) => cardPoints(second, trump) - cardPoints(first, trump))[0];
}

function uniqueCards(cards: Card[]): Card[] {
  const seen = new Set<string>();
  const unique: Card[] = [];

  for (const card of cards) {
    const key = cardKey(card);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(card);
    }
  }

  return unique;
}

function isMasterCard(card: Card, knowledge: TrickKnowledge): boolean {
  const master = knowledge.masterCardsBySuit[card.suit];
  return Boolean(master && sameCard(master, card));
}

function isProtectedPointCard(card: Card, trump: Suit, knowledge: TrickKnowledge): boolean {
  if (card.suit === trump) {
    return card.rank === "J" || card.rank === "9" || card.rank === "A";
  }

  if (card.rank !== "A" && card.rank !== "10") return false;
  if (isMasterCard(card, knowledge) && knowledge.cutRiskBySuit[card.suit].level !== "high") return true;

  return knowledge.cutRiskBySuit[card.suit].level === "low";
}

function chooseBestDiscardCandidate(cards: Card[], trump: Suit, knowledge: TrickKnowledge): Card | null {
  if (cards.length === 0) return null;

  return [...cards].sort((first, second) => {
    const firstScore =
      cardPoints(first, trump) +
      (isMasterCard(first, knowledge) ? 10 : 0) +
      (isProtectedPointCard(first, trump, knowledge) ? 8 : 0) -
      (knowledge.deadSuits.includes(first.suit) ? 4 : 0) -
      (knowledge.weakenedSuits.includes(first.suit) ? 2 : 0) -
      (first.suit !== trump && knowledge.cutRiskBySuit[first.suit].level === "high" ? 2 : 0);
    const secondScore =
      cardPoints(second, trump) +
      (isMasterCard(second, knowledge) ? 10 : 0) +
      (isProtectedPointCard(second, trump, knowledge) ? 8 : 0) -
      (knowledge.deadSuits.includes(second.suit) ? 4 : 0) -
      (knowledge.weakenedSuits.includes(second.suit) ? 2 : 0) -
      (second.suit !== trump && knowledge.cutRiskBySuit[second.suit].level === "high" ? 2 : 0);

    return firstScore - secondScore;
  })[0];
}

function chooseSupportCandidate(cards: Card[], trump: Suit, knowledge: TrickKnowledge): Card | null {
  const supportCards = cards
    .filter((card) => cardPoints(card, trump) >= 10)
    .filter((card) => !isMasterCard(card, knowledge) || knowledge.weakenedSuits.includes(card.suit));

  return supportCards.length > 0 ? lowestPointCard(supportCards, trump) : null;
}

function chooseSafeMasterLeadCandidate(cards: Card[], trump: Suit, knowledge: TrickKnowledge): Card | null {
  const masters = cards
    .filter((card) => card.suit !== trump)
    .filter((card) => isMasterCard(card, knowledge))
    .filter(
      (card) =>
        knowledge.cutRiskBySuit[card.suit].level !== "high" ||
        knowledge.weakenedSuits.includes(card.suit) ||
        knowledge.deadSuits.includes(card.suit),
    );

  return masters.length > 0 ? highestPointCard(masters, trump) : null;
}

function chooseTrumpPressureCandidate(cards: Card[], trump: Suit, knowledge: TrickKnowledge): Card | null {
  const trumps = cards.filter((card) => card.suit === trump);
  if (trumps.length === 0) return null;
  if (knowledge.remainingTrumps.length <= trumps.length) return null;

  const strongTrump = trumps.filter((card) => card.rank === "J" || card.rank === "9" || card.rank === "A");
  return strongTrump.length > 0 ? highestPointCard(strongTrump, trump) : null;
}

function chooseLateRoundCashCandidate(cards: Card[], trump: Suit, knowledge: TrickKnowledge): Card | null {
  const lateCash = cards
    .filter((card) => cardPoints(card, trump) >= 10)
    .filter((card) => isMasterCard(card, knowledge) || card.suit === trump)
    .filter((card) => card.suit === trump || knowledge.weakenedSuits.includes(card.suit));

  return lateCash.length > 0 ? highestPointCard(lateCash, trump) : null;
}

function isLateRound(state: GameState): boolean {
  return state.completedTricks.length >= 5 || state.hands[state.currentPlayerId].length <= 3;
}

function filterDominatedCandidates(
  state: GameState,
  candidates: Card[],
  knowledge: TrickKnowledge,
): Card[] {
  if (!state.trump) return candidates;

  const playableCards = playableCardsForCurrentPlayer(state);
  const partnerAlreadyWinning =
    state.currentTrick.cards.length > 0 &&
    playerTeam(getTrickWinner(state.currentTrick, state.trump)) === playerTeam(state.currentPlayerId);

  const hasSafeNonWinningAlternative = (card: Card) =>
    playableCards.some(
      (other) =>
        !sameCard(other, card) &&
        !wouldWinCurrentTrick(other, state) &&
        !isProtectedPointCard(other, state.trump as Suit, knowledge),
    );
  const hasSaferPartnerFeedOrDiscard = (card: Card) =>
    playableCards.some(
      (other) =>
        !sameCard(other, card) &&
        !wouldWinCurrentTrick(other, state) &&
        (!isProtectedPointCard(other, state.trump as Suit, knowledge) ||
          cardPoints(other, state.trump as Suit) >= 10),
    );
  const hasAlternativePointFeed = (card: Card) =>
    playableCards.some(
      (other) =>
        !sameCard(other, card) &&
        !wouldWinCurrentTrick(other, state) &&
        cardPoints(other, state.trump as Suit) >= 10 &&
        cardPoints(other, state.trump as Suit) <= cardPoints(card, state.trump as Suit),
    );

  const safeLeadAlternatives = playableCards.filter(
    (other) =>
      !isProtectedPointCard(other, state.trump as Suit, knowledge) ||
      isMasterCard(other, knowledge) ||
      other.suit === state.trump,
  );

  const filtered = candidates.filter((candidate) => {
    if (
      partnerAlreadyWinning &&
      wouldWinCurrentTrick(candidate, state) &&
      playableCards.length > 1 &&
      hasSafeNonWinningAlternative(candidate)
    ) {
      return false;
    }

    if (
      state.currentTrick.cards.length === 0 &&
      candidate.suit !== state.trump &&
      (candidate.rank === "A" || candidate.rank === "10") &&
      (knowledge.cutRiskBySuit[candidate.suit].level === "high" ||
        (isProtectedPointCard(candidate, state.trump as Suit, knowledge) &&
          knowledge.cutRiskBySuit[candidate.suit].level === "medium")) &&
      safeLeadAlternatives.some((other) => !sameCard(other, candidate))
    ) {
      return false;
    }

    if (
      partnerAlreadyWinning &&
      !wouldWinCurrentTrick(candidate, state) &&
      isProtectedPointCard(candidate, state.trump as Suit, knowledge) &&
      (cardPoints(candidate, state.trump as Suit) < 10 || hasAlternativePointFeed(candidate)) &&
      hasSaferPartnerFeedOrDiscard(candidate)
    ) {
      return false;
    }

    return true;
  });

  return filtered.length > 0 ? filtered : candidates;
}

function monteCarloCandidates(state: GameState, heuristicCard: Card): Card[] {
  if (!state.trump) return [heuristicCard];

  const playableCards = playableCardsForCurrentPlayer(state);
  const winningCards = playableCards.filter((card) => wouldWinCurrentTrick(card, state));
  const losingCards = playableCards.filter((card) => !wouldWinCurrentTrick(card, state));

  const candidates = uniqueCards([
    heuristicCard,
    lowestPointCard(playableCards, state.trump),
    highestPointCard(playableCards, state.trump),
    ...(winningCards.length > 0 ? [lowestPointCard(winningCards, state.trump)] : []),
    ...(losingCards.length > 0 ? [lowestPointCard(losingCards, state.trump)] : []),
  ]);

  return candidates.slice(0, MAX_CANDIDATES);
}

export function getMonteCarloV2Candidates(state: GameState, heuristicCard: Card): Card[] {
  if (!state.trump) return [heuristicCard];

  const playableCards = playableCardsForCurrentPlayer(state);
  const winningCards = playableCards.filter((card) => wouldWinCurrentTrick(card, state));
  const losingCards = playableCards.filter((card) => !wouldWinCurrentTrick(card, state));
  const pointCards = playableCards.filter((card) => cardPoints(card, state.trump as Suit) >= 10);
  const knowledge = buildTrickKnowledge(state);
  const partnerAlreadyWinning =
    state.currentTrick.cards.length > 0 &&
    playerTeam(getTrickWinner(state.currentTrick, state.trump)) === playerTeam(state.currentPlayerId);

  const safeMasterLead =
    state.currentTrick.cards.length === 0
      ? chooseSafeMasterLeadCandidate(playableCards, state.trump, knowledge)
      : null;
  const supportCard =
    partnerAlreadyWinning && currentTrickPoints(state) >= 10
      ? chooseSupportCandidate(playableCards, state.trump, knowledge)
      : null;
  const prudentDiscard = chooseBestDiscardCandidate(losingCards, state.trump, knowledge);
  const trumpPressure =
    state.currentTrick.cards.length === 0 ? chooseTrumpPressureCandidate(playableCards, state.trump, knowledge) : null;
  const lateRoundCash =
    isLateRound(state) && state.currentTrick.cards.length === 0
      ? chooseLateRoundCashCandidate(playableCards, state.trump, knowledge)
      : null;

  const candidates = uniqueCards([
    heuristicCard,
    lowestPointCard(playableCards, state.trump),
    highestPointCard(playableCards, state.trump),
    ...(winningCards.length > 0 ? [lowestPointCard(winningCards, state.trump)] : []),
    ...(winningCards.length > 0 ? [highestPointCard(winningCards, state.trump)] : []),
    ...(losingCards.length > 0 ? [lowestPointCard(losingCards, state.trump)] : []),
    ...(pointCards.length > 0 ? [lowestPointCard(pointCards, state.trump)] : []),
    ...(safeMasterLead ? [safeMasterLead] : []),
    ...(supportCard ? [supportCard] : []),
    ...(prudentDiscard ? [prudentDiscard] : []),
    ...(trumpPressure ? [trumpPressure] : []),
    ...(lateRoundCash ? [lateRoundCash] : []),
  ]);

  return filterDominatedCandidates(state, candidates, knowledge).slice(0, MAX_V2_CANDIDATES);
}

function currentTrickPoints(state: GameState): number {
  if (!state.trump) return 0;

  return state.currentTrick.cards.reduce(
    (total, played) => total + cardPoints(played.card, state.trump as Suit),
    0,
  );
}

function shouldUseMonteCarlo(state: GameState, playableCards: Card[]): boolean {
  if (playableCards.length <= 1) return false;
  if (state.completedTricks.length >= 7) return false;

  const partnerAlreadyWinning =
    state.trump &&
    state.currentTrick.cards.length > 0 &&
    playerTeam(getTrickWinner(state.currentTrick, state.trump)) === playerTeam(state.currentPlayerId);

  if (partnerAlreadyWinning && playableCards.every((card) => cardPoints(card, state.trump as Suit) < 10)) {
    return false;
  }

  return playableCards.length >= 3 || state.currentTrick.cards.length >= 2;
}

function hasContractPressure(state: GameState): boolean {
  if (!state.contract) return false;
  if (state.contract.status !== "normal") return true;

  const contractTeamPoints = state.trickPoints[state.contract.teamId];
  const remainingTricks = 8 - state.completedTricks.length;

  return (
    state.completedTricks.length >= 4 ||
    contractTeamPoints >= state.contract.value - 35 ||
    remainingTricks <= 3
  );
}

function shouldUseMonteCarloV2(state: GameState, playableCards: Card[]): boolean {
  if (playableCards.length <= 1) return false;
  if (state.completedTricks.length >= 7) return false;
  if (!state.trump) return false;

  const partnerAlreadyWinning =
    state.currentTrick.cards.length > 0 &&
    playerTeam(getTrickWinner(state.currentTrick, state.trump)) === playerTeam(state.currentPlayerId);

  if (partnerAlreadyWinning && playableCards.every((card) => cardPoints(card, state.trump as Suit) < 10)) {
    return false;
  }

  const winningCards = playableCards.filter((card) => wouldWinCurrentTrick(card, state));
  const losingCards = playableCards.filter((card) => !wouldWinCurrentTrick(card, state));
  const pointSpread =
    cardPoints(highestPointCard(playableCards, state.trump), state.trump) -
    cardPoints(lowestPointCard(playableCards, state.trump), state.trump);

  return (
    currentTrickPoints(state) >= 10 ||
    (winningCards.length > 0 && losingCards.length > 0) ||
    hasContractPressure(state) ||
    pointSpread >= 10 ||
    playableCards.length >= 4
  );
}

function rolloutRound(state: GameState, lead?: RolloutLead): GameState {
  let nextState = state;
  const rolloutProfile = getBotProfile("main");
  let guard = 0;

  while (nextState.phase === "playing" && guard < 40) {
    const card = (nextState.currentTrick.cards.length === 0 ? lead?.(nextState) : undefined)
      ?? chooseProfileCardToPlay(nextState, rolloutProfile);
    nextState = playCard(nextState, nextState.currentPlayerId, card);
    guard += 1;
  }

  return nextState;
}

function teamScore(state: GameState, teamId: TeamId): number {
  const opponentTeam = teamId === 0 ? 1 : 0;

  if (state.result?.kind === "played") {
    return state.result.roundScore[teamId] - state.result.roundScore[opponentTeam];
  }

  return state.trickPoints[teamId] - state.trickPoints[opponentTeam];
}

function teamScoreV2(state: GameState, teamId: TeamId): number {
  const opponentTeam = teamId === 0 ? 1 : 0;
  const trickDiff = state.trickPoints[teamId] - state.trickPoints[opponentTeam];

  if (state.result?.kind === "played") {
    const contractTeam = state.result.contract.teamId;
    const contractWeight = state.result.contract.value * state.result.multiplier;
    const roundDiff =
      state.result.roundScore[teamId] - state.result.roundScore[opponentTeam];

    if (contractTeam === teamId) {
      return state.result.contractSucceeded
        ? roundDiff + contractWeight * 1.5 + trickDiff * 0.2
        : roundDiff - contractWeight * 1.8 + trickDiff * 0.2;
    }

    return state.result.contractSucceeded
      ? roundDiff - contractWeight * 1.5 + trickDiff * 0.2
      : roundDiff + contractWeight * 1.8 + trickDiff * 0.2;
  }

  return trickDiff;
}

function immediateCandidateAdjustment(state: GameState, candidate: Card, teamId: TeamId): number {
  if (!state.trump) return 0;

  const points = cardPoints(candidate, state.trump);
  const wins = wouldWinCurrentTrick(candidate, state);
  const trickValue = currentTrickPoints(state) + points;

  if (state.currentTrick.cards.length === 0) {
    return points >= 10 && state.contract?.teamId !== teamId ? -points * 0.25 : 0;
  }

  const currentWinnerId = getTrickWinner(state.currentTrick, state.trump);
  const partnerIsWinning = playerTeam(currentWinnerId) === teamId;

  if (!wins && !partnerIsWinning && points >= 10) {
    return -points * 0.9;
  }

  if (wins && trickValue >= 10) {
    return trickValue * 0.35;
  }

  if (partnerIsWinning && points >= 10) {
    return points * 0.25;
  }

  return 0;
}

function scoreCandidate(
  state: GameState,
  candidate: Card,
  samples: number,
  baseSeed: number,
): number {
  const teamId = playerTeam(state.currentPlayerId);
  let totalScore = 0;
  let completedSamples = 0;

  for (let sampleIndex = 0; sampleIndex < samples; sampleIndex += 1) {
    const random = createSeededRandom(baseSeed + sampleIndex);
    const plausibleState = createPlausibleState(state, random);

    if (!plausibleState) continue;

    const afterCandidate = playCard(plausibleState, plausibleState.currentPlayerId, candidate);
    const finalState = rolloutRound(afterCandidate);

    totalScore += teamScore(finalState, teamId);
    completedSamples += 1;
  }

  return completedSamples === 0 ? Number.NEGATIVE_INFINITY : totalScore / completedSamples;
}

function scoreCandidateV2(
  state: GameState,
  candidate: Card,
  samples: number,
  baseSeed: number,
): number {
  const teamId = playerTeam(state.currentPlayerId);
  let totalScore = 0;
  let completedSamples = 0;

  for (let sampleIndex = 0; sampleIndex < samples; sampleIndex += 1) {
    const random = createSeededRandom(baseSeed + sampleIndex);
    const plausibleState = createPlausibleStateV2(state, random);

    if (!plausibleState) continue;

    const afterCandidate = playCard(plausibleState, plausibleState.currentPlayerId, candidate);
    const finalState = rolloutRound(afterCandidate);

    totalScore +=
      teamScoreV2(finalState, teamId) +
      immediateCandidateAdjustment(state, candidate, teamId);
    completedSamples += 1;
  }

  return completedSamples === 0 ? Number.NEGATIVE_INFINITY : totalScore / completedSamples;
}

function chooseWithConstrainedWorlds(
  state: GameState, candidates: Card[], heuristic: Card, samples: number, seed: number,
  utility: (state: GameState, team: TeamId) => number, rollout: (state: GameState, lead?: RolloutLead) => GameState,
  options: MonteCarloOptions & Required<Pick<MonteCarloOptions, "constrained">>, useAuctionPrior: boolean,
): Card {
  const report = options.constrained;
  const team = playerTeam(state.currentPlayerId);
  const announcedTrump = new Set<PlayerId>();
  if (useAuctionPrior) for (const bid of state.bids) {
    if (bid.action !== "bid" && bid.action !== "capot" && bid.action !== "generale") continue;
    const announced = resolveContractMode(bid);
    if (announced?.kind === "suit" && announced.suit === state.trump) announcedTrump.add(bid.playerId);
  }
  const deals = prepareConstrainedDeal(state, useAuctionPrior ? (player, card) =>
    playerWeightForCard(state, player, card) * (card.suit === state.trump && announcedTrump.has(player) ? 1.15 : 1)
    : undefined);
  const trace: ConstrainedMonteCarloTrace = { candidates: candidates.length, targetWorlds: samples,
    attemptedWorlds: 0, validWorlds: 0, rejectedWorlds: 0 };
  if (!deals.hasAssignments) {
    report({ ...trace, fallback: "no-feasible-assignment" });
    return tacticalFallback(options.tactic, heuristic);
  }
  let plannedRolloutLeads = 0;
  const plannedLead = options.rolloutLead && ((next: GameState) => {
    const lead = options.rolloutLead?.(next);
    if (lead) plannedRolloutLeads++;
    return lead;
  });
  const scores = candidates.map(() => 0);
  const paired = options.tactic ? candidates.map((): number[] => []) : [];
  const details = options.explain ? candidates.map(card => ({
    card, utility: 0, trickDifferential: 0, nextTricksWon: 0, contractWins: 0,
  })) : undefined;
  // The number of rollouts remains capped by the original V4 budget. A rejected
  // world is cheap, but sampling attempts are also bounded separately.
  for (let i = 0; i < samples * 2 && trace.validWorlds < samples; i++) {
    trace.attemptedWorlds++;
    const world = deals.sample(createSeededRandom(seed + i));
    if (!world) {
      trace.rejectedWorlds++;
      continue;
    }
    trace.validWorlds++;
    const plausible = { ...state, ...world };
    for (const [index, card] of candidates.entries()) {
      const end = rollout(playCard(plausible, plausible.currentPlayerId, card), plannedLead);
      const score = utility(end, team);
      scores[index] += score;
      paired[index]?.push(score);
      const detail = details?.[index];
      if (detail && end.result?.kind === "played") {
        const other = team === 0 ? 1 : 0;
        detail.trickDifferential += end.result.trickPointsByTeam[team] - end.result.trickPointsByTeam[other];
        const next = end.completedTricks[state.completedTricks.length + 1];
        if (next && playerTeam(next.winnerId) === team) detail.nextTricksWon++;
        if (end.result.contractSucceeded === (end.result.contract.teamId === team)) detail.contractWins++;
      }
    }
  }
  if (!trace.validWorlds) {
    report({ ...trace, fallback: "no-valid-world-in-budget" });
    return tacticalFallback(options.tactic, heuristic);
  }
  if (details) trace.scores = details.map((detail, i) => ({
    ...detail, utility: scores[i] / trace.validWorlds, trickDifferential: detail.trickDifferential / trace.validWorlds,
  }));
  if (plannedLead) trace.plannedRolloutLeads = plannedRolloutLeads;
  const best = scores.indexOf(Math.max(...scores));
  if (options.prudent) trace.selection = chooseTacticalScore(candidates, paired, best, options.tactic, trace.validWorlds, samples);
  report(trace);
  if (trace.selection?.reason === "few-worlds") return tacticalFallback(options.tactic, heuristic);
  if (trace.selection?.reason === "tactical-near-tie") return options.tactic!.card;
  return candidates[best];
}

/** Diagnostic only. Check the distributions that the unmodified V4 samplers would accept. */
export function auditLegacyWorlds(state: GameState, worlds: number): { valid: number; invalid: number } {
  const deals = prepareConstrainedDeal(state);
  const mode = resolveContractMode(state);
  const advanced = mode?.kind !== "suit" || state.contract?.kind === "capot" || state.contract?.kind === "generale"
    || state.contract?.status === "coinched" || state.contract?.status === "surcoinched";
  const seed = hashVisibleState(state);
  let valid = 0;
  let invalid = 0;
  for (let i = 0; i < worlds; i++) {
    const make = advanced ? createPlausibleStateV2 : createPlausibleState;
    const world = make(state, createSeededRandom(seed + i));
    if (world && deals.validate(world.hands)) valid++;
    else invalid++;
  }
  return { valid, invalid };
}

export function chooseMonteCarloCardToPlay(
  state: GameState,
  options: MonteCarloOptions = {},
): Card {
  const heuristicCard = chooseProfileCardToPlay(state, getBotProfile("main"));
  const playableCards = playableCardsForCurrentPlayer(state);

  if (!shouldUseMonteCarlo(state, playableCards)) {
    return tacticalFallback(options.tactic, heuristicCard);
  }

  const candidates = includeTacticalCandidate(monteCarloCandidates(state, heuristicCard), options.tactic);
  const samplesPerCandidate = Math.max(
    1,
    Math.floor((options.totalBudget ?? MONTE_CARLO_TOTAL_BUDGET) / candidates.length),
  );
  const baseSeed = hashVisibleState(state);
  if (options.constrained) return chooseWithConstrainedWorlds(state, candidates, heuristicCard, samplesPerCandidate,
    baseSeed, teamScore, rolloutRound, { ...options, constrained: options.constrained }, false);

  return candidates
    .map((candidate) => ({
      card: candidate,
      score: scoreCandidate(state, candidate, samplesPerCandidate, baseSeed),
    }))
    .sort((first, second) => second.score - first.score)[0].card;
}

export function chooseMonteCarloV2CardToPlay(
  state: GameState,
  options: MonteCarloOptions = {},
): Card {
  const heuristicCard = chooseProfileCardToPlay(state, getBotProfile("main"));
  const playableCards = playableCardsForCurrentPlayer(state);

  if (!shouldUseMonteCarloV2(state, playableCards)) {
    return heuristicCard;
  }

  const candidates = getMonteCarloV2Candidates(state, heuristicCard);
  const samplesPerCandidate = Math.max(
    1,
    Math.floor((options.totalBudget ?? MONTE_CARLO_V2_TOTAL_BUDGET) / candidates.length),
  );
  const baseSeed = hashVisibleState(state) ^ 0x9e3779b9;

  return candidates
    .map((candidate) => ({
      card: candidate,
      score: scoreCandidateV2(state, candidate, samplesPerCandidate, baseSeed),
    }))
    .sort((first, second) => second.score - first.score)[0].card;
}

function advancedRollout(state: GameState, lead?: RolloutLead): GameState {
  let next = state;
  let guard = 0;
  while (next.phase === "playing" && guard < 40) {
    const mode = resolveContractMode(next);
    const card = (next.currentTrick.cards.length === 0 ? lead?.(next) : undefined)
      ?? (mode?.kind === "no-trump" || mode?.kind === "all-trump"
        ? chooseAdvancedModeCard(next)
        : chooseProfileCardToPlay(next, getBotProfile("main")));
    next = playCard(next, next.currentPlayerId, card);
    guard += 1;
  }
  return next;
}

function advancedUtility(state: GameState, teamId: TeamId): number {
  const result = state.result;
  if (result?.kind !== "played") return teamScore(state, teamId);
  const opponent = teamId === 0 ? 1 : 0;
  const differential = result.roundScore[teamId] - result.roundScore[opponent];
  const winner = result.contractSucceeded ? result.contract.teamId : (result.contract.teamId === 0 ? 1 : 0);
  if (result.contract.kind === "capot" || result.contract.kind === "generale") {
    // Capot means eight team tricks; Générale means eight tricks by its taker.
    // A single defensive trick is therefore decisive, regardless of raw points.
    return (winner === teamId ? 1800 : -1800) + differential;
  }
  const contractWeight = result.contract.status === "surcoinched" ? 2.2
    : result.contract.status === "coinched" ? 1.6 : 1;
  return differential + (winner === teamId ? 90 : -90) * contractWeight;
}

/** Contract-aware Monte Carlo for experimental advanced-rule play. */
export function chooseAdvancedMonteCarloCardToPlay(
  state: GameState,
  options: MonteCarloOptions = {},
): Card {
  const mode = resolveContractMode(state);
  if (!mode) throw new Error("Contract mode required for Monte Carlo.");
  const legal = playableCardsForCurrentPlayer(state);
  const heuristic = mode.kind === "suit"
    ? chooseProfileCardToPlay(state, getBotProfile("main"))
    : chooseAdvancedModeCard(state);
  if (legal.length <= 1 || (state.completedTricks.length < 3 && mode.kind === "suit"
    && state.contract?.kind !== "capot" && state.contract?.kind !== "generale")) return tacticalFallback(options.tactic, heuristic);
  const byPoints = [...legal].sort((a, b) => cardPoints(a, mode) - cardPoints(b, mode));
  const candidates = includeTacticalCandidate(uniqueCards([
    heuristic,
    byPoints[0], byPoints.at(-1)!,
    ...legal.filter((card) => card.rank === (mode.kind === "no-trump" ? "A" : "J")).slice(0, 1),
  ]).slice(0, MAX_CANDIDATES), options.tactic);
  const samples = Math.max(1, Math.floor((options.totalBudget ?? 40) / candidates.length));
  const seed = hashVisibleState(state);
  const team = playerTeam(state.currentPlayerId);
  const chosen = options.constrained
    ? chooseWithConstrainedWorlds(state, candidates, heuristic, samples, seed, advancedUtility,
      advancedRollout, { ...options, constrained: options.constrained }, true)
    : candidates.map((card) => {
    let score = 0;
    let completed = 0;
    for (let sample = 0; sample < samples; sample += 1) {
      const plausible = createPlausibleStateV2(state, createSeededRandom(seed + sample));
      if (!plausible) continue;
      const finalState = advancedRollout(playCard(plausible, plausible.currentPlayerId, card));
      score += advancedUtility(finalState, team);
      completed += 1;
    }
    return { card, score: completed ? score / completed : Number.NEGATIVE_INFINITY };
  }).sort((a, b) => b.score - a.score)[0].card;
  if (state.currentTrick.cards.length === 0 && mode.kind !== "suit") {
    const masters = buildTrickKnowledge(state).masterCardsBySuit;
    const safeMaster = masters[heuristic.suit];
    if (mode.kind === "all-trump" && state.contract?.teamId === team
      && heuristic.rank === "J" && state.hands[state.currentPlayerId].some((card) =>
        card.suit === heuristic.suit && card.rank === "9")) return heuristic;
    if (safeMaster && sameCard(heuristic, safeMaster) && cardPoints(chosen, mode) >= 4
      && !sameCard(chosen, masters[chosen.suit] ?? chosen)) return heuristic;
  }
  return chosen;
}
