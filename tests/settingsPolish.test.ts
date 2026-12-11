import * as React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { bidConfirmationMessage, restoreBidConfirmationFocus, shouldConfirmBidAction } from "@/components/BiddingPanel";
import { RulesetConfigurator } from "@/components/rules/RulesetConfigurator";
import { RulesetSummary } from "@/components/rules/RulesetSummary";
import { PlayerPreferencesProvider } from "@/components/settings/PlayerPreferencesProvider";
import { formatPreferenceDuration, PlayerSettingsDialog, PlayerSettingsPanel } from "@/components/settings/PlayerSettingsPanel";
import { buildCustomRuleset } from "@/engine/rulesets/custom";
import { rulesetDifferences } from "@/engine/rulesets/rulesetDiff";
import { clonePlayerPreferences, normalizePlayerPreferences, withCustomTiming } from "@/lib/preferences/playerPreferences";

const noop = () => undefined;

describe("Club preferences", () => {
  it("renders a searchable navigation and uses the rules editor switch", () => {
    vi.stubGlobal("React", React);
    const markup = renderToStaticMarkup(React.createElement(PlayerPreferencesProvider, null, React.createElement(PlayerSettingsPanel)));
    expect(markup).toContain('aria-label="Sections des préférences"');
    expect(markup).toContain('aria-label="Rechercher une préférence"');
    expect(markup).toContain("club-preferences-panel");
    expect(markup).toContain("club-rules-switch");
    expect(markup.match(/Réinitialiser mes préférences/g)).toHaveLength(1);
  });

  it("bootstraps the persisted theme on the root before hydration", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).toContain('data-theme="dark"');
    expect(layout).toContain("themeBootstrap");
    expect(layout).toContain("localStorage.getItem");
    expect(layout).toContain("suppressHydrationWarning");
  });

  it("shows precise timing sliders and human durations", () => {
    const markup = renderToStaticMarkup(React.createElement(PlayerPreferencesProvider, null, React.createElement(PlayerSettingsPanel)));
    expect(markup).toContain('aria-label="Temps de réflexion visuel des bots"');
    expect(markup).toContain('max="2000"');
    expect(markup).toContain('max="3000"');
    expect(markup).toContain('max="1500"');
    expect(formatPreferenceDuration(650)).toBe("650 ms");
    expect(formatPreferenceDuration(1200)).toBe("1,2 s");
  });

  it.each([{ mode: "solo" }, { mode: "multiplayer", isHost: false }] as const)(
    "reuses the same accessible Club dialog in $mode",
    (context) => {
      const markup = renderToStaticMarkup(React.createElement(PlayerPreferencesProvider, null, React.createElement(PlayerSettingsDialog, { context, onClose: noop })));
      expect(markup).toContain('role="dialog"');
      expect(markup).toContain('aria-modal="true"');
      expect(markup).toContain('aria-label="Fermer les préférences"');
      expect(markup).toContain("club-preferences-backdrop");
      expect(markup).toContain("coinche-dialog--stable");
      expect(markup).not.toContain("Enregistrer");
    },
  );
});

describe("custom presentation preferences", () => {
  it("marks any manually changed timing as custom and clamps each range", () => {
    const first = withCustomTiming(clonePlayerPreferences(), "botDelayMs", 2450);
    expect(first.gameplay).toMatchObject({ gameSpeed: "custom", botDelayMs: 2000 });
    const second = withCustomTiming(first, "biddingDelayMs", -4);
    expect(second.gameplay).toMatchObject({ gameSpeed: "custom", biddingDelayMs: 0 });
  });

  it("never preserves a preset label for mismatched stored delays", () => {
    const input = clonePlayerPreferences();
    input.gameplay.gameSpeed = "fast";
    input.gameplay.botDelayMs = 900;
    expect(normalizePlayerPreferences(input).gameplay.gameSpeed).toBe("custom");
  });

  it("migrates the former fake manual sort value to a real mode", () => {
    const input = clonePlayerPreferences() as unknown as { cards: { sortMode: string } };
    input.cards.sortMode = "manual";
    expect(normalizePlayerPreferences(input).cards.sortMode).toBe("suit-rank");
  });

  it("normalizes card style and table theme locally", () => {
    const input = clonePlayerPreferences();
    input.cards.cardStyle = "modern";
    input.visual.tableTheme = "midnight-blue";
    expect(normalizePlayerPreferences(input)).toMatchObject({ cards: { cardStyle: "modern" }, visual: { tableTheme: "midnight-blue" } });
  });
});

describe("clear bid confirmations", () => {
  const mode = { kind: "suit", suit: "hearts" } as const;
  const contract = { value: 110, playerId: 0, teamId: 0, trump: "hearts", contractMode: mode, status: "normal" } as const;
  it.each(["coinche", "surcoinche", "capot", "generale"] as const)("gates %s with its preference", (action) => {
    const preferences = clonePlayerPreferences();
    expect(shouldConfirmBidAction(action, preferences)).toBe(true);
    preferences.gameplay[action === "coinche" ? "confirmCoinche" : action === "surcoinche" ? "confirmSurcoinche" : action === "capot" ? "confirmCapot" : "confirmGenerale"] = false;
    expect(shouldConfirmBidAction(action, preferences)).toBe(false);
  });
  it("formats the exact contract in confirmation copy", () => {
    expect(bidConfirmationMessage("coinche", contract, mode)).toContain("110");
    expect(bidConfirmationMessage("coinche", contract, mode)).toContain("♥");
    expect(bidConfirmationMessage("generale", contract, mode)).toContain("Générale");
  });
  it("restores focus to the action that opened a dismissed confirmation", () => {
    const focus = vi.fn();
    restoreBidConfirmationFocus({ disabled: false, focus, isConnected: true });
    expect(focus).toHaveBeenCalledOnce();
    restoreBidConfirmationFocus({ disabled: true, focus, isConnected: true });
    expect(focus).toHaveBeenCalledOnce();
  });
});

describe("structured shared rules", () => {
  const custom = buildCustomRuleset({ presetId: "contree-kffr", overrides: { bidding: { allowNoTrump: true, allowAllTrump: true }, contractSuccess: { mustBeatDefense: false } } });
  it("centralizes a readable diff from Contrée KFFR", () => {
    expect(rulesetDifferences(custom)).toEqual(expect.arrayContaining([{ kind: "added", label: "Sans Atout" }, { kind: "added", label: "Tout Atout" }, { kind: "removed", label: "Battre la défense" }]));
  });
  it("keeps standalone diffs while simplifying the rules editor header", () => {
    const summary = renderToStaticMarkup(React.createElement(RulesetSummary, { ruleset: custom, showDifferences: true }));
    const editor = renderToStaticMarkup(React.createElement(RulesetConfigurator, { value: { presetId: "contree-kffr", overrides: { bidding: { allowNoTrump: true } } }, onChange: noop }));
    expect(summary).toContain("Différences avec Contrée KFFR");
    expect(editor).toContain("Réinitialiser");
    expect(editor).not.toContain("Préférences perso inchangées");
    expect(editor).not.toContain("Différences avec Contrée KFFR");
  });
  it("renders dependency reasons rather than opacity alone", () => {
    const markup = renderToStaticMarkup(React.createElement(RulesetConfigurator, { value: { presetId: "contree-kffr", overrides: { bidding: { allowCoinche: false } } }, onChange: noop }));
    expect(markup).toContain("Activez d&#x27;abord la Coinche");
    expect(markup).toContain("disabled");
  });
});
