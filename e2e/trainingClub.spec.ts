import { expect, test } from "@playwright/test";
import { exerciseLevels, trainingCatalogue, trainingCategories } from "../components/training/TrainingCatalogue";
import { installTrainingMobileFixture, trainingMobileProgress } from "./helpers/trainingMobileFixture";
import { expectNoPageHorizontalOverflow } from "./helpers/mobile";

for (const theme of ["light", "dark"] as const) test(`@mobile @training-club ${theme} catalogue tabs, all exercise and level URLs, records and verified friends`, async ({ page }) => {
  await installTrainingMobileFixture(page, { theme, unlocked: true, records: "multiple", friends: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/training");
  const tabs = page.getByRole("tablist", { name: "Rubriques d’entraînement" });
  await expect(tabs.getByRole("tab", { name: "Exercices" })).toHaveAttribute("aria-selected", "true");
  for (const category of trainingCategories) {
    await page.getByRole("button", { name: category.label, exact: true }).click();
    const exercises = trainingCatalogue.filter(item => item.category === category.id);
    await expect(page.locator(".club-training-category article")).toHaveCount(exercises.length);
    for (const exercise of exercises) {
      await page.getByRole("button", { name: `Choisir ${exercise.title}`, exact: true }).click();
      await expect(page.getByRole("heading", { name: exercise.title, exact: true })).toBeFocused();
      const choices = page.getByRole("group", { name: `Niveaux de ${exercise.title}` }).getByRole("button");
      const levels = exerciseLevels(exercise, trainingMobileProgress(true));
      await expect(choices).toHaveCount(levels.length);
      for (let index = 0; index < levels.length; index += 1) {
        const choice = choices.nth(index);
        const box = await choice.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
        await choice.click();
        await expect(choice).toHaveAttribute("aria-pressed", "true");
        await expect(page.getByRole("link", { name: /^Commencer/ })).toHaveAttribute("href", levels[index].href);
      }
      await expectNoPageHorizontalOverflow(page);
      await page.getByRole("button", { name: /Tous les exercices/ }).click();
    }
  }
  await tabs.getByRole("tab", { name: "Exercices" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Mes records" })).toBeFocused();
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  const records = page.getByRole("table", { name: "Records par exercice et niveau" });
  await expect(records.getByRole("row", { name: /Valeur d’un pli.*Fondamentaux.*9 \/ 10.*Compte vérifié/ })).toBeVisible();
  await expect(records.getByRole("row", { name: /Valeur d’un pli.*Fondamentaux.*10 \/ 10.*Local/ })).toBeVisible();
  await expect(records.getByRole("row", { name: /Compter son tas.*Manuel.*Local/ })).toBeVisible();
  await expect(records.getByRole("row", { name: /Compter son tas.*Libre/ })).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  const ranking = page.getByRole("table", { name: "Classement entre amis" });
  await expect(ranking.getByRole("row").filter({ hasText: "Antonin" })).toHaveAttribute("data-viewer", "true");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  const levels = page.getByRole("combobox", { name: "Niveau du classement" });
  await levels.selectOption("2");
  await expect(page.getByText("Aucun record à afficher pour ce niveau.")).toBeVisible();
  const axes = page.getByRole("combobox", { name: "Axe du classement" });
  await expect(axes.locator("option[value='bidding'], option[value='pile-count']")).toHaveCount(0);
  await axes.selectOption("played-cards");
  await expect(levels).toHaveValue("1");
  await expect(levels.locator("option")).toHaveCount(5);
  await expectNoPageHorizontalOverflow(page);
});
