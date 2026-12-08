import { sameCard } from "@/engine/cards";
import { auditLegacyWorlds } from "@/bots/strategy/monteCarloCardStrategy";
import { getCurrentContract, makeBid, playableCardsForCurrentPlayer } from "@/engine/game";
import { resolveContractMode } from "@/engine/contractMode";
import { getTrickWinner, playerTeam } from "@/engine/rules";
import { playersRequiredForTrick } from "@/engine/activePlayers";
import { cloneRulesetSnapshot, CONTREE_KFFR_RULESET, freezeRulesetSnapshot } from "@/engine/rulesets/presets";
import type { GameRulesetSnapshot } from "@/engine/rulesets/types";
import type { CardAnnouncement, GameState, TeamId } from "@/engine/types";
import { ADVANCED_RULES_STRATEGY, ADVANCED_RULES_TRUMP_CANDIDATE, ADVANCED_RULES_V4_STRATEGY,
  ADVANCED_RULES_CONSTRAINED, ADVANCED_RULES_CONSTRAINED_TRUMP, OFFICIAL_RULES_BASELINE_STRATEGY,
  ADVANCED_RULES_TACTICAL, STRATEGIC_BIDDING_EXPERIMENT, PARTNER_PLAN_EXPERIMENT, PARTNER_ROLLOUT_EXPERIMENT,
  type BotStrategyDefinition } from "@/simulation/botRegistry";
import { playTournamentGame, type TournamentGame } from "@/simulation/tournament";
import { pairedBootstrap95, type PairedGameResult } from "@/simulation/pairedBenchmark";

type Variant = { name: string; rules: GameRulesetSnapshot; opening?: "capot" | "generale" | "coinche" | "surcoinche" };
type MutableRuleset = { -readonly [K in keyof GameRulesetSnapshot]: GameRulesetSnapshot[K] };
type Kind = "suit" | "no-trump" | "all-trump" | "capot" | "generale";
type ModeCount = { requested: number; succeeded: number };
type Lead = {
  strategy: string; round: number; defense: boolean; voluntaryTrump: boolean; attackTrump: boolean;
  firstTrick: boolean; heldTrick: boolean; enemyTrumpsDrawn: number;
};
type StrategyMetrics = {
  games: number; wins: number; totalScore: number; totalDifferential: number; rounds: number; contracts: Record<Kind, ModeCount>;
  contractValueTotal: number; failedContractShortfallTotal: number; failedContracts: number;
  defenseRounds: number; defensiveSets: number;
  partnerRaises: number; partnerRaisePoints: number;
  coinches: Record<Kind, number>; successfulCoinches: Record<Kind, number>;
  surcoinches: Record<Kind, number>; successfulSurcoinches: Record<Kind, number>;
  announcementPoints: number; takerAnnouncements: Record<CardAnnouncement["type"], ModeCount>;
  attackTrumpLeads: number; voluntaryDefenseTrumpLeads: number; defensiveSetAfterTrumpLead: number;
  voluntaryAttackTrumpLeads: number; productiveAttackTrumpLeads: number; opposingTrumpsDrawn: number;
  openingLeads: number; openingTricksWon: number;
  simulation: { decisions: number; validWorlds: number; rejectedWorlds: number;
    targetWorlds: number; partial: number; belowHalf: number; worldsPerDecision: Record<number, number>;
    noAssignment: number; budgetFallback: number; legacyValid: number; legacyInvalid: number;
    tacticalNearTie: number; fewWorlds: number; plannedRolloutLeads: number };
  stoppedOnSideMaster: number;
  plans: Record<string, { proposed: number; played: number }>;
  bidMs: number[]; cardMs: number[]; cpuMs: number;
};

function parsePairs(): number {
  const raw = process.argv.find((arg) => arg.startsWith("--pairs="))?.slice(8) ?? "4";
  const count = Number(raw);
  if (!Number.isInteger(count) || count < 1 || count > 500) throw new Error("--pairs must be an integer from 1 to 500.");
  return count;
}

function variant(name: string, edit: (rules: MutableRuleset) => void): Variant {
  const rules = cloneRulesetSnapshot(CONTREE_KFFR_RULESET) as MutableRuleset;
  rules.id = `benchmark-${name}`;
  edit(rules);
  return { name, rules: freezeRulesetSnapshot(rules) };
}

const variants: Variant[] = [
  { name: "classic-reference", rules: CONTREE_KFFR_RULESET },
  variant("announcements", (rules) => {
    rules.announcements = { enabled: true, tierce: true, fifty: true, hundred: true, squares: true };
    rules.contractSuccess = { ...rules.contractSuccess, announcementsCount: true };
  }),
  variant("no-trump", (rules) => { rules.bidding = { ...rules.bidding, allowNoTrump: true }; }),
  variant("all-trump", (rules) => { rules.bidding = { ...rules.bidding, allowAllTrump: true }; }),
  variant("capot-expanded", (rules) => { rules.bidding = { ...rules.bidding, allowCapot: true, allowNoTrump: true, allowAllTrump: true }; }),
  variant("generale", (rules) => { rules.bidding = { ...rules.bidding, allowGenerale: true }; }),
  variant("all-compatible", (rules) => {
    rules.bidding = { ...rules.bidding, allowNoTrump: true, allowAllTrump: true, allowCapot: true,
      allowGenerale: true, generaleAllowNoTrump: true, generaleAllowAllTrump: true };
    rules.announcements = { enabled: true, tierce: true, fifty: true, hundred: true, squares: true };
    rules.contractSuccess = { ...rules.contractSuccess, announcementsCount: true };
    rules.belote = { ...rules.belote, allowInAllTrump: true };
  }),
  { ...variant("capot", () => {}), opening: "capot" },
  { ...variant("generale-stress", rules => { rules.bidding = { ...rules.bidding, allowGenerale: true }; }), opening: "generale" },
  { ...variant("coinche-stress", () => {}), opening: "coinche" },
  { ...variant("surcoinche-stress", () => {}), opening: "surcoinche" },
];

function emptyModeCount(): Record<Kind, ModeCount> {
  return Object.fromEntries((["suit", "no-trump", "all-trump", "capot", "generale"] as Kind[])
    .map((kind) => [kind, { requested: 0, succeeded: 0 }])) as Record<Kind, ModeCount>;
}

function emptyMetrics(): StrategyMetrics {
  return {
    games: 0, wins: 0, totalScore: 0, totalDifferential: 0, rounds: 0, contracts: emptyModeCount(),
    contractValueTotal: 0, failedContractShortfallTotal: 0, failedContracts: 0,
    defenseRounds: 0, defensiveSets: 0, partnerRaises: 0, partnerRaisePoints: 0,
    coinches: { suit: 0, "no-trump": 0, "all-trump": 0, capot: 0, generale: 0 },
    successfulCoinches: { suit: 0, "no-trump": 0, "all-trump": 0, capot: 0, generale: 0 },
    surcoinches: { suit: 0, "no-trump": 0, "all-trump": 0, capot: 0, generale: 0 },
    successfulSurcoinches: { suit: 0, "no-trump": 0, "all-trump": 0, capot: 0, generale: 0 },
    announcementPoints: 0,
    takerAnnouncements: { tierce: { requested: 0, succeeded: 0 }, fifty: { requested: 0, succeeded: 0 },
      hundred: { requested: 0, succeeded: 0 }, square: { requested: 0, succeeded: 0 } },
    attackTrumpLeads: 0, voluntaryDefenseTrumpLeads: 0, defensiveSetAfterTrumpLead: 0,
    voluntaryAttackTrumpLeads: 0, productiveAttackTrumpLeads: 0, opposingTrumpsDrawn: 0,
    openingLeads: 0, openingTricksWon: 0,
    simulation: { decisions: 0, validWorlds: 0, rejectedWorlds: 0, targetWorlds: 0, partial: 0, belowHalf: 0,
      worldsPerDecision: {}, noAssignment: 0, budgetFallback: 0, legacyValid: 0, legacyInvalid: 0,
      tacticalNearTie: 0, fewWorlds: 0, plannedRolloutLeads: 0 },
    stoppedOnSideMaster: 0, plans: {},
    bidMs: [], cardMs: [], cpuMs: 0,
  };
}

function contractKind(contract: NonNullable<GameState["contract"]>): Kind {
  if (contract.kind === "capot" || contract.kind === "generale") return contract.kind;
  return resolveContractMode(contract)?.kind ?? "suit";
}

function percentile(values: number[], fraction: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function rounded(value: number): number { return Math.round(value * 100) / 100; }

function finalize(metrics: StrategyMetrics) {
  return {
    games: metrics.games, wins: metrics.wins, winRate: rounded(metrics.wins / metrics.games),
    averageScore: rounded(metrics.totalScore / metrics.games),
    averageDifferential: rounded(metrics.totalDifferential / metrics.games),
    rounds: metrics.rounds, contracts: metrics.contracts, coinches: metrics.coinches,
    contractValueTotal: metrics.contractValueTotal,
    averageContract: rounded(metrics.contractValueTotal / Math.max(1, Object.values(metrics.contracts).reduce((sum, item) => sum + item.requested, 0))),
    averageFailedContractShortfall: rounded(metrics.failedContractShortfallTotal / Math.max(1, metrics.failedContracts)),
    defenseRounds: metrics.defenseRounds,
    defensiveSets: metrics.defensiveSets,
    partnerRaises: metrics.partnerRaises, partnerRaisePoints: metrics.partnerRaisePoints,
    defensiveSetRate: rounded(metrics.defensiveSets / Math.max(1, metrics.defenseRounds)),
    successfulCoinches: metrics.successfulCoinches,
    surcoinches: metrics.surcoinches, successfulSurcoinches: metrics.successfulSurcoinches, announcementPoints: metrics.announcementPoints,
    takerAnnouncements: metrics.takerAnnouncements, attackTrumpLeads: metrics.attackTrumpLeads,
    voluntaryDefenseTrumpLeads: metrics.voluntaryDefenseTrumpLeads,
    defensiveSetAfterTrumpLead: metrics.defensiveSetAfterTrumpLead,
    voluntaryAttackTrumpLeads: metrics.voluntaryAttackTrumpLeads,
    productiveAttackTrumpLeads: metrics.productiveAttackTrumpLeads,
    opposingTrumpsDrawn: metrics.opposingTrumpsDrawn,
    openingTricksWon: metrics.openingTricksWon, openingLeads: metrics.openingLeads,
    simulation: { ...metrics.simulation,
      meanValidWorlds: rounded(metrics.simulation.validWorlds / Math.max(1, metrics.simulation.decisions)),
      rejectionRate: metrics.simulation.rejectedWorlds / Math.max(1, metrics.simulation.rejectedWorlds + metrics.simulation.validWorlds),
      fallbackRate: (metrics.simulation.noAssignment + metrics.simulation.budgetFallback) / Math.max(1, metrics.simulation.decisions),
    }, stoppedOnSideMaster: metrics.stoppedOnSideMaster, plans: metrics.plans,
    bidMs: { mean: rounded(mean(metrics.bidMs)), p95: rounded(percentile(metrics.bidMs, 0.95)), p99: rounded(percentile(metrics.bidMs, 0.99)) },
    cardMs: { mean: rounded(mean(metrics.cardMs)), p95: rounded(percentile(metrics.cardMs, 0.95)), p99: rounded(percentile(metrics.cardMs, 0.99)) },
    cpuMsPerGame: rounded(metrics.cpuMs / metrics.games),
  };
}

function recordGame(
  game: TournamentGame,
  teamStrategies: Record<TeamId, BotStrategyDefinition>,
  metrics: Record<string, StrategyMetrics>,
  leads: Lead[],
  takerTypes: Map<number, CardAnnouncement["type"][]>,
) {
  for (const team of [0, 1] as TeamId[]) {
    const stats = metrics[teamStrategies[team].id];
    stats.games += 1;
    stats.totalScore += game.totalScore[team];
    stats.totalDifferential += game.totalScore[team] - game.totalScore[team === 0 ? 1 : 0];
    if (game.winnerTeam === team) stats.wins += 1;
  }
  for (let index = 0; index < game.rounds.length; index += 1) {
    const round = game.rounds[index];
    if (round.result.kind !== "played") continue;
    const contract = round.result.contract;
    const takerStrategy = teamStrategies[contract.teamId].id;
    const taker = metrics[takerStrategy];
    const kind = contractKind(contract);
    taker.contracts[kind].requested += 1;
    taker.contractValueTotal += contract.value;
    if (round.result.contractSucceeded) taker.contracts[kind].succeeded += 1;
    else {
      taker.failedContracts += 1;
      if (contract.kind !== "capot" && contract.kind !== "generale") {
        taker.failedContractShortfallTotal += Math.max(0, contract.value - round.result.totalPointsByTeam[contract.teamId]);
      }
    }
    const defender = metrics[teamStrategies[contract.teamId === 0 ? 1 : 0].id];
    defender.defenseRounds += 1;
    if (!round.result.contractSucceeded) defender.defensiveSets += 1;
    if (contract.status === "coinched" || contract.status === "surcoinched") {
      defender.coinches[kind] += 1;
      if (!round.result.contractSucceeded) defender.successfulCoinches[kind] += 1;
    }
    if (contract.status === "surcoinched") {
      taker.surcoinches[kind] += 1;
      if (round.result.contractSucceeded) taker.successfulSurcoinches[kind] += 1;
    }
    for (const type of new Set(takerTypes.get(index + 1) ?? [])) {
      taker.takerAnnouncements[type].requested += 1;
      if (round.result.contractSucceeded) taker.takerAnnouncements[type].succeeded += 1;
    }
    for (const team of [0, 1] as TeamId[]) {
      const stats = metrics[teamStrategies[team].id];
      stats.rounds += 1;
      stats.announcementPoints += round.result.announcementPointsByTeam[team];
    }
  }
  for (const lead of leads) {
    const stats = metrics[lead.strategy];
    if (lead.attackTrump) stats.attackTrumpLeads += 1;
    if (lead.attackTrump && lead.voluntaryTrump) {
      stats.voluntaryAttackTrumpLeads += 1;
      if (lead.enemyTrumpsDrawn > 0) stats.productiveAttackTrumpLeads += 1;
      stats.opposingTrumpsDrawn += lead.enemyTrumpsDrawn;
    }
    if (lead.firstTrick) {
      stats.openingLeads += 1;
      if (lead.heldTrick) stats.openingTricksWon += 1;
    }
    if (lead.defense && lead.voluntaryTrump) {
      stats.voluntaryDefenseTrumpLeads += 1;
      const round = game.rounds[lead.round - 1];
      if (round?.result.kind === "played" && !round.result.contractSucceeded) stats.defensiveSetAfterTrumpLead += 1;
    }
  }
  for (const timing of game.timings) {
    const stats = metrics[timing.strategyId];
    if (!stats) continue;
    (timing.kind === "bid" ? stats.bidMs : stats.cardMs).push(timing.elapsedMs);
    stats.cpuMs += timing.cpuMs;
  }
}

const pairs = parsePairs();
const compareTrump = process.argv.includes("--trump");
const arms = { A: ADVANCED_RULES_V4_STRATEGY, B: ADVANCED_RULES_TRUMP_CANDIDATE,
  C: ADVANCED_RULES_CONSTRAINED, D: ADVANCED_RULES_CONSTRAINED_TRUMP, E: ADVANCED_RULES_TACTICAL,
  F: STRATEGIC_BIDDING_EXPERIMENT, G: PARTNER_PLAN_EXPERIMENT, H: PARTNER_ROLLOUT_EXPERIMENT };
const match = process.argv.find(arg => arg.startsWith("--match="))?.slice(8).toUpperCase();
if (match !== undefined && !/^[A-H]:[A-H]$/.test(match)) throw new Error("--match expects two strategy letters, for example A:E.");
const [left, right] = (match?.split(":") ?? []) as (keyof typeof arms)[];
if (match && left === right) throw new Error("--match expects two different strategies.");
const reference = match ? arms[left] : compareTrump ? ADVANCED_RULES_V4_STRATEGY : OFFICIAL_RULES_BASELINE_STRATEGY;
const candidate = match ? arms[right] : compareTrump ? ADVANCED_RULES_TRUMP_CANDIDATE : ADVANCED_RULES_STRATEGY;
const startSeed = process.argv.find(arg => arg.startsWith("--seed="))?.slice(7);
if (startSeed !== undefined && !/^\d+$/.test(startSeed)) throw new Error("--seed expects a nonnegative integer.");
const exactSeed = process.argv.includes("--exact-seed");
const sha = process.argv.find(arg => arg.startsWith("--sha="))?.slice(6);
if (sha !== undefined && !/^[0-9a-f]{40}$/.test(sha)) throw new Error("--sha expects a full Git SHA.");
const variantFilter = process.argv.find((arg) => arg.startsWith("--variant="))?.slice(10);
if (variantFilter && !variants.some((entry) => entry.name === variantFilter)) {
  throw new Error(`Unknown variant: ${variantFilter}.`);
}
const result: Record<string, unknown> = {};
for (const [variantIndex, entry] of variants.entries()) {
  if (variantFilter ? entry.name !== variantFilter : entry.opening) continue;
  const metrics = {
    [reference.id]: emptyMetrics(),
    [candidate.id]: emptyMetrics(),
  };
  const seedBase = Number(startSeed ?? 20260917) + (exactSeed ? 0 : variantIndex * 1000);
  if (!Number.isSafeInteger(seedBase) || seedBase + pairs - 1 > 0xffffffff) throw new Error("Seed range must fit in 32 bits.");
  const gamesDetail: (PairedGameResult & { rounds?: object[] })[] = [];
  const opening = entry.opening;
  for (let pair = 0; pair < pairs; pair += 1) {
    const seed = seedBase + pair;
    for (const teamStrategies of [
      { 0: reference, 1: candidate },
      { 0: candidate, 1: reference },
    ] as Array<Record<TeamId, BotStrategyDefinition>>) {
      const leads: Lead[] = [];
      const takerTypes = new Map<number, CardAnnouncement["type"][]>();
      const game = playTournamentGame({
        seed, teamStrategies, settings: { ruleset: entry.rules },
        openingDeal: opening && (state => {
          let next = opening === "coinche" || opening === "surcoinche"
            ? makeBid(state, state.currentPlayerId, { action: "bid", value: 110, trump: "hearts" })
            : makeBid(state, state.currentPlayerId, { action: opening, trump: "hearts" });
          if (opening === "coinche" || opening === "surcoinche") {
            next = makeBid(next, next.currentPlayerId, { action: "coinche" });
            if (opening === "surcoinche") next = makeBid(next, next.currentPlayerId, { action: "surcoinche" });
          }
          while (next.phase === "bidding") next = makeBid(next, next.currentPlayerId, { action: "pass" });
          return next;
        }),
        onBidDecision: (state, strategy, bid) => {
          if (bid.action !== "bid" || bid.value === undefined) return;
          const previous = getCurrentContract(state);
          const oldMode = previous && resolveContractMode(previous);
          const newMode = resolveContractMode(bid);
          if (!previous || previous.playerId === state.currentPlayerId || previous.teamId !== playerTeam(state.currentPlayerId)
            || oldMode?.kind !== "suit" || newMode?.kind !== "suit" || oldMode.suit !== newMode.suit) return;
          metrics[strategy.id].partnerRaises++;
          metrics[strategy.id].partnerRaisePoints += bid.value - previous.value;
        },
        onCardDecision: (state, strategy, card, _elapsed, _trace, decision) => {
          if (state.completedTricks.length <= 1 && state.contract && state.announcements) {
            const taker = state.contract.playerId;
            takerTypes.set(state.roundNumber, state.announcements.declarations
              .filter(announcement => announcement.playerId === taker).map(announcement => announcement.type));
          }
          const stats = metrics[strategy.id];
          if (decision?.trumpLead?.stoppedOnSideMaster) stats.stoppedOnSideMaster++;
          if (decision?.plan) {
            const plan = stats.plans[decision.plan.reason] ??= { proposed: 0, played: 0 };
            plan.proposed++;
            if (sameCard(card, decision.plan.card)) plan.played++;
          }
          const mc = decision?.monteCarlo;
          if (mc) {
            stats.simulation.decisions++;
            stats.simulation.validWorlds += mc.validWorlds;
            stats.simulation.plannedRolloutLeads += mc.plannedRolloutLeads ?? 0;
            stats.simulation.rejectedWorlds += mc.rejectedWorlds;
            stats.simulation.targetWorlds += mc.targetWorlds;
            stats.simulation.worldsPerDecision[mc.validWorlds] = (stats.simulation.worldsPerDecision[mc.validWorlds] ?? 0) + 1;
            if (mc.validWorlds > 0 && mc.validWorlds < mc.targetWorlds) stats.simulation.partial++;
            if (mc.validWorlds > 0 && mc.validWorlds * 2 < mc.targetWorlds) stats.simulation.belowHalf++;
            if (mc.fallback === "no-feasible-assignment") stats.simulation.noAssignment++;
            if (mc.fallback === "no-valid-world-in-budget") stats.simulation.budgetFallback++;
            if (mc.selection?.reason === "tactical-near-tie") stats.simulation.tacticalNearTie++;
            if (mc.selection?.reason === "few-worlds") stats.simulation.fewWorlds++;
          }
          if (match && strategy.card.kind !== "advanced-rules-constrained" && strategy.card.kind !== "advanced-rules-tactical" && strategy.card.kind !== "partner-plan" && state.currentTrick.cards.length === 0
            && (state.completedTricks.length === 2 || state.completedTricks.length === 5)) {
            const legacy = auditLegacyWorlds(state, 2);
            stats.simulation.legacyValid += legacy.valid;
            stats.simulation.legacyInvalid += legacy.invalid;
          }
          const contract = state.contract;
          const mode = contract && resolveContractMode(contract);
          if (!contract || !mode) return;
          const trick = state.currentTrick;
          const team = playerTeam(state.currentPlayerId);
          const defense = contract.teamId !== team;
          const trump = mode.kind === "suit" && card.suit === mode.suit;
          if (trick.cards.length === 0) {
            const voluntaryTrump = trump && playableCardsForCurrentPlayer(state).some(legal => legal.suit !== card.suit);
            leads.push({ strategy: strategy.id, round: state.roundNumber, defense, voluntaryTrump,
              attackTrump: !defense && trump, firstTrick: state.completedTricks.length === 0,
              heldTrick: false, enemyTrumpsDrawn: 0 });
            return;
          }
          const lead = leads.at(-1)!;
          if (lead.attackTrump && defense && trump) lead.enemyTrumpsDrawn += 1;
          if (trick.cards.length + 1 === playersRequiredForTrick(state)) {
            const winner = getTrickWinner({ ...trick, cards: [...trick.cards, { playerId: state.currentPlayerId, card }] }, mode);
            lead.heldTrick = playerTeam(winner) === playerTeam(trick.leaderId);
          }
        },
      });
      const candidateTeam = teamStrategies[0].id === candidate.id ? 0 : 1;
      gamesDetail.push({ seed, candidateTeam, won: game.winnerTeam === candidateTeam,
        differential: game.totalScore[candidateTeam] - game.totalScore[candidateTeam === 0 ? 1 : 0], score: game.totalScore,
        ...(sha ? { rounds: game.rounds.map(({ result, bids }) => ({ result, bids })) } : {}) });
      recordGame(game, teamStrategies, metrics, leads, takerTypes);
    }
    console.error(`${entry.name}: ${pair + 1}/${pairs} paired seeds`);
  }
  result[entry.name] = {
    seedBase, pairedSeeds: pairs, games: pairs * 2, opening: opening ?? null, gamesDetail,
    pairedBootstrap95: pairedBootstrap95(gamesDetail, seedBase ^ 0x156),
    official: finalize(metrics[reference.id]),
    candidate: finalize(metrics[candidate.id]),
  };
}
console.log(JSON.stringify({ generatedAt: new Date().toISOString(), ...(sha ? { sha } : {}),
  reference: match || compareTrump ? reference.id : "historical V3.1 + pre-V4 special dispatch",
  candidate: candidate.id, variants: result }, null, 2));
