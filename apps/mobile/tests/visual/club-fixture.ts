// Test-only wire responses. Production Metro excludes this entire directory.
import { createClient } from "@supabase/supabase-js";
import { ratingRank } from "../../../../lib/rating/formulaV1";
import { permanentMissionKeys } from "../../../../lib/progression/permanentMissions";
import parity from "../parity/states.json";
const entries = Array.from({ length: 7 }, (_, i) => ({ username: `Joueur Club ${i + 1}`, rating: 1248 - i * 10, rank: ratingRank(1248 - i * 10), position: i + 1 }));
const summary = { rating: 1248, rated_games: 5, wins: 3, losses: 2, forfeits: 0, peak_rating: 1248, rank: ratingRank(1248), position: 1, placement_games: 5, is_ranked: true, pending_matches: 0 };
export const clubFixture = new URLSearchParams(location.search).has("club") ? createClient("http://127.0.0.1:54321", "fixture-public-key", {
  accessToken: async () => "test-only", auth: { persistSession: false }, global: { fetch: async (url, init) => {
    if (new URLSearchParams(location.search).get("club") === "error") return new Response("{}", { status: 503 });
    const path = new URL(String(url)).pathname, args = init?.body ? JSON.parse(String(init.body)) : {};
    let data: unknown = [];
    if (path.endsWith("get_my_rating_summary")) data = summary;
    else if (path.endsWith("get_rating_leaderboard")) data = entries.slice(args.p_offset, args.p_offset + args.p_limit);
    else if (path.endsWith("get_my_progression")) data = { total_xp: 640 };
    else if (path.endsWith("get_my_weekly_missions")) data = { catalogVersion: 1, weekStart: "2026-12-07", serverNow: "2026-12-08T12:00:00Z", nextResetAt: "2026-12-13T23:00:00Z", missions: ["regular_games", "wins", "training_series"].map(key => ({ key, target: 5, progress: 2, rewardXp: 200, completed: false, completedAt: null })) };
    else if (path.endsWith("get_my_permanent_missions")) data = permanentMissionKeys.map(key => ({ key, rewardXp: 200, completed: false, completedAt: null }));
    else if (path.endsWith("/games")) data = Array.from({ length: 5 }, (_, i) => ({ id: `test-game-${i}`, created_at: `2026-12-0${7 - i}T12:00:00Z`, won: i % 2 === 0, scoring_mode: "ffb", player_score: 1020, bot_score: 840, target_score: 1000, bot_summary: "Partie locale de test", round_history: parity.result.state.roundHistory, player_names: parity.result.state.playerNames }));
    return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
  } },
}) : null;
