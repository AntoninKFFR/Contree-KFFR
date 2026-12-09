import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserMultiplayerGames } from "@/lib/multiplayerHistory";
import { getMyRatingMatchResult } from "./queries";

export type RatingHistoryPoint = { gameId: string; finishedAt: string; rating: number };

const HISTORY_LIMIT = 12;

/** Points are official post-match ratings, displayed in game finish order. */
export async function getRecentRatingHistory(supabase: SupabaseClient, signal: AbortSignal): Promise<RatingHistoryPoint[]> {
  const { data: games, error } = await getUserMultiplayerGames(supabase);
  if (error) throw error;
  signal.throwIfAborted();
  const recent = [...games].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at)).slice(0, HISTORY_LIMIT).reverse();
  const matches = await Promise.all(recent.map(async game => ({ game, result: await getMyRatingMatchResult(supabase, game.id) })));
  signal.throwIfAborted();
  return matches.flatMap(({ game, result }) => result?.status === "applied" && result.ratingAfter !== null
    ? [{ gameId: game.id, finishedAt: game.finished_at, rating: result.ratingAfter }] : []);
}
