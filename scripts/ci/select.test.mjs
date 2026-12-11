import { test } from "node:test";
import assert from "node:assert/strict";
import { select } from "./select.mjs";

test("documentation only skips execution, including native documentation", () => {
  const result = select(["docs/ci.md", "apps/mobile/README.md"]);
  for (const flag of ["checks", "web", "mobile", "native", "social", "rating", "training", "duo", "xp"]) assert.equal(result[flag], false, flag);
});
test("web presentation retains all responsive coverage without native or DB jobs", () => {
  for (const file of ["app/globals.css", "app/club.css", "components/settings/PlayerSettingsPanel.tsx", "components/GameTable.tsx"]) {
    const result = select([file]);
    assert.ok(result.checks && result.web && result.mobile);
    assert.equal(result.native, false);
    if (!file.includes("settings")) assert.equal(result.social, false);
  }
});
test("native changes run foundation and parity, shared engine changes are exhaustive", () => {
  assert.ok(select(["apps/mobile/src/App.tsx"]).native);
  for (const file of ["engine/game.ts", "bots/strategy.ts", "lib/preferences/playerPreferences.ts"]) {
    const result = select([file]);
    assert.ok(result.native && result.web);
  }
});
test("sensitive, unknown, manual and main validation fail open to complete coverage", () => {
  for (const file of ["supabase/migrations/new.sql", "app/api/social/route.ts", ".github/actions/playwright/action.yml", "package-lock.json", "new-folder/input.bin"]) {
    const result = select([file]);
    for (const flag of ["checks", "web", "mobile", "native", "social", "rating", "training", "duo", "xp"]) assert.equal(result[flag], true, file + " " + flag);
  }
  assert.ok(select([], true).full);
});
test("mixed documentation never masks executable changes", () => {
  assert.ok(select(["README.md", "engine/game.ts"]).full);
  assert.ok(select(["AGENTS.md"]).full);
});

