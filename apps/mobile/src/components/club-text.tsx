import { Text, StyleSheet, type TextProps } from "react-native";

/** Local Inter faces; card symbols keep their explicit font families. */
export function ClubText({ style, ...props }: TextProps) {
  const resolved = StyleSheet.flatten(style);
  const weight = Number(resolved?.fontWeight ?? (resolved?.fontFamily?.includes("SemiBold") ? 600 : resolved?.fontFamily?.includes("Bold") ? 700 : resolved?.fontFamily?.includes("Medium") ? 500 : 400));
  const family = resolved?.fontFamily && !resolved.fontFamily.startsWith("Inter") ? resolved.fontFamily
    : weight >= 700 ? "Inter-Bold" : weight >= 600 ? "Inter-SemiBold" : weight >= 500 ? "Inter-Medium" : "Inter-Regular";
  return <Text {...props} style={[{ fontVariant: ["tabular-nums"] }, style, { fontFamily: family, fontWeight: "normal" }]} />;
}
