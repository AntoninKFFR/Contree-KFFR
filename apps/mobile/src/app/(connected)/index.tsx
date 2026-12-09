import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { AccountGate } from "@/components/AccountGate";
import { Screen, styles, useGameLayout } from "@/components/ui";
import { tokens as t } from "@/theme/tokens";
import { useRouter } from "expo-router";

const modes = [
  { title: "Multijoueur", description: "Créer ou rejoindre une table", route: "/multiplayer", icon: "♧", primary: true },
  { title: "Solo", description: "Jouer contre les bots", route: "/solo", icon: "♤" },
  { title: "Entraînement", description: "Perfectionner son jeu", route: "/training", icon: "◎" },
] as const;

export default function HomeScreen() {
  const { largeText } = useGameLayout();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const horizontal = !largeText && width >= 660;
  return <AccountGate bottomInset><Screen bottomInset minimalHeader profileLink>
    <View testID="home-table" style={local.home}>
      <Text accessibilityRole="header" style={styles.heading}>Jouer</Text>
      <View style={[local.modes, horizontal && { flexDirection: "row" }]}>
        {modes.map(mode => {
          const primary = "primary" in mode;
          return <Pressable key={mode.route} testID="game-panel" accessibilityRole="button" accessibilityLabel={mode.title}
            onPress={() => router.navigate(mode.route)} style={({ pressed }) => [local.mode, horizontal && local.horizontalMode, primary && local.primary, pressed && { opacity: .8 }]}>
            <Text accessible={false} allowFontScaling={false} style={{ fontSize: 24, color: primary ? t.colors.accentInk : t.colors.accent }}>{mode.icon}</Text>
            <View style={{ flex: horizontal ? undefined : 1, minWidth: 0 }}>
              <Text style={{ ...t.type.label, color: primary ? t.colors.accentInk : t.colors.text }}>{mode.title}</Text>
              {!largeText ? <Text style={{ ...t.type.caption, color: primary ? t.colors.accentInk : t.colors.muted }}>{mode.description}</Text> : null}
            </View>
            {!horizontal ? <Text accessible={false} style={{ color: primary ? t.colors.accentInk : t.colors.muted }}>›</Text> : null}
          </Pressable>;
        })}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.navigate("/leaderboard")} style={local.link}><Text style={styles.hint}>Mon classement</Text></Pressable>
    </View>
  </Screen></AccountGate>;
}

const local = StyleSheet.create({
  home: { flex: 1, minHeight: 0, width: "100%", maxWidth: 850, alignSelf: "center", paddingTop: 8, gap: 8 },
  modes: { flex: 1, minHeight: 0, gap: 8 },
  mode: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, paddingHorizontal: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: 7, backgroundColor: t.colors.surface },
  horizontalMode: { flexDirection: "column", alignItems: "stretch", justifyContent: "center" },
  primary: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  link: { minWidth: 44, minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
});
