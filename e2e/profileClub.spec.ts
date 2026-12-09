import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { installProfilePresentationFixture } from "./helpers/profilePresentationFixture";
import { expectNoPageHorizontalOverflow, simulateSafeAreas } from "./helpers/mobile";

const capture = process.env.KFFR_PROFILE_CAPTURE;
const reference = process.env.KFFR_PROFILE_REFERENCE;
const tabs = [["overview", "Vue d’ensemble"], ["stats", "Statistiques détaillées"], ["progress", "Progression"]] as const;

if (capture === "before" || capture === "after") {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"] as const) {
    test(`@mobile @profile-capture profile ${width} ${theme}`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      const directory = `reports/web-profile/captures/${width}`;
      await mkdir(directory, { recursive: true });
      const shot = async (tab: string, version: string) => {
        await page.mouse.move(2, 2);
        await page.screenshot({ path: `${directory}/${tab}-${theme}-${version}.png`, animations: "disabled", style: "nextjs-portal { display: none; }" });
      };
      if (capture === "before" && reference) {
        await page.goto(pathToFileURL(reference).href);
        await page.locator(`button.labbtn[data-theme="${theme}"]`).click();
        await page.locator(".profile button[data-route='player']").click();
        await page.locator("#app").evaluate(element => element.classList.add("expanded"));
        for (const [tab] of tabs) {
          await page.locator(`[data-ptab="${tab}"]`).click();
          await expect(page.locator(`#p-${tab}`)).toBeVisible();
          await shot(tab, "reference");
        }
      }
      const fixture = await installProfilePresentationFixture(page, { theme });
      await page.goto("/profile", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: fixture.username, exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      if (capture === "before") {
        await page.getByRole("tab", { name: "Multijoueur" }).click();
        await expect(page.getByRole("heading", { name: "Classement Contrée" })).toBeVisible();
        await shot("overview", "before");
        await page.locator("#profile-statistics").evaluate(element => element.scrollIntoView());
        await shot("stats", "before");
        await page.locator("#profile-progression").evaluate(element => element.scrollIntoView());
        await shot("progress", "before");
      } else {
        for (const [tab, name] of tabs) {
          await page.getByRole("tab", { name, exact: true }).click();
          await expect(page.getByRole("tabpanel", { name, exact: true })).toBeVisible();
          if (tab === "overview") await expect(page.getByText("Elo officiel")).toBeVisible();
          if (tab === "progress") await expect(page.getByRole("heading", { name: "Missions hebdomadaires" })).toBeVisible();
          await shot(tab, "after");
        }
      }
    });
  }
}

test("@mobile @profile-club switches data, tabs and independent statistics sections", async ({ page }) => {
  await installProfilePresentationFixture(page);
  await page.goto("/profile");
  const modes = page.getByRole("group", { name: "Mode des statistiques" });
  const overview = page.getByRole("tabpanel", { name: "Vue d’ensemble" });
  const details = page.getByRole("tabpanel", { name: "Statistiques détaillées" });
  const progress = page.getByRole("tabpanel", { name: "Progression" });
  await expect(overview.getByText("Parties jouées").locator("..")).toHaveText("Parties jouées18");
  await expect(overview.getByText("#11", { exact: true })).toBeVisible();
  await expect(overview.getByRole("progressbar", { name: "Progression vers Pas mauvais I" })).toHaveAttribute("aria-valuenow", "48");
  await expect(overview.getByRole("link", { name: "Voir le classement" })).toHaveAttribute("href", "/leaderboard");
  await expect(overview.getByRole("link", { name: "Voir mon historique" })).toHaveAttribute("href", "/history");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await expect(page.getByText("XP total", { exact: true })).toHaveCount(0);

  await modes.getByRole("button", { name: "Solo" }).click();
  await expect(overview.getByText("Parties jouées").locator("..")).toHaveText("Parties jouées3");
  await expect(page.getByText("Elo officiel")).toHaveCount(0);
  await overview.getByRole("button", { name: "Toutes les statistiques" }).click();
  await expect(page).toHaveURL(/#profile-statistics$/);
  await expect(page.getByRole("tab", { name: "Statistiques détaillées" })).toBeFocused();
  await expect(overview).toBeHidden();
  await expect(modes.getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");
  await expect(details.locator("details")).toHaveCount(7);
  await expect(details.locator("details[open] > summary")).toContainText("Attaque");
  for (const accordion of await details.locator("details").all()) {
    const summary = accordion.locator("summary");
    const wasOpen = await accordion.evaluate(el => (el as HTMLDetailsElement).open);
    await summary.focus();
    await summary.press("Enter");
    await expect.poll(() => accordion.evaluate(el => (el as HTMLDetailsElement).open)).toBe(!wasOpen);
    await summary.press("Enter");
    await expect.poll(() => accordion.evaluate(el => (el as HTMLDetailsElement).open)).toBe(wasOpen);
  }
  await details.locator("summary").filter({ hasText: "Zone de confort" }).click();
  await expect(details.locator("details[open]")).toHaveCount(2);
  await expect(details.getByRole("table").getByRole("rowheader", { name: /Prudent/ })).toBeVisible();
  await modes.getByRole("button", { name: "Multijoueur" }).click();
  await details.locator("summary").filter({ hasText: "Évolution des performances" }).click();
  await expect(details.getByRole("heading", { name: "Premières 50 manches" })).toBeVisible();
  await expect(details.getByRole("heading", { name: "Dernières 50 manches" })).toBeVisible();

  const detailedTab = page.getByRole("tab", { name: "Statistiques détaillées" });
  await detailedTab.focus();
  await detailedTab.press("ArrowRight");
  await expect(progress).toBeVisible();
  await expect(details).toBeHidden();
  await expect(modes).toHaveCount(0);
  await expect(progress.getByText("XP total").locator("..")).toContainText(/3\s*060 XP/);
  await expect(progress.getByRole("progressbar")).toHaveCount(4);
  await expect(progress.getByText("Terminée", { exact: true })).toHaveCount(1);
  await expect(progress.getByText(/Réinitialisation dans/)).toBeVisible();
  await expect(progress.getByRole("link", { name: "Voir ma progression" })).toHaveAttribute("href", "/progression");
  await page.goBack();
  await expect(details).toBeVisible();
  await page.reload();
  await expect(details).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`@mobile @profile-club ${theme} mobile keeps placement, no history and reachable controls`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { username } = await installProfilePresentationFixture(page, { theme, empty: true, longName: true });
    await page.goto("/profile", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: username, exact: true })).toBeVisible();
    await simulateSafeAreas(page, { top: 47, bottom: 34, left: 0, right: 0 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByText("0 / 5 parties", { exact: true })).toBeVisible();
    await expect(page.getByText("Position", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Aucune partie enregistrée.", { exact: true })).toBeVisible();
    const edit = page.getByRole("button", { name: "Modifier mon pseudo" });
    const logout = page.getByRole("button", { name: "Se déconnecter" });
    const tap = async (control: typeof edit) => {
      const box = await control.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    };
    for (const control of [edit, logout, ...await page.getByRole("tab").all(), ...await page.getByRole("group", { name: "Mode des statistiques" }).getByRole("button").all()]) await tap(control);
    await edit.click();
    const dialog = page.getByRole("dialog", { name: "Modifier mon pseudo" });
    const input = dialog.getByRole("textbox", { name: "Pseudo" });
    await expect(input).toHaveValue(username);
    for (const control of [input, ...await dialog.getByRole("button").all()]) await tap(control);
    await input.fill("Brouillon");
    await input.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(edit).toBeFocused();
    await expect(page.getByRole("heading", { name: username, exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Statistiques détaillées" }).click();
    await expect(page.getByText("Aucune partie enregistrée pour ce mode.")).toBeVisible();
    for (const control of await page.locator(".club-profile-accordion > summary").all()) await tap(control);
    await expectNoPageHorizontalOverflow(page);
    await page.setViewportSize({ width: 932, height: 430 });
    await simulateSafeAreas(page, { top: 0, bottom: 21, left: 44, right: 0 });
    await tap(edit);
    await tap(page.getByRole("group", { name: "Mode des statistiques" }).getByRole("button", { name: "Solo" }));
    await expectNoPageHorizontalOverflow(page);
  });
}

test("@mobile @profile-club direct links and history errors keep their own panels", async ({ page }) => {
  await installProfilePresentationFixture(page, { historyError: true });
  await page.goto("/profile#profile-progression");
  await expect(page.getByRole("tabpanel", { name: "Progression" }).getByRole("heading", { name: "Niveau et XP" })).toBeVisible();
  await expect(page.getByText(/Impossible de charger les statistiques/)).toHaveCount(0);
  await page.getByRole("tab", { name: "Statistiques détaillées" }).click();
  await expect(page.getByRole("tabpanel", { name: "Statistiques détaillées" }).getByRole("alert")).toContainText("Historique indisponible");
  await page.getByRole("tab", { name: "Vue d’ensemble" }).click();
  await expect(page.getByRole("tabpanel", { name: "Vue d’ensemble" }).getByRole("heading", { name: /Elo officiel/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Vue d’ensemble" })).toHaveAttribute("aria-selected", "true");
});
