/** Club B1: one palette and scale for the game, account and native dialogs. */
import { DynamicColorIOS, Platform } from "react-native";
import palette from "../../../../lib/ui/club-palette.json";
export { palette as clubPalette };
// Dynamic colors update even the native StyleSheets created at module scope.
function color(role: keyof typeof palette.dark): string {
  return Platform.OS === "ios"
    ? DynamicColorIOS({ dark: palette.dark[role], light: palette.light[role] }) as unknown as string
    : Platform.OS === "web" ? `var(--club-${role}, ${palette.dark[role]})` : palette.dark[role];
}
export const tokens = {
  colors: {
    background: color("bg"), surface: color("surface"), raised: color("hover"), inset: color("bg"),
    border: color("line"), hairline: color("line"), text: color("ink"), muted: color("muted"),
    accent: color("accent"), accentPressed: color("accent"), accentInk: color("onaccent"),
    success: color("success"), danger: color("danger"), paper: "#FFFEF9", cardInk: "#262825", cardRed: "#AC3434",
    scrim: "rgba(0,0,0,0.65)", shadow: "rgba(0,0,0,0.2)", clear: "transparent",
  },
  spacing: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32 },
  radius: { sm: 4, md: 6, lg: 7, round: 999 },
  type: {
    display: { fontFamily: "Inter-SemiBold", fontSize: 32, lineHeight: 38 },
    displayCompact: { fontFamily: "Inter-SemiBold", fontSize: 24, lineHeight: 31 },
    heading: { fontFamily: "Inter-SemiBold", fontSize: 19, lineHeight: 27, fontWeight: "600" as const },
    body: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20 },
    caption: { fontFamily: "Inter-Regular", fontSize: 12, lineHeight: 17 },
    label: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20, fontWeight: "700" as const },
    eyebrow: { fontSize: 11, lineHeight: 16, letterSpacing: 0.3, fontWeight: "700" as const },
  },
  shadow: {
    panel: "none",
    card: "0 6px 10px rgba(0,0,0,0.30)",
    button: "none",
  },
  focus: { outlineColor: color("accent"), outlineWidth: 2, outlineOffset: 2, outlineStyle: "solid" as const },
  motion: { pressDuration: 120, pressScale: 0.97, easing: "ease-out" },
} as const;
