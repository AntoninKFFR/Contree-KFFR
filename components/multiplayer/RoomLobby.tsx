"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RulesetConfigurator } from "@/components/rules/RulesetConfigurator";
import { RulesetSummary } from "@/components/rules/RulesetSummary";
import { AccessibleDialog } from "@/components/ui/AccessibleDialog";
import { appPrimaryActionClass } from "@/components/ui/AppShell";
import type { CustomRulesetInput } from "@/engine/rulesets/custom";
import type { GameRulesetSnapshot } from "@/engine/rulesets/types";
import { lobbyRulesText } from "./lobbyRulesText";
import type { MultiplayerRoomView, RoomPlayerRow, RoomPlayerView } from "@/lib/roomTypes";

// Clipboard fallback is local UI only; restore the caller's focus even on failure.
export async function copyRoomCode(code: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch { /* A denied Clipboard API can still allow an explicit copy command. */ }
  const previous = document.activeElement;
  const field = document.createElement("textarea");
  field.value = code;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
  document.body.append(field);
  try {
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, code.length);
    return document.execCommand?.("copy") === true;
  } catch {
    return false;
  } finally {
    field.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
  }
}

export function canInviteFriendsFromRoom(room: MultiplayerRoomView | null): boolean {
  if (!room || room.room.status !== "lobby" || room.viewerSeatIndex === null) return false;
  const viewer = room.players.find((player) => player.seat_index === room.viewerSeatIndex);
  return viewer?.kind === "human" && room.players.some((player) => player.kind === "empty");
}

const seatPositions = ["Bas", "Droite", "Haut", "Gauche"] as const;
const teams = [[0, 2], [1, 3]] as const;

export function LobbyRulesDialog({
  isHost, isUpdatingRules, onClose, onRulesDraftChange, onSave, rulesDraft, ruleset,
}: {
  isHost: boolean;
  isUpdatingRules: boolean;
  onClose: () => void;
  onRulesDraftChange: (value: CustomRulesetInput) => void;
  onSave: () => void;
  rulesDraft: CustomRulesetInput;
  ruleset: GameRulesetSnapshot;
}) {
  return <AccessibleDialog
    description={isHost ? "Partagées par toute la table. Une modification redemande la confirmation des joueurs." : "Règles actuelles de cette table."}
    footer={isHost ? <button className={`${appPrimaryActionClass} w-full sm:w-auto`} disabled={isUpdatingRules} type="button" onClick={onSave}>{isUpdatingRules ? "Enregistrement…" : "Enregistrer les règles"}</button> : undefined}
    onClose={onClose}
    stableHeight={isHost}
    title="Règles de la table"
    width={isHost ? "wide" : "medium"}
  >
    {isHost ? <RulesetConfigurator value={rulesDraft} onChange={onRulesDraftChange} /> : <div className="overflow-y-auto p-4"><RulesetSummary ruleset={ruleset} compact showDifferences /></div>}
  </AccessibleDialog>;
}

export function LobbyHeader({ code, ruleset }: { code: string; ruleset: GameRulesetSnapshot }) {
  const [copyFeedback, setCopyFeedback] = useState("");
  const copying = useRef(false);

  async function handleCopy() {
    if (copying.current) return;
    copying.current = true;
    try { setCopyFeedback(await copyRoomCode(code) ? "Code copié" : "Copie indisponible"); }
    finally { copying.current = false; }
  }

  return <header className="coinche-lobby-header">
    <Link className="club-multi-link club-lobby-back" href="/multiplayer">← Multijoueur</Link>
    <div className="club-lobby-heading">
      <div><h1>Table privée</h1><p>{lobbyRulesText(ruleset)}</p></div>
      <div className="coinche-lobby-code-actions">
        <span className="club-lobby-code" aria-label="Code de table">{code}</span>
        <button className="club-multi-button club-multi-small" onClick={() => void handleCopy()} type="button">Copier le code</button>
        <span className="coinche-lobby-copy-status" role="status">{copyFeedback}</span>
      </div>
    </div>
  </header>;
}

export function LobbySidebar({
  canInviteFriends, canStartGame, canTransferHost, currentSeat, firstFreeSeat, isHost,
  isJoiningSeat, isStartingGame, isUpdatingReady, onInviteFriends, onJoinSeat, onOpenPreferences,
  onOpenRules, onReady, onRefresh, onStartGame, onTransferHost, players, profileUsername,
}: {
  canInviteFriends: boolean;
  canStartGame: boolean;
  canTransferHost: boolean;
  currentSeat: RoomPlayerView | null;
  firstFreeSeat: RoomPlayerRow["seat_index"] | null;
  isHost: boolean;
  isJoiningSeat: boolean;
  isStartingGame: boolean;
  isUpdatingReady: boolean;
  onInviteFriends: () => void;
  onJoinSeat: (seatIndex: RoomPlayerRow["seat_index"]) => void;
  onOpenPreferences: () => void;
  onOpenRules: () => void;
  onReady: () => void;
  onRefresh: () => void;
  onStartGame: () => void;
  onTransferHost: () => void;
  players: RoomPlayerView[];
  profileUsername: string | null;
}) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const startIsPrimary = isHost && canStartGame;
  const emptyPlaces = players.filter(player => player.kind === "empty").length;
  const readiness = !currentSeat
    ? firstFreeSeat === null ? "Table complète." : "Choisis une place libre."
    : !currentSeat.is_ready ? "Confirme que tu es prêt à jouer."
    : !canStartGame ? "En attente des autres joueurs."
    : isHost ? emptyPlaces ? "Les places libres seront confiées aux bots." : "Tous les joueurs sont prêts."
    : "En attente du lancement par l’hôte.";

  return <aside className="club-lobby-sidebar" aria-labelledby="lobby-teams">
    <h2 id="lobby-teams">Équipes</h2>
    <dl className="club-lobby-teams">
      {teams.map((seats, index) => <div key={seats[0]}>
        <dt>{seats.some(seat => seat === currentSeat?.seat_index) ? "Ton équipe" : `Équipe ${index + 1}`}</dt>
        <dd>{seats.map(seat => players.find(player => player.seat_index === seat)?.display_name ?? "Place libre").join(" / ")}</dd>
      </div>)}
    </dl>
    <div className="coinche-lobby-actions">
      {currentSeat ? <button className={`club-multi-button${startIsPrimary ? "" : " club-multi-primary"}`} disabled={isUpdatingReady} onClick={onReady} type="button">
        {currentSeat.is_ready ? "Pas prêt" : "Prêt"}
      </button> : <button className="club-multi-button club-multi-primary"
        disabled={!profileUsername || firstFreeSeat === null || isJoiningSeat}
        onClick={() => { if (firstFreeSeat !== null) onJoinSeat(firstFreeSeat); }} type="button">S&apos;asseoir</button>}
      {canInviteFriends ? <button className="club-multi-button" onClick={onInviteFriends} type="button">Inviter des amis</button> : null}
      {isHost ? <button className={`club-multi-button${startIsPrimary ? " club-multi-primary" : ""}`} disabled={!canStartGame || isStartingGame} onClick={onStartGame} type="button">Lancer la partie</button> : null}
    </div>
    <p className="club-lobby-readiness" aria-live="polite">{readiness}</p>
    <div className="club-lobby-secondary">
      <button className="club-multi-link" onClick={event => { event.currentTarget.focus({ preventScroll: true }); onOpenRules(); }} type="button">Règles</button>
      <button className="club-multi-link" onClick={event => { event.currentTarget.focus({ preventScroll: true }); onOpenPreferences(); }} type="button">Préférences</button>
      <button aria-expanded={isMoreOpen} aria-haspopup="dialog" aria-label="Plus d’actions pour la table" className="club-multi-link"
        onClick={event => { event.currentTarget.focus({ preventScroll: true }); setIsMoreOpen(true); }} type="button">Plus <span aria-hidden="true">···</span></button>
    </div>
    {isMoreOpen ? createPortal(<AccessibleDialog backdropClassName="coinche-lobby-menu-backdrop" minimalHeader onClose={() => setIsMoreOpen(false)} title="Actions de la table" width="medium">
      <div className="coinche-lobby-secondary-menu">
        <button className="club-multi-button" onClick={() => { setIsMoreOpen(false); onRefresh(); }} type="button">Rafraîchir</button>
        {isHost ? <button className="club-multi-button" disabled={!canTransferHost} onClick={() => { setIsMoreOpen(false); onTransferHost(); }} type="button">Transférer l&apos;hôte</button> : null}
      </div>
    </AccessibleDialog>, document.body) : null}
  </aside>;
}

export function LobbyTable({ canJoinSeat, currentSeatIndex, onJoinSeat, players }: {
  canJoinSeat: boolean;
  currentSeatIndex: RoomPlayerRow["seat_index"] | null;
  onJoinSeat: (seatIndex: RoomPlayerRow["seat_index"]) => void;
  players: RoomPlayerView[];
}) {
  return <section aria-label="Places autour de la table" className="coinche-lobby-table coinche-lobby-felt">
    {players.map(player => <div className="coinche-lobby-seat-slot" data-seat-index={player.seat_index} key={player.seat_index}>
      <SeatCard canJoin={canJoinSeat && player.kind === "empty"} isCurrentUser={player.seat_index === currentSeatIndex}
        onJoin={() => onJoinSeat(player.seat_index)} player={player} />
    </div>)}
  </section>;
}

export function WaitingArea({ currentSeat, isLeavingSeat, onLeaveSeat, players, profileUsername }: {
  currentSeat: RoomPlayerView | null;
  isLeavingSeat: boolean;
  onLeaveSeat: () => void;
  players: RoomPlayerView[];
  profileUsername: string | null;
}) {
  const occupied = players.filter(player => player.kind !== "empty").length;
  const ready = players.filter(player => player.kind === "human" && player.is_ready).length;
  return <footer className="coinche-lobby-waiting">
    <span>{occupied}/4 joueurs · {ready} prêt{ready > 1 ? "s" : ""}</span>
    {currentSeat ? <button className="club-multi-link" disabled={isLeavingSeat} onClick={onLeaveSeat} type="button">Quitter la place</button>
      : !profileUsername ? <Link className="club-multi-link" href="/profile">Choisir un pseudo</Link> : null}
  </footer>;
}

function SeatCard({ canJoin, isCurrentUser, onJoin, player }: {
  canJoin: boolean;
  isCurrentUser: boolean;
  onJoin: () => void;
  player: RoomPlayerView;
}) {
  const isEmpty = player.kind === "empty";
  const position = seatPositions[player.seat_index];
  const rank = player.kind === "human" ? (player.is_ranked ? player.rank : "Placement") : null;
  const status = player.kind === "bot" ? "Bot"
    : [player.is_host && "Hôte", player.bot_takeover ? "Bot temporaire" : !player.is_connected && "Hors ligne", player.is_ready ? "Prêt" : "Pas prêt"]
      .filter(Boolean).join(" · ");

  return <button className="coinche-lobby-seat" data-empty={isEmpty || undefined} data-ready={!isEmpty && player.is_ready || undefined}
    disabled={!canJoin} onClick={onJoin} title={isEmpty ? `Place ${position} libre` : `${player.display_name}${isCurrentUser ? " (Toi)" : ""}`} type="button">
    <span className="coinche-lobby-seat-position">Place {position}</span>
    <span className="club-lobby-seat-name">
      <strong>{isEmpty ? "Place libre" : player.display_name}</strong>{isCurrentUser ? <small> (Toi)</small> : null}
    </span>
    {rank ? <span className="sr-only">{rank}</span> : null}
    <span className="coinche-lobby-seat-presence"><span>{isEmpty ? canJoin ? "S’asseoir" : "En attente" : status}</span></span>
  </button>;
}
