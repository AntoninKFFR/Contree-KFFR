import { expect, test } from "@playwright/test";

for (const theme of ["dark", "light"] as const) {
  test(`Club V16.1 ${theme} profile, menu and return path`, async ({ page }, info) => {
    await page.setViewportSize({ width: 852, height: 393 });
    await page.goto(`/?club=ready&theme=${theme}`);
    await page.getByRole("link", { name: "Voir mon profil" }).click();
    await expect(page.getByLabel("Pseudo KFFR : Antonin KFFR")).toBeVisible();
    await expect(page.getByText("640", { exact: true })).toBeVisible();
    await expect(page.getByText(/1\s?248/, { exact: false })).toBeVisible();
    await expect(page.getByText("Parties Elo", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Statistiques détaillées" })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(`profile-${theme}.png`) });
    await page.getByRole("button", { name: "Modifier le pseudo" }).click();
    await expect(page.getByRole("textbox", { name: "Nouveau pseudo" })).toHaveValue("Antonin KFFR");
    await page.getByRole("button", { name: "Retour", exact: true }).click();
    await expect(page.getByLabel("Pseudo KFFR : Antonin KFFR")).toBeVisible();
    await page.getByRole("button", { name: "Menu KFFR" }).click();
    const dialog = page.getByTestId("dialog-content");
    for (const label of ["Profil", "Classement", "Règles", "Paramètres"]) {
      await expect(dialog.getByRole("button", { name: label, exact: true })).toBeVisible();
    }
    await expect(dialog.getByRole("button")).toHaveCount(4);
    await page.screenshot({ path: info.outputPath(`menu-${theme}.png`), animations: "disabled" });
    await dialog.getByRole("button", { name: "Règles", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Conventions" })).toBeVisible();
    await page.getByRole("tab", { name: "Conventions" }).click();
    await page.getByRole("button", { name: "S’entraîner aux annonces" }).click();
    await expect(page.getByText("Faire son annonce", { exact: true })).toBeVisible();
  });

  test(`Club V16.1 ${theme} table texture extends past both safe edges`, async ({ page }, info) => {
    const size = { width: 852, height: 393 };
    await page.setViewportSize(size);
    for (const mode of ["solo", "multiplayer"]) {
      await page.goto(`/?screen=${mode}&solo=playing&multi=start&left=47&right=47&bottom=21&theme=${theme}`);
      if (mode === "multiplayer") await page.getByRole("button", { name: "Rouvrir la dernière table de cet appareil" }).click();
      const scene = page.getByTestId("solo-card-table");
      await expect(scene).toBeVisible();
      expect(await page.getByTestId("table-backdrop").boundingBox()).toEqual({ x: 0, y: 0, ...size });
      expect(await scene.boundingBox()).toEqual({ x: 47, y: 0, width: size.width - 94, height: size.height - 21 });
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(image => image.decode())); });
      await page.screenshot({ path: info.outputPath(`${mode}-${theme}.png`), animations: "disabled" });
    }
  });
}
