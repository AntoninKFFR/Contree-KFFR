import type { Page } from "@playwright/test";
import { CONTREE_KFFR_RULESET } from "../../engine/rulesets/presets";
import { installProfilePresentationFixture } from "./profilePresentationFixture";
import { fixtureSupabaseOrigin } from "./supabaseFixture";

export async function installHistoryPresentationFixture(page: Page, options: { theme?: "light" | "dark"; empty?: boolean } = {}) {
  await installProfilePresentationFixture(page, options);
  const players = ["Antonin", "Baptiste", "Allan", "Julien"].map((display_name, seat_index) => ({
    display_name, seat_index, kind: "human", team_id: seat_index % 2, bot_profile_id: null,
  }));
  const games = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 9, 21 - index, 10, 30)).toISOString();
    return {
      id: `multi-${index}`, started_at: date, finished_at: date, scoring_mode: "ffb", target_score: 1000,
      team_0_score: 1040 - index * 12, team_1_score: 740 + index * 20,
      winner_team: index % 3 === 1 ? 1 : 0, viewer_seat_index: 0, players, round_count: 7,
      end_reason: index === 1 ? "forfeit" : "score", forfeiting_team: index === 1 ? 0 : null,
      forfeiting_seat_index: index === 1 ? 2 : null,
      ruleset_id: index === 1 ? null : CONTREE_KFFR_RULESET.id,
      ruleset_snapshot: index === 1 ? null : CONTREE_KFFR_RULESET,
    };
  });
  await page.route(fixtureSupabaseOrigin + "/**", async route => {
    const request = route.request();
    if (!new URL(request.url()).pathname.endsWith("/get_my_multiplayer_history")) { await route.fallback(); return; }
    const headers = {
      "Access-Control-Allow-Origin": request.headers().origin ?? "*",
      "Access-Control-Allow-Headers": request.headers()["access-control-request-headers"] ?? "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (request.method() === "OPTIONS") { await route.fulfill({ status: 204, headers }); return; }
    await route.fulfill({ status: 200, json: options.empty ? [] : games, headers });
  });
  return { games };
}
