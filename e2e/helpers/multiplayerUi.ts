import { expect, type Page } from "@playwright/test";

export async function createRoomThroughUi(page: Page): Promise<{ code: string; roomId: string }> {
  await page.goto("/multiplayer");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Créer une table" }) });
  await expect(section).toBeVisible();
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/multiplayer/rooms",
    { timeout: 30_000 },
  );
  await section.getByRole("button", { name: "Créer la table" }).click();
  expect((await responsePromise).status()).toBe(200);
  await expect(page).toHaveURL(/\/multiplayer\/[0-9a-f-]+$/i, { timeout: 15_000 });
  const roomId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByRole("heading", { name: "Table privée" })).toBeVisible();
  const code = (await page.locator(".club-lobby-code").innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]+$/);
  return { code, roomId };
}

export async function joinRoomThroughUi(page: Page, code: string): Promise<void> {
  await page.goto("/multiplayer");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Rejoindre une table" }) });
  await expect(section).toBeVisible();
  await section.getByLabel("Code de table").fill(code);
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/multiplayer/rooms",
    { timeout: 30_000 },
  );
  await section.getByRole("button", { name: "Rejoindre la table" }).click();
  expect((await responsePromise).status()).toBe(200);
  await expect(page).toHaveURL(/\/multiplayer\/[0-9a-f-]+$/i, { timeout: 15_000 });
  await expect(page.locator(".club-lobby-code")).toHaveText(code);
}

export async function setLocalPreferences(
  page: Page,
  values: { cardSize: "large" | "small"; theme: "midnight-blue" | "classic-green" },
): Promise<void> {
  await page.getByRole("button", { name: "Préférences" }).click();
  const dialog = page.getByRole("dialog", { name: "Préférences" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "CARTES" }).click();
  await dialog.getByLabel("Taille des cartes").selectOption(values.cardSize);
  await dialog.getByRole("button", { name: "AFFICHAGE" }).click();
  await dialog.getByLabel("Tapis de jeu").selectOption(values.theme);
  await dialog.getByRole("button", { name: "Fermer les préférences" }).click();
  await expect(dialog).toBeHidden();
}

export async function enableTechnicalRules(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Règles", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Règles de la table" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Score cible" }).selectOption("1500");
  await dialog.getByRole("button", { name: /Contrats/i }).click();
  const contracts = dialog.locator('section[aria-labelledby="rules-contracts"]');
  await contracts.getByRole("checkbox", { name: /^Sans Atout/ }).check();
  await contracts.getByRole("checkbox", { name: /^Tout Atout/ }).check();
  await contracts.getByRole("checkbox", { name: /^Générale/ }).check();
  await dialog.getByRole("button", { name: "Enregistrer les règles" }).click();
  await expect(dialog).toBeHidden();
}
