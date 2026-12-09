import { expect, test, type Page } from "@playwright/test";
import { installHomeProgressionFixture } from "./helpers/homeProgressionFixture";
import { fixtureSupabaseOrigin } from "./helpers/supabaseFixture";

const username = "Antonin Club";
const rows = Array.from({ length: 123 }, (_, i) => ({
  username: i === 107 ? username : i === 121 ? "Camille de Lyon" : `Joueur ${i + 1}`,
  position: i < 10 ? i + 1 : 11,
  rating: i < 10 ? 1600 - i : 1248,
  rank: i < 10 ? "Capot de Capi V" : "Pas mauvais II",
}));
const games = [1, 2, 3, 4].map(i => ({
  id: `22222222-2222-4222-8222-22222222222${i}`, finished_at: `2026-12-0${i}T16:00:00Z`,
}));
const captureStyle = "nextjs-portal { display: none; }";

async function installRating(page: Page, theme: "dark" | "light", withHistory: boolean) {
  await installHomeProgressionFixture(page, { username, xp: 640, theme, standalone: false });
  await page.route(fixtureSupabaseOrigin + "/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (!/\/(get_rating_leaderboard|get_my_rating_summary|get_my_multiplayer_history|get_my_rating_match_result)$/.test(path)) {
      await route.fallback();
      return;
    }
    const cors = {
      "Access-Control-Allow-Origin": request.headers().origin ?? "*",
      "Access-Control-Allow-Headers": request.headers()["access-control-request-headers"] ?? "authorization, apikey, x-client-info, content-type, prefer, x-supabase-api-version",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (request.method() === "OPTIONS") { await route.fulfill({ status: 204, headers: cors }); return; }
    const args = request.postDataJSON();
    let data: unknown;
    if (path.endsWith("get_rating_leaderboard")) data = rows.slice(args.p_offset, args.p_offset + args.p_limit);
    if (path.endsWith("get_my_rating_summary")) data = { rating: 1248, rated_games: 5, wins: 3, losses: 2, forfeits: 0, peak_rating: 1264,
      rank: "Pas mauvais II", position: 11, placement_games: 5, is_ranked: true, pending_matches: 0 };
    if (path.endsWith("get_my_multiplayer_history")) data = withHistory ? [...games].reverse() : games.slice(0, 1);
    if (path.endsWith("get_my_rating_match_result")) {
      const index = games.findIndex(game => game.id === args.p_source_game_id);
      const applied = [1215, null, 1264, 1248][index];
      data = applied === null ? { status: "pending", rating_before: null, delta: null, rating_after: null, forfeited: false }
        : { status: "applied", rating_before: applied - 10, delta: 10, rating_after: applied, forfeited: false };
    }
    await route.fulfill({ status: 200, json: data, headers: cors });
  });
}

for (const theme of ["dark", "light"] as const) {
  test(`@progression-ui Club V16.1 ${theme} home and competitive leaderboard`, async ({ page }, info) => {
    await installRating(page, theme, true);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const disclosure = page.locator(".club-home-missions summary");
    const missions = page.getByRole("list", { name: "Missions hebdomadaires" });
    await expect(disclosure).toContainText("1 / 3 terminées");
    await expect(missions).toBeHidden();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(`home-${theme}.png`), style: captureStyle });
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await expect(missions.getByRole("listitem")).toHaveCount(3);
    await page.screenshot({ path: info.outputPath(`home-missions-${theme}.png`), style: captureStyle });

    await page.goto("/leaderboard");
    const chart = page.locator(".club-elo-history");
    await expect(chart).toBeVisible();
    await expect(chart.locator("circle")).toHaveCount(3);
    await chart.getByText("Valeurs des 3 parties").click();
    await expect(chart.getByRole("listitem").first()).toContainText(/1\s?215 Elo/);
    await expect(chart.getByRole("listitem").last()).toContainText(/1\s?248 Elo/);
    await chart.getByText("Valeurs des 3 parties").click();
    await expect(page.getByText("2 pts avant Pas mauvais I")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(`leaderboard-${theme}.png`), style: captureStyle });
    const input = page.getByRole("searchbox", { name: "Rechercher un joueur" });
    await input.fill("CAMIlle");
    await input.press("Enter");
    await expect(page.getByText("Camille de Lyon")).toBeVisible();
    await expect(page.getByText("Joueur 1", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Me trouver" }).click();
    const ownRow = page.locator("[data-personal-rank=true]");
    await expect(ownRow).toContainText("Antonin Club");
    await expect(ownRow).toContainText("#11");
    await expect(ownRow).toBeFocused();
    await expect(page.getByText("Page 3")).toBeVisible();
    await expect(input).toHaveValue("");
    await input.fill("Personne ici");
    await input.press("Enter");
    await expect(page.getByText("Aucun joueur ne correspond à cette recherche.")).toBeVisible();
    await page.getByRole("button", { name: "Effacer la recherche" }).click();
    await expect(page.getByText("Joueur 1", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test("@progression-ui Club V16.1 Elo history fallback keeps official rating visible", async ({ page }) => {
  await installRating(page, "dark", false);
  await page.goto("/leaderboard");
  await expect(page.getByText("La courbe apparaît après deux parties classées disponibles dans ton historique récent.")).toBeVisible();
  await expect(page.locator(".club-elo-history svg")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Me trouver" })).toBeVisible();
});
