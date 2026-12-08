import "server-only";
import { chooseRuntimeBotCard, localTacticalPlaytest, newServerGameBotProfile, releaseLocalBotReview } from "./localBotPlaytest";
import type { BotReviewScenarioV1 } from "@/bots/botReview";
import { createInitialGame } from "@/engine/game";
import { normalizeGameSettings } from "@/engine/rulesets/resolve";
import { CONTREE_KFFR_RULESET } from "@/engine/rulesets/presets";
import { buildRoomRulesFields, resolveRoomRules } from "@/engine/rulesets/room";
import { BOT_NAME_POOL } from "@/engine/players";
import type { GameBotProfile, GameState } from "@/engine/types";
import { toPlayerGameView } from "@/engine/views";
import type {
  MultiplayerRoomView, RoomIntent, RoomPlayerPublicRating, RoomPlayerRow, RoomRow, RoomWithPlayers,
} from "@/lib/roomTypes";
import { ratingRank } from "@/lib/rating/formulaV1";
import { buildMultiplayerArchive } from "@/lib/multiplayerHistory";
import { canClaimRoomHost, disconnectedHostSuccessor, nextHostUserId } from "@/lib/multiplayerHost";
import { botReadyAt, isTurnDeadlineExpired, turnDeadlineForState } from "@/lib/multiplayerTurnTimer";
import {
  PRESENCE_OFFLINE_TIMEOUT_MS, PresenceMembershipError, projectRoomPlayers,
  recordPresenceHeartbeat,
} from "@/lib/multiplayerPresence";
import { parseServerGameState } from "./gameStateValidation";
import {
  applyAuthorizedAction, applySingleBotTurn, applyTimedOutTurnIfExpired, enableBotTakeover,
  forfeitRoom, humanSeat, joinLobbySeat, leaveLobbySeat, MultiplayerError, requireHost,
  prepareRematchPlayers, requireLobbySeatChange, requireVersion, resetRoomPlayers, setLobbyReady,
  hostTransferTargetUserId, prepareRoomPresentationUpdate, prepareRoomRulesUpdate,
  viewerSeatIndex,
} from "./multiplayerGame";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { DEFAULT_MULTIPLAYER_TABLE_PREFERENCES, normalizeMultiplayerTablePreferences } from "@/lib/multiplayerTablePreferences";
import { cleanUsername, validateUsername } from "@/lib/profiles";
import { resolveBotRating } from "./botRatings";
import { assertProgressionArchiveReady } from "./progressionReadiness";
import { applyProgressionAfterFinish } from "./progressionService";

const ROOM_COLUMNS = "id,code,status,host_user_id,active_game_id,scoring_mode,target_score,ruleset_id,ruleset_version,ruleset_snapshot,presentation_settings,game_phase,state_version,turn_deadline_at,created_at,updated_at,started_at,finished_at";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function applyRatingAfterFinish(gameId: string): Promise<void> {
  console.info("multiplayer finish committed", { source_game_id: gameId });
  try {
    const { data, error } = await getSupabaseAdmin().rpc("apply_rating_match", {
      p_source_game_id: gameId,
    });
    if (error) throw error;
    console.info("rating apply result", { source_game_id: gameId, status: data });
  } catch (error) {
    console.error("rating apply failed", { source_game_id: gameId, error });
  }
  await applyProgressionAfterFinish(gameId);
}

function ratingBotSeats(players: RoomPlayerRow[]) {
  return players.filter((seat) => seat.kind === "bot").map((seat) => {
    const snapshot = resolveBotRating(seat.bot_profile_id ?? undefined);
    return {
      seat_index: seat.seat_index,
      bot_profile_id: snapshot.botProfileId,
      bot_version: snapshot.botVersion,
      bot_rating_snapshot: snapshot.botRating,
    };
  });
}

export function fillEmptySeatsWithOfficialBots(
  players: RoomPlayerRow[],
  now: string,
  botProfile: GameBotProfile = newServerGameBotProfile(),
): RoomPlayerRow[] {
  const availableNames = BOT_NAME_POOL.filter(
    (name) => !players.some((player) => player.display_name === name),
  );
  return players.map((player, index) => player.kind === "empty" ? {
    ...player,
    kind: "bot" as const,
    bot_profile_id: botProfile,
    display_name: availableNames.shift() ?? `Bot ${index + 1}`,
    is_ready: true,
    is_connected: true,
    bot_takeover: false,
    last_seen_at: now,
  } : player);
}

export async function resolveRoomUsername(userId: string): Promise<string> {
  const { data, error } = await getSupabaseAdmin().from("profiles").select("username").eq("id", userId).maybeSingle();
  if (error) throw new MultiplayerError("Impossible de vérifier ton pseudo pour le moment.", 503, "profile_unavailable");
  const username = typeof data?.username === "string" ? data.username : "";
  if (validateUsername(username)) throw new MultiplayerError("Choisis d’abord ton pseudo dans ton profil.", 403, "profile_required");
  return cleanUsername(username);
}

function code(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => CODE_CHARS[byte % CODE_CHARS.length]).join("");
}

async function roomAndPlayers(roomId: string): Promise<RoomWithPlayers> {
  const db = getSupabaseAdmin();
  const [roomResult, playersResult] = await Promise.all([
    db.from("rooms").select(ROOM_COLUMNS).eq("id", roomId).maybeSingle(),
    db.from("room_players").select("*").eq("room_id", roomId).order("seat_index"),
  ]);
  if (roomResult.error) throw roomResult.error;
  if (playersResult.error) throw playersResult.error;
  if (!roomResult.data) throw new MultiplayerError("Table introuvable.", 404, "not_found");
  return { room: roomResult.data as RoomRow, players: (playersResult.data ?? []) as RoomPlayerRow[] };
}

async function serverState(roomId: string): Promise<GameState> {
  const { data, error } = await getSupabaseAdmin()
    .from("room_game_states").select("state").eq("room_id", roomId).maybeSingle();
  if (error) throw error;
  if (!data) throw new MultiplayerError("Cette table n'a pas d'état de jeu.", 409, "missing_state");
  return parseServerGameState(data.state);
}

async function publicRoomRatings(
  players: RoomPlayerRow[],
  viewerIsSeated: boolean,
): Promise<ReadonlyMap<string, RoomPlayerPublicRating>> {
  const userIds = players.flatMap((player) => player.kind === "human" && player.user_id ? [player.user_id] : []);
  if (!viewerIsSeated || userIds.length === 0) return new Map();
  try {
    const db = getSupabaseAdmin();
    const [ratingsResult, profilesResult] = await Promise.all([
      db.from("player_ratings").select("user_id,rating,rated_games").in("user_id", userIds),
      db.from("profiles").select("id,username").in("id", userIds),
    ]);
    if (ratingsResult.error) throw ratingsResult.error;
    if (profilesResult.error) throw profilesResult.error;
    const publicUserIds = new Set((profilesResult.data ?? []).flatMap((profile) =>
      typeof profile.username === "string" && profile.username.length > 0 ? [profile.id] : []));
    return new Map((ratingsResult.data ?? []).flatMap((row) => {
      if (!publicUserIds.has(row.user_id) || !Number.isSafeInteger(row.rating)
        || !Number.isSafeInteger(row.rated_games) || row.rated_games < 5) return [];
      return [[row.user_id, {
        is_ranked: true,
        rating: row.rating,
        rank: ratingRank(row.rating),
      } satisfies RoomPlayerPublicRating]];
    }));
  } catch (error) {
    console.error("room rating projection unavailable", { error });
    return new Map();
  }
}

export async function roomView(
  roomId: string,
  userId: string,
  nowMs = Date.now(),
): Promise<MultiplayerRoomView> {
  const result = await roomAndPlayers(roomId);
  const seatIndex = viewerSeatIndex(result.players, userId);
  const seat = seatIndex === null ? undefined : result.players.find((player) => player.seat_index === seatIndex);
  if (result.room.status !== "lobby" && seatIndex === null) {
    throw new MultiplayerError("Tu ne fais pas partie de cette table.", 403, "not_a_member");
  }
  if (result.room.status === "finished" && result.room.active_game_id) {
    await applyProgressionAfterFinish(result.room.active_game_id);
  }
  const [game, ratingsByUserId] = await Promise.all([
    seat && (result.room.status === "playing" || result.room.status === "finished")
      ? serverState(roomId).then((state) => toPlayerGameView(state, seat.seat_index))
      : Promise.resolve(null),
    publicRoomRatings(result.players, seatIndex !== null),
  ]);
  const { host_user_id: _hostUserId, active_game_id: _activeGameId, ...publicRoom } = result.room;
  void _hostUserId;
  void _activeGameId;
  return {
    room: { ...publicRoom, presentation_settings: normalizeMultiplayerTablePreferences(publicRoom.presentation_settings) },
    gameId: seatIndex !== null && (result.room.status === "playing" || result.room.status === "finished")
      ? result.room.active_game_id : null,
    players: projectRoomPlayers(result.players, nowMs, result.room.host_user_id, ratingsByUserId),
    isHost: result.room.host_user_id === userId,
    canClaimHost: canClaimRoomHost(result.room, result.players, userId, nowMs),
    viewerSeatIndex: seatIndex,
    game,
  };
}

export async function heartbeatRoomPresence(
  roomId: string,
  userId: string,
  now = new Date(),
): Promise<MultiplayerRoomView> {
  const db = getSupabaseAdmin();
  try {
    await recordPresenceHeartbeat(async (write) => {
      const { data, error } = await db
        .from("room_players")
        .update({
          is_connected: write.isConnected,
          bot_takeover: write.botTakeover,
          last_seen_at: write.lastSeenAt,
          updated_at: write.lastSeenAt,
        })
        .eq("room_id", write.roomId)
        .eq("user_id", write.userId)
        .eq("kind", "human")
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    }, { roomId, userId, now });
  } catch (error) {
    if (error instanceof PresenceMembershipError) {
      throw new MultiplayerError("Tu ne fais pas partie de cette table.", 403, "not_a_member");
    }
    throw error;
  }
  const current = await roomAndPlayers(roomId);
  const successor = disconnectedHostSuccessor(current.room, current.players, now.getTime());
  if (successor) await claimHost(roomId, successor, now.getTime());
  return roomView(roomId, userId, now.getTime());
}

async function commit(
  room: RoomRow,
  state: GameState | null,
  status: RoomRow["status"],
  players: RoomPlayerRow[] | null = null,
  timerPlayers: RoomPlayerRow[] = players ?? [],
  nowMs = Date.now(),
  hostUserId: string | null | undefined = undefined,
  activeGameId: string | undefined = undefined,
  forfeitingSeatIndex: RoomPlayerRow["seat_index"] | null = null,
  review?: BotReviewScenarioV1,
): Promise<void> {
  const resolvedGameId = activeGameId ?? room.active_game_id ?? (state?.phase === "game-over" ? crypto.randomUUID() : null);
  const archive = state?.phase === "game-over" && resolvedGameId
    ? buildMultiplayerArchive({
        gameId: resolvedGameId,
        room,
        state,
        players: timerPlayers,
        finishedAt: new Date(nowMs).toISOString(),
        forfeitingSeatIndex,
      })
    : null;
  await assertProgressionArchiveReady(archive);
  const startingGame = room.status === "lobby" && status === "playing" && activeGameId !== undefined;
  const { data, error } = await getSupabaseAdmin().rpc(startingGame ? "start_multiplayer_game" : "commit_room_state", {
    p_room_id: room.id,
    p_expected_version: room.state_version,
    p_state: state,
    p_status: status,
    p_game_phase: state?.phase ?? null,
    p_players: players,
    p_turn_deadline_at: turnDeadlineForState(state, timerPlayers, nowMs),
    p_host_user_id: hostUserId ?? null,
    p_update_host: hostUserId !== undefined,
    p_active_game_id: resolvedGameId,
    p_update_active_game: activeGameId !== undefined || (state?.phase === "game-over" && room.active_game_id === null),
    p_archive_game: archive?.game ?? null,
    p_archive_players: archive?.players ?? null,
    ...(startingGame ? {
      p_official_ruleset: CONTREE_KFFR_RULESET,
      p_rating_bots: ratingBotSeats(timerPlayers),
    } : {}),
  });
  if (error) throw error;
  if (data !== true) throw new MultiplayerError("La partie a changé. Recharge la table puis réessaie.", 409, "version_conflict");
  if (state && resolvedGameId) releaseLocalBotReview(`multi-${resolvedGameId}`, state, review);
  if (archive) await applyRatingAfterFinish(resolvedGameId!);
}

async function commitLobbySeatMove(input: {
  room: RoomRow;
  userId: string;
  seatIndex: RoomPlayerRow["seat_index"];
  displayName: string;
  now: string;
}): Promise<void> {
  const { data, error } = await getSupabaseAdmin().rpc("move_room_seat", {
    p_room_id: input.room.id,
    p_actor_user_id: input.userId,
    p_seat_index: input.seatIndex,
    p_display_name: input.displayName,
    p_expected_version: input.room.state_version,
    p_now: input.now,
  });
  if (error) throw error;
  if (data !== true) {
    throw new MultiplayerError(
      "La table ou la place a changé. Recharge puis réessaie.",
      409,
      "version_conflict",
    );
  }
}

async function claimHost(roomId: string, userId: string, nowMs: number): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin().rpc("claim_room_host", {
    p_room_id: roomId,
    p_claimant_user_id: userId,
    p_offline_before: new Date(nowMs - PRESENCE_OFFLINE_TIMEOUT_MS).toISOString(),
  });
  if (error) throw error;
  return data === true;
}

async function transferHost(input: {
  room: RoomRow;
  actorUserId: string;
  targetUserId: string;
  nowMs: number;
}): Promise<void> {
  const { data, error } = await getSupabaseAdmin().rpc("transfer_room_host", {
    p_room_id: input.room.id,
    p_actor_user_id: input.actorUserId,
    p_target_user_id: input.targetUserId,
    p_expected_version: input.room.state_version,
    p_online_after: new Date(input.nowMs - PRESENCE_OFFLINE_TIMEOUT_MS).toISOString(),
  });
  if (error) throw error;
  if (data !== true) {
    throw new MultiplayerError("Le transfert d'hôte n'est plus possible.", 409, "host_transfer_conflict");
  }
}

async function commitBotTakeover(input: {
  room: RoomRow;
  userId: string;
  seatIndex: RoomPlayerRow["seat_index"];
  state: GameState;
  players: RoomPlayerRow[];
  nowMs: number;
}): Promise<void> {
  const gameId = input.room.active_game_id ?? (input.state.phase === "game-over" ? crypto.randomUUID() : null);
  const archive = input.state.phase === "game-over" && gameId
    ? buildMultiplayerArchive({
        gameId, room: input.room, state: input.state, players: input.players,
        finishedAt: new Date(input.nowMs).toISOString(),
      })
    : null;
  await assertProgressionArchiveReady(archive);
  const { data, error } = await getSupabaseAdmin().rpc("enable_bot_takeover", {
    p_room_id: input.room.id,
    p_actor_user_id: input.userId,
    p_seat_index: input.seatIndex,
    p_expected_version: input.room.state_version,
    p_offline_before: new Date(input.nowMs - PRESENCE_OFFLINE_TIMEOUT_MS).toISOString(),
    p_state: input.state,
    p_status: input.state.phase === "game-over" ? "finished" : "playing",
    p_game_phase: input.state.phase,
    p_turn_deadline_at: turnDeadlineForState(input.state, input.players, Date.now()),
    p_active_game_id: gameId,
    p_archive_game: archive?.game ?? null,
    p_archive_players: archive?.players ?? null,
  });
  if (error) throw error;
  if (data !== true) {
    throw new MultiplayerError(
      "La table ou la présence du joueur a changé. Recharge puis réessaie.",
      409,
      "takeover_conflict",
    );
  }
  if (archive) await applyRatingAfterFinish(gameId!);
}

async function commitTimedOutTurn(input: {
  room: RoomRow;
  state: GameState;
  players: RoomPlayerRow[];
  review?: BotReviewScenarioV1;
}): Promise<boolean> {
  const nowMs = Date.now();
  const gameId = input.room.active_game_id ?? (input.state.phase === "game-over" ? crypto.randomUUID() : null);
  const archive = input.state.phase === "game-over" && gameId
    ? buildMultiplayerArchive({
        gameId, room: input.room, state: input.state, players: input.players,
        finishedAt: new Date(nowMs).toISOString(),
      })
    : null;
  await assertProgressionArchiveReady(archive);
  const { data, error } = await getSupabaseAdmin().rpc("commit_timed_out_turn", {
    p_room_id: input.room.id,
    p_expected_version: input.room.state_version,
    p_state: input.state,
    p_status: input.state.phase === "game-over" ? "finished" : "playing",
    p_game_phase: input.state.phase,
    p_turn_deadline_at: turnDeadlineForState(input.state, input.players, nowMs),
    p_active_game_id: gameId,
    p_archive_game: archive?.game ?? null,
    p_archive_players: archive?.players ?? null,
  });
  if (error) throw error;
  if (data === true && gameId) releaseLocalBotReview(`multi-${gameId}`, input.state, input.review);
  if (data === true && archive) await applyRatingAfterFinish(gameId!);
  return data === true;
}

async function rematchRoom(room: RoomRow, players: RoomPlayerRow[]): Promise<void> {
  const { data, error } = await getSupabaseAdmin().rpc("rematch_room", {
    p_room_id: room.id,
    p_expected_version: room.state_version,
    p_players: players,
  });
  if (error) throw error;
  if (data !== true) {
    throw new MultiplayerError(
      "La partie terminée n'est pas encore archivée ou la table a changé.",
      409,
      "rematch_conflict",
    );
  }
}

export async function tickRoom(
  roomId: string,
  userId: string,
  nowMs = Date.now(),
): Promise<MultiplayerRoomView> {
  const current = await roomAndPlayers(roomId);
  humanSeat(current.players, userId);
  if (current.room.status !== "playing") return roomView(roomId, userId, nowMs);
  const currentState = await serverState(roomId);
  const readyAt = botReadyAt(current.room, currentState, current.players);
  if (readyAt !== null) {
    if (nowMs >= readyAt) {
      let review: BotReviewScenarioV1 | undefined;
      const capture = localTacticalPlaytest() ? (scenario: BotReviewScenarioV1) => { review = scenario; } : undefined;
      const nextState = applySingleBotTurn(currentState, current.players,
        capture ? (state) => chooseRuntimeBotCard(state, capture) : undefined);
      try {
        await commit(current.room, nextState, nextState.phase === "game-over" ? "finished" : "playing",
          null, current.players, undefined, undefined, undefined, null, review);
      } catch (error) {
        if (!(error instanceof MultiplayerError) || error.code !== "version_conflict") throw error;
      }
    }
    return roomView(roomId, userId, nowMs);
  }
  if (!isTurnDeadlineExpired(current.room, nowMs)) {
    return roomView(roomId, userId, nowMs);
  }
  let review: BotReviewScenarioV1 | undefined;
  const capture = localTacticalPlaytest() ? (scenario: BotReviewScenarioV1) => { review = scenario; } : undefined;
  const state = applyTimedOutTurnIfExpired(
    current.room,
    currentState,
    current.players,
    nowMs,
    capture ? (state) => chooseRuntimeBotCard(state, capture) : undefined,
  );
  if (!state) return roomView(roomId, userId, nowMs);
  await commitTimedOutTurn({ room: current.room, state, players: current.players, review });
  return roomView(roomId, userId, nowMs);
}

export async function createRoom(input: {
  userId: string; rules: unknown;
}): Promise<MultiplayerRoomView> {
  const displayName = await resolveRoomUsername(input.userId);
  const db = getSupabaseAdmin();
  let fields: ReturnType<typeof buildRoomRulesFields>;
  try { fields = buildRoomRulesFields(input.rules); }
  catch (error) { throw new MultiplayerError(error instanceof Error ? error.message : "Règles invalides."); }
  let room: RoomRow | null = null;
  for (let attempt = 0; attempt < 8 && !room; attempt += 1) {
    const result = await db.from("rooms").insert({
      code: code(), host_user_id: input.userId, ...fields, status: "lobby",
      presentation_settings: DEFAULT_MULTIPLAYER_TABLE_PREFERENCES,
    }).select(ROOM_COLUMNS).single();
    if (!result.error) room = result.data as RoomRow;
    else if (result.error.code !== "23505") throw result.error;
  }
  if (!room) throw new MultiplayerError("Impossible de générer un code de table.", 500);
  const now = new Date().toISOString();
  const { error } = await db.from("room_players").insert([0, 1, 2, 3].map((seat) => ({
    room_id: room!.id, seat_index: seat, kind: seat === 0 ? "human" : "empty",
    user_id: seat === 0 ? input.userId : null, display_name: seat === 0 ? displayName : null,
    is_ready: false, is_connected: seat === 0, joined_at: seat === 0 ? now : null,
    bot_takeover: false, last_seen_at: seat === 0 ? now : null,
  })));
  if (error) {
    await db.from("rooms").delete().eq("id", room.id);
    throw error;
  }
  return roomView(room.id, input.userId);
}

export async function findRoomByCode(rawCode: unknown, userId: string): Promise<MultiplayerRoomView> {
  if (typeof rawCode !== "string" || !rawCode.trim()) throw new MultiplayerError("Code requis.");
  const { data, error } = await getSupabaseAdmin().from("rooms").select("id").eq("code", rawCode.trim().toUpperCase()).maybeSingle();
  if (error) throw error;
  if (!data) throw new MultiplayerError("Table introuvable.", 404, "not_found");
  return roomView(data.id, userId);
}

export async function executeIntent(roomId: string, userId: string, expectedVersion: number, intent: RoomIntent) {
  const current = await roomAndPlayers(roomId);
  if (intent.type !== "claim-host") requireVersion(current.room, expectedVersion);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();

  if (intent.type === "claim-host") {
    if (!canClaimRoomHost(current.room, current.players, userId, nowMs)) {
      throw new MultiplayerError(
        "L'hôte actuel est encore en ligne ou tu ne peux pas récupérer ce rôle.",
        409,
        "host_not_claimable",
      );
    }
    if (!await claimHost(roomId, userId, nowMs)) {
      throw new MultiplayerError(
        "Le rôle d'hôte n'est plus récupérable.",
        409,
        "host_claim_conflict",
      );
    }
  } else if (intent.type === "transfer-host") {
    const targetUserId = hostTransferTargetUserId({
      ...current,
      actorUserId: userId,
      targetSeatIndex: intent.targetSeatIndex,
      nowMs,
    });
    await transferHost({ room: current.room, actorUserId: userId, targetUserId, nowMs });
  } else if (intent.type === "forfeit-game") {
    const result = forfeitRoom({
      ...current, state: await serverState(roomId), userId, nowMs,
    });
    await commit(
      current.room,
      result.state,
      result.status,
      result.players,
      result.players,
      nowMs,
      result.nextHostUserId,
      undefined,
      result.forfeitingSeatIndex,
    );
  } else if (intent.type === "update-room-rules") {
    const prepared = prepareRoomRulesUpdate({ ...current, userId, rules: intent.rules });
    const ruleset = prepared.ruleset;
    const db = getSupabaseAdmin();
    const { data: updated, error } = await db.rpc("update_room_rules", {
      p_room_id: roomId,
      p_actor_user_id: userId,
      p_expected_version: current.room.state_version,
      p_ruleset_id: ruleset.id,
      p_ruleset_version: ruleset.version,
      p_ruleset_snapshot: ruleset,
      p_scoring_mode: normalizeGameSettings({ ruleset }).scoringMode,
      p_target_score: ruleset.game.targetScore,
    });
    if (error) throw error;
    if (!updated) throw new MultiplayerError("La table a changé ou les règles sont verrouillées. Recharge puis réessaie.", 409, "version_conflict");
  } else if (intent.type === "update-room-presentation") {
    const settings = prepareRoomPresentationUpdate({ ...current, userId, settings: intent.settings });
    const { data: updated, error } = await getSupabaseAdmin().rpc("update_room_presentation", {
      p_room_id: roomId,
      p_actor_user_id: userId,
      p_expected_version: current.room.state_version,
      p_settings: settings,
    });
    if (error) throw error;
    if (!updated) throw new MultiplayerError("La table a changé. Recharge puis réessaie.", 409, "version_conflict");
  } else if (intent.type === "game-action") {
    const state = applyAuthorizedAction({ ...current, state: await serverState(roomId), userId, expectedVersion, action: intent.action });
    await commit(current.room, state, state.phase === "game-over" ? "finished" : "playing", null, current.players);
  } else if (intent.type === "enable-bot-takeover") {
    requireHost(current.room, userId);
    if (current.room.status !== "playing") {
      throw new MultiplayerError("Le remplacement temporaire n'est disponible que pendant une partie.", 409, "wrong_room_status");
    }
    const players = enableBotTakeover(current.players, intent.seatIndex, nowMs);
    const state = await serverState(roomId);
    await commitBotTakeover({
      room: current.room, userId, seatIndex: intent.seatIndex, state, players, nowMs,
    });
  } else if (intent.type === "next-round") {
    humanSeat(current.players, userId);
    const state = await serverState(roomId);
    if (state.phase !== "finished") throw new MultiplayerError("La manche n'est pas terminée.", 409, "wrong_phase");
    const { startNextRound } = await import("@/engine/game");
    const nextState = startNextRound(state, Math.random);
    await commit(current.room, nextState, "playing", null, current.players);
  } else if (intent.type === "start-game") {
    requireHost(current.room, userId);
    if (current.room.status !== "lobby") throw new MultiplayerError("La table n'est pas dans le lobby.", 409);
    if (current.players.some((p) => p.kind === "human" && !p.is_ready)) throw new MultiplayerError("Tous les joueurs humains doivent être prêts.");
    const botProfile = newServerGameBotProfile();
    const players = fillEmptySeatsWithOfficialBots(current.players, now, botProfile);
    const names = Object.fromEntries(players.map((p) => [p.seat_index, p.display_name ?? `Joueur ${p.seat_index + 1}`])) as GameState["playerNames"];
    const storedRules = resolveRoomRules(current.room);
    const state = {
      ...createInitialGame(Math.random, normalizeGameSettings({ ruleset: storedRules })),
      botProfile,
      playerNames: names,
    };
    await commit(
      current.room,
      state,
      state.phase === "game-over" ? "finished" : "playing",
      players,
      players,
      nowMs,
      undefined,
      crypto.randomUUID(),
    );
  } else if (intent.type === "rematch") {
    requireHost(current.room, userId);
    if (current.room.status !== "finished") {
      throw new MultiplayerError("La partie doit être terminée avant de rejouer.", 409, "wrong_room_status");
    }
    const state = await serverState(roomId);
    if (state.phase !== "game-over") {
      throw new MultiplayerError("La partie n'est pas terminée.", 409, "wrong_phase");
    }
    await rematchRoom(current.room, prepareRematchPlayers(current.players));
  } else if (intent.type === "reset-room") {
    requireHost(current.room, userId);
    if (current.room.status !== "lobby") {
      throw new MultiplayerError("Utilise Rejouer après une partie terminée.", 409, "wrong_room_status");
    }
    const players = resetRoomPlayers(current.players);
    await commit(current.room, null, "lobby", players);
  } else if (intent.type === "set-ready") {
    if (current.room.status !== "lobby") throw new MultiplayerError("La table n'est pas dans le lobby.", 409);
    const players = setLobbyReady(current.players, userId, intent.ready, now);
    await commit(current.room, null, "lobby", players);
  } else if (intent.type === "leave-seat") {
    if (current.room.status !== "lobby") throw new MultiplayerError("La place ne peut être quittée qu'au lobby.", 409);
    const players = leaveLobbySeat(current.players, userId, now);
    const successor = current.room.host_user_id === userId
      ? nextHostUserId(players, userId, nowMs)
      : undefined;
    await commit(current.room, null, "lobby", players, players, nowMs, successor);
  } else if (intent.type === "join-seat") {
    requireLobbySeatChange(current.room);
    const displayName = await resolveRoomUsername(userId);
    joinLobbySeat({
      players: current.players, userId, seatIndex: intent.seatIndex,
      displayName, now,
    });
    await commitLobbySeatMove({
      room: current.room,
      userId,
      seatIndex: intent.seatIndex,
      displayName,
      now,
    });
  }
  return roomView(roomId, userId);
}
