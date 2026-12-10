import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FinishedRoomCard } from "@/components/multiplayer/FinishedRoomCard";
import { canInviteFriendsFromRoom, LobbyHeader, LobbyRulesDialog, LobbySidebar, LobbyTable, WaitingArea } from "@/components/multiplayer/RoomLobby";
import { CONTREE_KFFR_RULESET } from "@/engine/rulesets/presets";
import { rulesetToCustomInput } from "@/engine/rulesets/custom";
import type { MultiplayerRoomView, RoomPlayerView } from "@/lib/roomTypes";

vi.mock("server-only", () => ({}));
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const players: RoomPlayerView[] = [0, 1, 2, 3].map((seat) => ({
  seat_index: seat as 0 | 1 | 2 | 3,
  kind: seat === 0 ? "human" : "empty",
  display_name: seat === 0 ? "Koyora" : null,
  is_ready: false, is_connected: seat === 0, bot_takeover: false, is_host: seat === 0,
  is_ranked: false, rating: null, rank: null,
}));

function sidebar(isHost: boolean) {
  return renderToStaticMarkup(React.createElement(LobbySidebar, {
    canInviteFriends: true, canStartGame: true, canTransferHost: true, currentSeat: players[0],
    isHost, isJoiningSeat: false, isStartingGame: false, isUpdatingReady: false, players, profileUsername: "Koyora", firstFreeSeat: 1,
    onJoinSeat: () => undefined,
    onInviteFriends: () => undefined, onOpenPreferences: () => undefined, onOpenRules: () => undefined,
    onReady: () => undefined, onRefresh: () => undefined,
    onStartGame: () => undefined, onTransferHost: () => undefined,
  }));
}

describe("compact multiplayer lobby and finish", () => {
  for (const count of [1, 2, 3, 4]) it(`preserves ${count} humans, long accessible names and textual seat states`, () => {
    const longName = "Joueur".repeat(6) + "Long";
    const seats = players.map((player, index): RoomPlayerView => index < count ? { ...player, kind: "human", display_name: longName,
      is_ready: index % 2 === 0, is_connected: index !== 1, bot_takeover: index === 2 } : player);
    const markup = renderToStaticMarkup(React.createElement(LobbyTable, { canJoinSeat: true, currentSeatIndex: 0, onJoinSeat: () => undefined, players: seats }));
    expect(markup).toContain(`title="${longName} (Toi)"`); expect(markup).toContain("Prêt"); expect(markup).toContain("Hôte");
    if (count > 1) expect(markup).toContain("Hors ligne · Pas prêt");
    if (count > 2) expect(markup).toContain("Bot temporaire · Prêt");
    expect((markup.match(/title="Place .*? libre"/g) ?? []).length).toBe(4 - count);
  });
  it("retains rank information without a decorative emblem", () => {
    const seats: RoomPlayerView[] = [
      { ...players[0], is_ranked: true, rating: 1450, rank: "Sait jouer II" },
      { ...players[1], kind: "human", display_name: "Placement", is_connected: true },
      { ...players[2], kind: "bot", display_name: "Bot", is_connected: true },
      players[3],
    ];
    const html = renderToStaticMarkup(React.createElement(LobbyTable, {
      canJoinSeat: false, currentSeatIndex: 0, onJoinSeat: () => undefined, players: seats,
    }));
    expect(html).not.toContain('data-rank-family="sait-jouer"');
    expect(html).toContain('class="sr-only">Sait jouer II');
    expect(html).toContain("Placement");
    expect(html).not.toContain("advanced_rules_v4");
  });
  it("puts the code and rules summary in the heading, and the controls beside the teams", () => {
    const heading = renderToStaticMarkup(React.createElement(LobbyHeader, { code: "BTFTHZ", ruleset: CONTREE_KFFR_RULESET }));
    const host = sidebar(true);
    expect(heading).toContain("Table privée");
    expect(heading).toContain("BTFTHZ");
    expect(heading).toContain("Contrée classique");
    expect(heading).not.toContain("Lancer la partie");
    expect(host.indexOf("Règles")).toBeLessThan(host.indexOf("Préférences"));
    expect(host).toContain("Lancer la partie");
    expect(host).toContain("Inviter des amis");
    expect(host).not.toContain("Règles de la table");
    const guest = sidebar(false);
    expect(guest).toContain(">Règles</button>");
    expect(guest).not.toContain("Transférer l");
  });

  it("offers invitations only to a seated human in a lobby with a free seat", () => {
    const room = { room: { status: "lobby" }, viewerSeatIndex: 0, players } as MultiplayerRoomView;
    expect(canInviteFriendsFromRoom(room)).toBe(true);
    expect(canInviteFriendsFromRoom({ ...room, viewerSeatIndex: null })).toBe(false);
    expect(canInviteFriendsFromRoom({ ...room, room: { ...room.room, status: "playing" } })).toBe(false);
    expect(canInviteFriendsFromRoom({ ...room, players: players.map((player) => ({ ...player, kind: "human" })) })).toBe(false);
  });

  it("lets the felt fill the available lobby space and keeps all four seats", () => {
    const markup = renderToStaticMarkup(React.createElement(LobbyTable, {
      canJoinSeat: true, currentSeatIndex: 0, onJoinSeat: () => undefined, players,
    }));
    expect(markup).toContain('class="coinche-lobby-table coinche-lobby-felt"');
    expect(markup.match(/data-empty="true"/g)).toHaveLength(3);
    for (const position of ["Bas", "Droite", "Haut", "Gauche"]) expect(markup).toContain(`Place ${position}`);
  });

  it("opens the existing configurator for hosts and a read-only rules view for guests", () => {
    const props = {
      isUpdatingRules: false, onClose: () => undefined,
      onRulesDraftChange: () => undefined, onSave: () => undefined,
      rulesDraft: rulesetToCustomInput(CONTREE_KFFR_RULESET), ruleset: CONTREE_KFFR_RULESET,
    };
    const host = renderToStaticMarkup(React.createElement(LobbyRulesDialog, { ...props, isHost: true }));
    expect(host).toContain("coinche-rules-configurator");
    expect(host).toContain("Enregistrer les règles");
    const guest = renderToStaticMarkup(React.createElement(LobbyRulesDialog, { ...props, isHost: false }));
    expect(guest).toContain("Résumé des règles");
    expect(guest).not.toContain("coinche-rules-configurator");
    expect(guest).not.toContain("Enregistrer les règles");
  });

  it("keeps the waiting bar on one compact row", () => {
    const markup = renderToStaticMarkup(React.createElement(WaitingArea, {
      currentSeat: players[0], players, isLeavingSeat: false,
      profileUsername: "Koyora", onLeaveSeat: () => undefined,
    }));
    expect(markup).toContain("<footer");
    expect(markup).toContain("1/4 joueurs · 0 prêt");
    expect(markup).toContain("Quitter la place");
    expect(markup).not.toContain("Tu es assis.");
  });

  it("uses the Club result and presents both scores and teams", () => {
    const markup = renderToStaticMarkup(React.createElement(FinishedRoomCard, {
      isHost: true, isResettingRoom: false, onRematch: () => undefined,
      presentation: {
        title: "Victoire",
        teams: [
          { id: 0, name: "Koyora et Max", players: ["Koyora", "Max"], score: 720, isWinner: true },
          { id: 1, name: "Zazou et Thomas", players: ["Zazou", "Thomas"], score: 640, isWinner: false },
        ],
      },
      rating: { kind: "unrated" },
      targetScore: 1000,
      roundScore: { 0: 140, 1: 20 },
    }));
    expect(markup).toContain("Partie terminée");
    expect(markup).toContain("Koyora et Max");
    expect(markup).toContain("Zazou et Thomas");
    expect(markup).not.toContain("Score équipe 0");
    expect(markup).not.toContain("Score équipe 1");
    expect(markup).toContain('class="club-table-result club-table-result--finished" data-outcome="win"');
    expect(markup).toContain('class="club-table-result-header"><p>Partie terminée</p><h1>Victoire</h1>');
    expect(markup).toContain('class="club-table-result-left"><strong>720</strong>');
    expect(markup).toContain('class="club-table-result-right"><strong>640</strong>');
    expect(markup).toContain("Équipe gagnante");
    expect(markup).toContain("Partie non classée");
    expect(markup).toContain("Détails de la partie");
    expect(markup).toContain("140 — 20");
    expect(markup).not.toContain("text-stone-800");
    expect(markup).toContain("Retour au lobby");
    expect(markup).not.toContain("Retour à la table");
  });
});
