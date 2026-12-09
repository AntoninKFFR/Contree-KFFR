import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { KffrLogo } from "@/components/ui/KffrLogo";
import { ProgressionProvider } from "@/components/progression/ProgressionProvider";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.stubGlobal("React", React);

describe("KFFR branding", () => {
  it("renders theme-aware full and compact lockups with one accessible name", () => {
    const full = renderToStaticMarkup(React.createElement(KffrLogo));
    const compact = renderToStaticMarkup(React.createElement(KffrLogo, { variant: "compact" }));

    for (const markup of [full, compact]) {
      expect(markup.match(/aria-label="KFFR Contrée"/g)).toHaveLength(1);
      expect(markup.match(/aria-hidden="true"/g)).toHaveLength(1);
      expect(markup.match(/<rect /g)).toHaveLength(2);
      expect(markup).toContain('viewBox="0 0 40 40"');
      expect(markup).toContain("KFFR");
      expect(markup).not.toContain("<img");
    }
    for (const asset of ["kffr-logo-dark.png", "kffr-logo-light.png", "kffr-wordmark-light.png"]) {
      expect(readFileSync("public/brand/" + asset).byteLength).toBeGreaterThan(0);
    }
  });

  it("keeps favicon metadata assets local and sized for browsers", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).toContain("themeBootstrap");
    expect(readFileSync("app/icon.png").byteLength).toBeLessThan(20_000);
    expect(readFileSync("app/apple-icon.png").byteLength).toBeLessThan(100_000);
  });

  it("uses three real game modes and a restrained account summary", () => {
    const markup = renderToStaticMarkup(React.createElement(ProgressionProvider, null, React.createElement(HomePage)));
    const homeSource = readFileSync("app/page.tsx", "utf8");
    const shellSource = readFileSync("components/ui/AppShell.tsx", "utf8");

    expect(markup.match(/<article class="club-home-mode(?: |")/g)).toHaveLength(3);
    expect(markup).toContain("Mon classement");
    expect(markup).not.toMatch(/[♣♦♠♥]/);
    expect(homeSource).not.toMatch(/radial-gradient|blur-3xl|drop-shadow/);
    expect(shellSource).not.toMatch(/blur-3xl|backdrop-blur/);
    expect(markup).toContain("Jouer");
    expect(homeSource).not.toContain("AuthStatus");
    expect(markup).not.toContain("Connecté :");
    expect(markup).toContain("Jouer en solo");
    expect(markup).toContain("Multijoueur");
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const route of ["/solo", "/multiplayer", "/training", "/rules"]) expect(markup).toContain(`href="${route}"`);
  });
});
