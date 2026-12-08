import "server-only";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { captureBotReviewScenario, serializeBotReviewScenario, type BotReviewScenarioV1 } from "@/bots/botReview";
import { newGameBotProfile, TACTICAL_BOT_PROFILE, V5_BOT_PROFILE } from "@/bots/gameBotProfile";
import { chooseBotCard } from "@/bots/simpleBot";
import { chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { cardId } from "@/engine/cards";
import type { GameState } from "@/engine/types";

// Next development route bundles share the same process, but can load separate module instances.
const runtime = globalThis as typeof globalThis & { kffrLocalBotReview?: Map<string, BotReviewScenarioV1[]> };

export function localTacticalPlaytest(): boolean {
  const mode = process.env.COINCHE_LOCAL_PLAYTEST;
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || (mode !== "tactical" && mode !== "v5")) {
    return false;
  }
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    || url.username || url.password) {
    throw new Error("Le test tactique nécessite une base Supabase locale.");
  }
  return true;
}

export function newServerGameBotProfile() {
  return localTacticalPlaytest() && process.env.COINCHE_LOCAL_PLAYTEST === "tactical"
    ? TACTICAL_BOT_PROFILE : newGameBotProfile();
}

export type LocalReviewCapture = (scenario: BotReviewScenarioV1) => void;

export function chooseRuntimeBotCard(state: GameState, capture?: LocalReviewCapture) {
  const local = localTacticalPlaytest();
  const profile = state.botProfile ?? (local && process.env.COINCHE_LOCAL_PLAYTEST === "tactical" ? TACTICAL_BOT_PROFILE : undefined);
  if (!local || (profile !== TACTICAL_BOT_PROFILE && profile !== V5_BOT_PROFILE)) return chooseBotCard(state);
  const started = performance.now();
  const decision = chooseTacticalCard(state, Boolean(capture));
  if (capture) {
    capture(captureBotReviewScenario(state, {
      botProfile: profile, chosenCard: decision.card, trumpLead: decision.trumpLead, monteCarlo: decision.monteCarlo,
      elapsedMs: performance.now() - started,
      decisionNumber: state.completedTricks.reduce((total, trick) => total + trick.cards.length, 0)
        + state.currentTrick.cards.length,
    }));
  }
  return decision.card;
}

/** Write only decisions whose entire acting hand has since appeared in public plays. */
export function releaseLocalBotReview(game: string, state: GameState, decision?: BotReviewScenarioV1) {
  if (!localTacticalPlaytest()) return;
  const pending = runtime.kffrLocalBotReview ??= new Map<string, BotReviewScenarioV1[]>();
  const previous = pending.get(game) ?? [];
  const decisions = previous.filter(scenario => scenario.roundNumber === state.roundNumber);
  if (decision && !decisions.some(item => item.decisionId === decision.decisionId)) decisions.push(decision);
  if (state.phase !== "finished" && state.phase !== "game-over") {
    if (decisions.length) {
      // A development server can host abandoned sessions. Keep that memory bounded.
      if (!pending.has(game) && pending.size >= 32) pending.delete(pending.keys().next().value!);
      pending.set(game, decisions);
    }
    return;
  }
  pending.delete(game);
  if (!decisions.length) return;
  const publicCards = [...state.completedTricks, state.currentTrick].flatMap(trick => trick.cards);
  const directory = join(process.cwd(), ".local-bot-playtest", "bot-review", game);
  try {
    for (const scenario of decisions) {
      const revealed = new Set(publicCards.filter(play => play.playerId === scenario.playerId).map(play => cardId(play.card)));
      if (!scenario.ownHand.every(card => revealed.has(cardId(card)))) continue;
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, `${scenario.decisionId}.json`), serializeBotReviewScenario(scenario));
    }
  } catch {
    // The local diagnostic must not turn a successful game write into a failed request.
    console.warn("Bot Review local : export indisponible.");
  }
}
