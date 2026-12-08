import { afterEach, describe, expect, it, vi } from "vitest";
import { botReviewScenarioToGameState, captureBotReviewScenario } from "@/bots/botReview";
import { chooseTacticalCard } from "@/bots/strategy/advancedRulesCard";
import { OFFICIAL_V4_CARD_MODE } from "@/bots/simpleBot";
import { cardId, sameCard } from "@/engine/cards";
import { makeBid, playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import type { ContractMode, GameState } from "@/engine/types";
import { toPlayerGameView } from "@/engine/views";
import { advanceSoloState } from "@/lib/server/soloGame";
import { applyAuthorizedAction, applySingleBotTurn, enableBotTakeover } from "@/lib/server/multiplayerGame";
import type { RoomPlayerRow, RoomRow } from "@/lib/roomTypes";
import { ADVANCED_RULES_TACTICAL, ADVANCED_RULES_V4_STRATEGY, chooseStrategyBid } from "@/simulation/botRegistry";
import { defensiveAuction, seededBidHand } from "./helpers/biddingPlaytest";
import { createTestRuleset } from "./helpers/rulesets";
import { replayTacticalPosition } from "./helpers/tacticalReplay";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

const suit = { kind: "suit", suit: "hearts" } as const;
const sa = { kind: "no-trump" } as const;
const ta = { kind: "all-trump" } as const;
const masters = "JH 9H AH 10H KH AC AD AS";
const specials = createTestRuleset({ bidding: { allowCapot: true, allowGenerale: true,
  allowNoTrump: true, allowAllTrump: true, generaleAllowNoTrump: true, generaleAllowAllTrump: true } });

function passToPlay(state: GameState) {
  while (state.phase === "bidding") state = makeBid(state,state.currentPlayerId,{ action: "pass" });
  expect(state.phase).toBe("playing");
  return state;
}
function bidE(state: GameState) {
  const bid = chooseStrategyBid(state, ADVANCED_RULES_TACTICAL);
  expect(bid).toEqual(chooseStrategyBid(state, ADVANCED_RULES_V4_STRATEGY));
  return bid;
}
function playWithE(state: GameState) {
  let sampled = 0;
  let privateCheck = false;
  while (state.phase === "playing") {
    const decision = chooseTacticalCard(state);
    expect(playableCardsForCurrentPlayer(state)).toContainEqual(decision.card);
    const trace = decision.monteCarlo;
    if (trace) {
      sampled++;
      const ordinary = state.contract?.kind === "points" && state.contract.status === "normal" && state.contract.contractMode?.kind === "suit";
      expect(trace.targetWorlds * trace.candidates).toBeLessThanOrEqual(ordinary ? 80 : 40);
      expect(trace.attemptedWorlds).toBeLessThanOrEqual(2 * trace.targetWorlds);
      expect(trace.attemptedWorlds).toBe(trace.validWorlds + trace.rejectedWorlds);
      expect(trace.validWorlds).toBeLessThanOrEqual(trace.targetWorlds);
      if (!privateCheck) {
        const view = captureBotReviewScenario(state,{ chosenCard: decision.card, decisionNumber: 1, elapsedMs: 0 });
        const projected = botReviewScenarioToGameState(view);
        expect(chooseTacticalCard(projected)).toEqual(decision);
        const hiddenSeats = ([0, 1, 2, 3] as const)
          .filter(seat => seat !== state.currentPlayerId && state.hands[seat].length > 0);
        const [first, second] = hiddenSeats;
        const [firstCard, ...firstRest] = state.hands[first];
        const [secondCard, ...secondRest] = state.hands[second];
        const permuted = {
          ...state,
          hands: { ...state.hands, [first]: [secondCard, ...firstRest], [second]: [firstCard, ...secondRest] },
        };
        expect(chooseTacticalCard(permuted)).toEqual(decision);
        expect(toPlayerGameView(state,state.currentPlayerId)).not.toHaveProperty("hands");
        privateCheck = true;
      }
    }
    state = playCard(state,state.currentPlayerId,decision.card);
  }
  expect(state.result?.kind).toBe("played");
  expect(sampled).toBeGreaterThan(0);
  return state;
}

describe("qualification ciblée de E", () => {
  it("joue une Coinche demandée par V4.1 et respecte le multiplicateur", () => {
    let state = defensiveAuction(52700001,"JH 9H AH 10H 7C 8C 7D 8S",160);
    const bid = bidE(state);
    expect(bid.action).toBe("coinche");
    state = makeBid(state,state.currentPlayerId,{ action: "coinche" });
    const final = playWithE(passToPlay(state));
    expect(final.result).toMatchObject({ contract: { status: "coinched" }, contractSucceeded: false, multiplier: 2 });
  },30_000);

  it("joue la Surcoinche V4.1 sur une main forte", () => {
    let state = seededBidHand(52700001,2,masters);
    state = makeBid(state,0,{ action: "bid", value: 120, contractMode: suit });
    state = makeBid(state,1,{ action: "coinche" });
    expect(bidE(state).action).toBe("surcoinche");
    state = makeBid(state,2,{ action: "surcoinche" });
    const final = playWithE(passToPlay(state));
    expect(final.result).toMatchObject({ contract: { status: "surcoinched" }, contractSucceeded: true, multiplier: 4 });
  },30_000);

  it("demande et réalise un Capot couleur", () => {
    const state = seededBidHand(52700001,0,masters);
    expect(bidE(state)).toMatchObject({ action: "capot", contractMode: suit });
    const final = playWithE(passToPlay(makeBid(state,0,{ action: "capot", contractMode: suit })));
    expect(final.result).toMatchObject({ contract: { kind: "capot" }, contractSucceeded: true, capotTeam: 0 });
  },30_000);

  it.each([
    [suit,masters],
    [sa,"AC 10C KC QC AD 10D KD QD"],
    [ta,"JC 9C JD 9D JH 9H JS 9S"],
  ] satisfies [ContractMode,string][])("réalise une Générale %j avec le partenaire inactif", (mode,hand) => {
    const initial = seededBidHand(52700001,0,hand);
    const state = { ...initial, settings: { ...initial.settings, ruleset: specials } };
    expect(bidE(state)).toMatchObject({ action: "generale", contractMode: mode });
    const final = playWithE(passToPlay(makeBid(state,0,{ action: "generale", contractMode: mode })));
    expect(final.result).toMatchObject({ contractSucceeded: true, tricksWonByPlayer: { 0: 8, 2: 0 } });
    expect(final.hands[2]).toEqual(expect.arrayContaining(state.hands[2]));
    expect(final.hands[2]).toHaveLength(8);
  },30_000);

  it.each([sa,ta])("termine un contrat à points %j", (mode) => {
    const initial = seededBidHand(52700001,0,masters);
    const state = { ...initial, settings: { ...initial.settings, ruleset: specials } };
    const final = playWithE(passToPlay(makeBid(state,0,{ action: "bid", value: 100, contractMode: mode })));
    expect(final.result).toMatchObject({ contract: { kind: "points", contractMode: mode } });
  },30_000);

  it("conserve la Belote/Rebelote et les règles d’annonce", () => {
    const initial = seededBidHand(52700001,0,"JH 9H AH 10H KH QH AD AS");
    const ruleset = createTestRuleset({ announcements: { enabled: true, tierce: true, fifty: true, hundred: true, squares: true },
      contractSuccess: { announcementsCount: true } });
    const state = { ...initial, settings: { ...initial.settings, ruleset } };
    const final = playWithE(passToPlay(makeBid(state,0,{ action: "bid", value: 100, contractMode: suit })));
    expect(final.result).toMatchObject({ belotePointsByTeam: { 0: 20 }, announcementPointsByTeam: { 0: 100 } });
  },30_000);

  it("respecte le budget et joue une carte légale quand une annonce n’a aucun monde valide", () => {
    const initial = replayTacticalPosition(31971049,11);
    const ruleset = createTestRuleset({ announcements: { enabled: true } });
    const state = { ...initial, settings: { ...initial.settings, ruleset }, announcements: {
      declaredPlayerIds: [1] as const, winningTeam: null,
      pointsByTeam: { 0: 0, 1: 0 },
      declarations: [{ playerId: 1 as const, teamId: 1 as const, type: "tierce" as const, value: 200 as const }],
    } };
    const decision = chooseTacticalCard({ ...state, announcements: { ...state.announcements, declaredPlayerIds: [1] } });
    expect(playableCardsForCurrentPlayer(initial)).toContainEqual(decision.card);
    expect(decision.monteCarlo).toMatchObject({ validWorlds: 0, fallback: "no-valid-world-in-budget" });
    expect(decision.monteCarlo?.attemptedWorlds).toBeLessThanOrEqual(2 * decision.monteCarlo!.targetWorlds);
  });

  it("emploie E sur le même coup en Solo local, Multi bot et reprise d’un humain, avec projection privée", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("COINCHE_LOCAL_PLAYTEST", "tactical");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:56421");
    const state = replayTacticalPosition(31971008,3);
    const actor = state.currentPlayerId;
    const external = toPlayerGameView(state,0);
    expect(external.hand).toEqual(state.hands[0]);
    expect(external).not.toHaveProperty("hands");
    const player = { seat_index: actor, kind: "human", is_connected: false, bot_takeover: false } as RoomPlayerRow;
    const choose = (s:GameState)=>chooseTacticalCard(s).card;
    const bot = applySingleBotTurn(state,[{ ...player,kind:"bot" }],choose);
    const takeover = applySingleBotTurn(state,enableBotTakeover([player],actor,Date.parse("2026-12-08T12:00:00Z")),choose);
    expect(applySingleBotTurn(state,[player],choose)).toBe(state);
    expect(takeover).toEqual(bot);
    expect(advanceSoloState(state,{ type: "advance-bot" })).toEqual(bot);
    expect(cardId(bot.completedTricks.at(-1)!.cards.at(-1)!.card)).toBe("8-hearts");
    expect(OFFICIAL_V4_CARD_MODE).toBe("v4");
  });

  it("respecte le pli du partenaire humain et accepte ensuite son propre coup", () => {
    const state = replayTacticalPosition(31971001,19);
    const botSeat = state.currentPlayerId;
    const partner = ((botSeat+2)%4) as GameState["currentPlayerId"];
    const bot = applySingleBotTurn(state,[{ seat_index: botSeat, kind:"bot" } as RoomPlayerRow],
      s=>chooseTacticalCard(s).card);
    expect(bot.completedTricks.at(-1)?.winnerId).toBe(partner);
    expect(cardId(bot.completedTricks.at(-1)!.cards.at(-1)!.card)).toBe("10-clubs");
    const choice=playableCardsForCurrentPlayer(bot)[0];
    const human=applyAuthorizedAction({
      room:{ state_version: 1,status:"playing" } as RoomRow, players:[{seat_index:partner,kind:"human",user_id:"human"} as RoomPlayerRow],
      state:bot,expectedVersion:1,userId:"human",action:{type:"play-card",card:choice},
    });
    expect(human.currentTrick.cards.some(x=>x.playerId===partner&&sameCard(x.card,choice))).toBe(true);
  });
});
