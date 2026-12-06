// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BiddingPanel } from "@/components/BiddingPanel";
import { canSurcoinche, getCurrentContractFromBids } from "@/engine/bidding";
import { createInitialGame, makeBid } from "@/engine/game";
import { playerTeam } from "@/engine/rules";
import { buildCustomRuleset } from "@/engine/rulesets/custom";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { GameState, PlayerId } from "@/engine/types";
import { toPlayerGameView } from "@/engine/views";
import { applyAuthorizedAction } from "@/lib/server/multiplayerGame";
import { advanceSoloState, parseSoloIntent } from "@/lib/server/soloGame";
import type { RoomPlayerRow, RoomRow } from "@/lib/roomTypes";

vi.mock("server-only", () => ({}));
afterEach(cleanup);
const seats = [0, 1, 2, 3] as const;
const room = { status: "playing", state_version: 8 } as RoomRow;
const players = seats.map(seat_index => ({
  seat_index, kind: "human", user_id: `user-${seat_index}`, bot_takeover: false,
})) as RoomPlayerRow[];

function coinched(taker: PlayerId, counter: PlayerId): GameState {
  let state = { ...createInitialGame(() => 0.1), currentPlayerId: taker, startingPlayerId: taker };
  state = makeBid(state, taker, { action: "bid", value: 80, trump: "hearts" });
  while (state.currentPlayerId !== counter) state = makeBid(state, state.currentPlayerId, { action: "pass" });
  return makeBid(state, counter, { action: "coinche" });
}

function panelProps(state: GameState, viewer: PlayerId) {
  const view = toPlayerGameView(state, viewer);
  const currentContract = getCurrentContractFromBids(view.bids);
  const biddingRules = resolveGameRules(view.settings).bidding;
  return {
    bids: view.bids, playerId: viewer, currentContract, biddingRules,
    canBid: state.currentPlayerId === viewer, canCoinche: false,
    canSurcoinche: state.currentPlayerId === viewer && canSurcoinche(viewer, currentContract, biddingRules),
    onBid: vi.fn(), onCapot: vi.fn(), onGenerale: vi.fn(), onPass: vi.fn(),
    onCoinche: vi.fn(), onSurcoinche: vi.fn(),
  };
}

describe("#155 surcoinche across seats, public views and authoritative services", () => {
  for (const taker of seats) for (const counter of seats.filter(seat => playerTeam(seat) !== playerTeam(taker))) {
    it(`taker ${taker}, counter ${counter}: only the taking team can overcounter`, () => {
      let state = coinched(taker, counter);
      for (let turn = 0; turn < 3; turn++) {
        const actor = state.currentPlayerId;
        const allowed = playerTeam(actor) === playerTeam(taker);
        for (const viewer of seats) {
          const props = panelProps(state, viewer);
          expect(props.currentContract).toMatchObject({ playerId: taker, teamId: playerTeam(taker), coinchedBy: counter, status: "coinched" });
          expect(props.canSurcoinche).toBe(viewer === actor && allowed);
        }
        const props = panelProps(state, actor);
        const ui = render(<BiddingPanel {...props} />);
        expect(Boolean(screen.queryByRole("button", { name: "Surcontrer" }))).toBe(allowed);
        expect(screen.getByText(allowed
          ? "Contrat contré : tu peux passer ou surcontrer."
          : "Contrat contré : seule l’équipe du preneur peut surcontrer. Tu peux seulement passer.")).toBeTruthy();
        ui.unmount();
        const request = () => applyAuthorizedAction({ room, players, state, userId: `user-${actor}`, expectedVersion: 8, action: { type: "surcoinche" } });
        const snapshot = JSON.stringify(state);
        if (allowed) expect(request().contract?.status).toBe("surcoinched");
        else expect(request).toThrow("cannot surcoinche");
        if (actor === 0) {
          const solo = () => advanceSoloState(state, parseSoloIntent({ type: "surcoinche", playerId: 0 }));
          if (allowed) expect(solo().contract?.status).toBe("surcoinched");
          else expect(solo).toThrow("illegal_solo_action");
        }
        expect(JSON.stringify(state)).toBe(snapshot);
        state = makeBid(state, actor, { action: "pass" });
      }
    });
  }

  it("rejects stale versions, forged identity and a disabled custom rule", () => {
    const state = coinched(0, 1);
    const input = { room, players, state, userId: "user-2", expectedVersion: 8, action: { type: "surcoinche" as const } };
    expect(() => applyAuthorizedAction({ ...input, expectedVersion: 7 })).toThrow("La partie a changé");
    expect(() => applyAuthorizedAction({ ...input, userId: "user-3" })).toThrow("Ce n'est pas ton tour");
    const disabled = { ...state, settings: { ...state.settings, ruleset: buildCustomRuleset({ presetId: "contree-kffr", overrides: { bidding: { allowSurcoinche: false } } }) } };
    render(<BiddingPanel {...panelProps(disabled, 2)} />);
    expect(screen.queryByRole("button", { name: "Surcontrer" })).toBeNull();
    expect(screen.getByText(/les règles de la table interdisent de surcontrer/)).toBeTruthy();
    expect(() => applyAuthorizedAction({ ...input, state: disabled })).toThrow("cannot surcoinche");
  });
});

describe("auction confirmation invalidation", () => {
  it.each(["turn", "seat", "contract", "rules", "history"])("dismisses a pending surcoinche after a %s update", change => {
    const props = panelProps(coinched(0, 1), 2);
    const ui = render(<BiddingPanel {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Surcontrer" }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    const next = { ...props };
    if (change === "turn") next.canBid = false;
    if (change === "seat") next.playerId = 3;
    if (change === "contract") next.currentContract = { ...props.currentContract!, kind: "points", value: 90 };
    if (change === "rules") next.canSurcoinche = false;
    if (change === "history") next.bids = [...props.bids, { playerId: 2, action: "pass" }];
    ui.rerender(<BiddingPanel {...next} />);
    const confirm = screen.queryByRole("button", { name: "Confirmer" });
    if (confirm) fireEvent.click(confirm);
    expect(props.onSurcoinche).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("keeps a confirmation when the same auction view is fetched again", () => {
    const state = coinched(0, 1);
    const props = panelProps(state, 2);
    const ui = render(<BiddingPanel {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Surcontrer" }));
    ui.rerender(<BiddingPanel {...panelProps(state, 2)} onSurcoinche={props.onSurcoinche} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(props.onSurcoinche).toHaveBeenCalledOnce();
  });
});
