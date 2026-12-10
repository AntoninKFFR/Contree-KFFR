import { expect, test } from "@playwright/test";

const pages = ["/solo", "/training", "/multiplayer", "/friends", "/rules", "/profile", "/history", "/leaderboard"];

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]) {
  test(`@smoke top-level headers share the page canvas at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    let expected: { left: number; right: number; width: number } | null = null;
    for (const path of pages) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const isMultiplayer = path === "/multiplayer";
      const isSocial = path === "/history" || (path === "/friends" && await page.locator(".club-social-header").count() > 0);
      const isRules = path === "/rules";
      const header = isRules ? page.locator("main header").filter({ has: page.getByRole("heading", { level: 1 }) })
        : page.locator(isMultiplayer ? ".coinche-multiplayer-header" : isSocial ? ".club-social-header" : ".coinche-page-header");
      await expect(header, `${path} canonical header`).toBeVisible();
      await expect(header.locator("h1")).toBeVisible();
      await expect(page.locator(".coinche-suit-backdrop")).toHaveCount(0);
      const box = await header.boundingBox();
      expect(box).not.toBeNull();
      const bounds = { left: box!.x, right: box!.x + box!.width, width: box!.width };
      if (expected && (isMultiplayer || isSocial || isRules || path === "/training")) {
        expect(Math.abs(bounds.left + bounds.width / 2 - (expected.left + expected.width / 2)), `${path} shares the page center`).toBeLessThanOrEqual(2);
      } else if (expected) {
        expect(Math.abs(bounds.left - expected.left), `${path} left edge`).toBeLessThanOrEqual(2);
        expect(Math.abs(bounds.right - expected.right), `${path} right edge`).toBeLessThanOrEqual(2);
        expect(Math.abs(bounds.width - expected.width), `${path} width`).toBeLessThanOrEqual(2);
      } else {
        expected = bounds;
      }
      const canvas = isMultiplayer
        ? await page.locator(".coinche-multiplayer-landing").evaluate(element => {
          const box = element.getBoundingClientRect();
          const styles = getComputedStyle(element);
          const left = parseFloat(styles.paddingLeft);
          const right = parseFloat(styles.paddingRight);
          return { x: box.x + left, width: box.width - left - right };
        })
        : await page.locator(".coinche-app-page > div").first().boundingBox();
      expect(canvas).not.toBeNull();
      expect(Math.abs(box!.x - canvas!.x), `${path} header starts at canvas edge`).toBeLessThanOrEqual(2);
      expect(Math.abs(box!.width - canvas!.width), `${path} header fills canvas`).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} no horizontal overflow`).toBeLessThanOrEqual(viewport.width);
      const actions = isMultiplayer
        ? header.getByRole("button", { name: "Préférences", exact: true })
        : header.locator(".coinche-page-header-actions");
      if (isMultiplayer) await expect(actions).toBeVisible();
      if (await actions.count()) {
        const actionBox = await actions.boundingBox();
        expect(actionBox).not.toBeNull();
        expect(actionBox!.x + actionBox!.width).toBeLessThanOrEqual(bounds.right + 2);
      }
    }
  });
}

test("@smoke Calculer keeps a compact exercise list and opens levels and challenges separately", async ({ page }) => {
  await page.goto("/training");
  const calculating = page.locator("#calculer");
  await expect(calculating.getByRole("article")).toHaveCount(2);
  await expect(calculating.getByRole("heading", { name: "Valeur d’un pli" })).toHaveCount(1);
  await expect(page.getByRole("group", { name: "Niveaux de Valeur d’un pli" })).toHaveCount(0);
  await calculating.getByRole("button", { name: "Choisir Valeur d’un pli" }).click();
  await expect(calculating).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Niveaux de Valeur d’un pli" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Confirmé.*Verrouillé/ })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Commencer la série" })).toHaveAttribute("href", "/training/puzzle/trick-value?level=1");
  await page.getByRole("button", { name: /Tous les exercices/ }).click();
  await page.getByRole("button", { name: /Défis/ }).click();
  await expect(page.getByRole("heading", { name: "Défis" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Survie" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Blitz" })).toBeVisible();
});
