import { canBidCapot, canBidGenerale, canBidGeneraleMode, canCoinche, canSurcoinche, getAvailableBidValues } from "@/engine/bidding";
import { resolveContractMode } from "@/engine/contractMode";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import { createInitialGame, getCurrentContract, makeBid, playCard, startNextRound } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import { playerTeam } from "@/engine/rules";
import type { Bid, BidValue, GameSettings, GameState, PlayerId, RoundResult, TeamId } from "@/engine/types";
import { chooseStrategyBid, chooseStrategyCardWithTrace, type BotStrategyDefinition, type StrategyBid } from "@/simulation/botRegistry";
import type { BotDecisionTraceV3 } from "@/bots/strategy/monteCarloV3CardStrategy";
import type { ExperimentalCardDecision } from "@/bots/strategy/advancedRulesCard";

export type DecisionTiming = { strategyId: string; kind: "bid" | "card"; elapsedMs: number; cpuMs: number };
export type TournamentRound = { result: RoundResult; bids: Bid[]; tricksWon: Record<TeamId, number> };
export type TournamentGame = {
  seed: number;
  winnerTeam: TeamId;
  totalScore: Record<TeamId, number>;
  teamStrategies: Record<TeamId, string>;
  rounds: TournamentRound[];
  timings: DecisionTiming[];
  scoringMode: "ffb";
  targetScore: number;
  seriesSeed?: number;
};

export const CANONICAL_SCORING_MODE = "ffb" as const;
export const CANONICAL_TARGET_SCORE = 1000;
export const MAX_TOURNAMENT_ROUNDS = 80;

export type BotTournamentStats = {
  id: string;
  label: string;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  averageScore: number;
  averageDifferential: number;
  rounds: number;
  contractsTaken: number;
  contractsSucceeded: number;
  contractsFailed: number;
  attackRounds: number;
  defenseRounds: number;
  defensiveSets: number;
  defensiveSetRate: number;
  averageContract: number;
  passes: number;
  passRate: number;
  bids: number;
  coinches: number;
  surcoinches: number;
  openings: number;
  raises: number;
  partnerRaises: number;
  opponentOvercalls: number;
  trumpChanges: number;
  bidLevels: Partial<Record<BidValue, number>>;
  capotsBid: number;
  capotsBidSucceeded: number;
  unbidCapotsMade: number;
  capotsSuffered: number;
  announcementPoints: number;
  opponentAnnouncementPoints: number;
  belotes: number;
  announcementAndBelotePoints: number;
  averageTricksPerRound: number;
  averageTrickPointsPerRound: number;
  capotRate: number;
  averageRoundPoints: number;
  averageAttackScore: number;
  averageDefenseScore: number;
  averageBidMs: number;
  p95BidMs: number;
  averageCardMs: number;
  p95CardMs: number;
  p99CardMs: number;
  averageCpuMsPerGame: number;
  elo: number;
};

export type HeadToHeadResult = {
  first: string;
  second: string;
  games: number;
  firstWins: number;
  secondWins: number;
  firstWinRate: number;
};

export type TournamentResult = {
  seed: number;
  gamesPerMatchup: number;
  totalGames: number;
  elapsedMs: number;
  ranking: BotTournamentStats[];
  headToHead: HeadToHeadResult[];
};

export function normalizeStrategyBid(state: GameState, decision: StrategyBid): StrategyBid {
  const contract = getCurrentContract(state);
  const bidding = resolveGameRules(state.settings).bidding;
  if (decision.action === "coinche") return contract && canCoinche(state.currentPlayerId, contract, bidding) ? decision : { action: "pass" };
  if (decision.action === "surcoinche") return contract && canSurcoinche(state.currentPlayerId, contract, bidding) ? decision : { action: "pass" };
  if (decision.action === "capot" || decision.action === "generale") {
    const mode = resolveContractMode(decision);
    const modeAllowed = mode?.kind === "no-trump" ? bidding.allowNoTrump
      : mode?.kind === "all-trump" ? bidding.allowAllTrump : Boolean(mode);
    const legal = decision.action === "capot"
      ? canBidCapot(contract, bidding)
      : canBidGenerale(contract, bidding) && Boolean(mode && canBidGeneraleMode(mode, bidding));
    return mode && modeAllowed && legal ? decision : { action: "pass" };
  }
  if (decision.action !== "bid" || !decision.value || (!decision.trump && !decision.contractMode)) return { action: "pass" };
  if (!getAvailableBidValues(contract, bidding).includes(decision.value)) return { action: "pass" };
  const mode = resolveContractMode(decision);
  if (mode?.kind === "no-trump" && !bidding.allowNoTrump) return { action: "pass" };
  if (mode?.kind === "all-trump" && !bidding.allowAllTrump) return { action: "pass" };
  return decision;
}

export function applyStrategyBid(state: GameState, decision: StrategyBid): GameState {
  const normalized = normalizeStrategyBid(state, decision);
  if (normalized.action === "bid" && normalized.value) {
    return makeBid(state, state.currentPlayerId, { action: "bid", value: normalized.value, ...(normalized.contractMode ? { contractMode: normalized.contractMode } : { trump: normalized.trump! }) });
  }
  if (normalized.action === "capot" || normalized.action === "generale") {
    return makeBid(state, state.currentPlayerId, { action: normalized.action, contractMode: resolveContractMode(normalized)! });
  }
  if (normalized.action === "coinche") return makeBid(state, state.currentPlayerId, { action: "coinche" });
  if (normalized.action === "surcoinche") return makeBid(state, state.currentPlayerId, { action: "surcoinche" });
  return makeBid(state, state.currentPlayerId, { action: "pass" });
}

function tricksWon(state: GameState): Record<TeamId, number> {
  return state.completedTricks.reduce((counts, trick) => {
    counts[playerTeam(trick.winnerId)] += 1;
    return counts;
  }, { 0: 0, 1: 0 } as Record<TeamId, number>);
}

export function playTournamentGame({
  seed,
  teamStrategies,
  targetScore = CANONICAL_TARGET_SCORE,
  maxRounds = MAX_TOURNAMENT_ROUNDS,
  onCardDecision,
  onBidDecision,
  seatStrategies,
  settings,
  openingDeal,
}: {
  seed: number;
  teamStrategies: Record<TeamId, BotStrategyDefinition>;
  targetScore?: number;
  maxRounds?: number;
  onCardDecision?: (state: GameState, strategy: BotStrategyDefinition, card: ExperimentalCardDecision["card"],
    elapsedMs: number, trace?: BotDecisionTraceV3, decision?: ExperimentalCardDecision) => void;
  onBidDecision?: (state: GameState, strategy: BotStrategyDefinition, decision: StrategyBid) => void;
  seatStrategies?: Partial<Record<PlayerId, BotStrategyDefinition>>;
  settings?: Partial<GameSettings>;
  openingDeal?: (state: GameState) => GameState;
}): TournamentGame {
  const random = createSeededRandom(seed);
  let state = createInitialGame(random, { scoringMode: CANONICAL_SCORING_MODE, targetScore, ...settings });
  if (openingDeal) state = openingDeal(state);
  const rounds: TournamentRound[] = [];
  const timings: DecisionTiming[] = [];
  while (state.phase !== "game-over" && rounds.length < maxRounds) {
    while (state.phase === "bidding" || state.phase === "playing") {
      const strategy = seatStrategies?.[state.currentPlayerId] ?? teamStrategies[playerTeam(state.currentPlayerId)];
      const kind = state.phase === "bidding" ? "bid" : "card";
      const started = performance.now();
      const startedCpu = process.cpuUsage();
      const recordTiming = () => {
        const cpu = process.cpuUsage(startedCpu);
        const elapsedMs = performance.now() - started;
        timings.push({ strategyId: strategy.id, kind, elapsedMs, cpuMs: (cpu.user + cpu.system) / 1000 });
        return elapsedMs;
      };
      if (kind === "bid") {
        const decision = chooseStrategyBid(state, strategy);
        recordTiming();
        onBidDecision?.(state, strategy, decision);
        state = applyStrategyBid(state, decision);
      } else {
        const before = state;
        const decision = chooseStrategyCardWithTrace(state, strategy);
        const elapsedMs = recordTiming();
        state = playCard(state, state.currentPlayerId, decision.card);
        onCardDecision?.(before, strategy, decision.card, elapsedMs, decision.trace, decision);
      }
    }
    if (state.result) rounds.push({ result: state.result, bids: state.bids, tricksWon: tricksWon(state) });
    if (state.phase === "finished") state = startNextRound(state, random);
  }
  if (state.phase !== "game-over" || state.winnerTeam === null) {
    throw new Error(`Partie invalide: limite de sécurité de ${maxRounds} manches atteinte sans game-over (seed ${seed}).`);
  }
  return {
    seed,
    winnerTeam: state.winnerTeam,
    totalScore: state.totalScore,
    teamStrategies: { 0: teamStrategies[0].id, 1: teamStrategies[1].id },
    rounds,
    timings,
    scoringMode: CANONICAL_SCORING_MODE,
    targetScore,
  };
}

export function runPairedMatchup(
  first: BotStrategyDefinition,
  second: BotStrategyDefinition,
  games: number,
  seed: number,
  targetScore = CANONICAL_TARGET_SCORE,
  onBidDecision?: (state: GameState, strategy: BotStrategyDefinition, decision: StrategyBid) => void,
): TournamentGame[] {
  if (games < 2 || games % 2 !== 0) throw new Error("Un benchmark paired exige un nombre pair de parties >= 2.");
  const results: TournamentGame[] = [];
  for (let pair = 0; pair < games / 2; pair += 1) {
    const dealSeed = seed + pair;
    results.push(playTournamentGame({ seed: dealSeed, teamStrategies: { 0: first, 1: second }, targetScore, onBidDecision }));
    results.push(playTournamentGame({ seed: dealSeed, teamStrategies: { 0: second, 1: first }, targetScore, onBidDecision }));
  }
  return results;
}

type MutableStats = Omit<BotTournamentStats, "winRate" | "averageScore" | "averageDifferential" | "averageContract" | "defensiveSetRate" | "passRate" | "averageTricksPerRound" | "averageTrickPointsPerRound" | "capotRate" | "averageRoundPoints" | "averageAttackScore" | "averageDefenseScore" | "averageBidMs" | "p95BidMs" | "averageCardMs" | "p95CardMs" | "p99CardMs" | "averageCpuMsPerGame" | "elo"> & {
  totalScore: number; totalDifferential: number; totalContract: number; totalTricks: number;
  totalTrickPoints: number; totalRoundPoints: number; attackScore: number; attackRounds: number; defenseScore: number; defenseRounds: number;
  bidTimes: number[]; cardTimes: number[]; totalCpuMs: number;
};

function initialStats(strategy: BotStrategyDefinition): MutableStats {
  return { id: strategy.id, label: strategy.label, games: 0, wins: 0, losses: 0, rounds: 0, contractsTaken: 0, contractsSucceeded: 0, contractsFailed: 0, attackRounds: 0, defenseRounds: 0, defensiveSets: 0, passes: 0, bids: 0, coinches: 0, surcoinches: 0, openings: 0, raises: 0, partnerRaises: 0, opponentOvercalls: 0, trumpChanges: 0, bidLevels: {}, capotsBid: 0, capotsBidSucceeded: 0, unbidCapotsMade: 0, capotsSuffered: 0, announcementPoints: 0, opponentAnnouncementPoints: 0, belotes: 0, announcementAndBelotePoints: 0, totalScore: 0, totalDifferential: 0, totalContract: 0, totalTricks: 0, totalTrickPoints: 0, totalRoundPoints: 0, attackScore: 0, defenseScore: 0, bidTimes: [], cardTimes: [], totalCpuMs: 0 };
}

function percentile(values: number[], fraction: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))];
}

function mean(total: number, count: number): number { return count ? total / count : 0; }

function aggregate(strategies: BotStrategyDefinition[], games: TournamentGame[]): BotTournamentStats[] {
  const stats = Object.fromEntries(strategies.map((strategy) => [strategy.id, initialStats(strategy)])) as Record<string, MutableStats>;
  for (const game of games) {
    for (const team of [0, 1] as TeamId[]) {
      const id = game.teamStrategies[team];
      const item = stats[id];
      const opponent = team === 0 ? 1 : 0;
      item.games += 1;
      item.totalScore += game.totalScore[team];
      item.totalDifferential += game.totalScore[team] - game.totalScore[opponent];
      if (game.winnerTeam === team) item.wins += 1; else item.losses += 1;
      for (const round of game.rounds) {
        item.rounds += 1;
        item.totalTricks += round.tricksWon[team];
        item.totalRoundPoints += round.result.roundScore[team];
        let previousBid: Extract<Bid, { action: "bid" }> | null = null;
        for (const bid of round.bids) {
          const belongsToTeam = playerTeam(bid.playerId) === team;
          if (belongsToTeam && bid.action === "pass") item.passes += 1;
          if (belongsToTeam && bid.action === "bid") {
            item.bids += 1;
            item.bidLevels[bid.value] = (item.bidLevels[bid.value] ?? 0) + 1;
            if (!previousBid) item.openings += 1;
            else {
              item.raises += 1;
              if (playerTeam(previousBid.playerId) === team) item.partnerRaises += 1;
              else item.opponentOvercalls += 1;
              if (previousBid.trump !== bid.trump) item.trumpChanges += 1;
            }
          }
          if (belongsToTeam && bid.action === "coinche") item.coinches += 1;
          if (belongsToTeam && bid.action === "surcoinche") item.surcoinches += 1;
          if (bid.action === "bid") previousBid = bid;
        }
        if (round.result.kind === "played") {
          item.totalTrickPoints += round.result.trickPointsByTeam[team];
          item.announcementPoints += round.result.announcementPointsByTeam[team];
          item.opponentAnnouncementPoints += round.result.announcementPointsByTeam[opponent];
          item.belotes += round.result.belotePointsByTeam[team] / 20;
          item.announcementAndBelotePoints += round.result.announcementPointsByTeam[team] + round.result.belotePointsByTeam[team];
          if (round.result.capotTeam === opponent) item.capotsSuffered += 1;
          if (round.result.capotTeam === team && round.result.contract.kind !== "capot") item.unbidCapotsMade += 1;
          if (round.result.contract.teamId === team) {
            item.attackRounds += 1;
            item.attackScore += round.result.roundScore[team];
            item.contractsTaken += 1;
            item.totalContract += round.result.contract.value;
            if (round.result.contract.kind === "capot") {
              item.capotsBid += 1;
              if (round.result.contractSucceeded) item.capotsBidSucceeded += 1;
            }
            if (round.result.contractSucceeded) item.contractsSucceeded += 1; else item.contractsFailed += 1;
          } else {
            item.defenseRounds += 1;
            item.defenseScore += round.result.roundScore[team];
            if (!round.result.contractSucceeded) item.defensiveSets += 1;
          }
        }
      }
    }
    for (const timing of game.timings) {
      (timing.kind === "bid" ? stats[timing.strategyId].bidTimes : stats[timing.strategyId].cardTimes).push(timing.elapsedMs);
      stats[timing.strategyId].totalCpuMs += timing.cpuMs;
    }
  }
  return Object.values(stats).map((item) => {
    const winRate = mean(item.wins, item.games);
    return {
      id: item.id, label: item.label, games: item.games, wins: item.wins, losses: item.losses,
      winRate, averageScore: mean(item.totalScore, item.games), averageDifferential: mean(item.totalDifferential, item.games),
      rounds: item.rounds, contractsTaken: item.contractsTaken, contractsSucceeded: item.contractsSucceeded,
      contractsFailed: item.contractsFailed, attackRounds: item.attackRounds, defenseRounds: item.defenseRounds,
      defensiveSets: item.defensiveSets, defensiveSetRate: mean(item.defensiveSets, item.defenseRounds),
      averageContract: mean(item.totalContract, item.contractsTaken),
      passes: item.passes, passRate: mean(item.passes, item.passes + item.bids + item.capotsBid + item.coinches + item.surcoinches), bids: item.bids, coinches: item.coinches, surcoinches: item.surcoinches,
      openings: item.openings, raises: item.raises, partnerRaises: item.partnerRaises,
      opponentOvercalls: item.opponentOvercalls, trumpChanges: item.trumpChanges, bidLevels: item.bidLevels,
      capotsBid: item.capotsBid, capotsBidSucceeded: item.capotsBidSucceeded, unbidCapotsMade: item.unbidCapotsMade,
      capotsSuffered: item.capotsSuffered, announcementPoints: item.announcementPoints,
      opponentAnnouncementPoints: item.opponentAnnouncementPoints, belotes: item.belotes,
      announcementAndBelotePoints: item.announcementAndBelotePoints,
      averageTricksPerRound: mean(item.totalTricks, item.rounds), averageTrickPointsPerRound: mean(item.totalTrickPoints, item.rounds),
      capotRate: mean(item.capotsBidSucceeded + item.unbidCapotsMade, item.rounds), averageRoundPoints: mean(item.totalRoundPoints, item.rounds),
      averageAttackScore: mean(item.attackScore, item.attackRounds), averageDefenseScore: mean(item.defenseScore, item.defenseRounds),
      averageBidMs: mean(item.bidTimes.reduce((sum, value) => sum + value, 0), item.bidTimes.length), p95BidMs: percentile(item.bidTimes, 0.95),
      averageCardMs: mean(item.cardTimes.reduce((sum, value) => sum + value, 0), item.cardTimes.length), p95CardMs: percentile(item.cardTimes, 0.95), p99CardMs: percentile(item.cardTimes, 0.99),
      averageCpuMsPerGame: mean(item.totalCpuMs, item.games),
      elo: 1500 + 400 * Math.log10((item.wins + 0.5) / (item.losses + 0.5)),
    };
  }).sort((a, b) => b.winRate - a.winRate || b.averageDifferential - a.averageDifferential);
}

export function summarizeTournamentGames(
  strategies: BotStrategyDefinition[],
  games: TournamentGame[],
): BotTournamentStats[] {
  return aggregate(strategies, games);
}

export function runRoundRobin(
  strategies: BotStrategyDefinition[],
  gamesPerMatchup: number,
  seed: number,
  onMatchup?: (completed: number, total: number, result: HeadToHeadResult) => void,
  targetScore = CANONICAL_TARGET_SCORE,
): TournamentResult {
  const started = performance.now();
  const games: TournamentGame[] = [];
  const headToHead: HeadToHeadResult[] = [];
  let matchup = 0;
  const totalMatchups = strategies.length * (strategies.length - 1) / 2;
  for (let firstIndex = 0; firstIndex < strategies.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < strategies.length; secondIndex += 1) {
      const first = strategies[firstIndex];
      const second = strategies[secondIndex];
      const matchupGames = runPairedMatchup(first, second, gamesPerMatchup, seed + matchup * 10_000, targetScore);
      games.push(...matchupGames);
      const firstWins = matchupGames.filter((game) => game.teamStrategies[game.winnerTeam] === first.id).length;
      const result = { first: first.id, second: second.id, games: matchupGames.length, firstWins, secondWins: matchupGames.length - firstWins, firstWinRate: firstWins / matchupGames.length };
      headToHead.push(result);
      matchup += 1;
      onMatchup?.(matchup, totalMatchups, result);
    }
  }
  return { seed, gamesPerMatchup, totalGames: games.length, elapsedMs: performance.now() - started, ranking: aggregate(strategies, games), headToHead };
}

function percent(value: number): string { return `${(value * 100).toFixed(1)}%`; }
function number(value: number): string { return value.toFixed(1); }

export function formatTournament(result: TournamentResult): string {
  const lines = [
    "RANK | BOT | GAMES | WIN% | ELO | SCORE AVG | DIFF AVG | CONTRACT SUCCESS | BID MS/P95 | CARD MS/P95 | CPU/GAME",
    "---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:",
    ...result.ranking.map((bot, index) => `${index + 1} | ${bot.id} | ${bot.games} | ${percent(bot.winRate)} | ${number(bot.elo)} | ${number(bot.averageScore)} | ${number(bot.averageDifferential)} | ${bot.contractsSucceeded}/${bot.contractsTaken} | ${number(bot.averageBidMs)}/${number(bot.p95BidMs)} | ${number(bot.averageCardMs)}/${number(bot.p95CardMs)} | ${number(bot.averageCpuMsPerGame)}`),
    "",
    `Total games: ${result.totalGames} | seed: ${result.seed} | elapsed: ${number(result.elapsedMs / 1000)}s`,
    "",
    "HEAD-TO-HEAD (row winrate vs column)",
  ];
  const ids = result.ranking.map((bot) => bot.id);
  lines.push(["BOT", ...ids].join(" | "));
  for (const row of ids) {
    lines.push([row, ...ids.map((column) => {
      if (row === column) return "-";
      const match = result.headToHead.find((item) => item.first === row && item.second === column || item.first === column && item.second === row);
      if (!match) return "n/a";
      return percent(match.first === row ? match.firstWinRate : 1 - match.firstWinRate);
    })].join(" | "));
  }
  return lines.join("\n");
}
