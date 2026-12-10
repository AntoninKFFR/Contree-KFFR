import { expect, test } from "@playwright/test";
import { kffrSections, variantSections } from "../lib/rules/rulesContent";
import { biddingConventions } from "../lib/training/conventions";
import { expectNoPageHorizontalOverflow, setMobileViewport, simulateSafeAreas } from "./helpers/mobile";
import { installMobileNavigationFixture } from "./helpers/mobileNavigationFixture";

test("@smoke rules guide preserves every section, filters the active tab and supports keyboard navigation", async ({ page }) => {
  await page.goto("/rules");
  const tabs = page.getByRole("tablist", { name: "Navigation des règles" });
  const panel = page.getByRole("tabpanel");
  const toc = page.getByRole("navigation", { name: "Sommaire" });
  const search = page.getByRole("searchbox", { name: "Rechercher dans les règles" });
  const titles = () => panel.getByRole("heading", { level: 3 }).allTextContents();

  await expect(tabs.getByRole("tab", { selected: true })).toHaveText("Contrée KFFR");
  expect(await titles()).toEqual(kffrSections.map(section => section.title));
  for (const [name, firstRow] of [["À l’atout", ["Valet", "20"]], ["Hors atout", ["As", "11"]]] as const) {
    const table = panel.getByRole("table", { name, exact: true });
    const row = table.getByRole("row").nth(1);
    await expect(table.getByRole("row")).toHaveCount(9);
    await expect(row.getByRole("rowheader")).toHaveText(firstRow[0]);
    await expect(row.getByRole("cell")).toHaveText(firstRow[1]);
  }

  await search.fill("sUrCoUpEr");
  await expect(panel.getByRole("status")).toHaveText("1 section trouvée dans cette rubrique.");
  await expect(toc.getByRole("link")).toHaveText(["Jeu"]);
  await toc.getByRole("link", { name: "Jeu", exact: true }).press("Enter");
  await expect(page).toHaveURL(/#jeu$/);
  await expect(panel.getByRole("heading", { name: "Jeu", exact: true })).toBeFocused();
  await search.fill("inconnu");
  await expect(panel.getByRole("status")).toContainText("Aucun résultat");
  await expect(toc.getByRole("link")).toHaveCount(0);

  const firstTab = tabs.getByRole("tab", { name: "Contrée KFFR" });
  await firstTab.focus();
  await firstTab.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Variantes" })).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(panel).toBeVisible();
  expect(await titles()).toEqual(variantSections.map(section => section.title));
  await search.fill("generale sans atout");
  await expect(toc.getByRole("link")).toHaveText(["Contrats"]);

  await tabs.getByRole("tab", { name: "Variantes" }).press("End");
  await expect(tabs.getByRole("tab", { selected: true })).toHaveText("Conventions d’annonces");
  expect(await titles()).toEqual(biddingConventions.map(section => section.title));
  await expect(panel.getByText("Advanced Rules V4.1 · Axe annonces version 1")).toBeVisible();
  await expect(panel.getByRole("link", { name: "Jouer le niveau 1" })).toHaveAttribute("href", "/training/puzzle/bidding?level=1");
  await expect(panel.getByRole("link", { name: "S’entraîner à lire les enchères" })).toHaveAttribute("href", "/training/puzzle/bid-reading?level=1");

  await page.getByRole("link", { name: "Valeur des cartes" }).click();
  await expect(page).toHaveURL(/#ordre-valeur$/);
  await expect(panel.getByRole("heading", { name: "Ordre et valeur des cartes" })).toBeFocused();
  await page.goBack();
  await expect(tabs.getByRole("tab", { selected: true })).toHaveText("Conventions d’annonces");
  await page.getByRole("button", { name: "Retour en haut" }).click();
  await expect(tabs.getByRole("tab", { selected: true })).toHaveText("Conventions d’annonces");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

for (const [theme, viewport] of [
  ["dark", { width: 320, height: 568 }], ["light", { width: 844, height: 390 }],
] as const) {
  test(`@mobile rules guide and legacy anchors in ${theme} at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await installMobileNavigationFixture(page, { theme, authenticated: false });
    await setMobileViewport(page, viewport);
    await page.goto("/rules#variante-annonces");
    await simulateSafeAreas(page, viewport.width === 844
      ? { top: 0, bottom: 21, left: 47, right: 47 }
      : { top: 0, bottom: 34, left: 0, right: 0 });
    const panel = page.getByRole("tabpanel");
    const toc = page.getByRole("navigation", { name: "Sommaire" });
    await expect(panel.getByRole("heading", { name: "Annonces", exact: true })).toBeInViewport();
    await expect(toc.getByRole("link", { name: "Annonces", exact: true })).toHaveAttribute("aria-current", "location");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expectNoPageHorizontalOverflow(page);

    await page.goto("/training/conventions/bidding#coinche");
    await expect(panel.getByRole("heading", { name: "Coinche", exact: true })).toBeInViewport();
    await expect(panel.getByText("À 160 : deux paires As–10.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Retour à l’entraînement" })).toHaveAttribute("href", "/training");
    await expectNoPageHorizontalOverflow(page);
    for (const target of [
      page.getByRole("searchbox"),
      ...await page.getByRole("tab").all(),
      ...await toc.getByRole("link").all(),
      page.getByRole("link", { name: "Valeur des cartes" }),
      ...await panel.getByRole("link").all(),
      page.getByRole("button", { name: "Retour en haut" }),
    ]) {
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
}
