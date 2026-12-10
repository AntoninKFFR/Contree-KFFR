import React from "react";
import type { PlayerId } from "@/engine/types";
import { usePlayerPreferences } from "@/components/settings/PlayerPreferencesProvider";
import { RankEmblem } from "@/components/rating/RankEmblem";

type PlayerPanelProps = {
  playerId: PlayerId;
  name: string;
  isConnected?: boolean;
  isBotTakeover?: boolean;
  isCurrent: boolean;
  hasLead: boolean;
  turnSecondsRemaining?: number | null;
  cardsRemaining?: number;
  isHost?: boolean;
  isRanked?: boolean;
  rating?: number | null;
  rank?: string | null;
};

export function PlayerPanel({
  playerId,
  name,
  hasLead,
  turnSecondsRemaining = null,
  isBotTakeover = false,
  isConnected,
  isCurrent,
  isHost = false,
  isRanked = false,
  rating = null,
  rank = null,
}: PlayerPanelProps) {
  const { effectiveReducedMotion, preferences } = usePlayerPreferences();
  const highlight = isCurrent && preferences.assistance.showTurnIndicator;
  return (
    <div
      aria-current={highlight ? "true" : undefined}
      data-player-id={playerId}
      className={[
        "coinche-player-panel flex min-h-10 min-w-20 items-center justify-center club-table-on-felt px-2.5 py-1.5 text-center sm:min-h-12 sm:min-w-28 sm:px-3",
        highlight ? "coinche-turn-pulse" : "",
        highlight && !effectiveReducedMotion ? "transition-shadow" : "",
      ].join(" ")}
    >
      <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        {isRanked && rating !== null ? <RankEmblem decorative rating={rating} size="xs" /> : null}
        <div className="coinche-player-content min-w-0">
          <div className="coinche-player-identity flex items-center justify-center gap-1">
            <p title={name} className="coinche-player-name max-w-[58px] truncate text-[11px] font-bold sm:max-w-24 sm:text-sm">{name}</p>
            {hasLead ? <span className="coinche-player-lead shrink-0 club-table-seat-tag px-1 text-[10px] font-semibold">P</span> : null}
            {isHost ? <span className="coinche-player-host club-table-seat-tag px-1.5 py-0.5 text-[7px] font-semibold sm:text-[8px]">Hôte</span> : null}
          </div>
          {isConnected !== undefined ? (
            <p className="flex items-center justify-center gap-1 text-[8px] font-semibold club-table-on-felt-muted sm:text-[9px]">
              <span
                aria-hidden="true"
                className="club-table-connection h-1.5 w-1.5 rounded-full" data-connected={isConnected || undefined}
              />
              {isBotTakeover ? "Bot temporaire" : isConnected ? "En ligne" : "Hors ligne"}
            </p>
          ) : null}
          {isConnected !== undefined && isRanked && rank?.trim() ? <p className="hidden max-w-24 truncate text-[8px] font-bold club-table-on-felt-muted sm:block">{rank}</p> : null}
        </div>
        {isCurrent && turnSecondsRemaining !== null ? <span aria-label={`${turnSecondsRemaining} secondes restantes avant le coup automatique`} aria-live="off" className={`club-table-seat-tag whitespace-nowrap px-1 py-0.5 text-[10px] font-semibold ${turnSecondsRemaining <= 10 ? "club-table-seat-tag-urgent" : ""}`} role="timer">⏱ {turnSecondsRemaining} s</span> : null}
      </div>
    </div>
  );
}
