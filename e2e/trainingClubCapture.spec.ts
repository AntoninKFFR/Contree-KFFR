import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { completeTrickSeries, installTrainingMobileFixture } from "./helpers/trainingMobileFixture";

const phase = process.env.KFFR_TRAINING_CAPTURE;
const reference = process.env.KFFR_TRAINING_REFERENCE;
const categories = [["calculer", "Calculer"], ["memoriser", "Mémoriser"], ["deduire", "Déduire"], ["annoncer", "Annoncer"]] as const;
const examples = [
  ["trick-value", "level=1"], ["pile-count", "mode=manual"], ["master-cards", "level=1"],
  ["opponent-voids", "level=1"], ["bidding", "level=1"], ["bid-reading", "level=1"],
] as const;

if (phase === "before" || phase === "after") for (const width of [1440, 390]) for (const theme of ["light", "dark"] as const) {
  test(`@smoke @training-capture ${width} ${theme}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    const output = "reports/web-training/captures";
    await mkdir(output, { recursive: true });
    const shot = async (label: string, version = phase) => {
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(1, 1);
      await page.screenshot({path: `${output}/${width}-${theme}-${label}-${version}.png`, style: "nextjs-portal { display: none; }", animations: "disabled"});
    };
    if (phase === "before" && reference) {
      await page.goto(pathToFileURL(reference).href);
      await page.locator(`[data-theme="${theme}"].labbtn`).click();
      await page.locator("#app").evaluate(element => element.classList.add("expanded"));
      for (const [id, label] of categories) {
        await page.locator(`[data-tfamily="${label}"]`).click();
        await shot(id, "reference");
      }
      for (const label of ["records", "friends"]) {
        await page.locator(`[data-ttab="${label}"]`).click();
        await shot(label, "reference");
      }
      for (const [axis] of examples) {
        await page.locator('[data-ttab="exercises"]').evaluate((button: HTMLButtonElement) => button.click());
        const category = axis === "master-cards" ? "Mémoriser" : axis === "opponent-voids" ? "Déduire" : ["bidding", "bid-reading"].includes(axis) ? "Annoncer" : "Calculer";
        await page.locator(`[data-tfamily="${category}"]`).click();
        await page.locator(`[data-topen="${axis}"]`).first().click();
        if (axis === "trick-value") await shot("levels", "reference");
        await page.locator("#tbegin").click();
        await shot(axis, "reference");
        if (axis === "trick-value") {
          for (let index = 0; index < 10; index++) {
            await page.locator("#tanswer").fill("0");
            await page.locator("#tanswerform button").click();
            if (index === 0) await shot("correction", "reference");
            await page.locator("#tnext").click();
          }
          await shot("result", "reference");
        }
      }
    }

    await installTrainingMobileFixture(page, { theme, unlocked: true, records: "multiple", friends: true });
    if (phase === "after") await page.goto("/training");
    for (const [id, label] of categories) {
      if (phase === "before") {
        await page.goto("/training#" + id);
        await page.locator("#" + id).evaluate(element => element.scrollIntoView());
      } else {
        await page.getByRole("button", { name: label, exact: true }).click();
      }
      await expect(page.locator("#" + id)).toBeVisible();
      await shot(id);
    }
    await page.goto("/training");
    if (phase === "before") {
      await page.getByText(/^Record compte :/).first().scrollIntoViewIfNeeded();
      await shot("records");
      await page.getByRole("heading", { name: "Classement entre amis" }).scrollIntoViewIfNeeded();
      await shot("friends");
      await page.goto("/training#calculer");
      await page.getByRole("link", { name: "Niveau 1 · Fondamentaux" }).scrollIntoViewIfNeeded();
      await shot("levels");
    } else {
      await page.getByRole("tab", { name: "Mes records" }).click();
      await expect(page.getByRole("table", { name: "Records par exercice et niveau" })).toBeVisible();
      await shot("records");
      await page.getByRole("tab", { name: "Classement entre amis" }).click();
      await expect(page.getByRole("table", { name: "Classement entre amis" })).toBeVisible();
      await shot("friends");
      await page.getByRole("tab", { name: "Exercices" }).click();
      await page.getByRole("button", { name: "Choisir Valeur d’un pli" }).click();
      await shot("levels");
    }
    for (const [axis, param] of examples) {
      await page.goto(`/training/puzzle/${axis}?${param}`);
      await expect(page.locator(".training-session-header")).toBeVisible();
      await shot(axis);
      if (axis === "trick-value") {
        await page.getByRole("textbox", { name: "Ta réponse en points" }).fill("0");
        await page.getByRole("button", { name: "Valider", exact: true }).click();
        await expect(page.getByText(/Ce pli vaut \d+ points/)).toBeVisible();
        await shot("correction");
        await page.reload();
        await completeTrickSeries(page);
        await shot("result");
      }
    }
  });
}
