import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { Appearance, Platform } from "react-native";
import { clonePlayerPreferences, normalizePlayerPreferences, PLAYER_PREFERENCES_STORAGE_KEY } from "@/lib/preferences/playerPreferences";
import { clubPalette } from "./tokens";

type Theme = "dark" | "light";
const Context = createContext({ theme: "dark" as Theme, setTheme: (_theme: Theme) => {}, error: null as string | null });
export function ClubThemeProvider({ children, storage }: { children: ReactNode; storage: { getItem: (key: string) => Promise<string | null>; setItem: (key: string, value: string) => Promise<void> } }) {
  const [theme, apply] = useState<Theme>("dark");
  const [error, setError] = useState<string | null>(null);
  const serial = useRef(Promise.resolve());
  useEffect(() => {
    let live = true;
    void storage.getItem(PLAYER_PREFERENCES_STORAGE_KEY).then((raw) => {
      if (live && raw) apply(normalizePlayerPreferences(JSON.parse(raw)).visual.theme);
    }).catch(() => { if (live) setError("Le thème enregistré est indisponible."); });
    return () => { live = false; };
  }, [storage]);
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      Object.entries(clubPalette[theme]).forEach(([key, value]) => document.documentElement.style.setProperty(`--club-${key}`, value));
      document.documentElement.dataset.theme = theme;
    } else Appearance.setColorScheme(theme);
  }, [theme]);
  function setTheme(next: Theme) {
    apply(next);
    serial.current = serial.current.catch(() => undefined).then(async () => {
      const raw = await storage.getItem(PLAYER_PREFERENCES_STORAGE_KEY);
      const prefs = raw ? normalizePlayerPreferences(JSON.parse(raw)) : clonePlayerPreferences();
      prefs.visual.theme = next;
      await storage.setItem(PLAYER_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
      setError(null);
    }).catch(() => setError("Thème appliqué, mais non enregistré. Réessaie."));
  }
  return <Context value={{ theme, setTheme, error }}>{children}</Context>;
}
export function useClubTheme() { return use(Context); }
