import { expect, test, type Page } from "@playwright/test";
import { clonePlayerPreferences, PLAYER_PREFERENCES_STORAGE_KEY } from "../lib/preferences/playerPreferences";

async function startSoloGame(page: Page) {
  await page.getByRole("button", { name: "Commencer la partie" }).click();
  await expect(page.locator(".coinche-game-scene")).toBeVisible();
}

test("@smoke Solo gameplay lives in one responsive table scene", async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/solo");
    await expect(page.getByRole("heading", { name: "Prêt à lancer une partie ?" })).toBeVisible();
    await expect(page.locator(".coinche-game-scene")).toHaveCount(0);
    if (viewport.width === 1366) {
      const startButton = page.getByRole("button", { name: "Commencer la partie" });
      await expect(startButton).toBeEnabled();
      await startButton.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(".coinche-game-scene")).toBeVisible();
    } else {
      await startSoloGame(page);
    }
    const scene = page.locator(".coinche-game-scene");
    await expect(scene).toBeVisible();
    await expect(scene.locator(".coinche-scene-hand-card")).toHaveCount(8);
    await expect(scene.locator(".coinche-player-panel")).toHaveCount(4);
    await expect(scene.locator(".coinche-player-panel").getByText("P", { exact: true })).toHaveCount(1);
    await expect(scene.getByText("Placement", { exact: true })).toHaveCount(0);
    await expect(scene.locator(".coinche-scene-bidding .coinche-bidding-panel")).toBeVisible();
    const bidding = scene.locator(".coinche-bidding-panel");
    const announce = await bidding.getByRole("button", { name: "Annoncer" }).boundingBox();
    const pass = await bidding.getByRole("button", { name: "Passer" }).boundingBox();
    expect(announce && pass && Math.abs(announce.y - pass.y) < 2 && pass.x >= announce.x + announce.width - 2).toBe(true);
    await expect(page.locator("main > .coinche-bidding-panel")).toHaveCount(0);
    const bounds = await scene.boundingBox();
    expect(bounds?.height).toBeGreaterThan(viewport.height * 0.75);
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    expect(overflow.x).toBeLessThanOrEqual(1);
    expect(overflow.y).toBeLessThanOrEqual(1);
    await expect(scene.getByRole("button", { name: /^Jouer / }).first()).toBeVisible();
  }
});

test("@smoke Solo keeps the hand and played cards inside the scene", async ({ page }) => {
  test.setTimeout(60_000);
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") browserErrors.push(message.text()); });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/solo");
  await startSoloGame(page);
  const scene = page.locator(".coinche-game-scene");
  await scene.getByRole("button", { name: "Valeur 160" }).click();
  await scene.getByRole("button", { name: "Annoncer" }).click();
  const playable = scene.locator(".coinche-scene-hand-card button[data-playable='true']:not([disabled])").first();
  await expect.poll(async () => {
    const pass = scene.getByRole("button", { name: "Passer", exact: true });
    if (await pass.isVisible().catch(() => false) && await pass.isEnabled()) await pass.click();
    return await playable.isVisible().catch(() => false);
  }, { timeout: 30_000 }).toBe(true);
  await expect(scene.locator(".coinche-scene-bidding")).toHaveCount(0);
  await expect(scene.locator(".coinche-scene-hand-card")).toHaveCount(8);
  await expect(playable).toHaveAttribute("data-highlighted", "true");
  expect(await playable.evaluate((card) => getComputedStyle(card).boxShadow)).not.toContain("165, 180, 155");
  await page.keyboard.press("Tab");
  await playable.focus();
  await expect(playable).toHaveCSS("outline-color", "rgb(165, 180, 155)");
  await page.getByRole("switch", { name: "Activer le thème clair" }).click();
  expect(await playable.evaluate((card) => getComputedStyle(card).boxShadow)).not.toContain("69, 99, 77");
  await page.keyboard.press("Tab");
  await playable.focus();
  await expect(playable).toHaveCSS("outline-color", "rgb(69, 99, 77)");
  await page.getByRole("switch", { name: "Activer le thème sombre" }).click();
  await playable.click();
  await expect(scene.locator(".coinche-trick-card[data-player-id='0']")).toBeVisible({ timeout: 5_000 });
  await expect(scene.locator(".coinche-trick-card[data-player-id='0']")).toHaveCount(1);
  await page.screenshot({ path: "test-results/scene-playing-dark-1366.png" });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: "test-results/scene-playing-dark-844.png" });
  await page.getByRole("button", { name: "Menu Partie", exact: true }).click();
  await page.getByRole("switch", { name: "Activer le thème clair" }).click();
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "test-results/scene-playing-light-844.png" });
  const lastTrickButton = scene.getByRole("button", { name: "Dernier pli" });
  await expect(lastTrickButton).toBeVisible({ timeout: 20_000 });
  await lastTrickButton.click();
  const lastTrick = scene.getByLabel("Dernier pli", { exact: true });
  await expect(lastTrick.locator(".coinche-trick-card")).toHaveCount(4);
  for (let order = 1; order <= 4; order += 1) {
    const card = lastTrick.locator(`.coinche-trick-card[data-play-order='${order}']`);
    await expect(card).toHaveCSS("z-index", String(order));
    await expect(card.getByLabel(`Carte ${order}`)).toBeVisible();
  }
  expect(await lastTrick.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await lastTrick.getByRole("button", { name: "Fermer" }).click();
  expect(browserErrors).toEqual([]);
});

test("@smoke manual collection leaves the next trick live and mounted", async ({ page }) => {
  test.setTimeout(90_000);
  const preferences = clonePlayerPreferences();
  preferences.gameplay.gameSpeed = "custom";
  preferences.gameplay.autoCollectTricks = false;
  preferences.gameplay.botDelayMs = 700;
  preferences.gameplay.biddingDelayMs = 0;
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PLAYER_PREFERENCES_STORAGE_KEY, value: JSON.stringify(preferences),
  });
  await page.goto("/solo");
  await startSoloGame(page);
  const scene = page.locator(".coinche-game-scene");
  await scene.getByRole("button", { name: "Valeur 160" }).click();
  await scene.getByRole("button", { name: "Annoncer" }).click();
  const playable = scene.locator(".coinche-scene-hand-card button[data-playable='true']:not([disabled])");
  // A bot can coinche 160 before play starts. Finish the real auction rather
  // than waiting for a playable card while the human still has to pass.
  await expect.poll(async () => {
    const pass = scene.getByRole("button", { name: "Passer", exact: true });
    if (await pass.isVisible().catch(() => false) && await pass.isEnabled()) await pass.click();
    return playable.first().isVisible().catch(() => false);
  }, { timeout: 15_000 }).toBe(true);
  await playable.first().click();
  const completed = scene.locator('[data-trick-layer="completed"]');
  const current = scene.locator('[data-trick-layer="current"]');
  await expect(completed.locator(".coinche-trick-card")).toHaveCount(4, { timeout: 15_000 });
  const collectButton = scene.getByRole("button", { name: /Ramasser le pli/ });
  await expect(collectButton).toBeVisible();

  async function reachCurrentCardCount(target: number) {
    await expect.poll(async () => {
      const count = await current.locator(".coinche-trick-card").count();
      if (count < target && await playable.first().isVisible().catch(() => false)) await playable.first().click();
      return current.locator(".coinche-trick-card").count();
    }, { timeout: 15_000, intervals: [100, 150, 200] }).toBeGreaterThanOrEqual(target);
  }

  await reachCurrentCardCount(1);
  await expect(current.locator(".coinche-trick-card").first().locator('[class*="coinche-card-play-from-"]')).toHaveCount(1);
  const firstCard = await current.locator(".coinche-trick-card").first().elementHandle();
  expect(firstCard).not.toBeNull();
  await expect(completed.locator(".coinche-trick-card")).toHaveCount(4);
  await reachCurrentCardCount(2);
  await expect(completed.locator(".coinche-trick-card")).toHaveCount(4);
  await expect(scene.locator(".coinche-trick-card")).toHaveCount(6);
  await expect(current.locator(".coinche-trick-card").nth(1).locator('[class*="coinche-card-play-from-"]')).toHaveCount(1);
  const secondCard = await current.locator(".coinche-trick-card").nth(1).elementHandle();
  expect(secondCard).not.toBeNull();
  expect(await firstCard!.evaluate((card) => card.isConnected)).toBe(true);
  await collectButton.click();
  await expect(completed).toHaveCount(0);
  await expect(current.locator(".coinche-trick-card")).toHaveCount(2);
  expect(await firstCard!.evaluate((card) => card.isConnected)).toBe(true);
  expect(await secondCard!.evaluate((card) => card.isConnected)).toBe(true);
});

test("@smoke Solo bot lead waits until automatic collection leaves the table", async ({ page }) => {
  test.setTimeout(60_000);
  const preferences = clonePlayerPreferences();
  preferences.gameplay.gameSpeed = "fast";
  preferences.gameplay.botDelayMs = 300;
  preferences.gameplay.trickDisplayMs = 650;
  preferences.gameplay.biddingDelayMs = 0;
  preferences.gameplay.autoCollectTricks = true;
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, value);
    Math.random = () => 0.1;
  }, { key: PLAYER_PREFERENCES_STORAGE_KEY, value: JSON.stringify(preferences) });
  await page.goto("/solo");
  await startSoloGame(page);
  const scene = page.locator(".coinche-game-scene");
  await scene.getByRole("button", { name: "Valeur 160" }).click();
  await scene.getByRole("button", { name: "Annoncer" }).click();
  await expect(scene.locator(".coinche-scene-bidding")).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(() => {
    const table = document.querySelector(".coinche-game-scene");
    if (!table) throw new Error("Solo table missing");
    const status = { botCollectionSeen: false, overlap: false, botLeadAfter: false, botWinnerId: "" };
    const sample = () => {
      const completed = table.querySelector('[data-trick-layer="completed"]');
      const currentCard = table.querySelector('[data-trick-layer="current"] .coinche-trick-card');
      const leader = [...table.querySelectorAll(".coinche-player-panel")].find((panel) =>
        [...panel.querySelectorAll("span")].some((span) => span.textContent?.trim() === "P"));
      const leaderId = leader?.getAttribute("data-player-id") ?? "";
      if (completed && leaderId && leaderId !== "0") {
        status.botCollectionSeen = true;
        status.botWinnerId = leaderId;
        if (currentCard) status.overlap = true;
      }
      if (status.botCollectionSeen && !completed
        && currentCard?.getAttribute("data-player-id") === status.botWinnerId) status.botLeadAfter = true;
    };
    new MutationObserver(sample).observe(table, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["aria-current", "data-trick-layer"] });
    Object.assign(window, { __soloBotPacingStatus: status });
    sample();
  });

  const playable = scene.locator(".coinche-scene-hand-card button[data-playable='true']:not([disabled])");
  await expect.poll(async () => {
    if (await playable.first().isVisible().catch(() => false)) await playable.first().click();
    return page.evaluate(() => (window as typeof window & { __soloBotPacingStatus: {
      botCollectionSeen: boolean; overlap: boolean; botLeadAfter: boolean;
    } }).__soloBotPacingStatus);
  }, { timeout: 45_000, intervals: [100, 200] }).toMatchObject({ botCollectionSeen: true, overlap: false, botLeadAfter: true });
});

test("@smoke round success accent follows dark and light KFFR tokens", async ({ page }) => {
  await page.goto("/solo");
  for (const [theme, expected] of [["dark", "rgb(165, 180, 155)"], ["light", "rgb(69, 99, 77)"]] as const) {
    const current = await page.locator("html").getAttribute("data-theme");
    if (current !== theme) await page.getByRole("switch", { name: theme === "light" ? "Activer le thème clair" : "Activer le thème sombre" }).click();
    const color = await page.evaluate(() => {
      const result = document.createElement("section");
      result.className = "club-table-result";
      result.dataset.outcome = "win";
      result.innerHTML = '<header class="club-table-result-header"><h2>Contrat réussi</h2></header>';
      document.body.append(result);
      const value = getComputedStyle(result.querySelector("h2")!).color;
      result.remove();
      return value;
    });
    expect(color).toBe(expected);
  }
});

test("@smoke a fresh Solo installation selects the slow rhythm", async ({ page }) => {
  await page.goto("/solo");
  await page.getByRole("button", { name: "Menu Partie" }).click();
  await page.getByRole("complementary", { name: "Menu de partie" }).getByRole("button", { name: "Préférences" }).click();
  await expect(page.getByRole("dialog", { name: "Préférences" }).getByLabel("Vitesse de jeu", { exact: true })).toHaveValue("slow");
});
