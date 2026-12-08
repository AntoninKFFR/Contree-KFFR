import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { cardId } from "@/engine/cards";
import { playCard, playableCardsForCurrentPlayer } from "@/engine/game";
import { replayTacticalPosition } from "@/tests/helpers/tacticalReplay";
import type { GameState } from "@/engine/types";
import type { MultiplayerRoomView } from "@/lib/roomTypes";
import type { SoloSession } from "@/lib/solo/sessionTypes";

const local = JSON.parse(execFileSync(process.platform === "win32" ? "supabase.exe" : "supabase",
  ["status", "--workdir", ".local-bot-playtest", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
assert.equal(new URL(local.API_URL).port, "56421");
assert.ok(["localhost", "127.0.0.1"].includes(new URL(local.API_URL).hostname));
const url = "http://127.0.0.1:56421";
const admin = createClient(url, local.SECRET_KEY ?? local.SERVICE_ROLE_KEY);
const client = createClient(url, local.PUBLISHABLE_KEY ?? local.ANON_KEY, { auth: { persistSession: false } });
const suffix = randomUUID().slice(0, 8);
const email = `bot-playtest-${suffix}@example.test`;
const password = `test-${randomUUID()}`;
const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
  user_metadata: { username: `BotReview${suffix}` } });
assert.ok(!created.error && created.data.user, "Création du compte jetable local");
const loggedIn = await client.auth.signInWithPassword({ email, password });
assert.ok(!loggedIn.error && loggedIn.data.session, "Connexion locale");
const headers = { "Content-Type": "application/json", Authorization: `Bearer ${loggedIn.data.session.access_token}` };

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`http://127.0.0.1:3105/api${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const result = await response.json() as { data: T; code?: string };
  assert.ok(response.ok, `${path}: ${response.status} ${result.code ?? ""}`);
  return result.data;
}

const rules = { presetId: "contree-kffr" };
const fixture = replayTacticalPosition(31971008, 3);
const previous = fixture.completedTricks.length;
function assertTacticalCard(state: Pick<GameState, "completedTricks">) {
  const trick = state.completedTricks[previous];
  assert.ok(trick, "Le pli a été terminé par le bot");
  assert.equal(cardId(trick.cards.at(-1)!.card), "8-hearts");
  assert.equal("hands" in state, false);
}

const solo = await post<SoloSession>("/solo/sessions", { rules, startKey: randomUUID() });
const soloSeed = await admin.rpc("commit_solo_game_session", {
  p_session_id: solo.id, p_user_id: created.data.user.id, p_expected_version: solo.version,
  p_state: { ...fixture, settings: solo.state.settings, playerNames: solo.state.playerNames },
});
assert.ok(!soloSeed.error, `Installation du rejeu Solo (${soloSeed.error?.code ?? ""})`);
const soloPlayed = await post<SoloSession>(`/solo/sessions/${solo.id}`, {
  expectedVersion: solo.version + 1, intent: { type: "advance-bot" },
});
assertTacticalCard(soloPlayed.state);
assert.equal(existsSync(`.local-bot-playtest/bot-review/solo-${solo.id}`), false);
console.log("Solo authentifié: E joue le 8 d’atout, réponse sans mains cachées.");

let room = await post<MultiplayerRoomView>("/multiplayer/rooms", { type: "create", rules });
const roomPath = `/multiplayer/rooms/${room.room.id}`;
const intent = (value: object) => post<MultiplayerRoomView>(roomPath, { expectedVersion: room.room.state_version, intent: value });
if (room.players.find(player => player.kind === "human")?.seat_index !== 0) room = await intent({ type: "join-seat", seatIndex: 0 });
room = await intent({ type: "set-ready", ready: true });
room = await intent({ type: "start-game" });
const multiSeed = await admin.rpc("commit_room_state", {
  p_room_id: room.room.id, p_expected_version: room.room.state_version,
  p_state: { ...fixture, settings: room.game?.settings ?? fixture.settings, playerNames: room.game?.playerNames },
  p_status: "playing", p_game_phase: "playing",
});
assert.ok(!multiSeed.error && multiSeed.data === true, "Installation du rejeu Multi");
const multiplayerVersion = room.room.state_version + 1;
for (let i = 0; i < 10 && room.room.state_version <= multiplayerVersion; i++) {
  await setTimeout(400);
  room = await post<MultiplayerRoomView>(`${roomPath}/tick`, {});
}
assert.ok(room.game);
assertTacticalCard(room.game);
assert.equal(existsSync(`.local-bot-playtest/bot-review/multi-${room.gameId}`), false);
console.log("Multi authentifié: E joue le 8 d’atout, réponse sans mains cachées.");

function beforeLastPlay(state: GameState) {
  let next = playCard(state, state.currentPlayerId, { suit: "hearts", rank: "8" });
  while (playableCardsForCurrentPlayer(next).length && !(next.completedTricks.length === 7 && next.currentTrick.cards.length === 3)) {
    next = playCard(next, next.currentPlayerId, playableCardsForCurrentPlayer(next)[0]);
  }
  assert.equal(next.currentTrick.cards.length, 3);
  return next;
}
function assertReleased(directory: string, last: Pick<GameState, "completedTricks">) {
  const marker = readdirSync(directory).find(name => name.endsWith("-p1-d3.json"));
  assert.ok(marker, "Export du choix du 8 d’atout après le dernier pli");
  const scenario = JSON.parse(readFileSync(`${directory}/${marker}`, "utf8"));
  const revealed = new Set(last.completedTricks.flatMap(trick => trick.cards)
    .filter(card => card.playerId === scenario.playerId).map(play => cardId(play.card)));
  assert.equal(scenario.botProfile, "advanced_rules_v4_tactical");
  assert.ok(!("hands" in scenario) && scenario.ownHand.every((card: GameState["hands"][0][number]) => revealed.has(cardId(card))));
}
const last = beforeLastPlay(fixture);
const stagedSolo = await admin.rpc("commit_solo_game_session", {
  p_session_id: solo.id, p_user_id: created.data.user.id, p_expected_version: soloPlayed.version,
  p_state: { ...last, settings: solo.state.settings, playerNames: solo.state.playerNames },
});
assert.ok(!stagedSolo.error);
const lastCard = playableCardsForCurrentPlayer(last)[0];
const finalSolo = await post<SoloSession>(`/solo/sessions/${solo.id}`, {
  expectedVersion: soloPlayed.version + 1,
  intent: last.currentPlayerId === 0 ? { type: "play-card", playerId: 0, card: lastCard } : { type: "advance-bot" },
});
assertReleased(`.local-bot-playtest/bot-review/solo-${solo.id}`, finalSolo.state);

const stagedMulti = await admin.rpc("commit_room_state", {
  p_room_id: room.room.id, p_expected_version: room.room.state_version,
  p_state: { ...last, settings: room.game.settings, playerNames: room.game.playerNames },
  p_status: "playing", p_game_phase: "playing",
});
assert.ok(!stagedMulti.error && stagedMulti.data);
const lastVersion = room.room.state_version + 1;
if (last.currentPlayerId === 0) {
  room = await post<MultiplayerRoomView>(roomPath, { expectedVersion: lastVersion,
    intent: { type: "game-action", action: { type: "play-card", card: lastCard } } });
} else {
  for (let i = 0; i < 10 && room.room.state_version <= lastVersion; i++) {
    await setTimeout(400);
    room = await post<MultiplayerRoomView>(`${roomPath}/tick`, {});
  }
}
assert.ok(room.game);
assertReleased(`.local-bot-playtest/bot-review/multi-${room.gameId}`, room.game);
console.log("Exports Bot Review présents en Solo et Multi après le dernier pli, avec cartes tombées uniquement.");
