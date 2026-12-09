import { useState, type ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { ClubText as Text } from "@/components/club-text";
import { AccountGate } from "@/components/AccountGate";
import { Button, DetailDialog, Screen, styles } from "@/components/ui";
import { PageFlow } from "@/components/page-flow";
import { tokens as t } from "@/theme/tokens";
import { useClubTheme } from "@/theme/provider";
import { useClubResource } from "./resource";
import { getMyRatingSummary, getRatingLeaderboard } from "@/lib/rating/queries";
import { getMyPermanentMissions, getMyProgression, getMyRecentXpEvents, getMyWeeklyMissions } from "@/lib/progression/queries";
import { permanentMissionCopy } from "@/lib/progression/permanentMissions";
import { weeklyMissionCopy } from "@/lib/progression/weeklyMissions";
import { getUserGames, formatDate, type GameRow } from "@/lib/stats";
import { getUserMultiplayerGames, didViewerWin, viewerTeamScore, opposingTeamScore, opponentNames, partnerNames } from "@/lib/multiplayerHistory";
import { kffrSections, variantSections, cardValues } from "@/lib/rules/rulesContent";
import { biddingConventions } from "@/lib/training/conventions";
import { calculateDetailedPlayerStats, soloGamesForDetailedStats, multiplayerGamesForDetailedStats } from "@/lib/detailedPlayerStats";
import { formatContractLabel } from "@/engine/contractMode";
import { SoloSettingsPanel } from "@/solo/settings-panel";
import { useSoloPreferences } from "@/solo/preferences";
import { useSoloAudio } from "@/solo/audio";
import { statRows } from "./stats";

export function ClubPage({ title, children }: { title: string; children: ReactNode }) {
  return <AccountGate bottomInset><Screen title={title} back bottomInset>{children}</Screen></AccountGate>;
}
export function Tabs({ items, value, onChange }: { items: readonly string[]; value: string; onChange: (v: string) => void }) {
  return <View style={{ flexDirection: "row", gap: 8, minHeight: 44 }}>{items.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: item === value }} onPress={() => onChange(item)}
    style={({ pressed }) => ({ minWidth: 44, minHeight: 44, justifyContent: "center", borderBottomWidth: 2, borderColor: item === value ? t.colors.accent : "transparent", paddingHorizontal: 8, backgroundColor: pressed ? t.colors.raised : "transparent" })}><Text style={{ ...t.type.caption, color: item === value ? t.colors.text : t.colors.muted }}>{item}</Text></Pressable>)}</View>;
}
export function DataState({ resource }: { resource: { loading: boolean; error: string | null; refresh: () => void } }) {
  return resource.loading ? <Text accessibilityLiveRegion="polite" style={styles.body}>Chargement…</Text> : resource.error ? <View style={{ gap: 12 }}><Text accessibilityRole="alert" style={styles.error}>{resource.error}</Text><Button label="Réessayer" secondary onPress={resource.refresh} /></View> : null;
}
export function Line({ label, value }: { label: string; value: string | number }) {
  return <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottomWidth: 1, borderColor: t.colors.border }}><Text style={[styles.body, { flex: 1 }]}>{label}</Text><Text selectable style={{ ...t.type.label, color: t.colors.text }}>{value}</Text></View>;
}
function Pager({ page, onChange, next }: { page: number; onChange: (n: number) => void; next: boolean }) {
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 48 }}><Button label="Précédent" secondary disabled={page === 0} onPress={() => onChange(page - 1)} /><Text style={styles.hint}>Page {page + 1}</Text><Button label="Suivant" secondary disabled={!next} onPress={() => onChange(page + 1)} /></View>;
}
export function LeaderboardScreen() {
  const [page, change] = useState(0), { height } = useWindowDimensions(), count = height < 390 ? 3 : 4;
  const resource = useClubResource(async client => ({ entries: await getRatingLeaderboard(client, { limit: count + 1, offset: page * count }), me: await getMyRatingSummary(client) }), `${page}:${count}`);
  return <ClubPage title="Classement"><View style={{ flex: 1, minHeight: 0, gap: 4 }}>
    <Text style={styles.heading}>Classement Elo</Text><Text style={styles.hint}>{resource.data?.me.isRanked ? `Ta position : #${resource.data.me.position} · ${resource.data.me.rating} Elo` : "Contrée classique · 5 parties de placement"}</Text>
    <DataState resource={resource} /><View style={{ flex: 1, minHeight: 0 }}>{resource.data?.entries.slice(0, count).map(entry => <View key={entry.username} style={{ flexDirection: "row", minHeight: 44, alignItems: "center", gap: 12, borderBottomWidth: 1, borderColor: t.colors.border }}>
      <Text style={[styles.hint, { width: 32 }]}>#{entry.position}</Text><Text style={[styles.body, { flex: 1 }]}>{entry.username}</Text><Text style={styles.hint}>{entry.rank}</Text><Text style={{ ...t.type.label, color: t.colors.text, minWidth: 60, textAlign: "right" }}>{entry.rating}</Text>
    </View>)}{resource.data?.entries.length === 0 ? <Text style={styles.body}>Aucun joueur classé pour le moment.</Text> : null}</View>
    <Pager page={page} onChange={change} next={(resource.data?.entries.length ?? 0) > count} />
  </View></ClubPage>;
}
export function ProgressionScreen() {
  const [tab, select] = useState("Progression");
  const resource = useClubResource(async client => {
    const [progress, weekly, permanent, events] = await Promise.all([getMyProgression(client), getMyWeeklyMissions(client), getMyPermanentMissions(client), getMyRecentXpEvents(client)]);
    return { progress, weekly, permanent, events };
  });
  return <ClubPage title="Progression"><Tabs items={["Progression", "Cette semaine", "Missions", "XP récents"]} value={tab} onChange={select} /><DataState resource={resource} />
    <PageFlow key={tab}>{resource.data ? <>
      {tab === "Progression" ? <><Text style={styles.heading}>Niveau {resource.data.progress.level}</Text><Line label="XP au total" value={resource.data.progress.totalXp} /><Line label="Vers le prochain niveau" value={`${resource.data.progress.xpIntoLevel} / ${resource.data.progress.xpForNextLevel} XP`} /><Line label="XP restants" value={resource.data.progress.xpRemaining} /></> : null}
      {tab === "Cette semaine" ? resource.data.weekly.missions.map(m => <View key={m.key}><Text style={styles.heading}>{weeklyMissionCopy[m.key].title}</Text><Text style={styles.body}>{weeklyMissionCopy[m.key].description.replace("{target}", String(m.target))}</Text><Line label={m.completed ? "Terminée" : "En cours"} value={`${m.progress}/${m.target} · ${m.rewardXp} XP`} /></View>) : null}
      {tab === "Missions" ? resource.data.permanent.map(m => <View key={m.key}><Text style={styles.heading}>{permanentMissionCopy[m.key].title}</Text><Text style={styles.body}>{permanentMissionCopy[m.key].description}</Text><Line label={m.completed ? "Terminée" : "À accomplir"} value={`${m.rewardXp} XP`} /></View>) : null}
      {tab === "XP récents" ? resource.data.events.length ? resource.data.events.map((e, i) => <Line key={i} label={formatDate(e.createdAt)} value={`+${e.amount} XP`} />) : <Text style={styles.body}>Aucun gain d’XP récent.</Text> : null}
    </> : null}</PageFlow>
  </ClubPage>;
}
export async function readHistory(client: Parameters<typeof getUserGames>[0], owner: string) {
  const [solo, multi] = await Promise.all([getUserGames(client, owner), getUserMultiplayerGames(client)]);
  if (solo.error || multi.error) throw solo.error ?? multi.error;
  return { solo: (solo.data ?? []) as GameRow[], multi: multi.data };
}
export function HistoryScreen() {
  const [filter, select] = useState("Tous"), [page, change] = useState(0), [selected, open] = useState<string | null>(null);
  const resource = useClubResource(readHistory);
  const entries = resource.data ? [
    ...resource.data.solo.map(game => ({ id: game.id, mode: "Solo", date: game.created_at, won: game.won, score: `${game.player_score ?? "—"} — ${game.bot_score ?? "—"}`, rounds: game.round_history, rules: game.ruleset_snapshot, target: game.target_score, players: Object.values(game.player_names ?? {}).join(", "), extra: game.bot_summary })),
    ...resource.data.multi.map(game => ({ id: game.id, mode: "Multi", date: game.finished_at, won: didViewerWin(game), score: `${viewerTeamScore(game)} — ${opposingTeamScore(game)}`, rounds: game.round_history, rules: game.ruleset_snapshot, target: game.target_score, players: [...partnerNames(game), ...opponentNames(game)].join(", "), extra: game.end_reason === "forfeit" ? "Fin par abandon" : "Fin au score" })),
  ].filter(e => filter === "Tous" || e.mode === filter).sort((a, b) => Date.parse(b.date ?? "") - Date.parse(a.date ?? "")) : [];
  const detail = entries.find(e => e.id === selected);
  return <ClubPage title="Historique"><Tabs items={["Tous", "Solo", "Multi"]} value={filter} onChange={v => { select(v); change(0); }} /><DataState resource={resource} />
    <View style={{ flex: 1, minHeight: 0 }}>{entries.slice(page * 3, page * 3 + 3).map(e => <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${e.mode} · ${formatDate(e.date)} · Détails`} onPress={() => open(e.id)} style={{ minHeight: 52, borderBottomWidth: 1, borderColor: t.colors.border, justifyContent: "center" }}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={styles.body}>{e.mode} · {formatDate(e.date)}</Text><Text style={{ ...t.type.label, color: e.won ? t.colors.success : t.colors.danger }}>{e.won ? "Victoire" : "Défaite"} · {e.score} ›</Text></View></Pressable>)}{!resource.loading && !resource.error && entries.length === 0 ? <Text style={styles.body}>Aucune partie enregistrée pour ce filtre.</Text> : null}</View>
    <Pager page={page} onChange={change} next={entries.length > (page + 1) * 3} />
    <DetailDialog visible={Boolean(detail)} title="Détails de partie" onClose={() => open(null)}>{detail ? <><Text style={styles.heading}>{detail.mode} · {detail.score}</Text><Text style={styles.body}>{detail.players}</Text><Text style={styles.body}>{detail.extra}</Text><Line label="Objectif" value={detail.target ?? "—"} /><Text style={styles.body}>{detail.rules ? `Variante ${detail.rules.id} · v${detail.rules.version}` : "Règles historiques"}</Text>{detail.rounds?.map((round, i) => <Line key={i} label={`Manche ${i + 1} · ${round.result.kind === "played" ? formatContractLabel(round.result.contract) : "Quatre passes"}`} value={`${round.result.roundScore[0]} — ${round.result.roundScore[1]}`} />)}</> : null}</DetailDialog>
  </ClubPage>;
}
export function RulesScreen() {
  const [tab, select] = useState("Règles"), [chapter, choose] = useState(0), [index, turn] = useState(0);
  const sections = tab === "Conventions" ? biddingConventions.map((s, i) => ({ id: String(i), title: s.title, paragraphs: s.paragraphs.map(p => p.text), points: [] as string[] })) : tab === "Variantes" ? variantSections : kffrSections;
  const section = sections[Math.min(chapter, sections.length - 1)];
  const paragraphs = [...(section.paragraphs ?? []), ...(section.points ?? [])];
  const router = useRouter();
  return <ClubPage title="Règles et conventions"><Tabs items={["Règles", "Variantes", "Conventions", "Valeurs"]} value={tab} onChange={v => { select(v); choose(0); turn(0); }} />
    {tab === "Valeurs" ? <PageFlow>{Object.entries(cardValues).map(([name, cards]) => <View key={name}><Text style={styles.heading}>{name === "plain" ? "Hors atout" : name === "trump" ? "À l’atout" : name}</Text>{cards.map(([rank, points]) => <Line key={rank} label={rank} value={`${points} points`} />)}</View>)}</PageFlow> : <View style={{ flex: 1, minHeight: 0, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Button label="‹ Chapitre" secondary disabled={chapter === 0} onPress={() => { choose(chapter - 1); turn(0); }} /><Text style={[styles.heading, { flex: 1, textAlign: "center" }]}>{section.title}</Text><Button label="Chapitre ›" secondary disabled={chapter === sections.length - 1} onPress={() => { choose(chapter + 1); turn(0); }} /></View>
      <View style={{ flex: 1, justifyContent: "center", gap: 8 }}><Text style={styles.body}>{paragraphs[Math.min(index, paragraphs.length - 1)]}</Text>{tab === "Conventions" ? <Text style={styles.hint}>Doctrine KFFR Advanced Rules V4.1</Text> : null}</View>
      <Pager page={index} onChange={turn} next={index < paragraphs.length - 1} />
    </View>}{tab === "Conventions" ? <Button label="S’entraîner aux annonces" secondary onPress={() => router.navigate({ pathname: "/training/[axis]", params: { axis: "bidding", level: "1" } })} /> : null}
  </ClubPage>;
}
export function StatsScreen() {
  const [mode, select] = useState("Solo"), [page, change] = useState(0);
  const resource = useClubResource(readHistory);
  const stats = resource.data ? calculateDetailedPlayerStats(mode === "Solo" ? soloGamesForDetailedStats(resource.data.solo) : multiplayerGamesForDetailedStats(resource.data.multi)) : null;
  const rows = stats ? statRows(stats) : [];
  return <ClubPage title="Statistiques détaillées"><Tabs items={["Solo", "Multi"]} value={mode} onChange={v => { select(v); change(0); }} /><DataState resource={resource} />
    <View style={{ flex: 1 }}>{rows.slice(page * 3, page * 3 + 3).map(([label, value]) => <Line key={label} label={label} value={value} />)}</View><Text style={styles.hint}>{stats?.missingHistoryGames ? `${stats.missingHistoryGames} partie(s) sans détail de manches.` : "Calculs identiques au profil web."}</Text><Pager page={page} onChange={change} next={rows.length > (page + 1) * 3} />
  </ClubPage>;
}
export function SettingsScreen() {
  const settings = useSoloPreferences(), audio = useSoloAudio(settings.preferences, null, null), theme = useClubTheme();
  return <ClubPage title="Paramètres"><View style={{ flex: 1, minHeight: 0 }}><SoloSettingsPanel preferences={settings.preferences} onChange={next => { settings.update(next); if (next.visual.theme !== theme.theme) theme.setTheme(next.visual.theme); }} onTestSound={() => audio.sound("ui")} music={audio.music} />{settings.error || theme.error ? <Text style={styles.error}>{settings.error ?? theme.error}</Text> : null}</View></ClubPage>;
}
