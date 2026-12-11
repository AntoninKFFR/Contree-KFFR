"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibleDialog } from "@/components/ui/AccessibleDialog";
import { SUIT_LABELS, SUIT_SYMBOLS } from "@/engine/cards";
import { playPreferenceSound } from "@/lib/preferences/audio";
import { moveSuit } from "@/lib/preferences/handSorting";
import { withCustomTiming, type PlayerPreferences, type PresetGameSpeed } from "@/lib/preferences/playerPreferences";
import {
  NEW_MULTIPLAYER_TABLE_PREFERENCES,
  normalizeMultiplayerTablePreferences,
  withMultiplayerTableSpeed,
  withMultiplayerTableTrickDisplay,
  type MultiplayerTablePreferences,
} from "@/lib/multiplayerTablePreferences";
import { usePlayerPreferences } from "./PlayerPreferencesProvider";

const SECTIONS = [
  { id: "game", label: "Jeu", keywords: "vitesse délai temps bot enchère pli ramassage confirmation coinche surcoinche capot générale rythme avancés" },
  { id: "help", label: "Aides", keywords: "carte jouable interdite score contrat dernier pli tour" },
  { id: "cards", label: "Cartes", keywords: "carte tri couleur atout taille style classique moderne" },
  { id: "display", label: "Affichage", keywords: "interface compacte tapis thème animation distribution enchère pli" },
  { id: "sound", label: "Son", keywords: "son audio musique volume tester carte enchère interface" },
  { id: "accessibility", label: "Accessibilité", keywords: "accessibilité mouvement contraste texte taille" },
] as const;
type SectionId = typeof SECTIONS[number]["id"];

function normalizeSearch(text: string): string {
  return text.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function RowText({ label, description }: { label: string; description?: string }) {
  return <span className="club-preferences-copy">
    <strong>{label}</strong>
    {description ? <span>{description}</span> : null}
  </span>;
}

function Toggle({ checked, description, disabled = false, disabledReason, label, onChange }: { checked: boolean; description: string; disabled?: boolean; disabledReason?: string; label: string; onChange: (checked: boolean) => void }) {
  return <label className="club-preferences-row club-preferences-toggle">
    <RowText description={disabled && disabledReason ? disabledReason : description} label={label} />
    <span className="club-rules-switch">
      <input aria-label={label} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      <span aria-hidden="true" />
    </span>
  </label>;
}

function Field({ children, description, label }: { children: ReactNode; description?: string; label: string }) {
  return <label className="club-preferences-row">
    <RowText description={description} label={label} />
    <span className="club-preferences-control">{children}</span>
  </label>;
}

function Group({ children, title }: { children: ReactNode; title: string }) {
  return <section aria-label={title} className="club-preferences-section">
    <h3>{title}</h3>
    {children}
  </section>;
}

function Advanced({ children }: { children: ReactNode }) {
  return <details className="club-preferences-advanced">
    <summary>Réglages avancés</summary>
    {children}
  </details>;
}

export function formatPreferenceDuration(value: number): string {
  return value < 1_000 ? `${value} ms` : `${(value / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
}

function TimingField({ label, max, step, value, onChange }: { label: string; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return <Field label={label}>
    <input aria-label={label} max={max} min={0} onChange={(event) => onChange(Number(event.target.value))} step={step} type="range" value={value} />
    <output>{formatPreferenceDuration(value)}</output>
  </Field>;
}

export type PlayerSettingsContext =
  | { mode: "solo" }
  | {
      mode: "multiplayer";
      isHost: boolean;
      tablePreferences?: MultiplayerTablePreferences;
      isSavingTablePreferences?: boolean;
      onTablePreferencesChange?: (settings: MultiplayerTablePreferences) => void;
    };

const SOLO_SETTINGS_CONTEXT: PlayerSettingsContext = { mode: "solo" };

export function PlayerSettingsPanel({ context = SOLO_SETTINGS_CONTEXT }: { context?: PlayerSettingsContext }) {
  const { preferences, reset, setGameSpeed, setPreferences } = usePlayerPreferences();
  const [active, setActive] = useState<SectionId>("game");
  const [query, setQuery] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const resetAction = useRef<HTMLButtonElement>(null);
  const resetRequested = useRef(false);
  useEffect(() => {
    if (resetRequested.current) resetAction.current?.focus();
  }, [confirmReset]);
  const showResetConfirmation = (open: boolean) => {
    resetRequested.current = true;
    setConfirmReset(open);
  };
  const update = <K extends keyof PlayerPreferences>(section: K, patch: Partial<PlayerPreferences[K]>, sound = true) => {
    if (sound) playPreferenceSound("ui", preferences);
    setPreferences((current) => ({ ...current, [section]: { ...(current[section] as object), ...patch } } as PlayerPreferences));
  };
  const terms = normalizeSearch(query.trim()).split(/\s+/);
  const visibleSections = SECTIONS.filter((section) => {
    const text = normalizeSearch(section.label + " " + section.keywords);
    return terms.every((term) => text.includes(term));
  });
  const selected = visibleSections.some((section) => section.id === active) ? active : visibleSections[0]?.id;
  const timing = (key: "botDelayMs" | "trickDisplayMs" | "biddingDelayMs", value: number) => setPreferences((current) => withCustomTiming(current, key, value));
  const speedLabels: Record<PresetGameSpeed | "custom", string> = { slow: "Lente", normal: "Normale", fast: "Rapide", instant: "Instantanée", custom: "Personnalisée" };

  return <div className="club-preferences-panel">
    <div className="club-preferences-sidebar">
      <div className="club-preferences-search">
        <input aria-label="Rechercher une préférence" onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher…" type="search" value={query} />
      </div>
      <nav aria-label="Sections des préférences" className="club-preferences-nav">
        {visibleSections.map((section) => <button
          aria-current={selected === section.id ? "page" : undefined}
          key={section.id}
          onClick={() => setActive(section.id)}
          type="button"
        >{section.label}</button>)}
      </nav>
      <div className="club-preferences-reset">
        {confirmReset ? <>
          <p>Rétablir tes préférences personnelles par défaut ?</p>
          <div className="club-preferences-actions">
            <button onClick={() => showResetConfirmation(false)} type="button">Annuler</button>
            <button onClick={() => { reset(); showResetConfirmation(false); }} ref={resetAction} type="button">Confirmer</button>
          </div>
        </> : <button onClick={() => showResetConfirmation(true)} ref={resetAction} type="button">Réinitialiser mes préférences</button>}
      </div>
    </div>
    <div className="club-preferences-content" key={selected ?? "empty"}>
      {!selected ? <p role="status">Aucune préférence ne correspond à « {query} ».</p> : null}
      {selected === "game" ? <GameSettings context={context} preferences={preferences} setGameSpeed={setGameSpeed} timing={timing} update={update} speedLabels={speedLabels} /> : null}
      {selected === "help" ? <HelpSettings preferences={preferences} update={update} /> : null}
      {selected === "cards" ? <CardSettings preferences={preferences} update={update} /> : null}
      {selected === "display" ? <DisplaySettings preferences={preferences} update={update} /> : null}
      {selected === "sound" ? <SoundSettings preferences={preferences} update={update} /> : null}
      {selected === "accessibility" ? <AccessibilitySettings preferences={preferences} update={update} /> : null}
    </div>
  </div>;
}

type Update = <K extends keyof PlayerPreferences>(section: K, patch: Partial<PlayerPreferences[K]>, sound?: boolean) => void;
function GameSettings({ context, preferences, setGameSpeed, speedLabels, timing, update }: { context: PlayerSettingsContext; preferences: PlayerPreferences; setGameSpeed: (speed: PresetGameSpeed) => void; speedLabels: Record<PresetGameSpeed | "custom", string>; timing: (key: "botDelayMs" | "trickDisplayMs" | "biddingDelayMs", value: number) => void; update: Update }) {
  return <Group title="Jeu">
    {context.mode === "solo" ? <>
      <Field description="Règle le rythme de présentation en Solo." label="Vitesse de jeu">
        <select aria-label="Vitesse de jeu" onChange={(event) => {
          if (event.target.value !== "custom") setGameSpeed(event.target.value as PresetGameSpeed);
        }} value={preferences.gameplay.gameSpeed}>
          {Object.entries(speedLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <Toggle checked={preferences.gameplay.autoCollectTricks} description={preferences.gameplay.autoCollectTricks
        ? "Ramassage après " + formatPreferenceDuration(preferences.gameplay.trickDisplayMs) + "."
        : "Le bouton de ramassage indique qui a gagné."} label="Ramasser les plis automatiquement" onChange={(v) => update("gameplay", { autoCollectTricks: v })} />
    </> : <TablePacingSettings context={context} speedLabels={speedLabels} />}
    <Toggle checked={preferences.gameplay.confirmCoinche} description="Demander avant de contrer." label="Confirmer la Coinche" onChange={(v) => update("gameplay", { confirmCoinche: v })} />
    <Toggle checked={preferences.gameplay.confirmSurcoinche} description="Demander avant de surcontrer." label="Confirmer la Surcoinche" onChange={(v) => update("gameplay", { confirmSurcoinche: v })} />
    <Toggle checked={preferences.gameplay.confirmCapot} description="Demander avant d’annoncer un Capot." label="Confirmer le Capot" onChange={(v) => update("gameplay", { confirmCapot: v })} />
    <Toggle checked={preferences.gameplay.confirmGenerale} description="Demander avant d’annoncer une Générale." label="Confirmer la Générale" onChange={(v) => update("gameplay", { confirmGenerale: v })} />
    {context.mode === "solo" ? <Advanced>
      <TimingField label="Temps de réflexion visuel des bots" max={2000} onChange={(v) => timing("botDelayMs", v)} step={50} value={preferences.gameplay.botDelayMs} />
      <TimingField label="Durée d'affichage d'un pli" max={3000} onChange={(v) => timing("trickDisplayMs", v)} step={50} value={preferences.gameplay.trickDisplayMs} />
      <TimingField label="Délai entre enchères" max={1500} onChange={(v) => timing("biddingDelayMs", v)} step={50} value={preferences.gameplay.biddingDelayMs} />
    </Advanced> : null}
  </Group>;
}

function TablePacingSettings({ context, speedLabels }: { context: Extract<PlayerSettingsContext, { mode: "multiplayer" }>; speedLabels: Record<PresetGameSpeed | "custom", string> }) {
  const settings = normalizeMultiplayerTablePreferences(context.tablePreferences ?? NEW_MULTIPLAYER_TABLE_PREFERENCES);
  const { gameSpeed, autoCollectTricks, trickDisplayMs } = settings;
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft({ gameSpeed, autoCollectTricks, trickDisplayMs }), [gameSpeed, autoCollectTricks, trickDisplayMs]);

  if (!context.isHost || !context.onTablePreferencesChange) {
    return <div className="club-preferences-row">
      <RowText description={context.tablePreferences ? "Choisi par l’hôte pour tous les joueurs." : "Rythme initial des nouvelles tables."} label="Rythme de la table" />
      <strong>{speedLabels[settings.gameSpeed]}</strong>
    </div>;
  }

  const changed = draft.gameSpeed !== settings.gameSpeed
    || draft.autoCollectTricks !== settings.autoCollectTricks
    || draft.trickDisplayMs !== settings.trickDisplayMs;
  return <div className="club-preferences-shared">
    <Field description={changed ? "Rythme appliqué : " + speedLabels[gameSpeed] + "." : "Partagé avec tous les joueurs."} label="Rythme de la table">
      <select aria-label="Vitesse de jeu de la table" onChange={(event) => {
        const speed = event.target.value as PresetGameSpeed | "custom";
        if (speed !== "custom") setDraft((current) => withMultiplayerTableSpeed(current, speed));
      }} value={draft.gameSpeed}>
        {Object.entries(speedLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </Field>
    <Toggle checked={draft.autoCollectTricks} description={draft.autoCollectTricks
      ? "Ramassage après " + formatPreferenceDuration(draft.trickDisplayMs) + "."
      : "Chaque joueur voit le bouton de ramassage."} label="Ramassage automatique des plis" onChange={(autoCollectTricks) => setDraft((current) => ({ ...current, autoCollectTricks }))} />
    <Advanced>
      <TimingField label="Durée d'affichage d'un pli" max={3000} onChange={(value) => setDraft((current) => withMultiplayerTableTrickDisplay(current, value))} step={50} value={draft.trickDisplayMs} />
    </Advanced>
    <div className="club-preferences-actions">
      <button className="club-multi-button club-multi-primary" disabled={!changed || context.isSavingTablePreferences} onClick={() => context.onTablePreferencesChange?.(draft)} type="button">
        {context.isSavingTablePreferences ? "Application…" : "Appliquer à la table"}
      </button>
    </div>
  </div>;
}

function HelpSettings({ preferences, update }: { preferences: PlayerPreferences; update: Update }) {
  const rows: [keyof PlayerPreferences["assistance"], string, string][] = [["highlightLegalCards","Mettre en évidence les cartes jouables","Souligne les cartes que tu peux jouer."],["dimIllegalCards","Atténuer les cartes interdites","Réduit leur présence sans masquer leur couleur."],["disableIllegalCardClicks","Bloquer les cartes non jouables","Si désactivé, un clic affiche brièvement la règle applicable."],["showLivePoints","Afficher les points pendant la donne","Uniquement les points déjà publics."],["showContractProgress","Afficher la progression du contrat","Objectif et points manquants, sans prédiction."],["showLastTrick","Afficher le dernier pli","Cartes, ordre, gagnant et points publics."],["showTurnIndicator","Mettre en évidence le joueur actif","Renforce son contour et son statut."]];
  return <Group title="Aides">
    {rows.map(([key, label, description]) => <Toggle checked={preferences.assistance[key]} description={description} key={key} label={label} onChange={(value) => update("assistance", { [key]: value })} />)}
  </Group>;
}

function CardSettings({ preferences, update }: { preferences: PlayerPreferences; update: Update }) {
  return <Group title="Cartes">
    <Toggle checked={preferences.cards.autoSortHand} description="Range les cartes dans ta main." label="Ranger automatiquement les cartes" onChange={(v) => update("cards", { autoSortHand: v })} />
    <Field label="Mode de tri">
      <select aria-label="Mode de tri des cartes" disabled={!preferences.cards.autoSortHand} onChange={(event) => update("cards", { sortMode: event.target.value as PlayerPreferences["cards"]["sortMode"] })} value={preferences.cards.sortMode}>
        <option value="suit-rank">Par couleur puis valeur</option>
        <option value="rank-suit">Par valeur puis couleur</option>
      </select>
    </Field>
    <Field label="Taille des cartes">
      <select aria-label="Taille des cartes" onChange={(event) => update("cards", { cardSize: event.target.value as PlayerPreferences["cards"]["cardSize"] })} value={preferences.cards.cardSize}>
        <option value="small">Petite</option>
        <option value="medium">Normale</option>
        <option value="large">Grande</option>
      </select>
    </Field>
    <Field label="Style des cartes">
      <select aria-label="Style des cartes" onChange={(event) => update("cards", { cardStyle: event.target.value as PlayerPreferences["cards"]["cardStyle"] })} value={preferences.cards.cardStyle}>
        <option value="classic">Classique</option>
        <option value="modern">Moderne</option>
      </select>
    </Field>
    <fieldset className="club-preferences-suits">
      <legend>Ordre des couleurs</legend>
      <p aria-live="polite">{preferences.cards.suitOrder.map((suit) => SUIT_SYMBOLS[suit]).join(" → ")}</p>
      {preferences.cards.suitOrder.map((suit, index, order) => <div className="club-preferences-row" key={suit}>
        <span>{SUIT_SYMBOLS[suit]} {SUIT_LABELS[suit]}</span>
        <div className="club-preferences-actions">
          <button aria-label={"Monter " + SUIT_LABELS[suit]} disabled={index === 0} onClick={() => update("cards", { suitOrder: moveSuit(order, suit, -1) })} type="button">↑</button>
          <button aria-label={"Descendre " + SUIT_LABELS[suit]} disabled={index === order.length - 1} onClick={() => update("cards", { suitOrder: moveSuit(order, suit, 1) })} type="button">↓</button>
        </div>
      </div>)}
    </fieldset>
  </Group>;
}

function DisplaySettings({ preferences, update }: { preferences: PlayerPreferences; update: Update }) {
  const animations: [keyof PlayerPreferences["visual"], string][] = [["dealAnimation","Distribution des cartes"],["cardPlayAnimation","Cartes jouées"],["trickAnimation","Ramassage du pli"],["biddingAnimation","Enchères"]];
  return <Group title="Affichage">
    <Field label="Tapis de jeu">
      <select aria-label="Tapis de jeu" onChange={(event) => update("visual", { tableTheme: event.target.value as PlayerPreferences["visual"]["tableTheme"] })} value={preferences.visual.tableTheme}>
        <option value="classic-green">Vert classique</option>
        <option value="midnight-blue">Bleu nuit</option>
        <option value="burgundy">Bordeaux</option>
        <option value="dark-neutral">Neutre sombre</option>
      </select>
    </Field>
    <Toggle checked={preferences.visual.compactLayout} description="Réduit les espaces et les informations secondaires." label="Interface compacte" onChange={(v) => update("visual", { compactLayout: v })} />
    <Toggle checked={preferences.visual.animations} description="Active les animations de jeu." label="Animations" onChange={(v) => update("visual", { animations: v })} />
    {animations.map(([key, label]) => <Toggle
      checked={preferences.visual[key] as boolean}
      description="Anime cette action."
      disabled={!preferences.visual.animations}
      disabledReason="Active d’abord les animations."
      key={key}
      label={label}
      onChange={(v) => update("visual", { [key]: v })}
    />)}
  </Group>;
}

function SoundSettings({ preferences, update }: { preferences: PlayerPreferences; update: Update }) {
  const sounds: [keyof PlayerPreferences["audio"], string, string][] = [["cardSounds","Sons des cartes","Jouer une carte et ramasser un pli."],["biddingSounds","Sons des enchères","Enchères, Coinche, Surcoinche, Capot et Générale."],["uiSounds","Sons de l'interface","Boutons et confirmations."]];
  return <Group title="Son">
    <Toggle checked={preferences.audio.musicEnabled} description="Playlist de fond sur toutes les pages." label="Musique" onChange={(v) => update("audio", { musicEnabled: v }, false)} />
    <Field label="Volume musique">
      <input aria-label="Volume musique" disabled={!preferences.audio.musicEnabled} max={100} min={0} onChange={(event) => update("audio", { musicVolume: Number(event.target.value) / 100 }, false)} type="range" value={Math.round(preferences.audio.musicVolume * 100)} />
      <output>{Math.round(preferences.audio.musicVolume * 100)} %</output>
    </Field>
    <Toggle checked={preferences.audio.enabled} description="Sons de jeu et d’interface sur cet appareil." label="Effets sonores" onChange={(v) => update("audio", { enabled: v }, false)} />
    <Field label="Volume des effets">
      <input aria-label="Volume des effets" disabled={!preferences.audio.enabled} max={100} min={0} onChange={(event) => update("audio", { volume: Number(event.target.value) / 100 }, false)} type="range" value={Math.round(preferences.audio.volume * 100)} />
      <output>{Math.round(preferences.audio.volume * 100)} %</output>
    </Field>
    {sounds.map(([key,label,description]) => <Toggle checked={preferences.audio[key] as boolean} description={description} disabled={!preferences.audio.enabled} disabledReason="Active d'abord les sons." key={key} label={label} onChange={(v) => update("audio", { [key]: v })} />)}
    <div className="club-preferences-actions"><button className="club-multi-button" disabled={!preferences.audio.enabled || preferences.audio.volume === 0} onClick={() => playPreferenceSound("ui", preferences)} type="button">Tester le son</button></div>
  </Group>;
}

function AccessibilitySettings({ preferences, update }: { preferences: PlayerPreferences; update: Update }) {
  return <Group title="Accessibilité">
    <Toggle checked={preferences.visual.reducedMotion} description="Respecte aussi le réglage de ton appareil." label="Réduire les animations" onChange={(v) => update("visual", { reducedMotion: v })} />
    <Toggle checked={preferences.visual.highContrast} description="Renforce les contours, les contrôles et le focus." label="Contraste renforcé" onChange={(v) => update("visual", { highContrast: v })} />
    <Field label="Taille du texte">
      <select aria-label="Taille du texte" onChange={(event) => update("visual", { textSize: event.target.value as "normal" | "large" })} value={preferences.visual.textSize}>
        <option value="normal">Normale</option>
        <option value="large">Grande</option>
      </select>
    </Field>
  </Group>;
}

export function PlayerSettingsDialog({ context = SOLO_SETTINGS_CONTEXT, onClose }: { context?: PlayerSettingsContext; onClose: () => void }) {
  return <AccessibleDialog backdropClassName="club-preferences-backdrop" closeLabel="Fermer les préférences" minimalHeader onClose={onClose} stableHeight title="Préférences">
    <PlayerSettingsPanel context={context} />
  </AccessibleDialog>;
}
