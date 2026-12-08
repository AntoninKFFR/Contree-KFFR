import { PageFlow } from "@/components/page-flow";
import { TrainingLeaderboard } from "./leaderboard";
import { useState } from "react";
import { View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { useRouter } from "expo-router";
import { Button, Screen, styles } from "@/components/ui";
import { tokens } from "@/theme/tokens";
import { catalogue, isPuzzleAxis, levelName, type CatalogueItem } from "./catalogue";
import { useTraining } from "./provider";
import { Tabs } from "@/club/pages";

function ModeCard({ item }: { item: CatalogueItem }) {
  const router = useRouter(), { progress, records } = useTraining();
  const [selected, select] = useState(item.level);
  const max = progress && isPuzzleAxis(item.axis) ? progress.axes[item.axis].unlockedLevel : 1;
  const local = progress && isPuzzleAxis(item.axis) ? progress.axes[item.axis].levels[selected as 1] : null;
  const record = records.find((r) => r.axisId === item.axis && r.level === selected);
  return <PageFlow testID={`training-mode:${item.axis}:${item.mode ?? ""}`}>
    <Text accessibilityRole="header" style={styles.heading}>{item.title}</Text><Text style={styles.body}>{item.description}</Text>
    {item.levels ? <><Text style={styles.hint}>Niveau {selected} · {isPuzzleAxis(item.axis) ? levelName(item.axis, selected) : ""} · {max}/{item.levels} niveaux débloqués</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{Array.from({ length: item.levels }, (_, i) => i + 1).map((level) => <Button key={level} label={`${selected === level ? "✓ " : ""}${level}${level > max ? " 🔒" : ""}`} accessibilityLabel={`Niveau ${level}${level > max ? " verrouillé" : selected === level ? " sélectionné" : ""}`} disabled={level > max} secondary={selected !== level} onPress={() => select(level)} />)}</View></> : null}
    {local?.completedSeries ? <Text style={styles.body}>Record local · {local.bestScore} / 10 · {local.completedSeries} série(s)</Text> : item.record ? <Text style={styles.body}>{item.record}</Text> : null}
    {record ? <Text style={[styles.body, { color: tokens.colors.accent }]}>Record compte · {record.bestScore} / 10{record.bestDurationMs !== null ? ` · ${(record.bestDurationMs / 1000).toFixed(1)} s` : ""}</Text> : null}
    {!item.unlocked ? <Text style={styles.hint}>{item.axis === "challenge" ? "Réussis 8/10 en Confirmé pour débloquer ce mode." : "Réussis 8/10 en Débutant pour débloquer ce mode."}</Text> : null}
    <Button label="Commencer" accessibilityLabel={`Commencer ${item.title}`} disabled={!item.unlocked} onPress={() => router.push({ pathname: "/training/[axis]", params: { axis: item.axis, level: selected, ...(item.mode ? { mode: item.mode } : {}) } })} />
  </PageFlow>;
}
export function TrainingCatalogue() {
  const { progress, error, recordsError, refresh, records } = useTraining();
  const [category, select] = useState("Calculer"), [page, change] = useState(0), [item, open] = useState<CatalogueItem | null>(null);
  const sections = progress ? catalogue(progress) : [];
  const titles = ["Calculer", "Mémoriser", "Déduire", "Annoncer", "Records", "Amis"];
  const items = sections[titles.indexOf(category)]?.items ?? [];
  return <Screen title="Entraînement" back bottomInset>
    {item ? <><View style={{ minHeight: 44, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={styles.heading}>{item.title}</Text><Button label="‹ Exercices" secondary onPress={() => open(null)} /></View><ModeCard key={`${item.axis}:${item.mode ?? ""}`} item={item} /></>
      : <><Tabs items={titles} value={category} onChange={v => { select(v); change(0); }} />
        {error || recordsError ? <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Text accessibilityRole="alert" style={[styles.error, { flex: 1 }]}>{error ?? recordsError}</Text><Button label="Réessayer" secondary onPress={refresh} /></View> : null}
        {!progress && !error ? <Text style={styles.body}>Chargement de la progression…</Text> : null}
        {category === "Amis" ? <TrainingLeaderboard /> : category === "Records" ? <PageFlow>
          <Text style={styles.hint}>Records locaux sur cet appareil et ce compte. Les records vérifiés sont affichés séparément.</Text>
          {sections.flatMap(section => section.items).filter(i => i.record).map(i => <View key={`${i.axis}:${i.mode ?? ""}`} style={{ minHeight: 52, borderBottomWidth: 1, borderColor: tokens.colors.border }}><Text style={styles.body}>{i.title}</Text><Text style={styles.hint}>{i.record}</Text></View>)}
          {records.map(r => <View key={`${r.axisId}:${r.level}`}><Text style={styles.body}>{r.axisId} · niveau {r.level}</Text><Text style={styles.hint}>Record compte vérifié · {r.bestScore}/10{r.bestDurationMs !== null ? ` · ${(r.bestDurationMs / 1000).toFixed(1)} s` : ""}</Text></View>)}
          {!sections.flatMap(s => s.items).some(i => i.record) && !records.length ? <Text style={styles.body}>Aucun record enregistré.</Text> : null}
        </PageFlow> : <View testID="training-catalogue" style={{ flex: 1, minHeight: 0 }}>
          <View style={{ flex: 1, justifyContent: "center" }}>{items.slice(page * 2, page * 2 + 2).map(i => <View key={`${i.axis}:${i.mode ?? ""}`} testID={`training-mode:${i.axis}:${i.mode ?? ""}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: tokens.colors.border }}>
            <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.heading}>{i.title}</Text><Text style={styles.hint}>{i.description}</Text></View><Button label={i.unlocked ? "Choisir" : "Verrouillé"} accessibilityLabel={`Choisir ${i.title}`} secondary disabled={!i.unlocked} onPress={() => open(i)} />
          </View>)}</View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}><Button label="Précédent" secondary disabled={page === 0} onPress={() => change(page - 1)} /><Text style={styles.hint}>{page + 1} / {Math.max(1, Math.ceil(items.length / 2))}</Text><Button label="Suivant" secondary disabled={(page + 1) * 2 >= items.length} onPress={() => change(page + 1)} /></View>
        </View>}
      </>}
  </Screen>;
}
