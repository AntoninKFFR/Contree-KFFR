import { afterEach, describe, expect, it, vi } from "vitest";
import { createSoloGame } from "@/app/solo/soloGameInitialization";
import { captureBotReviewScenario } from "@/bots/botReview";
import { V4_BOT_PROFILE, V5_BOT_PROFILE } from "@/bots/gameBotProfile";
import { chooseBotBidWithTrace, chooseBotCard } from "@/bots/simpleBot";
import { chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { cardId } from "@/engine/cards";
import { createInitialGame, startNextRound } from "@/engine/game";
import { createSeededRandom } from "@/engine/random";
import type { GameState } from "@/engine/types";
import { toPlayerGameView } from "@/engine/views";
import type { RoomPlayerRow, RoomRow } from "@/lib/roomTypes";
import { parseServerGameState } from "@/lib/server/gameStateValidation";
import { applySingleBotTurn, applyTimedOutTurnIfExpired, enableBotTakeover } from "@/lib/server/multiplayerGame";
import { fillEmptySeatsWithOfficialBots } from "@/lib/server/multiplayerService";
import { advanceSoloState } from "@/lib/server/soloGame";
import { resolveBotRating } from "@/lib/server/botRatings";
import { ADVANCED_RULES_TACTICAL, ADVANCED_RULES_V5_STRATEGY, chooseStrategyBid, chooseStrategyCard } from "@/simulation/botRegistry";
import { privatePreviewOrigin } from "@/apps/mobile/src/solo/localPreview";
import { replayTacticalPosition } from "./helpers/tacticalReplay";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

describe("V5 profile activation", () => {
  it.each([[31971008, 3], [31971049, 11], [31971006, 3], [31971001, 19]])(
    "dispatches the exact E policy in archived position %i at card %i",
    (seed, turn) => {
      const fixture = replayTacticalPosition(seed, turn);
      const state: GameState = { ...fixture, botProfile: V5_BOT_PROFILE };
      const expected = chooseTacticalCard(fixture, true);
      expect(chooseTacticalCard(state, true)).toEqual(expected);
      expect(chooseBotCard(state)).toEqual(expected.card);
      expect(chooseStrategyCard(fixture, ADVANCED_RULES_V5_STRATEGY)).toEqual(chooseStrategyCard(fixture, ADVANCED_RULES_TACTICAL));
    },
  );

  it("uses the same V4.1 auction and trace regardless of the pinned profile", () => {
    for (const seed of [31971008, 31971049, 52700001]) {
      const state = createInitialGame(createSeededRandom(seed));
      const v5: GameState = { ...state, botProfile: V5_BOT_PROFILE };
      expect(chooseBotBidWithTrace(v5)).toEqual(chooseBotBidWithTrace({ ...state, botProfile: V4_BOT_PROFILE }));
      expect(chooseStrategyBid(v5, ADVANCED_RULES_V5_STRATEGY)).toEqual(chooseStrategyBid(state, ADVANCED_RULES_TACTICAL));
    }
  });

  it("pins a game through persistence, rollback and the next deal", () => {
    vi.stubEnv("NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE", V5_BOT_PROFILE);
    const started = createSoloGame(createSeededRandom(42));
    expect(started.botProfile).toBe(V5_BOT_PROFILE);
    vi.stubEnv("NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE", V4_BOT_PROFILE);
    expect(createSoloGame(createSeededRandom(42)).botProfile).toBe(V4_BOT_PROFILE);
    const next = startNextRound(parseServerGameState(JSON.parse(JSON.stringify({ ...started, phase: "finished" }))));
    expect(next.botProfile).toBe(V5_BOT_PROFILE);
    expect(toPlayerGameView(next, 0)).toMatchObject({ botProfile: V5_BOT_PROFILE, hand: next.hands[0] });
    expect(toPlayerGameView(next, 0)).not.toHaveProperty("hands");
    expect(() => parseServerGameState({ ...next, botProfile: "unknown" })).toThrow("Stored bot profile");
    const legacy = replayTacticalPosition(31971008, 3);
    vi.stubEnv("NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE", V5_BOT_PROFILE);
    expect(chooseBotCard(legacy)).toEqual(chooseBotCard({ ...legacy, botProfile: V4_BOT_PROFILE }));
    expect(chooseBotCard(legacy)).not.toEqual(chooseBotCard({ ...legacy, botProfile: V5_BOT_PROFILE }));
  });

  it("uses V5 for server Solo, seated bots, disconnected replacements and timed-out cards", () => {
    const state: GameState = { ...replayTacticalPosition(31971008, 3), botProfile: V5_BOT_PROFILE };
    const seat = { seat_index: state.currentPlayerId, kind: "human", is_connected: false, bot_takeover: false } as RoomPlayerRow;
    const table = { status: "playing", turn_deadline_at: "2026-12-08T10:00:00Z" } as RoomRow;
    const seated = fillEmptySeatsWithOfficialBots([{ ...seat, kind: "empty" }], "2026-12-08T09:00:00Z", V5_BOT_PROFILE);
    expect(seated[0].bot_profile_id).toBe(V5_BOT_PROFILE);
    expect(resolveBotRating(seated[0].bot_profile_id!)).toMatchObject({ botProfileId: V5_BOT_PROFILE, botVersion: "advanced_rules_v5-initial-v1", botRating: 1000 });
    const after = applySingleBotTurn(state, seated);
    expect(cardId(after.completedTricks.at(-1)!.cards.at(-1)!.card)).toBe("8-hearts");
    expect(advanceSoloState(state, { type: "advance-bot" })).toEqual(after);
    expect(applySingleBotTurn(state, enableBotTakeover([seat], seat.seat_index, Date.parse("2026-12-08T10:00:01Z")))).toEqual(after);
    expect(applyTimedOutTurnIfExpired(table, state, [seat], Date.parse("2026-12-08T10:00:01Z"))).toEqual(after);
    const chosenCard = chooseBotCard(state);
    expect(captureBotReviewScenario(state, { chosenCard, decisionNumber: 1, elapsedMs: 0 }))
      .toMatchObject({ botProfile: V5_BOT_PROFILE, decisionEngine: V5_BOT_PROFILE });
  });

  it("does not accept public origins, credentials or paths in the native preview configuration", () => {
    expect(privatePreviewOrigin("http://192.168.1.10:3115", "3115")?.origin).toBe("http://192.168.1.10:3115");
    for (const url of ["https://192.168.1.10:3115", "http://1.2.3.4:3115", "http://user@192.168.1.10:3115",
      "http://192.168.1.10:3115/api", "http://192.168.1.10:8080", "http://10.example.com:3115"]) {
      expect(privatePreviewOrigin(url, "3115")).toBeUndefined();
    }
  });
});
