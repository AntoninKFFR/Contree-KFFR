import { Pressable, StyleSheet, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { AccountGate } from "@/components/AccountGate";
import { Screen, useGameLayout } from "@/components/ui";
import { ClubSummary } from "@/club/summary";
import { tokens as t } from "@/theme/tokens";
import { useRouter } from "expo-router";
const modes = [
  { title: "Multijoueur", description: "Créer ou rejoindre une table", route: "/multiplayer", icon: "♧" },
  { title: "Solo", description: "Jouer contre les bots", route: "/solo", icon: "♤" },
  { title: "Entraînement", description: "Perfectionner son jeu", route: "/training", icon: "◎" },
] as const;
export default function HomeScreen() {
  const { largeText } = useGameLayout(), router = useRouter();
  return <AccountGate bottomInset><Screen bottomInset minimalHeader profileLink>
    <View testID="home-table" style={{ flex: 1, minHeight: 0, flexDirection: "row", gap: 16, paddingTop: 10 }}>
      <View style={{ flex: 1.55, minWidth: 0, gap: 7 }}>
        <Text style={{ ...t.type.label, color: t.colors.text }}>Jouer</Text>
        {modes.map(mode => <Pressable key={mode.title} testID="game-panel" accessibilityRole="button" accessibilityLabel={mode.title}
          onPress={() => router.push(mode.route)} style={({ pressed }) => [local.mode, mode.title === "Multijoueur" && { backgroundColor: t.colors.accent, borderColor: t.colors.accent }, pressed && { opacity: .8 }]}>
          <Text accessible={false} allowFontScaling={false} style={{ fontSize: 24, color: mode.title === "Multijoueur" ? t.colors.accentInk : t.colors.accent }}>{mode.icon}</Text>
          <View style={{ flex: 1, minWidth: 0 }}><Text style={{ ...t.type.label, color: mode.title === "Multijoueur" ? t.colors.accentInk : t.colors.text }}>{mode.title}</Text>
            {!largeText ? <Text style={{ ...t.type.caption, color: mode.title === "Multijoueur" ? t.colors.accentInk : t.colors.muted }}>{mode.description}</Text> : null}</View>
          <Text accessible={false} style={{ color: mode.title === "Multijoueur" ? t.colors.accentInk : t.colors.muted }}>›</Text>
        </Pressable>)}
      </View><ClubSummary />
    </View>
    <View style={{ height: 44, flexDirection: "row", gap: 16 }}>
      {([ ["Règles", "/rules"], ["Paramètres", "/settings"] ] as const).map(([label, path]) => <Pressable key={path} accessibilityRole="button" onPress={() => router.push(path)} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}><Text style={{ ...t.type.caption, color: t.colors.muted }}>{label}</Text></Pressable>)}
    </View>
  </Screen></AccountGate>;
}
const local = StyleSheet.create({
  mode: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, paddingHorizontal: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: 7, backgroundColor: t.colors.surface },
});
