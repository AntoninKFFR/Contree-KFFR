import {
  clonePlayerPreferences,
  DEFAULT_PLAYER_PREFERENCES,
  loadPlayerPreferences,
  PLAYER_PREFERENCES_STORAGE_KEY,
  savePlayerPreferences,
  type PlayerPreferences,
  type PreferenceStorage,
} from "./playerPreferences";
import type { Suit } from "@/engine/types";

const WEB_SUIT_ORDER = ["clubs", "hearts", "spades", "diamonds"] as const satisfies readonly Suit[];
const WEB_SUIT_ORDER_MIGRATION_KEY = "coinche:web-suit-order:v1";

export function cloneWebPlayerPreferences(initial?: PlayerPreferences): PlayerPreferences {
  const preferences = clonePlayerPreferences(initial);
  if (!initial) preferences.cards.suitOrder = [...WEB_SUIT_ORDER];
  return preferences;
}

export function loadWebPlayerPreferences(storage: PreferenceStorage | null): PlayerPreferences {
  const preferences = loadPlayerPreferences(storage);
  if (!storage) return cloneWebPlayerPreferences();

  try {
    if (storage.getItem(PLAYER_PREFERENCES_STORAGE_KEY) === null) return cloneWebPlayerPreferences();
    if (storage.getItem(WEB_SUIT_ORDER_MIGRATION_KEY) === "1") return preferences;
  } catch {
    // Shared loading already falls back when storage is unavailable.
  }

  const legacyOrder = DEFAULT_PLAYER_PREFERENCES.cards.suitOrder;
  // Old saves always contained a suit order, including for players who never edited it.
  // Leave the tie order of an already selected rank-first sort intact.
  if (preferences.cards.sortMode === "suit-rank" && preferences.cards.suitOrder.every((suit, index) => suit === legacyOrder[index])) {
    preferences.cards.suitOrder = [...WEB_SUIT_ORDER];
  }
  return preferences;
}

export function saveWebPlayerPreferences(storage: PreferenceStorage | null, preferences: PlayerPreferences) {
  if (!savePlayerPreferences(storage, preferences)) return;
  try {
    storage?.setItem(WEB_SUIT_ORDER_MIGRATION_KEY, "1");
  } catch {
    // The preference save can still succeed when the migration marker cannot be written.
  }
}
