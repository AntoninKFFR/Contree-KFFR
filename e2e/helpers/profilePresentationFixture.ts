import type { Page } from "@playwright/test";
import type { PlayerId, RoundHistoryEntry, TeamId } from "../../engine/types";
import { ratingRank } from "../../lib/rating/formulaV1";
import { installHomeProgressionFixture } from "./homeProgressionFixture";
import { fixtureSupabaseOrigin } from "./supabaseFixture";

const bids = [80, 90, 100, 110, 120, 130, 140, 150, 160] as const;
const suits = ["hearts", "spades", "diamonds", "clubs"] as const;

function rounds(game: number, count: number): RoundHistoryEntry[] {
  return Array.from({ length: count }, (_, round) => {
    const index = game * count + round;
    const playerId = ((index + game) % 4) as PlayerId;
    const teamId = (playerId % 2) as TeamId;
    const value = bids[(index * 2 + game) % bids.length];
    const success = index % 4 !== 2;
    const takerPoints = success ? value + 16 : value - (5 + index % 21);
    return {
      roundNumber: round + 1,
      totalScoreAfterRound: { 0: 0, 1: 0 },
      result: {
        kind: "played",
        contract: { kind: "points", playerId, teamId, value, status: "normal", trump: suits[round % 4] },
        takerPoints, defenderPoints: Math.max(0, 162 - takerPoints), contractSucceeded: success,
        capotTeam: index % 19 === 0 ? teamId : null, tenDeDerTeam: (index % 2) as TeamId,
        scoringMode: "ffb", multiplier: 1, trickPointsByTeam: { 0: 100, 1: 62 },
        announcementPointsByTeam: { 0: 0, 1: 0 }, belotePointsByTeam: { 0: 0, 1: 0 },
        totalPointsByTeam: { 0: 100, 1: 62 }, roundScore: { 0: 100, 1: 62 },
      },
    };
  });
}

export async function installProfilePresentationFixture(page: Page, options: {
  theme?: "light" | "dark"; empty?: boolean; historyError?: boolean; signedOut?: boolean; longName?: boolean;
} = {}) {
  const username = options.longName ? "ProfilTrèsLong".repeat(2) + "EnTest" : "Antonin";
  await installHomeProgressionFixture(page, {
    theme: options.theme, authenticated: !options.signedOut, username, xp: options.empty ? 0 : 3060, standalone: false,
  });
  const date = (index: number) => new Date(Date.UTC(2026, 8, index + 1, 12)).toISOString();
  const multiplayer = Array.from({ length: 18 }, (_, index) => ({
    id: `multi-${index}`, started_at: date(index), finished_at: date(index),
    scoring_mode: "ffb", target_score: 1000, team_0_score: 1000, team_1_score: 760,
    winner_team: index % 3 === 1 ? 1 : 0, viewer_seat_index: 0, players: [],
    end_reason: "score", forfeiting_team: null, round_count: 7, round_history: rounds(index, 7),
  }));
  const solo = Array.from({ length: 3 }, (_, index) => ({
    id: `solo-${index}`, created_at: date(index), won: index !== 1, scoring_mode: "ffb",
    player_score: 1000, bot_score: 700, target_score: 1000, bot_summary: null, round_history: rounds(index, 5),
  }));
  await page.route(fixtureSupabaseOrigin + "/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const history = path.endsWith("/get_my_multiplayer_history") || path.endsWith("/games");
    const rating = path.endsWith("/get_my_rating_summary");
    if (!history && !rating) { await route.fallback(); return; }
    const headers = {
      "Access-Control-Allow-Origin": request.headers().origin ?? "*",
      "Access-Control-Allow-Headers": request.headers()["access-control-request-headers"] ?? "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (request.method() === "OPTIONS") { await route.fulfill({ status: 204, headers }); return; }
    if (history && options.historyError) { await route.fulfill({ status: 500, json: { message: "Historique indisponible" }, headers }); return; }
    const ranked = { rating: 1248, rated_games: 18, wins: 12, losses: 6, forfeits: 0, peak_rating: 1276, rank: ratingRank(1248), position: 11, placement_games: 5, is_ranked: true, pending_matches: 0 };
    const placement = { rating: 1000, rated_games: 0, wins: 0, losses: 0, forfeits: 0, peak_rating: 1000, rank: null, position: null, placement_games: 0, is_ranked: false, pending_matches: 0 };
    const data = rating ? (options.empty ? placement : ranked) : options.empty ? [] : path.endsWith("/games") ? solo : multiplayer;
    await route.fulfill({ status: 200, json: data, headers });
  });
  return { username };
}
