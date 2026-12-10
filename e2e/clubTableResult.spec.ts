import { expect, test } from "@playwright/test";
import { scoreRound } from "../engine/scoring";
import { clonePlayerPreferences, PLAYER_PREFERENCES_STORAGE_KEY } from "../lib/preferences/playerPreferences";
import { installMobileGameFixture, mobileGameState } from "./helpers/mobileGameFixture";
import { expectNoPageHorizontalOverflow } from "./helpers/mobile";

for (const theme of ["dark", "light"] as const) {
  test(`@mobile @club-table-result ${theme} real score hierarchy, all-pass and retained actions`, async ({ page }, info) => {
    const preferences = clonePlayerPreferences();
    preferences.visual.theme = theme;
    await page.addInitScript(({key, value}) => localStorage.setItem(key, JSON.stringify(value)), { key: PLAYER_PREFERENCES_STORAGE_KEY, value: preferences });
    await page.setViewportSize(theme === "dark" ? { width: 1440, height: 900 } : { width: 844, height: 390 });
    const initial = mobileGameState("playing");
    initial.playerNames = { 0: "Camille", 1: "Alex", 2: "Sacha", 3: "Charlie" };
    const roundScore = { 0: 0, 1: 0 };
    const fixture = await installMobileGameFixture(page, { ...initial, phase: "finished", roundScore, result: { kind: "all-pass", roundScore } });
    await page.goto("/solo");
    const round = page.getByRole("dialog", { name: "Résultat de la manche" });
    await expect(round.getByRole("heading", { name: "Tous ont passé" })).toBeVisible();
    await expect(round.getByText("Nouvelle donne · aucun point marqué")).toBeVisible();
    await expect(round.locator("summary")).toHaveCount(0);
    await round.getByRole("button", { name: "Fermer le résultat" }).click();
    await expect(round).toHaveCount(0);
    const reopen = page.getByRole("button", { name: "Voir le résultat" });
    await expect(reopen).toBeFocused();
    await reopen.press("Enter");
    await expect(round.getByRole("heading", { name: "Tous ont passé" })).toBeFocused();
    await expect(round.getByRole("button", { name: "Manche suivante" })).toBeVisible();

    const result = scoreRound({ contract: initial.contract!, settings: initial.settings, trickPointsByTeam: { 0: 67, 1: 95 } });
    fixture.setState({ ...initial, phase: "finished", roundScore: result.roundScore, totalScore: { 0: 420, 1: 520 }, result });
    await page.reload();
    await expect(round.getByRole("heading", { name: "Contrat chuté" })).toBeVisible();
    await round.getByText("Détails de la manche", { exact: true }).click();
    await expect(round.getByRole("row", { name: "Points de plis 67 95" }).getByRole("cell")).toHaveText(["67", "95"]);
    await page.screenshot({ path: info.outputPath(`club-manche-${theme}.png`) });

    fixture.setState({ ...initial, phase: "game-over", roundScore: result.roundScore, totalScore: { 0: 820, 1: 1040 }, winnerTeam: 1, result });
    await page.reload();
    const game = page.getByRole("dialog", { name: "Résultat de la partie" });
    await expect(game.getByRole("heading", { name: "Défaite" })).toBeVisible();
    await expect(game.locator(".club-table-result-scores strong")).toHaveText(["820", /1\s040/]);
    await expect(game.getByRole("button", { name: "Nouvelle partie" })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`club-partie-${theme}.png`) });

    await page.goto(fixture.path);
    const multi = page.getByRole("region", { name: "Résultat de la partie" });
    await expect(multi.getByRole("heading", { name: "Défaite" })).toBeVisible();
    await expect(multi.getByRole("button", { name: "Retour au lobby" })).toBeVisible();
    await expect(multi.getByText("Équipe gagnante", { exact: true })).toBeVisible();
    await expectNoPageHorizontalOverflow(page);
  });
}
