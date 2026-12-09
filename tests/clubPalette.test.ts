import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import palette from "@/lib/ui/club-palette.json";

describe("validated Club B1 cross-platform contract", () => {
  it("keeps every web role equal to the validated reference in both themes", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const [mode, colors] of Object.entries(palette)) {
      const start = css.indexOf(`:root[data-theme="${mode}"]`), section = css.slice(start, css.indexOf("}", start));
      for (const [role, color] of Object.entries(colors)) expect(section, `${mode}.${role}`).toContain(`--club-${role}: ${color};`);
    }
    expect(palette.dark.bg).toBe("#171C19"); expect(palette.light.bg).toBe("#F4F2EB");
    const native = readFileSync("apps/mobile/src/theme/tokens.ts", "utf8");
    expect(native).toContain('import palette from "../../../../lib/ui/club-palette.json"');
    expect(native).toContain("DynamicColorIOS({ dark: palette.dark[role], light: palette.light[role] })");
  });
  it("ships Inter locally with its licence and keeps native content independent of HTML", () => {
    expect(readFileSync("public/fonts/OFL.txt", "utf8")).toContain("SIL OPEN FONT LICENSE");
    for (const name of ["Regular", "Medium", "SemiBold", "Bold"]) expect(readFileSync(`apps/mobile/assets/fonts/Inter-${name}.ttf`).byteLength).toBeGreaterThan(100_000);
    function inspect(directory: string) {
      for (const file of readdirSync(directory, { withFileTypes: true })) {
        const path = join(directory, file.name);
        if (file.isDirectory()) inspect(path);
        else if (/\.tsx?$/.test(file.name)) expect(readFileSync(path, "utf8"), path).not.toMatch(/import.*\b(?:ScrollView|FlatList|SectionList|WebView)\b|<WebView\b/);
      }
    }
    inspect("apps/mobile/src");
  });
  it("keeps the approved dense felt recipe theme-independent", () => {
    const css = readFileSync("app/club.css", "utf8");
    expect(css).toContain("background-color: #244636");
    for (const part of ["50% 46%", "20% 16%", "80% 76%", "transparent 0 2px", "transparent 0 3px", "linear-gradient(160deg, #244636, #172d22)", "transparent 48%, rgba(0,0,0,.23) 100%"])
      expect(css).toContain(part);
    expect(readFileSync("apps/mobile/src/components/table-art.tsx", "utf8")).toContain('"../../assets/club-felt.png"');
  });
});
