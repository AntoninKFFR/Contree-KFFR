import { expect, test, type Locator } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { installMultiplayerMobileFixture } from "./helpers/multiplayerMobileFixture";

const phase = process.env.KFFR_LOBBY_CAPTURE;
const reference = process.env.KFFR_LOBBY_REFERENCE;
const dimensions = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];

function feltRecipe(felt: Locator) {
  return felt.evaluate(element => ({
    color: getComputedStyle(element).backgroundColor,
    layers: getComputedStyle(element).backgroundImage,
    shadow: getComputedStyle(element, "::before").backgroundImage,
  }));
}

if (phase) for (const viewport of dimensions) for (const theme of ["dark", "light"] as const) {
  test(`@mobile @lobby-comparison ${viewport.width} ${theme}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const dir = `reports/web-lobby/captures/${viewport.width}`;
    await mkdir(dir, { recursive: true });
    const screenshot = (screen: string, version: string) => page.screenshot({
      path: `${dir}/${screen}-${theme}-${version}.png`,
      animations: "disabled",
      style: "nextjs-portal { display: none; }",
    });

    let referenceFelt: Awaited<ReturnType<typeof feltRecipe>> | undefined;
    if (reference) {
      await page.goto(pathToFileURL(reference).href);
      await page.locator(`button[data-theme="${theme}"]`).click();
      await page.locator("#app").evaluate(element => element.classList.add("expanded"));
      if (phase === "before") await screenshot("entry", "reference");
      await page.locator("#scenario").evaluate((element: HTMLSelectElement) => {
        element.value = "full";
        element.dispatchEvent(new Event("change"));
      });
      referenceFelt = await feltRecipe(page.locator("#felt"));
      if (phase === "before") await screenshot("lobby", "reference");
    }

    const fixture = await installMultiplayerMobileFixture(page, { theme, players: 4, invitations: true, code: "YCCMFU", presentationNames: true });
    await page.goto("/multiplayer", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Table YCCMFU")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await screenshot("entry", phase);
    await page.goto(fixture.path, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".coinche-lobby-seat")).toHaveCount(4);
    if (phase === "after" && referenceFelt) expect(await feltRecipe(page.locator(".coinche-lobby-felt"))).toEqual(referenceFelt);
    await page.evaluate(() => document.fonts.ready);
    await screenshot("lobby", phase);
    if (phase === "after" && viewport.width === 1440) {
      const partial = await installMultiplayerMobileFixture(page, { theme, players: 2, code: "YCCMFU", presentationNames: true });
      await page.goto(partial.path);
      await expect(page.getByRole("button", { name: "Inviter des amis" })).toBeVisible();
      await expect(page.locator(".coinche-lobby-seat[data-empty]")).toHaveCount(2);
      await page.evaluate(() => document.fonts.ready);
      await screenshot("lobby-partial", phase);
    }
  });
}
