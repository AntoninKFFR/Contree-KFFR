import { tokens as t } from "@/theme/tokens";
import { TableBackdrop } from "@/components/table-art";
import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SoloText as Text } from "../solo/appearance";
import { TableButton } from "../solo/table-controls";
import type { MultiplayerRoomView, RoomIntent } from "./contract";
import type { SeatReservation } from "./controller";

// Shared lobby positions match web RoomLobby. Viewer-relative rotation belongs
// to the game table; rotating here moves the chosen place under the player.
const lobbySeats = { bottom: 0, right: 1, top: 2, left: 3 } as const;

export function NativeLobby({ room, busy, seatBusy, reservation, send, onRules, onInvite, largeText, onMore }: { largeText?: boolean; onMore: () => void; room: MultiplayerRoomView; busy: boolean; seatBusy: boolean; reservation: SeatReservation | null; send: (i: RoomIntent) => Promise<boolean>; onRules: () => void; onInvite: () => void }) {
  const requestLock = useRef(false);
  const me = room.players.find((p) => p.seat_index === room.viewerSeatIndex);
  const ready = room.players.every((p) => p.kind !== "human" || p.is_ready);
  return <View testID="multiplayer-lobby" style={{ flex: 1, gap: 6 }}>
    <View style={{ flex: 1, minHeight: 148, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, overflow: "hidden", backgroundColor: "#244636" }}>
      <TableBackdrop />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingHorizontal: 132 }]}>
        <Text style={{ color: "#EDE9DF", textAlign: "center", fontSize: 10 }}>{room.room.target_score} points</Text>
      </View>
      {Object.entries(lobbySeats).map(([position, seat]) => {
        const p = room.players.find((p) => p.seat_index === seat)!;
        const mine = seat === room.viewerSeatIndex, free = p.kind === "empty", reserving = reservation?.seat === seat && reservation.phase === "sending", syncing = reservation?.seat === seat && reservation.phase === "synchronizing";
        const offset = position === "top" ? { top: 4, left: "50%" as const, marginLeft: -64 } : position === "bottom" ? { bottom: 4, left: "50%" as const, marginLeft: -64 } : position === "left" ? { top: "50%" as const, left: 4, marginTop: -29 } : { top: "50%" as const, right: 4, marginTop: -29 };
        return <Pressable key={seat} testID={`lobby-seat-${seat}`} accessibilityRole="button" disabled={!free || seatBusy}
          accessibilityState={{ disabled: !free || seatBusy, selected: mine || reserving, busy: reserving || syncing }}
          aria-selected={mine || reserving} aria-busy={reserving || syncing}
          accessibilityHint={free && me ? "Réserve cette place et libère ta place actuelle." : undefined}
          hitSlop={4} pressRetentionOffset={16}
          accessibilityLabel={`Place ${seat + 1} : ${free ? "libre, s'asseoir" : p.display_name}${mine ? ", moi" : ""}${p.is_host ? ", hôte" : ""}`}
          onPress={() => { if (requestLock.current) return; requestLock.current = true; void send({ type: "join-seat", seatIndex: seat }).finally(() => { requestLock.current = false; }); }}
          style={({ pressed }) => [{ position: "absolute", zIndex: 1, width: 128, minHeight: 64, borderRadius: t.radius.md, borderWidth: mine || reserving ? 2 : 1, borderColor: mine || reserving || pressed ? t.colors.accent : t.colors.border, backgroundColor: reserving || pressed ? t.colors.raised : t.colors.surface, padding: 6, alignItems: "center", justifyContent: "center" }, offset]}>
          <View pointerEvents="none" style={{ alignItems: "center", width: "100%" }}>
          <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: "800", fontSize: 12 }}>{free ? "+ Place libre" : p.display_name}{mine ? " · Moi" : ""}</Text>
          <Text numberOfLines={1} style={{ color: p.is_ready ? t.colors.success : t.colors.muted, fontSize: 10 }}>{syncing ? "Actualisation…" : reserving ? "Réservation…" : free ? me ? "Changer de place" : "S’asseoir" : `${p.kind === "bot" ? "Bot" : p.is_connected ? "En ligne" : "Absent"} · ${p.is_ready ? "Prêt" : "Pas prêt"}`}</Text>
          {p.is_host ? <Text style={{ color: t.colors.accent, fontSize: 10 }}>Hôte</Text> : null}
          </View>
        </Pressable>;
      })}
    </View>
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      {me ? <TableButton label={me.is_ready ? "Pas prêt" : "Prêt"} primary disabled={busy} onPress={() => send({ type: "set-ready", ready: !me.is_ready })} /> : null}
      {me && !largeText ? <TableButton label="Quitter la place" disabled={busy} onPress={() => send({ type: "leave-seat" })} /> : null}
      {!largeText ? <TableButton label="Règles" onPress={onRules} /> : null}
      {me && !largeText && room.players.some((p) => p.kind === "empty") ? <TableButton label="Inviter" onPress={onInvite} /> : null}
      {room.isHost ? <TableButton label="Lancer la partie" primary disabled={busy || !ready || !me} onPress={() => send({ type: "start-game" })} /> : null}
      {largeText ? <TableButton label="Options" onPress={onMore} /> : null}
      {room.canClaimHost ? <TableButton label="Devenir hôte" disabled={busy} onPress={() => send({ type: "claim-host" })} /> : null}
    </View>
    <Text style={{ color: t.colors.muted, fontSize: 10 }}>{room.isHost ? "Les places libres seront confiées aux bots officiels au démarrage." : "La partie démarre lorsque les humains sont prêts et que l’hôte la lance."}</Text>
  </View>;
}
