import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { installMultiplayerMobileFixture } from "./helpers/multiplayerMobileFixture";
import { expectInsideSafeViewport, expectNoPageHorizontalOverflow, simulateSafeAreas } from "./helpers/mobile";

const categories = [
  ["partie", "Partie"], ["contrats", "Contrats"], ["annonces", "Annonces"], ["belote", "Belote"],
  ["jeu", "Jeu"], ["reussite", "Réussite du contrat"], ["score", "Score"], ["avance", "Avancé"],
] as const;
const capture = process.env.KFFR_RULES_CAPTURE;

if (capture === "before" || capture === "after") {
  for (const theme of ["light", "dark"] as const) {
    test(`@mobile @rules-editor capture eight rules categories in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const fixture = await installMultiplayerMobileFixture(page, { theme, players: 2, presentationNames: true });
      await page.goto(fixture.path, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Règles", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Règles de la table" });
      const navigation = dialog.getByRole("navigation", { name: "Sections des règles" });
      await page.evaluate(() => document.fonts.ready);
      const directory = `reports/web-rules/captures/${theme}`;
      await mkdir(directory, { recursive: true });
      for (const [file, name] of categories) {
        await navigation.getByRole("button", { name, exact: true }).click();
        await expect(dialog.getByRole("region", { name, exact: true })).toBeVisible();
        await page.screenshot({
          path: `${directory}/${file}-${capture}.png`,
          animations: "disabled",
          style: "nextjs-portal { display: none; }",
        });
      }
    });
  }
}

test("@mobile @rules-editor creation applies only confirmed draft rules", async ({ page }) => {
  const fixture = await installMultiplayerMobileFixture(page);
  await page.goto("/multiplayer", { waitUntil: "domcontentloaded" });
  const trigger = page.getByRole("button", { name: "Modifier les règles" });
  const dialog = page.getByRole("dialog", { name: "Règles de la table" });
  const target = dialog.getByRole("combobox", { name: "Score cible", exact: true });
  await trigger.click();
  await target.selectOption("1500");
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(dialog).toBeHidden();
  await trigger.click();
  await expect(target).toHaveValue("1000");
  await target.selectOption("1500");
  await dialog.getByRole("button", { name: "Enregistrer les règles" }).click();
  await expect(dialog).toBeHidden();
  expect(fixture.landingActions).toEqual([]);
  await page.getByRole("button", { name: "Créer la table" }).click();
  await expect(page).toHaveURL(new RegExp(fixture.path + "$"));
  expect(fixture.landingActions).toEqual([expect.objectContaining({
    type: "create", rules: expect.objectContaining({ overrides: { game: { targetScore: 1500 } } }),
  })]);
});

test("@mobile @rules-editor lobby keeps dependencies, reset confirmation and the save guard", async ({ page }) => {
  const fixture = await installMultiplayerMobileFixture(page, { players: 2 });
  await page.goto(fixture.path, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Règles", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Règles de la table" });
  const nav = dialog.getByRole("navigation", { name: "Sections des règles" });
  await nav.getByRole("button", { name: "Contrats", exact: true }).click();
  const coinche = dialog.getByRole("checkbox", { name: "Coinche", exact: true });
  const surcoinche = dialog.getByRole("checkbox", { name: "Surcoinche", exact: true });
  await coinche.uncheck();
  await expect(surcoinche).toBeDisabled();
  await expect(surcoinche).toHaveAccessibleDescription("Activez d'abord la Coinche.");
  await nav.getByRole("button", { name: "Avancé" }).click();
  await expect(dialog.getByRole("spinbutton", { name: "Multiplicateur Coinche" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Réinitialiser" }).click();
  const confirmation = dialog.getByRole("group", { name: "Confirmer la réinitialisation" });
  await confirmation.getByRole("button", { name: "Non" }).click();
  await expect(confirmation).toBeHidden();
  await expect(dialog.getByRole("spinbutton", { name: "Multiplicateur Coinche" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Réinitialiser" }).click();
  await confirmation.getByRole("button", { name: "Oui" }).click();
  await expect(dialog.getByRole("spinbutton", { name: "Multiplicateur Coinche" })).toBeEnabled();

  await nav.getByRole("button", { name: "Partie", exact: true }).click();
  await dialog.getByRole("combobox", { name: "Score cible", exact: true }).selectOption("2000");
  fixture.block("update-room-rules");
  try {
    await dialog.getByRole("button", { name: "Enregistrer les règles" }).click();
    await expect(dialog.getByRole("button", { name: "Enregistrement…" })).toBeDisabled();
    expect(fixture.intents).toEqual([expect.objectContaining({
      type: "update-room-rules", rules: expect.objectContaining({ overrides: { game: { targetScore: 2000 } } }),
    })]);
  } finally { fixture.release(); }
  await expect(dialog).toBeHidden();
});

for (const [width, height] of [[390, 844], [568, 320]] as const) {
  test(`@mobile @rules-editor every category remains reachable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const fixture = await installMultiplayerMobileFixture(page);
    await page.goto(fixture.path, { waitUntil: "domcontentloaded" });
    const safe = width > height ? { top: 0, bottom: 34, left: 44, right: 0 } : { top: 47, bottom: 34, left: 0, right: 0 };
    await simulateSafeAreas(page, safe);
    await page.getByRole("button", { name: "Règles", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Règles de la table" });
    const nav = dialog.getByRole("navigation", { name: "Sections des règles" });
    await expectInsideSafeViewport(page, dialog.locator(".coinche-dialog"), safe);
    const size = async (control: ReturnType<typeof page.locator>) => {
      await expect(control).toBeVisible();
      const box = (await control.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    };
    for (const [, name] of categories) {
      const button = nav.getByRole("button", { name, exact: true });
      await button.click();
      await size(button);
      const region = dialog.getByRole("region", { name, exact: true });
      for (const control of await region.locator("select, input").all()) await size(control);
      await expect(region.locator("select, input").last()).toBeVisible();
      await region.locator("select, input").last().scrollIntoViewIfNeeded();
      await expect(region.locator("select, input").last()).toBeInViewport();
    }
    for (const name of ["Annuler", "Enregistrer les règles"]) {
      const button = dialog.getByRole("button", { name, exact: true });
      await size(button);
      await expectInsideSafeViewport(page, button, safe);
    }
    await size(dialog.getByRole("combobox", { name: "Variante" }));
    await size(dialog.getByRole("button", { name: "Réinitialiser" }));
    await size(dialog.getByRole("button", { name: "Fermer Règles de la table" }));
    await expectNoPageHorizontalOverflow(page);
  });
}
