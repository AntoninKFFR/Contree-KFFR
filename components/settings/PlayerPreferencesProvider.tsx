"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clonePlayerPreferences,
  PLAYER_PREFERENCES_STORAGE_KEY,
  resetPlayerPreferences,
  withGameSpeed,
  type PresetGameSpeed,
  type PlayerPreferences,
} from "@/lib/preferences/playerPreferences";
import { cloneWebPlayerPreferences, loadWebPlayerPreferences, saveWebPlayerPreferences } from "@/lib/preferences/webPlayerPreferences";

type PreferencesContextValue = {
  preferences: PlayerPreferences;
  effectiveReducedMotion: boolean;
  setPreferences: (update: PlayerPreferences | ((current: PlayerPreferences) => PlayerPreferences)) => void;
  setGameSpeed: (speed: PresetGameSpeed) => void;
  reset: () => void;
};

const fallbackPreferences = cloneWebPlayerPreferences();
const PlayerPreferencesContext = createContext<PreferencesContextValue>({
  preferences: fallbackPreferences,
  effectiveReducedMotion: false,
  setPreferences: () => undefined,
  setGameSpeed: () => undefined,
  reset: () => undefined,
});

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function PlayerPreferencesProvider({ children, initialPreferences }: { children?: React.ReactNode; initialPreferences?: PlayerPreferences }) {
  const [preferences, setPreferencesState] = useState<PlayerPreferences>(() => cloneWebPlayerPreferences(initialPreferences));
  const [hydrated, setHydrated] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  useEffect(() => {
    setPreferencesState(loadWebPlayerPreferences(browserStorage()));
    setHydrated(true);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setSystemReducedMotion(query.matches);
    updateMotion();
    query.addEventListener("change", updateMotion);
    const syncStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === PLAYER_PREFERENCES_STORAGE_KEY) {
        setPreferencesState(loadWebPlayerPreferences(browserStorage()));
      }
    };
    window.addEventListener("storage", syncStorage);
    return () => {
      query.removeEventListener("change", updateMotion);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveWebPlayerPreferences(browserStorage(), preferences);
  }, [hydrated, preferences]);

  const effectiveReducedMotion = systemReducedMotion || preferences.visual.reducedMotion || !preferences.visual.animations;
  useEffect(() => {
    document.documentElement.dataset.theme = preferences.visual.theme;
    const classNames = {
      "coinche-compact": preferences.visual.compactLayout,
      "coinche-high-contrast": preferences.visual.highContrast,
      "coinche-text-large": preferences.visual.textSize === "large",
      "coinche-reduced-motion": effectiveReducedMotion,
      "coinche-cards-modern": preferences.cards.cardStyle === "modern",
      [`coinche-table-${preferences.visual.tableTheme}`]: true,
    };
    for (const [className, enabled] of Object.entries(classNames)) {
      document.body.classList.toggle(className, enabled);
    }
    return () => Object.keys(classNames).forEach((className) => document.body.classList.remove(className));
  }, [effectiveReducedMotion, preferences.cards.cardStyle, preferences.visual.compactLayout, preferences.visual.highContrast, preferences.visual.tableTheme, preferences.visual.textSize, preferences.visual.theme]);

  const setPreferences = useCallback<PreferencesContextValue["setPreferences"]>((update) => {
    setPreferencesState((current) => clonePlayerPreferences(typeof update === "function" ? update(current) : update));
  }, []);
  const setGameSpeed = useCallback((speed: PresetGameSpeed) => {
    setPreferencesState((current) => withGameSpeed(current, speed));
  }, []);
  const reset = useCallback(() => {
    resetPlayerPreferences(browserStorage());
    setPreferencesState(cloneWebPlayerPreferences());
  }, []);
  const value = useMemo(() => ({ preferences, effectiveReducedMotion, setPreferences, setGameSpeed, reset }), [effectiveReducedMotion, preferences, reset, setGameSpeed, setPreferences]);

  return <PlayerPreferencesContext.Provider value={value}>{children}</PlayerPreferencesContext.Provider>;
}

export function usePlayerPreferences(): PreferencesContextValue {
  return useContext(PlayerPreferencesContext);
}
