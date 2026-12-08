import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { V4_BOT_PROFILE, V5_BOT_PROFILE } from "@/bots/gameBotProfile";
import { chooseBotCard } from "@/bots/simpleBot";
import { cardId } from "@/engine/cards";
import type { GameBotProfile, GameState } from "@/engine/types";
import type { MultiplayerRoomView } from "@/lib/roomTypes";
import type { SoloSession } from "@/lib/solo/sessionTypes";
import { replayTacticalPosition } from "@/tests/helpers/tacticalReplay";

const [stack, mode = "verify"] = process.argv.slice(2);
assert.ok(stack && ["accounts", "verify", "load"].includes(mode));
assert.match(readFileSync(`${stack}/supabase/config.toml`, "utf8"), /^project_id\s*=\s*"contree-kffr-playtest"\s*$/m);
const local = JSON.parse(execFileSync(process.platform === "win32" ? "supabase.exe" : "supabase",
  ["status", "--workdir", stack, "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
assert.match(local.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):56421\/?$/);
const directory = ".local-bot-playtest";
mkdirSync(directory, { recursive: true });
const database = "http://127.0.0.1:56421";
const api = "http://127.0.0.1:3115/api";
const auth = { persistSession: false, autoRefreshToken: false };
const admin = createClient(database, local.SECRET_KEY ?? local.SERVICE_ROLE_KEY, { auth });

async function account(label: string) {
  const suffix = randomUUID().slice(0, 8);
  const credentials = { email: `${label.toLowerCase()}-${suffix}@example.test`, password: randomUUID() };
  const created = await admin.auth.admin.createUser({ ...credentials, email_confirm: true,
    user_metadata: { username: label + suffix } });
  assert.ok(!created.error && created.data.user, `Échec de création du compte local ${label}`);
  return credentials;
}

if (mode === "accounts") {
  const file = `${directory}/comptes-v5.json`;
  if (!existsSync(file)) {
    const accounts = { pc: await account("V5PC"), iphone: await account("V5iPhone") };
    writeFileSync(file, JSON.stringify(accounts, null, 2) + "\n", { flag: "wx" });
  }
  console.log(`Comptes locaux enregistrés dans ${file}`);
} else {
  const client = createClient(database, local.PUBLISHABLE_KEY, { auth });
  const loggedIn = await client.auth.signInWithPassword(await account("V5Audit"));
  assert.ok(!loggedIn.error && loggedIn.data.session);
  const userId = loggedIn.data.session.user.id;
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${loggedIn.data.session.access_token}` };
  const rules = { presetId: "contree-kffr" };

  async function post<T>(path: string, body: unknown) {
    const response = await fetch(api + path, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) });
    const result = await response.json() as { data: T; code?: string };
    assert.ok(response.ok, `${path}: ${response.status} ${result.code ?? ""}`);
    return result.data;
  }
  const fixture = replayTacticalPosition(31971008, 3);
  assert.notEqual(fixture.currentPlayerId, 0);
  const newSolo = () => post<SoloSession>("/solo/sessions", { rules, startKey: randomUUID() });
  async function stageSolo(session: SoloSession, profile: GameBotProfile, position: GameState) {
    const { error } = await admin.rpc("commit_solo_game_session", {
      p_session_id: session.id, p_user_id: userId, p_expected_version: session.version,
      p_state: { ...position, settings: session.state.settings, playerNames: session.state.playerNames, botProfile: profile },
    });
    assert.ok(!error, error?.code);
    return session.version + 1;
  }
  const advance = (id: string, expectedVersion: number) => post<SoloSession>(`/solo/sessions/${id}`, {
    expectedVersion, intent: { type: "advance-bot" },
  });
  const assertPlayed = (before: GameState, response: SoloSession, profile: GameBotProfile, version: number) => {
    const { state } = response;
    assert.equal(response.version, version);
    assert.equal(state.botProfile, profile);
    const plays = [...state.completedTricks.flatMap(trick => trick.cards), ...state.currentTrick.cards];
    assert.equal(plays.length, before.completedTricks.length * 4 + before.currentTrick.cards.length + 1);
    assert.equal(cardId(plays.at(-1)!.card), cardId(chooseBotCard({ ...before, botProfile: profile })));
    assert.ok(!("hands" in state));
  };
  if (mode === "verify") {
    const solo = await newSolo();
    assert.equal(solo.state.botProfile, V5_BOT_PROFILE);
    const staged = await stageSolo(solo, V5_BOT_PROFILE, fixture);
    const [first, duplicate] = await Promise.all([advance(solo.id, staged), advance(solo.id, staged)]);
    for (const result of [first, duplicate]) assertPlayed(fixture, result, V5_BOT_PROFILE, staged + 1);
    console.log("Solo V5, coup 8♥, rejeu concurrent idempotent et vue sans mains adverses.");

    let room = await post<MultiplayerRoomView>("/multiplayer/rooms", { type: "create", rules });
    const path = `/multiplayer/rooms/${room.room.id}`;
    const intent = (value: object) => post<MultiplayerRoomView>(path, { expectedVersion: room.room.state_version, intent: value });
    if (room.players.find(player => player.kind === "human")?.seat_index !== 0) room = await intent({ type: "join-seat", seatIndex: 0 });
    room = await intent({ type: "set-ready", ready: true });
    room = await intent({ type: "start-game" });
    assert.ok(room.game);
    assert.equal(room.game.botProfile, V5_BOT_PROFILE);
    const seats = await admin.from("room_players").select("bot_profile_id")
      .eq("room_id", room.room.id).eq("kind", "bot");
    assert.ok(!seats.error, seats.error?.code);
    assert.deepEqual(seats.data.map(seat => seat.bot_profile_id), Array(3).fill(V5_BOT_PROFILE));
    const seeded = await admin.rpc("commit_room_state", {
      p_room_id: room.room.id, p_expected_version: room.room.state_version,
      p_state: { ...fixture, settings: room.game.settings, botProfile: V5_BOT_PROFILE, playerNames: room.game.playerNames },
      p_status: "playing", p_game_phase: "playing",
    });
    assert.ok(!seeded.error && seeded.data === true);
    const version = room.room.state_version + 1;
    await setTimeout(800);
    const views = await Promise.all([post<MultiplayerRoomView>(`${path}/tick`, {}), post<MultiplayerRoomView>(`${path}/tick`, {})]);
    for (const view of views) {
      assert.ok(view.game);
      assert.equal(view.room.state_version, version + 1);
      assert.equal(view.game.botProfile, V5_BOT_PROFILE);
      assert.equal(cardId(view.game.completedTricks.at(-1)!.cards.at(-1)!.card), "8-hearts");
      assert.ok(!("hands" in view.game));
    }
    console.log("Multi V5, trois sièges V5, coup 8♥, ticks concurrents idempotents et vue sans mains adverses.");
  } else {
    const population = [[31971008, 3], [31971049, 11], [31971006, 3], [31971001, 19], [31971008, 7], [31971049, 7]]
      .map(([seed, turn]) => ({ seed, turn, state: replayTacticalPosition(seed, turn) }))
      .filter(({ state }) => state.currentPlayerId !== 0);
    assert.ok(population.length >= 3);
    const sessions = await Promise.all(Array.from({ length: 8 }, newSolo));
    const warm = await stageSolo(sessions[0], V5_BOT_PROFILE, fixture);
    sessions[0] = await advance(sessions[0].id, warm);
    const records: { profile: GameBotProfile; concurrency: number; seed: number; turn: number; ms: number }[] = [];
    for (const concurrency of [1, 4, 8]) {
      for (let batch = 0; batch < 24 / concurrency; batch++) {
        const profiles: GameBotProfile[] = batch % 2 === 0 ? [V4_BOT_PROFILE, V5_BOT_PROFILE] : [V5_BOT_PROFILE, V4_BOT_PROFILE];
        for (const profile of profiles) {
          const cases = sessions.slice(0, concurrency).map((session, index) => {
            const position = population[(batch * concurrency + index) % population.length];
            return { session, ...position };
          });
          const staged = await Promise.all(cases.map(item => stageSolo(item.session, profile, item.state)));
          const responses = await Promise.all(cases.map(async ({ session, seed, turn }, index) => {
            const start = performance.now();
            const result = await advance(session.id, staged[index]);
            return { result, record: { profile, concurrency, seed, turn, ms: performance.now() - start } };
          }));
          responses.forEach(({ result, record }, index) => {
            assertPlayed(cases[index].state, result, profile, staged[index] + 1);
            cases[index].session.version = result.version;
            records.push(record);
          });
        }
      }
    }
    const cells = [1, 4, 8].flatMap(concurrency => [V4_BOT_PROFILE, V5_BOT_PROFILE].map(profile => {
      const ms = records.filter(record => record.concurrency === concurrency && record.profile === profile)
        .map(record => record.ms).sort((a, b) => a - b);
      const percentile = (fraction: number) => Number(ms[Math.ceil(fraction * ms.length) - 1].toFixed(2));
      return { congestion: concurrency, profile, n: ms.length, mean: Number((ms.reduce((a, b) => a + b) / ms.length).toFixed(2)),
        p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) };
    }));
    const result = { url: api, unit: "ms", samples: records.length, cells, records };
    writeFileSync(`${directory}/latences-v5.json`, JSON.stringify(result, null, 2) + "\n");
    console.table(cells);
  }
}
