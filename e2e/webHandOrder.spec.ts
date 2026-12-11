import { expect, test } from "@playwright/test";
import { applyGameAction } from "../engine/actions";
import type { Card } from "../engine/types";
import { SUIT_SYMBOLS } from "../engine/cards";
import { clonePlayerPreferences, PLAYER_PREFERENCES_STORAGE_KEY } from "../lib/preferences/playerPreferences";
import { installMobileGameFixture, mobileGameState } from "./helpers/mobileGameFixture";

const initialHand: Card[] = [
  { suit: "spades", rank: "J" }, { suit: "diamonds", rank: "10" },
  { suit: "clubs", rank: "7" }, { suit: "hearts", rank: "7" },
  { suit: "clubs", rank: "A" }, { suit: "spades", rank: "A" },
  { suit: "hearts", rank: "9" }, { suit: "clubs", rank: "J" },
];

for (const mode of ["solo", "multiplayer"] as const) {
  test(`@mobile web hand order in ${mode} follows announcements, plays and the next deal`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.addInitScript(({key, value}) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }, { key: PLAYER_PREFERENCES_STORAGE_KEY, value: clonePlayerPreferences() });

    const starting = mobileGameState();
    starting.hands[0] = initialHand;
    const fixture = await installMobileGameFixture(page, starting);
    const path = mode === "solo" ? "/solo" : fixture.path;
    await page.goto(path);

    const cards = page.locator(".coinche-scene-hand-card button");
    const labels = () => cards.evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label")));
    const sorted = ["Jouer A ♣", "Jouer J ♣", "Jouer 7 ♣", "Jouer 9 ♥", "Jouer 7 ♥", "Jouer A ♠", "Jouer J ♠", "Jouer 10 ♦"];
    await expect.poll(labels).toEqual(sorted);
    const spades = page.getByRole("button", { name: "Atout Pique", exact: true });
    await spades.click();
    await expect(spades).toHaveAttribute("aria-pressed", "true");
    await expect.poll(labels).toEqual(sorted);

    await page.getByRole("button", { name: "Annoncer", exact: true }).click();
    const withTrump = [...sorted];
    [withTrump[5], withTrump[6]] = [withTrump[6], withTrump[5]];
    await expect.poll(labels).toEqual(withTrump);
    await expect(page.locator(".club-table-announcement").filter({ hasText: "Pique" })).toBeVisible();
    await expect(page.locator(".club-table-waiting")).toHaveCount(0);
    const waiting = page.getByRole("status").filter({ hasText: "Enchères en cours" });
    await expect(waiting).toHaveClass("sr-only");
    expect((await waiting.boundingBox())!.height).toBeLessThanOrEqual(1);

    const playing = mobileGameState("playing");
    playing.hands[0] = initialHand;
    playing.contract = { playerId: 0, teamId: 0, value: 80, trump: "spades", status: "normal" };
    playing.contractMode = { kind: "suit", suit: "spades" };
    playing.trump = "spades";
    fixture.setState(playing);
    await page.reload();
    await expect.poll(labels).toEqual(withTrump);
    await page.getByRole("button", { name: "Jouer 10 ♦", exact: true }).click();
    await expect.poll(labels).toEqual(withTrump.slice(0, -1));

    fixture.setState({ ...playing, hands: { ...playing.hands, 0: initialHand.filter(card => card.suit !== "hearts") } });
    await page.reload();
    await expect.poll(labels).toEqual(["Jouer A ♣", "Jouer J ♣", "Jouer 7 ♣", "Jouer 10 ♦", "Jouer J ♠", "Jouer A ♠"]);

    const next = applyGameAction({ ...playing, phase: "finished", result: { kind: "all-pass", roundScore: { 0: 0, 1: 0 } } }, { type: "start-next-round" }, { random: () => 0.1 });
    expect(next.roundNumber).toBe(playing.roundNumber + 1);
    fixture.setState(next);
    await page.reload();
    await expect(cards).toHaveCount(8);
    await expect.poll(async () => (await labels()).map(label => label?.split(" ").at(-1)).sort()).toEqual(next.hands[0].map(card => SUIT_SYMBOLS[card.suit]).sort());
    await expect(page.locator(".club-table-waiting")).toHaveCount(0);
  });
}
