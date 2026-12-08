import { PageFlow } from "@/components/page-flow";
import { SoloText as Text } from "./appearance";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { Host, Slider, Switch } from "@expo/ui";
import { clonePlayerPreferences, withCustomTiming, withGameSpeed, type PlayerPreferences, type PresetGameSpeed } from "@/lib/preferences/playerPreferences";
import { moveSuit } from "@/lib/preferences/handSorting";
import { SUIT_LABELS, SUIT_SYMBOLS } from "@/engine/cards";
import { tokens as t } from "@/theme/tokens";
import { useClubTheme } from "@/theme/provider";
import { TableButton } from "./table-controls";

export function Toggle({ label, value, onChange, disabled = false }: { label: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  const theme = useClubTheme();
  return <View style={{ minHeight: 48, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.colors.hairline, justifyContent: "center" }}><Host matchContents={{ vertical: true }} style={{ width: "100%" }} ignoreSafeArea="all" colorScheme={theme.theme} seedColor={theme.theme === "dark" ? "#A5B49B" : "#45634D"}><Switch testID={label} label={label} value={value} onValueChange={onChange} disabled={disabled} /></Host></View>;
}
/** Finite landscape selector: every target is 44 pt and no system menu can scroll. */
export function Choice({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (next: string) => void; disabled?: boolean }) {
  const index = Math.max(0, options.findIndex(([key]) => key === value));
  const step = (direction: number) => onChange(options[(index + direction + options.length) % options.length][0]);
  return <View style={{ gap: 4, paddingVertical: 4 }}><Text style={{ color: t.colors.text, fontWeight: "600" }}>{label}</Text>
    <View style={{ flexDirection: "row", gap: 8 }}><TableButton label="‹" accessibilityLabel={`Option précédente · ${label}`} disabled={disabled} onPress={() => step(-1)} />
      <TableButton testID={label} value={value} label={options[index]?.[1] ?? value} accessibilityLabel={`${label} : ${options[index]?.[1] ?? value}`} style={{ flex: 1 }} selected disabled={disabled} onPress={() => step(1)} />
      <TableButton label="›" accessibilityLabel={`Option suivante · ${label}`} disabled={disabled} onPress={() => step(1)} />
    </View>
  </View>;
}
function Range({ label, value, max, step = 50, onChange, disabled = false }: { label: string; value: number; max: number; step?: number; onChange: (value: number) => void; disabled?: boolean }) {
  const theme = useClubTheme();
  return <View style={{ paddingVertical: 8, gap: 8 }}><Text style={{ color: t.colors.text, fontWeight: "700" }}>{label} : {max <= 1 ? Math.round(value * 100) + " %" : value + " ms"}</Text><Host matchContents={{ vertical: true }} style={{ width: "100%" }} ignoreSafeArea="all" colorScheme={theme.theme} seedColor={theme.theme === "dark" ? "#A5B49B" : "#45634D"}><Slider testID={label} min={0} max={max} step={step} value={value} onValueChange={onChange} disabled={disabled} /></Host></View>;
}
const sections = [["gameplay", "Jeu"], ["assistance", "Aides"], ["cards", "Cartes"], ["visual", "Affichage"], ["audio", "Son"], ["accessibility", "Accessibilité"]] as const;
const flags = {
  gameplay: [["autoCollectTricks", "Ramasser les plis automatiquement"], ["confirmCoinche", "Confirmer la Coinche"], ["confirmSurcoinche", "Confirmer la Surcoinche"], ["confirmCapot", "Confirmer le Capot"], ["confirmGenerale", "Confirmer la Générale"]],
  assistance: [["highlightLegalCards", "Mettre en avant les cartes jouables"], ["dimIllegalCards", "Atténuer les cartes interdites"], ["disableIllegalCardClicks", "Bloquer le clic sur les cartes illégales"], ["showLivePoints", "Afficher les points pendant la donne"], ["showContractProgress", "Afficher la progression du contrat"], ["showLastTrick", "Afficher le dernier pli"], ["showTurnIndicator", "Mettre en évidence le joueur actif"]],
  visual: [["compactLayout", "Interface compacte"], ["animations", "Animations"], ["dealAnimation", "Distribution des cartes"], ["cardPlayAnimation", "Cartes jouées"], ["trickAnimation", "Ramassage du pli"], ["biddingAnimation", "Enchères"]],
  audio: [["enabled", "Effets sonores"], ["cardSounds", "Sons des cartes"], ["biddingSounds", "Sons des enchères"], ["uiSounds", "Sons de l’interface"], ["musicEnabled", "Musique"]],
} as const;
export function SoloSettingsPanel({ preferences: p, onChange, onTestSound, music, managedTable = false }: { managedTable?: boolean; preferences: PlayerPreferences; onChange: (p: PlayerPreferences) => void; onTestSound: () => void; music: { title: string; playing: boolean; toggle: () => void; next: () => void; previous: () => void } }) {
  const [section, setSection] = useState<string>("gameplay"), [query, setQuery] = useState(""), [reset, setReset] = useState(false);
  function patch<K extends keyof PlayerPreferences>(section: K, value: Partial<PlayerPreferences[K]>) { onChange({ ...p, [section]: { ...(p[section] as object), ...value } }); }
  const needle = query.trim().toLocaleLowerCase("fr"), shown = sections.filter(([id, label]) => !needle || `${label} ${id in flags ? flags[id as keyof typeof flags].map(([, label]) => label).join(" ") : "cartes tri couleur contraste texte mouvement"}`.toLocaleLowerCase("fr").includes(needle));
  const active = shown.some(([id]) => id === section) ? section : shown[0]?.[0];
  return <PageFlow>
    <TextInput accessibilityLabel="Rechercher un paramètre" placeholder="Rechercher un paramètre" placeholderTextColor={t.colors.muted} value={query} onChangeText={setQuery} style={{ minHeight: 44, borderWidth: 1, borderColor: t.colors.border, borderRadius: 12, padding: 10, color: t.colors.text, fontSize: 16 }} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>{shown.map(([id, label]) => <TableButton key={id} label={label} selected={active === id} onPress={() => setSection(id)} />)}</View>
    {!active ? <Text style={{ color: t.colors.text }}>Aucun paramètre ne correspond à « {query} ».</Text> : null}
    {active === "gameplay" ? <>
      {!managedTable ? <Choice label="Vitesse de jeu" value={p.gameplay.gameSpeed} options={[["slow", "Lente"], ["normal", "Normale"], ["fast", "Rapide"], ["instant", "Instantanée"], ["custom", "Personnalisée"]]} onChange={(speed) => { if (speed === "custom") patch("gameplay", { gameSpeed: "custom" }); else onChange(withGameSpeed(p, speed as PresetGameSpeed)); }} /> : null}
      {flags.gameplay.filter(([key]) => !managedTable || key !== "autoCollectTricks").map(([key, label]) => <Toggle key={key} label={label} value={p.gameplay[key]} onChange={(v) => patch("gameplay", { [key]: v })} />)}
      {!managedTable ? ([["botDelayMs", "Temps de réflexion visuel des bots", 2000], ["trickDisplayMs", "Durée d’affichage d’un pli", 3000], ["biddingDelayMs", "Délai entre enchères", 1500]] as const).map(([key, label, max]) => <Range key={key} label={label} max={max} value={p.gameplay[key]} onChange={(v) => onChange(withCustomTiming(p, key, v))} />) : null}
    </> : null}
    {active === "assistance" ? flags.assistance.map(([key, label]) => <Toggle key={key} label={label} value={p.assistance[key]} onChange={(v) => patch("assistance", { [key]: v })} />) : null}
    {active === "cards" ? <>
      <Toggle label="Ranger automatiquement les cartes" value={p.cards.autoSortHand} onChange={(v) => patch("cards", { autoSortHand: v })} />
      <Choice label="Mode de tri des cartes" value={p.cards.sortMode} options={[["suit-rank", "Par couleur puis valeur"], ["rank-suit", "Par valeur puis couleur"]]} disabled={!p.cards.autoSortHand} onChange={(v) => patch("cards", { sortMode: v as "suit-rank" | "rank-suit" })} />
      {p.cards.suitOrder.map((suit, i) => <View key={suit} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Text style={{ color: t.colors.text, flex: 1 }}>{SUIT_SYMBOLS[suit]} {SUIT_LABELS[suit]}</Text><TableButton label="↑" accessibilityLabel={`Monter ${SUIT_LABELS[suit]}`} disabled={i === 0} onPress={() => patch("cards", { suitOrder: moveSuit(p.cards.suitOrder, suit, -1) })} /><TableButton label="↓" accessibilityLabel={`Descendre ${SUIT_LABELS[suit]}`} disabled={i === 3} onPress={() => patch("cards", { suitOrder: moveSuit(p.cards.suitOrder, suit, 1) })} /></View>)}
      <Choice label="Taille des cartes" value={p.cards.cardSize} options={[["small", "Petite"], ["medium", "Normale"], ["large", "Grande"]]} onChange={(v) => patch("cards", { cardSize: v as "small" | "medium" | "large" })} />
      <Choice label="Style des cartes" value={p.cards.cardStyle} options={[["classic", "Classique"], ["modern", "Moderne"]]} onChange={(v) => patch("cards", { cardStyle: v as "classic" | "modern" })} />
    </> : null}
    {active === "visual" ? <>
      <Choice label="Thème" value={p.visual.theme} options={[["dark", "Sombre"], ["light", "Clair"]]} onChange={(v) => patch("visual", { theme: v as "light" | "dark" })} />
      <Choice label="Tapis de jeu" value={p.visual.tableTheme} options={[["classic-green", "Vert classique"], ["midnight-blue", "Bleu nuit"], ["burgundy", "Bordeaux"], ["dark-neutral", "Neutre sombre"]]} onChange={(v) => patch("visual", { tableTheme: v as PlayerPreferences["visual"]["tableTheme"] })} />
      {flags.visual.map(([key, label]) => <Toggle key={key} label={label} value={p.visual[key]} disabled={key !== "animations" && key !== "compactLayout" && !p.visual.animations} onChange={(v) => patch("visual", { [key]: v })} />)}
    </> : null}
    {active === "audio" ? <>
      {flags.audio.map(([key, label]) => <Toggle key={key} label={label} value={p.audio[key]} disabled={!["enabled", "musicEnabled"].includes(key) && !p.audio.enabled} onChange={(v) => patch("audio", { [key]: v })} />)}
      <Range label="Volume des effets" max={1} step={.01} value={p.audio.volume} disabled={!p.audio.enabled} onChange={(v) => patch("audio", { volume: v })} />
      <TableButton label="Tester le son" disabled={!p.audio.enabled || p.audio.volume === 0} onPress={onTestSound} />
      <Range label="Volume musique" max={1} step={.01} value={p.audio.musicVolume} disabled={!p.audio.musicEnabled} onChange={(v) => patch("audio", { musicVolume: v })} />
      <Text style={{ color: t.colors.text }}>{music.title}</Text><View style={{ flexDirection: "row", gap: 8 }}><TableButton label="Précédent" onPress={music.previous} /><TableButton label={music.playing ? "Pause" : "Écouter"} disabled={!p.audio.musicEnabled} onPress={music.toggle} /><TableButton label="Suivant" onPress={music.next} /></View>
    </> : null}
    {active === "accessibility" ? <><Toggle label="Réduire les animations" value={p.visual.reducedMotion} onChange={(v) => patch("visual", { reducedMotion: v })} /><Text style={{ color: t.colors.muted }}>Le réglage iOS reste toujours prioritaire.</Text><Toggle label="Contraste renforcé" value={p.visual.highContrast} onChange={(v) => patch("visual", { highContrast: v })} /><Choice label="Taille du texte" value={p.visual.textSize} options={[["normal", "Normale"], ["large", "Grande"]]} onChange={(v) => patch("visual", { textSize: v as "normal" | "large" })} /></> : null}
    <TableButton label={reset ? "Confirmer la réinitialisation" : "Réinitialiser mes paramètres"} onPress={() => { if (reset) { onChange(clonePlayerPreferences()); setReset(false); } else setReset(true); }} />{reset ? <TableButton label="Annuler" onPress={() => setReset(false)} /> : null}
  </PageFlow>;
}
