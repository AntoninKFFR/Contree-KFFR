import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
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
const capturePhase = process.env.KFFR_LEADERBOARD_CAPTURE_PHASE;
const referencePath = process.env.KFFR_LEADERBOARD_REFERENCE;

type Scenario = "ranked" | "placement" | "no-username" | "maximum";
async function installRating(page: Page, theme: "dark" | "light", withHistory: boolean, options: {
  scenario?: Scenario; historyRatings?: (number | null)[]; standalone?: boolean;
} = {}) {
  const { scenario = "ranked", standalone = false } = options;
  await installHomeProgressionFixture(page, { username: scenario === "no-username" ? "" : username, xp: 640, theme, standalone });
  let entries = scenario === "maximum"
    ? [{ username, position: 1, rating: 1750, rank: "Capot de Capi I" }, ...rows.filter(row => row.username !== username)]
    : scenario === "ranked" ? rows : rows.filter(row => row.username !== username);
  let failList = false;
  let afterScan: (() => void) | undefined;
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
    if (path.endsWith("get_rating_leaderboard")) {
      if (failList) { await route.fulfill({ status: 500, json: { message: "Classement indisponible" }, headers: cors }); return; }
      const result = entries.slice(args.p_offset, args.p_offset + args.p_limit);
      data = result;
      if (args.p_limit === 100 && result.some(row => row.username === username)) afterScan?.();
    }
    if (path.endsWith("get_my_rating_summary")) data = { rating: 1248, rated_games: 5, wins: 3, losses: 2, forfeits: 0, peak_rating: 1264,
      rank: "Pas mauvais II", position: 11, placement_games: 5, is_ranked: true, pending_matches: 0 };
    if (path.endsWith("get_my_rating_summary") && scenario !== "ranked") {
      const placement = scenario === "placement";
      const maximum = scenario === "maximum";
      data = { rating: maximum ? 1750 : 1033, rated_games: placement ? 2 : 5, wins: placement ? 1 : 3, losses: placement ? 1 : 2,
        forfeits: 0, peak_rating: maximum ? 1750 : 1040, rank: maximum ? "Capot de Capi I" : null,
        position: maximum ? 1 : null, placement_games: placement ? 2 : 5, is_ranked: maximum, pending_matches: 0 };
    }
    if (path.endsWith("get_my_multiplayer_history")) data = withHistory ? [...games].reverse() : games.slice(0, 1);
    if (path.endsWith("get_my_rating_match_result")) {
      const index = games.findIndex(game => game.id === args.p_source_game_id);
      const applied = (options.historyRatings ?? [1215, null, 1264, 1248])[index];
      data = applied === null ? { status: "pending", rating_before: null, delta: null, rating_after: null, forfeited: false }
        : { status: "applied", rating_before: applied - 10, delta: 10, rating_after: applied, forfeited: false };
    }
    await route.fulfill({ status: 200, json: data, headers: cors });
  });
  return { failList: (fail: boolean) => { failList = fail; }, afterScan: (action: () => void) => { afterScan = action; }, setEntries: (value: typeof rows) => { entries = value; } };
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
    await page.getByRole("complementary", { name: "Mon classement" }).getByRole("button", { name: "Me trouver" }).click();
    const ownRow = page.locator("[data-personal-rank=true]");
    await expect(ownRow).toContainText("Antonin Club");
    await expect(ownRow).toContainText("#11");
    await expect(ownRow).toBeFocused();
    await expect(page.getByText("Page 3")).toBeVisible();
    await expect(input).toHaveValue("");
    await expect(ownRow).toBeInViewport();
    await expect(ownRow).toHaveAttribute("data-personal-rank", "true");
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

for (const scenario of ["placement", "no-username", "maximum"] as const) {
  test(`@mobile @progression-ui classement personnel ${scenario}`, async ({ page }) => {
    await installRating(page, scenario === "placement" ? "light" : "dark", false, { scenario, standalone: true });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/leaderboard");
    const personal = page.getByRole("complementary", { name: "Mon classement" });
    await expect(personal.locator(".club-elo-number")).toContainText(scenario === "maximum" ? /1\s750/ : /1\s033/);
    if (scenario === "placement") {
      const progress = personal.getByRole("progressbar", { name: "Parties de placement" });
      await expect(progress).toHaveAttribute("aria-valuenow", "2");
      await expect(progress.locator("span")).toHaveCount(5);
      await expect(progress.locator("[data-done]")).toHaveCount(2);
      await expect(personal.getByText(/après cinq parties de placement, si tu es éligible/)).toBeVisible();
    } else if (scenario === "no-username") {
      await expect(personal.getByRole("link", { name: "Choisir mon pseudo" })).toHaveAttribute("href", "/profile#profile-username");
    } else {
      await expect(personal.getByText("Capot de Capi I")).toBeVisible();
      await expect(personal.getByText("Rang maximal atteint.")).toBeVisible();
      await expect(personal.getByRole("progressbar")).toHaveCount(0);
    }
    await expect(personal.getByRole("button", { name: "Me trouver" })).toHaveCount(scenario === "maximum" ? 1 : 0);
    const guide = personal.locator(".club-rank-guide");
    await expect(guide).not.toHaveAttribute("open", "");
    await guide.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(guide.getByText("Chaque famille comprend cinq divisions, de V à I.")).toBeVisible();
    const values = guide.locator("dd");
    await expect(values).toHaveText([/1\s550\+/, /1\s300–1\s549/, /1\s050–1\s299/, /0–1\s049/]);
    await expect(guide.locator("[data-current]")).toHaveCount(scenario === "maximum" ? 1 : 0);
    if (scenario === "maximum") await expect(guide.locator("[data-current]")).toContainText("Capot de Capi");
    const board = page.getByRole("table", { name: "Classement général" });
    await expect(board.getByRole("columnheader")).toHaveText(["Position", "Joueur", "Rang", "Elo"]);
    await expect(board.locator("tbody .club-leaderboard-rank .coinche-rank-emblem")).toHaveCount(50);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test("@progression-ui Me trouver recovers from search errors and a change of position", async ({ page }) => {
  const fixture = await installRating(page, "dark", true);
  await page.goto("/leaderboard");
  const personal = page.getByRole("complementary", { name: "Mon classement" });
  const find = personal.getByRole("button", { name: "Me trouver" });
  const next = page.getByRole("button", { name: "Page suivante du classement" });
  const previous = page.getByRole("button", { name: "Page précédente du classement" });
  await next.click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await previous.click();
  await expect(page.getByText("Page 1", { exact: true })).toBeVisible();
  await expect(find).toBeVisible();
  fixture.failList(true);
  await find.click();
  await expect(personal.getByText("Impossible de trouver ta ligne. Réessaie.")).toBeVisible();
  fixture.failList(false);
  fixture.afterScan(() => {
    const own = { ...rows[107], position: 4, rating: 1597, rank: "Capot de Capi V" };
    fixture.setEntries([...rows.slice(0, 3), own, ...rows.slice(3).filter(row => row.username !== username)]);
  });
  await find.click();
  await expect(personal.getByText("Ta position a changé. Réessaie.")).toBeVisible();
  await find.click();
  const own = page.locator("[data-personal-rank=true]");
  await expect(own).toBeFocused();
  await expect(own).toBeInViewport();
  await expect(own).toContainText("#4");
  await expect(personal.getByText("#4", { exact: true })).toBeVisible();
});

test("@progression-ui official Elo tooltips show exact values on hover and keyboard focus", async ({ page }) => {
  await installRating(page, "dark", true);
  await page.goto("/leaderboard");
  const chart = page.locator(".club-elo-history");
  const points = chart.getByRole("group", { name: "Points de la courbe Elo" });
  await expect(points.getByRole("button")).toHaveCount(3);
  const first = points.getByRole("button", { name: /1 décembre 2026.*1\s215 Elo/ });
  const tip = chart.locator(".club-elo-tooltip");
  await first.hover();
  await expect(tip).toContainText(/1 décembre 2026.*1\s215 Elo/);
  await page.getByRole("heading", { name: "Mon classement" }).hover();
  await expect(tip).toHaveCount(0);
  await first.focus();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(points.getByRole("button", { name: /3 décembre 2026.*1\s264 Elo/ })).toBeFocused();
  await expect(tip).toContainText(/3 décembre 2026.*1\s264 Elo/);
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
});

test.describe("Elo tactile", () => {
  test.use({ hasTouch: true });
  test("@mobile @progression-ui la courbe plate reste lisible et chaque point répond au toucher", async ({ page }) => {
    await installRating(page, "light", true, { historyRatings: [1248, null, 1248, 1248], standalone: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/leaderboard");
    const chart = page.locator(".club-elo-history");
    await expect(chart.locator(".club-elo-axis span")).toHaveText([/1\s249/, /1\s248/, /1\s247/]);
    const points = chart.getByRole("group", { name: "Points de la courbe Elo" });
    const first = points.getByRole("button", { name: /1 décembre 2026.*1\s248 Elo/ });
    const last = points.getByRole("button", { name: /4 décembre 2026.*1\s248 Elo/ });
    await first.tap();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(chart.locator(".club-elo-tooltip")).toContainText(/1 décembre 2026.*1\s248 Elo/);
    await last.tap();
    await expect(chart.locator(".club-elo-tooltip")).toContainText(/4 décembre 2026.*1\s248 Elo/);
    await last.tap();
    await expect(chart.locator(".club-elo-tooltip")).toHaveCount(0);
    const heights = await chart.locator("circle").evaluateAll(points => points.map(point => point.getAttribute("cy")));
    expect(new Set(heights).size).toBe(1);
    await chart.getByText("Valeurs des 3 parties").tap();
    await expect(chart.getByRole("listitem")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("@progression-ui a one-point Elo difference uses distinct integer ticks", async ({ page }) => {
  await installRating(page, "light", true, { historyRatings: [1248, null, 1249, 1248] });
  await page.goto("/leaderboard");
  const chart = page.locator(".club-elo-history");
  await expect(chart.locator(".club-elo-axis span")).toHaveText([/1\s250/, /1\s249/, /1\s248/]);
  const heights = await chart.locator("circle").evaluateAll(points => points.map(point => point.getAttribute("cy")));
  expect(new Set(heights).size).toBe(2);
  await expect(chart.getByRole("button", { name: /3 décembre 2026.*1\s249 Elo/ })).toBeVisible();
});

if (capturePhase === "before" || capturePhase === "after" || capturePhase === "reference") {
  for (const theme of ["light", "dark"] as const) for (const width of [1440, 390]) {
    test(`@progression-ui @leaderboard-capture ${theme} ${width}`, async ({ page, context }) => {
      test.setTimeout(60_000);
      const viewport = { width, height: width === 1440 ? 900 : 844 };
      const directory = "reports/web-leaderboard/captures";
      await mkdir(directory, { recursive: true });
      async function screenshot(current: Page, state: string, version: string) {
        await current.evaluate(() => document.fonts.ready);
        await current.mouse.move(2, 2);
        await current.screenshot({ path: `${directory}/${width}-${theme}-${state}-${version}.png`, style: captureStyle });
      }
      if (capturePhase !== "after" && referencePath) {
        await page.setViewportSize(viewport);
        await page.goto(pathToFileURL(referencePath).href);
        await page.locator(`[data-theme="${theme}"].labbtn`).click();
        await page.locator("#app").evaluate(element => element.classList.add("expanded"));
        await page.locator('.navlinks [data-route="leader"]').evaluate((button: HTMLButtonElement) => button.click());
        await expect(page.locator("#leader")).toBeVisible();
        await screenshot(page, "ranked", "reference");
        if (width === 1440) {
          await page.locator(".rankguide summary").click();
          await screenshot(page, "guide", "reference");
          await page.locator(".rankguide summary").click();
        }
        await page.locator("#scenario").selectOption("new");
        await screenshot(page, "placement", "reference");
      }
      if (capturePhase === "reference") return;
      for (const scenario of ["ranked", "placement"] as const) {
        const current = await context.newPage();
        await current.setViewportSize(viewport);
        await installRating(current, theme, scenario === "ranked", { scenario });
        await current.goto("/leaderboard");
        await expect(current.getByRole("heading", { name: "Mon classement" })).toBeVisible();
        await expect(current.getByText(scenario === "ranked" ? "2 pts avant Pas mauvais I" : "2 / 5 parties de placement")).toBeVisible();
        if (scenario === "ranked") await expect(current.locator(".club-elo-history circle")).toHaveCount(3);
        await screenshot(current, scenario, capturePhase);
        if (capturePhase === "after" && scenario === "ranked") {
          await current.locator(".club-rank-guide summary").click();
          await current.locator(".club-rank-guide").evaluate(element => element.scrollIntoView({ block: "center" }));
          await screenshot(current, "guide", "after");
          await current.locator(".club-rank-guide summary").click();
          await current.keyboard.press("Tab");
          await current.locator(".club-elo-points button").first().focus();
          await expect(current.locator(".club-elo-tooltip")).toBeVisible();
          await screenshot(current, "tooltip", "after");
        }
        await current.close();
      }
    });
  }
}
