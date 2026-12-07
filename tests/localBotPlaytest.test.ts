import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseRuntimeBotCard, localTacticalPlaytest } from "@/lib/server/localBotPlaytest";
import { replayTacticalPosition } from "./helpers/tacticalReplay";
import { cardId } from "@/engine/cards";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

describe("isolated tactical playtest", () => {
  it.each([["development", ""], ["production", "tactical"]] as const)(
    "keeps V4 for %s with selector %s", (environment, mode) => {
      vi.stubEnv("NODE_ENV", environment);
      vi.stubEnv("COINCHE_LOCAL_PLAYTEST", mode);
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
      expect(localTacticalPlaytest()).toBe(false);
      expect(cardId(chooseRuntimeBotCard(replayTacticalPosition(31971008, 3)))).toBe("10-hearts");
    },
  );

  it("blocks a remote database in local tactical mode and disables hosted previews", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COINCHE_LOCAL_PLAYTEST", "tactical");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
    vi.stubEnv("VERCEL", undefined);
    expect(() => localTacticalPlaytest()).toThrow(/locale/);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:56421");
    expect(localTacticalPlaytest()).toBe(false);
    vi.stubEnv("VERCEL", undefined);
    expect(localTacticalPlaytest()).toBe(true);
    expect(cardId(chooseRuntimeBotCard(replayTacticalPosition(31971008, 3)))).toBe("8-hearts");
  });
});
