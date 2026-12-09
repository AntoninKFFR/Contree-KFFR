import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const sizes = [{ width: 667, height: 375 }, { width: 852, height: 393 }, { width: 932, height: 430 }];
const screens = ["home", "profile", "leaderboard", "progression", "history", "stats", "rules", "friends", "settings", "training", "account", "login"];
async function fits(page: Page) {
  const issues = await page.evaluate(() => {
    const errors: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) errors.push("document overflow");
    const screen = document.querySelector('[data-testid="game-screen"]')!;
    for (const element of [screen, ...screen.querySelectorAll("*")]) {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height || element.closest('[aria-hidden="true"]')) continue;
      const css = getComputedStyle(element);
      if ([css.overflowX, css.overflowY].some(v => ["scroll", "auto"].includes(v))) errors.push("scroll container");
      if (element.matches('[role="button"],[role="link"],[role="tab"],input,select')) {
        if (box.width < 43.5 || box.height < 43.5) errors.push("small touch target: " + element.textContent);
        if (box.left < 46 || box.right > innerWidth - 46 || box.top < -1 || box.bottom > innerHeight - 20) errors.push("control outside safe areas: " + element.textContent);
      }
      if (!element.children.length && element.textContent?.trim() && !element.matches("option")) {
        if (box.left < 46 || box.right > innerWidth - 46 || box.top < -1 || box.bottom > innerHeight - 20) errors.push("text outside safe areas: " + element.textContent);
        if (element.scrollWidth > element.clientWidth + 1) errors.push("text clipped: " + element.textContent);
      }
    }
    return errors;
  });
  expect(issues).toEqual([]);
}
for (const size of sizes) for (const theme of ["dark", "light"]) test(`Club ${theme} complete navigation and content at ${size.width}`, async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await page.setViewportSize(size);
  mkdirSync("../../reports/club-v16/after", { recursive: true });
  for (const screen of screens) {
    await page.goto(`/?screen=${screen}&theme=${theme}&club=ready`);
    await expect(page.getByTestId("game-screen")).toBeVisible();
    if (screen === "friends") await expect(page.getByText("Camille Club", { exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await fits(page);
    await page.screenshot({ path: `../../reports/club-v16/after/native-${screen}-${theme}-${size.width}.png` });
  }
  expect(errors).toEqual([]);
});

test("Club theme, pagination, account states and data errors remain actionable", async ({ page }) => {
  await page.setViewportSize(sizes[1]);
  await page.goto("/?club=ready");
  await page.getByRole("button", { name: "Passer au thème clair" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Mon classement", exact: true }).click();
  await expect(page.getByText("Joueur Club 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Suivant", exact: true }).click();
  await expect(page.getByText("Joueur Club 5", { exact: true })).toBeVisible();
  await fits(page);
  await page.goto("/?screen=leaderboard&club=error");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeEnabled();
  for (const state of ["loading", "offline", "logout", "configuration"]) {
    await page.goto("/?screen=profile&state=" + state);
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await fits(page);
    await expect(page.getByText("Antonin KFFR", { exact: true })).toHaveCount(0);
  }
});
