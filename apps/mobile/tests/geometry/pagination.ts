import type { Locator, Page } from "@playwright/test";

/** Reach a control using the same previous/next buttons as a person, outer pages first. */
export async function reveal(_page: Page, target: Locator) {
  let raw = target.first();
  for (const candidate of await target.all()) {
    if (!await candidate.evaluate(node => Boolean(node.closest('[aria-hidden="true"]')))) { raw = candidate; break; }
  }
  await raw.waitFor({ state: "attached" });
  const wrappers = await raw.locator('xpath=ancestor-or-self::*[parent::*[@data-testid="pagination-content"]]').all();
  for (const wrapper of wrappers) {
    if (await wrapper.isVisible()) continue;
    const root = wrapper.locator("../..");
    const previous = root.locator(':scope > [aria-label="Pagination"] [role="button"]').first();
    const next = root.locator(':scope > [aria-label="Pagination"] [role="button"]').last();
    for (let i = 0; i < 100 && await previous.isEnabled(); i++) { await previous.click(); await frames(_page); }
    for (let i = 0; i < 100 && !await wrapper.isVisible() && await next.isEnabled(); i++) { await next.click(); await frames(_page); }
    await wrapper.waitFor({ state: "visible" });
  }
  await raw.waitFor({ state: "visible" });
}

async function frames(page: Page) { await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))); }
export async function selectChoice(page: Page, id: string, value: string) {
  const field = page.getByTestId(id); await reveal(page, field);
  for (let i = 0; i < 20 && (await field.innerText()).trim() !== value; i++) { await field.click(); await frames(page); }
  const actual = (await field.innerText()).trim();
  if (actual !== value) throw new Error(`Expected "${value}", received "${actual}"`);
}
