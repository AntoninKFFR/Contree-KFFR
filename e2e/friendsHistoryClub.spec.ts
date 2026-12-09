import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { expectNoPageHorizontalOverflow, setMobileViewport } from "./helpers/mobile";
import { installFriendsMobileFixture } from "./helpers/friendsMobileFixture";
import { installHistoryPresentationFixture } from "./helpers/historyPresentationFixture";

const capture = process.env.KFFR_SOCIAL_CAPTURE;
const reference = process.env.KFFR_SOCIAL_REFERENCE;
const friendsTabs = [["list", "Mes amis"], ["requests", "Demandes"], ["invites", "Invitations"]] as const;

for (const theme of ["light", "dark"] as const) {
  test(`@mobile @social-club ${theme} history filters, pagination, archived details and keyboard access`, async ({ page }) => {
    await installHistoryPresentationFixture(page, { theme });
    await setMobileViewport(page, { width: 390, height: 844 });
    await page.goto("/history");
    const list = page.getByRole("list", { name: "Parties enregistrées" });
    const rows = list.locator(":scope > li");
    const tabs = page.getByRole("tablist", { name: "Filtrer les parties" });
    const summary = page.getByLabel("Résumé du filtre");
    const next = page.getByRole("button", { name: "Suivant" });
    const previous = page.getByRole("button", { name: "Précédent" });
    await expect(tabs.getByRole("tab", { name: "Toutes 17" })).toHaveAttribute("aria-selected", "true");
    await expect(rows).toHaveCount(10);
    await expect(page.getByText("1–10 sur 17")).toBeVisible();
    await expect(previous).toBeDisabled();
    const dates = async () => list.locator("time").evaluateAll(items => items.map(item => Date.parse(item.getAttribute("datetime")!)));
    const first = await dates();
    await next.click();
    await expect(rows).toHaveCount(7);
    await expect(page.getByText("11–17 sur 17")).toBeVisible();
    await expect(next).toBeDisabled();
    const all = [...first, ...await dates()];
    expect(all).toEqual([...all].sort((a, b) => b - a));
    await tabs.getByRole("tab", { name: "Solo 3" }).click();
    await expect(rows).toHaveCount(3);
    await expect(page.getByText("1–3 sur 3")).toBeVisible();
    await expect(summary.locator("dd").first()).toHaveText("3");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.getByRole("tab", { name: "Multijoueur 14" })).toBeFocused();
    await expect(summary.locator("dd").first()).toHaveText("14");
    await expect(page.getByText("1–10 sur 14")).toBeVisible();
    const firstRow = rows.first(), secondRow = rows.nth(1);
    const details = firstRow.locator("details").first();
    const disclosure = details.locator(":scope > summary");
    for (const control of [disclosure, previous, next, ...await tabs.getByRole("tab").all()]) {
      const box = await control.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await expect(details).toHaveAttribute("open", "");
    await expect(firstRow.getByText("Objectif", { exact: true }).locator("..")).toContainText(/1\s000 pts/);
    const rules = firstRow.getByText("Voir les règles de la partie");
    await rules.click();
    await expect(firstRow.getByRole("region", { name: "Résumé des règles" })).toBeVisible();
    await disclosure.focus();
    await page.keyboard.press("Space");
    await expect(details).not.toHaveAttribute("open", "");
    await secondRow.locator("details > summary").first().click();
    await expect(secondRow.getByText("Règles détaillées non archivées.")).toBeVisible();
    await expect(secondRow.getByText("Abandon", { exact: true }).locator("..").filter({ hasText: "Allan" })).toBeVisible();
    await expectNoPageHorizontalOverflow(page);
    await setMobileViewport(page, { width: 932, height: 430 });
    await expectNoPageHorizontalOverflow(page);
    await previous.scrollIntoViewIfNeeded();
    await expect(previous).toBeVisible();
  });
}

test("@mobile @social-club history keeps the empty state and all filter counts", async ({ page }) => {
  await installHistoryPresentationFixture(page, { empty: true });
  await setMobileViewport(page, { width: 320, height: 568 });
  await page.goto("/history");
  for (const label of ["Toutes", "Solo", "Multijoueur"]) {
    const filter = page.getByRole("tab", { name: label + " 0" });
    await filter.click();
    await expect(filter).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Aucune partie enregistrée pour ce filtre.")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Pagination de l’historique" })).toHaveCount(0);
  }
  await expectNoPageHorizontalOverflow(page);
});

test("@mobile @social-club refreshing Friends keeps the selected tab and reloads the snapshot", async ({ page }) => {
  const fixture = await installFriendsMobileFixture(page, { count: 4, sections: true, presentation: true });
  await setMobileViewport(page, { width: 390, height: 844 });
  await page.goto("/friends");
  const tab = page.getByRole("tab", { name: "Invitations 1" });
  await tab.click();
  const snapshots = () => fixture.requests.filter(request => request.method === "GET" && request.path === "/api/social").length;
  const before = snapshots();
  await page.getByRole("button", { name: "Actualiser" }).click();
  await expect.poll(snapshots).toBeGreaterThan(before);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Invitations reçues" })).toBeVisible();
});

if (capture === "before" || capture === "after") {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"] as const) {
    test(`@mobile @social-capture ${width} ${theme}`, async ({ page, context }) => {
      test.setTimeout(60_000);
      const viewport = { width, height: width === 1440 ? 900 : 844 };
      await page.setViewportSize(viewport);
      const directory = `reports/web-friends-history/captures/${width}`;
      await mkdir(directory, { recursive: true });
      async function shot(surface: string, version: string, current = page) {
        await current.evaluate(() => document.fonts.ready);
        await current.mouse.move(2, 2);
        await current.screenshot({
          path: `${directory}/${surface}-${theme}-${version}.png`, animations: "disabled", style: "nextjs-portal { display: none; }",
        });
      }
      if (capture === "before" && reference) {
        await page.goto(pathToFileURL(reference).href);
        await page.locator(`button.labbtn[data-theme="${theme}"]`).click();
        await page.locator("#app").evaluate(element => element.classList.add("expanded"));
        for (const [tab] of friendsTabs) {
          await page.locator(`[data-stab="${tab}"]`).click();
          await shot(`friends-${tab}`, "reference");
        }
        await page.locator(".navlinks [data-route='history']").evaluate((button: HTMLButtonElement) => button.click());
        await expect(page.locator("#historypage")).toBeVisible();
        await shot("history-closed", "reference");
        await page.locator(".hitem > summary").first().click();
        await shot("history-open", "reference");
      }

      await installFriendsMobileFixture(page, { theme, count: 4, sections: true, presentation: true });
      await page.goto("/friends", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Amis", exact: true })).toBeVisible();
      await expect(page.locator(".friend-presence-row")).toHaveCount(4);
      if (capture === "before") {
        await shot("friends-list", capture);
        await page.getByRole("heading", { name: /^Demandes/ }).evaluate(element => element.scrollIntoView());
        await shot("friends-requests", capture);
        await page.evaluate(() => scrollTo(0, 0));
        await shot("friends-invites", capture);
      } else {
        for (const [id, label] of friendsTabs) {
          await page.getByRole("tab", { name: new RegExp(`^${label}`) }).click();
          await shot(`friends-${id}`, capture);
        }
      }

      const history = await context.newPage();
      await history.setViewportSize(viewport);
      await installHistoryPresentationFixture(history, { theme });
      await history.goto("/history", { waitUntil: "domcontentloaded" });
      const list = history.getByRole("list", { name: "Parties enregistrées" });
      const rows = list.getByRole("listitem");
      await expect(rows.first()).toBeVisible();
      await shot("history-closed", capture, history);
      await rows.first().locator("details > summary").first().click();
      await shot("history-open", capture, history);
      await history.close();
    });
  }
}
