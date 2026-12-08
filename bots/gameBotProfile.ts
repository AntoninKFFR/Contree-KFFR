import type { GameBotProfile } from "@/engine/types";

export const V4_BOT_PROFILE = "advanced_rules_v4";
export const TACTICAL_BOT_PROFILE = "advanced_rules_v4_tactical";
export const V5_BOT_PROFILE = "advanced_rules_v5";
export const V5_CARD_POLICY_VERSION = "5.0.0";

export function isGameBotProfile(value: unknown): value is GameBotProfile {
  return value === V4_BOT_PROFILE || value === TACTICAL_BOT_PROFILE || value === V5_BOT_PROFILE;
}

export function newGameBotProfile(): GameBotProfile {
  // Shared by Next's server and offline Solo bundle. Persisted games use their snapshot.
  return process.env.NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE === V5_BOT_PROFILE ? V5_BOT_PROFILE : V4_BOT_PROFILE;
}
