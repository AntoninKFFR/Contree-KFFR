import { View, Pressable, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { ClubText as Text } from "@/components/club-text";
import { tokens as t } from "@/theme/tokens";
import { getMyRatingSummary } from "@/lib/rating/queries";
import { getMyProgression, getMyWeeklyMissions } from "@/lib/progression/queries";
import { weeklyMissionCopy, type WeeklyMissionKey } from "@/lib/progression/weeklyMissions";
import { useClubResource } from "./resource";

export function ClubSummary() {
  const router = useRouter(), compact = useWindowDimensions().fontScale > 1.3;
  const summary = useClubResource(async client => {
    const [rating, progress, weekly] = await Promise.all([getMyRatingSummary(client), getMyProgression(client), getMyWeeklyMissions(client)]);
    return { rating, progress, weekly };
  });
  const data = summary.data, mission = data?.weekly.missions[0];
  const panel = { flex: 1, minHeight: 44, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border, borderRadius: 7, padding: 12, justifyContent: "center" as const, gap: 5 };
  return <View style={{ flex: 1, minWidth: 0, gap: 7 }}>
    <Text style={{ ...t.type.label, color: t.colors.text }}>Ma progression</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Mon classement" onPress={() => router.push("/leaderboard")} style={panel}>
      {!compact ? <Text style={{ ...t.type.caption, color: t.colors.muted }}>Mon classement</Text> : null}
      {data ? <><Text style={{ fontSize: 28, color: t.colors.text, fontWeight: "600" }}>{data.rating.rating.toLocaleString("fr-FR")} <Text style={t.type.caption}>Elo</Text></Text>
        {!compact ? <Text style={{ ...t.type.caption, color: t.colors.text }}>{data.rating.isRanked ? data.rating.rank : `Placement · ${data.rating.placementGames}/5`}</Text> : null}</>
        : <Text accessibilityLiveRegion="polite" style={{ ...t.type.caption, color: t.colors.muted }}>{summary.loading ? "Chargement…" : compact ? "Classement" : "Classement indisponible"}</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={summary.error ? "Réessayer la progression" : "Progression et missions"} onPress={() => summary.error ? summary.refresh() : router.push("/progression")} style={panel}>
      {compact ? <Text style={{ ...t.type.label, color: t.colors.text }}>{data ? `Niveau ${data.progress.level}` : summary.loading ? "Chargement…" : "Réessayer"}</Text> : data ? <><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ ...t.type.caption, color: t.colors.text }}>Niveau {data.progress.level}</Text><Text style={{ ...t.type.caption, color: t.colors.muted }}>{data.progress.xpIntoLevel}/{data.progress.xpForNextLevel} XP</Text></View>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: data.progress.progressPercent }} style={{ height: 4, backgroundColor: t.colors.border, borderRadius: 3 }}><View style={{ height: 4, width: `${data.progress.progressPercent}%`, backgroundColor: t.colors.accent }} /></View>
        <Text style={{ ...t.type.caption, color: t.colors.muted }}>{mission ? `${weeklyMissionCopy[mission.key as WeeklyMissionKey]?.title} · ${mission.progress}/${mission.target}` : "Missions hebdomadaires"}</Text></>
        : <Text style={{ ...t.type.caption, color: t.colors.muted }}>{summary.error ? "Connexion indisponible · Réessayer" : "Chargement de la progression…"}</Text>}
    </Pressable>
  </View>;
}
