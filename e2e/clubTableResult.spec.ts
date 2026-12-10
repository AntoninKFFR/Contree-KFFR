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

    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto(fixture.path);
    const multi = page.getByRole("region", { name: "Résultat de la partie" });
    await expect(multi.getByRole("heading", { name: "Défaite" })).toBeVisible();
    await expect(multi.getByRole("button", { name: "Retour au lobby" })).toBeVisible();
    await expect(multi.getByText("Équipe gagnante", { exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const colors = theme === "dark"
      ? { bg: "rgb(23, 28, 25)", ink: "rgb(237, 233, 223)", muted: "rgb(171, 184, 171)", line: "rgb(60, 83, 70)", loss: "rgb(228, 162, 157)", action: "rgb(165, 180, 155)", onAction: "rgb(23, 28, 25)" }
      : { bg: "rgb(244, 242, 235)", ink: "rgb(35, 44, 37)", muted: "rgb(85, 101, 90)", line: "rgb(198, 207, 195)", loss: "rgb(161, 62, 57)", action: "rgb(69, 99, 77)", onAction: "rgb(255, 255, 255)" };
    await expect(multi).toHaveCSS("background-color", colors.bg);
    await expect(multi).toHaveCSS("border-top-color", colors.line);
    await expect(multi.getByRole("heading", { name: "Défaite" })).toHaveCSS("color", colors.loss);
    await expect(multi.getByText("Partie terminée", { exact: true })).toHaveCSS("color", colors.muted);
    const scores = multi.locator(".club-table-result-scores");
    await expect(scores).toHaveCSS("border-bottom-color", colors.line);
    await expect(scores.locator("strong")).toHaveText(["820", /1\s040/]);
    await expect(scores.locator("strong").first()).toHaveCSS("color", colors.ink);
    for (const team of ["Camille et Sacha", "Alex et Charlie"]) {
      await expect(scores.getByText(team, { exact: true })).toHaveCSS("color", colors.muted);
    }
    const rematch = multi.getByRole("button", { name: "Retour au lobby" });
    await expect(rematch).toHaveCSS("background-color", colors.action);
    await expect(rematch).toHaveCSS("color", colors.onAction);
    await rematch.scrollIntoViewIfNeeded();
    await expect(rematch).toBeInViewport({ ratio: 1 });
    await multi.getByText("Détails de la partie", { exact: true }).click();
    await expect(multi.getByText("Dernière manche", { exact: true })).toBeVisible();
    await expectNoPageHorizontalOverflow(page);
  });
}
