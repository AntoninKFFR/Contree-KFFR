import { View } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { ClubText as Text } from "@/components/club-text";
import { Button, styles } from "@/components/ui";
import { tokens as t } from "@/theme/tokens";
import { calculateDetailedPlayerStats, soloGamesForDetailedStats, multiplayerGamesForDetailedStats } from "@/lib/detailedPlayerStats";
import { getMyRatingSummary } from "@/lib/rating/queries";
import { useClubResource } from "./resource";
import { readHistory } from "./pages";

export function ProfileOverview() {
  const [multi, mode] = useState(true), router = useRouter();
  const history = useClubResource(readHistory), rating = useClubResource(getMyRatingSummary);
  const stats = history.data ? calculateDetailedPlayerStats(multi ? multiplayerGamesForDetailedStats(history.data.multi) : soloGamesForDetailedStats(history.data.solo)) : null;
  return <View style={{ flex: 1, minHeight: 0, flexDirection: "row", gap: 12 }}>
    <View testID="game-panel" style={{ flex: 1.6, minWidth: 0, justifyContent: "space-between" }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}><Text style={styles.hint}>Résultats</Text><Button label={multi ? "Multijoueur" : "Solo"} accessibilityLabel="Changer le mode des résultats" secondary onPress={() => mode(!multi)} /></View>
      {history.error ? <View><Text accessibilityRole="status" style={styles.hint}>{history.error}</Text><Button label="Réessayer les résultats" secondary onPress={history.refresh} /></View> : <>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 6 }}>{[["Parties", stats?.total], ["Victoires", stats?.wins], ["Défaites", stats?.losses], ["Réussite", stats?.winrate === null || !stats ? null : `${Math.round(stats.winrate)} %`]].map(([label, value]) => <View key={String(label)} style={{ gap: 3 }}><Text style={styles.hint}>{label}</Text><Text style={{ ...t.type.heading, color: t.colors.text }}>{value ?? "—"}</Text></View>)}</View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderColor: t.colors.border, paddingTop: 6 }}><Text style={styles.hint}>Manches · série / record</Text><Text style={styles.hint}>{stats ? `${stats.rounds} · ${stats.currentStreak} / ${stats.bestStreak}` : "—"}</Text></View>
      </>}
    </View>
    <View testID="game-panel" style={{ flex: 1, minWidth: 0, justifyContent: "space-between", borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, borderRadius: 7, padding: 10 }}>
      <Text style={{ ...t.type.label, color: t.colors.text }}>Elo officiel</Text>
      <Text style={{ fontSize: 28, fontWeight: "600", color: t.colors.text }}>{rating.data?.rating.toLocaleString("fr-FR") ?? "—"}</Text>
      <Text accessibilityRole="status" style={styles.hint}>{rating.error ? "Classement indisponible" : rating.data ? rating.data.isRanked ? rating.data.rank : `Placement · ${rating.data.placementGames}/5` : "Chargement…"}</Text>
      <Button label="Historique" secondary onPress={() => router.push("/history")} />
    </View>
  </View>;
}
