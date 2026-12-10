"use client";
import { formatBidLabel, formatFinalContract, dominantBidPlayerId, type AnnouncementBubbleContent } from "@/lib/solo/tableAnnouncements";

import React, { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CardView } from "@/components/CardView";
import { PlayerPanel } from "@/components/PlayerPanel";
import { usePlayerPreferences } from "@/components/settings/PlayerPreferencesProvider";
import { formatContractLabel } from "@/engine/contractMode";
import { getContractProgress, getPublicRoundPoints } from "@/engine/contractProgress";
import { inactivePlayerId as inactivePlayerForState } from "@/engine/activePlayers";
import { playerName, teamName } from "@/engine/players";
import { playerTeam } from "@/engine/rules";
import type {
  Bid,
  CompletedTrick,
  GameState,
  PlayedCard,
  PlayerId,
} from "@/engine/types";
import type { PlayerGameView } from "@/engine/views";
import { playPreferenceSound } from "@/lib/preferences/audio";
import { getTrickPresentationPolicy, isPreferenceAnimationEnabled } from "@/lib/preferences/presentation";
import type { RoomPlayerView } from "@/lib/roomTypes";
import {
  observeCompletedTricks,
  currentTrickLeaderId,
  planTrickLayerPresentations,
  playedCardKey,
  selectTrickLayers,
  type CardPresentation,
  type PresentedTrick,
  type TrickObservation,
  pendingTricksForState,
  isResultPresentationPending,
  scheduleTrickCollection,
} from "@/lib/trickPresentation";

type GameTableState = GameState | PlayerGameView;
import { tableSeatsFor, type TableSeats } from "@/lib/solo/tableSeats";
export { tableSeatsFor } from "@/lib/solo/tableSeats";

export function inactivePlayerMessage(state: GameTableState): string | null {
  const inactive = "inactivePlayerId" in state ? state.inactivePlayerId : inactivePlayerForState(state);
  return inactive === null ? null : `${playerName(inactive, state.playerNames)} ne joue pas cette donne.`;
}

type GameTableProps = {
  state: GameTableState;
  hand?: ReactNode;
  biddingControls?: ReactNode;
  immersiveMobileLandscape?: boolean;
  players?: RoomPlayerView[];
  presentationScope?: string;
  showLiveScore?: boolean;
  minimalHud?: boolean;
  turnSecondsRemaining?: number | null;
  trickPresentationPolicy?: { autoCollect: boolean; delayMs: number };
  optimisticCard?: PlayedCard | null;
  onAutoCollectComplete?: (trickKey: string) => void;
  completion?: ReactNode;
  replaceWithCompletion?: boolean;
  onCompletionVisibilityChange?: (visible: boolean) => void;
};

function latestBidKey(roundNumber: number, bids: Bid[]): string | null {
  const latestBid = bids.at(-1);

  if (!latestBid) return null;

  if (latestBid.action === "bid" || latestBid.action === "capot" || latestBid.action === "generale") {
    const amount = latestBid.action === "capot" ? "capot" : latestBid.action === "generale" ? "generale" : latestBid.value;
    return `${roundNumber}-${bids.length}-${latestBid.playerId}-${latestBid.action}-${amount}-${latestBid.trump}`;
  }

  return `${roundNumber}-${bids.length}-${latestBid.playerId}-${latestBid.action}`;
}

function bidKey(roundNumber: number, bidsLength: number, bid: Bid): string {
  if (bid.action === "bid" || bid.action === "capot" || bid.action === "generale") {
    const amount = bid.action === "capot" ? "capot" : bid.action === "generale" ? "generale" : bid.value;
    return `${roundNumber}-${bidsLength}-${bid.playerId}-${bid.action}-${amount}-${bid.trump}`;
  }

  return `${roundNumber}-${bidsLength}-${bid.playerId}-${bid.action}`;
}

function trickCollectionOffset(winnerId: PlayerId, seats: TableSeats): { x: string; y: string } {
  if (winnerId === seats.top) return { x: "0px", y: "calc(-40vh + 2rem)" };
  if (winnerId === seats.left) return { x: "calc(-50vw + 5rem)", y: "0px" };
  if (winnerId === seats.right) return { x: "calc(50vw - 5rem)", y: "0px" };
  return { x: "0px", y: "32vh" };
}

function TrickCard({ played, position, animate, order, showDetails = false }: {
  played: PlayedCard; position: keyof TableSeats; animate: boolean; order: number; showDetails?: boolean;
}) {
  return (
    <div className={`coinche-trick-card coinche-trick-card--${position}`} data-player-id={played.playerId} data-play-order={order} style={{ zIndex: order }}>
      <CardView card={played.card} className={animate ? `coinche-card-play-from-${position}` : ""} disabled muted={false} size="compact" />
      {showDetails ? <>
        <span aria-label={`Carte ${order}`} className="club-table-trick-order absolute -right-2 -top-2 flex size-5 items-center justify-center text-[10px] font-semibold">{order}</span>
      </> : null}
    </div>
  );
}

function TrickCenter({ cards, seats, animatedKeys, showDetails = false }: {
  cards: PlayedCard[]; seats: TableSeats; animatedKeys: ReadonlySet<string>; showDetails?: boolean;
}) {
  return (
    <div data-card-count={cards.length} aria-label={showDetails ? "Cartes du dernier pli" : "Cartes du pli"} className="coinche-trick-area absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2">
      {cards.map((played, index) => {
        const position = (Object.keys(seats) as (keyof TableSeats)[]).find((seat) => seats[seat] === played.playerId)!;
        const key = playedCardKey(played);
        return <TrickCard animate={animatedKeys.has(key)} key={key} order={index + 1} played={played} position={position}
          showDetails={showDetails} />;
      })}
    </div>
  );
}

export function LastTrickTable({ trick, seats, nameFor, onClose }: {
  trick: CompletedTrick; seats: TableSeats; nameFor: (playerId: PlayerId) => string; onClose: () => void;
}) {
  return <div aria-label="Dernier pli" className="coinche-last-trick club-table-trick absolute inset-2 z-40">
    <div className="club-table-trick-content">
      <header><h2>Dernier pli</h2><button aria-label="Fermer" onClick={onClose} type="button">×</button></header>
      <p className="coinche-last-trick-result">{nameFor(trick.winnerId)} gagne · {trick.points} points</p>
      <div className="coinche-last-trick-cards relative h-48 w-56 max-w-full shrink-0"><TrickCenter animatedKeys={new Set()} cards={trick.cards} seats={seats} showDetails /></div>
    </div>
  </div>;
}

function AnnouncementBubble({
  content,
  animate,
  className,
  isDominant,
}: {
  content: AnnouncementBubbleContent;
  animate: boolean;
  className: string;
  isDominant: boolean;
}) {
  const { effectiveReducedMotion, preferences } = usePlayerPreferences();
  const shouldAnimate = animate && isPreferenceAnimationEnabled(preferences, "bidding", effectiveReducedMotion);
  return (
    <div
      className={["club-table-announcement pointer-events-none absolute z-10", className, shouldAnimate ? "coinche-bid-bubble-enter" : ""].join(" ")}
      data-dominant={isDominant && content.tone === "accent" || undefined}
      data-tone={content.tone}
    >
      <p>{content.label}</p>
      {content.detail && <small>{content.detail}</small>}
    </div>
  );
}

function bubblePositionClasses(playerId: PlayerId): string {
  switch (playerId) {
    case 2:
      return "left-1/2 top-full mt-1 -translate-x-1/2 sm:left-full sm:top-1/2 sm:ml-2 sm:mt-0 sm:-translate-y-1/2 sm:translate-x-0";
    case 3:
      return "left-full top-1/2 ml-1 -translate-y-1/2 sm:left-full sm:ml-2";
    case 1:
      return "right-full top-1/2 mr-1 -translate-y-1/2 sm:right-full sm:mr-2";
    case 0:
      return "left-1/2 bottom-full mb-1 -translate-x-1/2 sm:left-full sm:bottom-auto sm:top-1/2 sm:mb-0 sm:ml-2 sm:-translate-y-1/2 sm:translate-x-0";
  }
}

function RoundHelpOverlay({ state, showLiveScore }: { state: GameTableState; showLiveScore: boolean }) {
  const { preferences } = usePlayerPreferences();
  const teamFor = (teamId: 0 | 1) => teamName(teamId, state.playerNames);
  const livePoints = getPublicRoundPoints(state);
  const progress = preferences.assistance.showContractProgress ? getContractProgress(state) : null;

  return (
    <aside className="club-table-points club-table-on-felt pointer-events-none absolute right-3 top-3 z-10" aria-label="Aide au score">
      {showLiveScore && <>
        <h2>Points en direct</h2>
        <dl>{([0, 1] as const).map(team => <div key={team}>
          <dt title={teamFor(team)}>{teamFor(team)}</dt><dd>{livePoints[team]}</dd>
        </div>)}</dl>
      </>}
      {progress && <dl className="club-table-contract-progress"><div><dt>Progression du contrat</dt><dd>{progress.takerPoints} / {progress.target}</dd></div></dl>}
    </aside>
  );
}

function GameHud({
  bottomPlayerId,
  state,
  showLiveScore = false,
  showProgress = false,
}: {
  state: GameTableState;
  bottomPlayerId: PlayerId;
  showLiveScore?: boolean;
  showProgress?: boolean;
}) {
  const contractText = state.contract
    ? `${formatContractLabel(state.contract)}${state.contract.status === "coinched" ? " · Coinché" : state.contract.status === "surcoinched" ? " · Surcoinché" : ""}`
    : "Annonces";
  const inactiveMessage = inactivePlayerMessage(state);
  const us = playerTeam(bottomPlayerId);
  const them = us === 0 ? 1 : 0;
  const livePoints = showLiveScore ? getPublicRoundPoints(state) : null;
  const progress = showProgress && state.phase === "playing" ? getContractProgress(state) : null;

  return (
    <>
      <div className="coinche-table-hud pointer-events-none absolute left-2 top-2 z-10 club-table-on-felt px-2.5 py-2 sm:left-4 sm:top-4 sm:px-3">
        <div className="flex items-center gap-2 text-[10px] font-semibold sm:text-xs">
          <span>Nous {state.totalScore[us]}</span><span className="club-table-on-felt-muted">—</span><span>Eux {state.totalScore[them]}</span>
          <span title={contractText} className="coinche-hud-contract club-table-on-felt-muted ml-1 max-w-28 truncate text-[9px] sm:max-w-40">{contractText}</span>
        </div>
        {inactiveMessage ? <p className="club-table-on-felt-muted text-[9px]">{inactiveMessage}</p> : null}
      </div>
      {(livePoints || progress) && <div className="coinche-live-score pointer-events-none absolute z-10 club-table-on-felt px-2 py-1 text-[10px] font-semibold">
        {livePoints && <div aria-label="Points en direct" className="flex items-center gap-2">
          <span className="club-table-on-felt-muted text-[9px]">Direct</span><span>Nous {livePoints[us]}</span><span>Eux {livePoints[them]}</span>
        </div>}
        {progress && <p aria-label="Progression du contrat" className="club-table-progress-inline">
          <span className="club-table-on-felt-muted">Contrat</span><span>{progress.takerPoints} / {progress.target}</span>
        </p>}
      </div>}
    </>
  );
}

export function GameTable({
  state,
  hand,
  biddingControls,
  immersiveMobileLandscape = false,
  players,
  minimalHud = false,
  presentationScope = "game",
  showLiveScore = false,
  turnSecondsRemaining = null,
  trickPresentationPolicy,
  optimisticCard,
  onAutoCollectComplete,
  completion,
  replaceWithCompletion = false,
  onCompletionVisibilityChange,
}: GameTableProps) {
  const { effectiveReducedMotion, preferences } = usePlayerPreferences();
  const observationRef = useRef<TrickObservation | null>(null);
  const cardPresentationRef = useRef<Map<string, CardPresentation>>(new Map());
  const soundPreferencesRef = useRef(preferences);
  const soundObservationRef = useRef<{ bids: number; plays: number; round: number; scope: string } | null>(null);
  const pendingTricksRef = useRef<PresentedTrick[]>([]);
  const autoCollectedKeyRef = useRef<string | null>(null);
  const onAutoCollectCompleteRef = useRef(onAutoCollectComplete);
  const [animatedCompletedTrick, setAnimatedCompletedTrick] = useState<PresentedTrick | null>(
    null,
  );
  const [showLastTrick, setShowLastTrick] = useState(false);
  const [presentationActive, setPresentationActive] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  const seats = tableSeatsFor(state);
  const completionInput = { completedTricks: state.completedTricks, roundNumber: state.roundNumber, scope: presentationScope };
  const completionTransition = observeCompletedTricks(observationRef.current, completionInput);
  const presentationQueue = !presentationActive || completionTransition.reset ? [] : pendingTricksForState(
    [...(animatedCompletedTrick ? [animatedCompletedTrick] : []), ...pendingTricksRef.current], completionTransition.additions, state,
  );
  const presentedTrick = presentationQueue[0] ?? null;
  const resultVisible = Boolean(completion) && !isResultPresentationPending(state, presentedTrick);
  useLayoutEffect(() => { onCompletionVisibilityChange?.(resultVisible); }, [onCompletionVisibilityChange, resultVisible]);
  useEffect(() => { onAutoCollectCompleteRef.current = onAutoCollectComplete; }, [onAutoCollectComplete]);
  useEffect(() => {
    const collectedKey = autoCollectedKeyRef.current;
    if (!collectedKey || presentedTrick?.key === collectedKey) return;
    autoCollectedKeyRef.current = null;
    onAutoCollectCompleteRef.current?.(collectedKey);
  }, [presentedTrick?.key]);
  const trickLayers = selectTrickLayers({
    scope: presentationScope, roundNumber: state.roundNumber, completedCount: state.completedTricks.length,
    currentCards: state.currentTrick.cards, presented: presentedTrick,
    followingCompletedTricks: presentedTrick ? state.completedTricks.slice(presentedTrick.trickIndex) : [],
    optimisticCard,
  });
  const effectiveTrickPresentationPolicy = trickPresentationPolicy ?? getTrickPresentationPolicy(preferences);
  const cardPlayEnabled = effectiveTrickPresentationPolicy.delayMs > 0 && isPreferenceAnimationEnabled(preferences, "card-play", effectiveReducedMotion);
  const cardPresentations = planTrickLayerPresentations(cardPresentationRef.current, trickLayers, cardPlayEnabled);
  const leadPlayerId = currentTrickLeaderId(state);
  useEffect(() => { cardPresentationRef.current = cardPresentations; });
  const nameFor = (playerId: PlayerId) => playerName(playerId, state.playerNames);
  const inactiveMessage = inactivePlayerMessage(state);
  const connectionFor = (playerId: PlayerId) => {
    const player = players?.find((candidate) => candidate.seat_index === playerId);
    return player?.kind === "human" ? player.is_connected : undefined;
  };
  const roomPlayerFor = (playerId: PlayerId) => players?.find((candidate) => candidate.seat_index === playerId);
  const takeoverFor = (playerId: PlayerId) =>
    players?.find((candidate) => candidate.seat_index === playerId)?.bot_takeover ?? false;
  const hostFor = (playerId: PlayerId) => players?.find((candidate) => candidate.seat_index === playerId)?.is_host ?? false;
  const cardsFor = (playerId: PlayerId) => "handCounts" in state ? state.handCounts[playerId] : state.hands[playerId].length;
  const latestBid = state.bids.at(-1) ?? null;
  const latestBidIdentity = latestBidKey(state.roundNumber, state.bids);
  const dominantPlayerId = useMemo(() => dominantBidPlayerId(state.bids), [state.bids]);
  const finalAnnouncement =
    state.phase === "bidding" || !state.contract ? null : formatFinalContract(state.contract);
  const biddingAnnouncements = useMemo(() => {
    const announcements: Partial<
      Record<PlayerId, { content: AnnouncementBubbleContent; bubbleKey: string }>
    > = {};

    state.bids.forEach((bid, index) => {
      announcements[bid.playerId] = {
        content: formatBidLabel(bid),
        bubbleKey: bidKey(state.roundNumber, index + 1, bid),
      };
    });

    return announcements;
  }, [state.bids, state.roundNumber]);

  function announcementFor(
    playerId: PlayerId,
  ): { content: AnnouncementBubbleContent; animate: boolean; bubbleKey: string; isDominant: boolean } | null {
    if (state.phase === "bidding") {
      const playerAnnouncement = biddingAnnouncements[playerId];

      if (!playerAnnouncement) {
        return null;
      }

      return {
        content: playerAnnouncement.content,
        animate: latestBid?.playerId === playerId && playerAnnouncement.bubbleKey === latestBidIdentity,
        bubbleKey: playerAnnouncement.bubbleKey,
        isDominant: dominantPlayerId === playerId,
      };
    }

    if (finalAnnouncement && state.contract?.playerId === playerId) {
      return {
        content: finalAnnouncement,
        animate: false,
        bubbleKey: `contract-${state.roundNumber}-${state.contract.playerId}-${state.contract.value}-${state.contract.trump}-${state.contract.status}`,
        isDominant: true,
      };
    }

    return null;
  }

  const topAnnouncement = announcementFor(seats.top);
  const leftAnnouncement = announcementFor(seats.left);
  const rightAnnouncement = announcementFor(seats.right);
  const bottomAnnouncement = announcementFor(seats.bottom);
  useEffect(() => {
    soundPreferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    const next = {
      bids: state.bids.length,
      plays: state.completedTricks.reduce((total, trick) => total + trick.cards.length, 0) + state.currentTrick.cards.length,
      round: state.roundNumber,
      scope: presentationScope,
    };
    const previous = soundObservationRef.current;
    soundObservationRef.current = next;
    if (!previous || previous.round !== next.round || previous.scope !== next.scope) return;
    if (next.bids > previous.bids) playPreferenceSound("bid", soundPreferencesRef.current);
    if (next.plays > previous.plays) playPreferenceSound("card-play", soundPreferencesRef.current);
  }, [presentationScope, state.bids.length, state.completedTricks, state.currentTrick.cards.length, state.roundNumber]);

  useEffect(() => {
    const transition = observeCompletedTricks(observationRef.current, {
      completedTricks: state.completedTricks,
      roundNumber: state.roundNumber,
      scope: presentationScope,
    });
    observationRef.current = transition.observation;
    if (transition.reset || !presentationActive) {
      pendingTricksRef.current = [];
      autoCollectedKeyRef.current = null;
      setAnimatedCompletedTrick(null);
      setShowLastTrick(false);
      return;
    }
    setAnimatedCompletedTrick((current) => {
      const queue = pendingTricksForState([...(current ? [current] : []), ...pendingTricksRef.current], transition.additions, { phase: state.phase, endReason: state.endReason, completedTricks: state.completedTricks });
      pendingTricksRef.current = queue.slice(1);
      return queue[0] ?? null;
    });
  }, [presentationActive, presentationScope, state.completedTricks, state.roundNumber, state.phase, state.endReason]);

  useLayoutEffect(() => {
    // A foreground reload must use the latest state, not replay a hidden queue.
    const reset = () => {
      observationRef.current = { scope: presentationScope, roundNumber: state.roundNumber, completedCount: state.completedTricks.length };
      pendingTricksRef.current = []; autoCollectedKeyRef.current = null; setPresentationActive(document.visibilityState !== "hidden");
      cardPresentationRef.current = new Map(); setAnimatedCompletedTrick(null); setShowLastTrick(false);
    };
    document.addEventListener("visibilitychange", reset);
    return () => document.removeEventListener("visibilitychange", reset);
  }, [presentationScope, state.roundNumber, state.completedTricks]);

  useEffect(() => {
    if (!presentationActive || !animatedCompletedTrick || !effectiveTrickPresentationPolicy.autoCollect) return;
    const scope = presentationScope, round = state.roundNumber;
    return scheduleTrickCollection(effectiveTrickPresentationPolicy.delayMs, () => {
      if (observationRef.current?.scope !== scope || observationRef.current.roundNumber !== round) return;
      playPreferenceSound("trick-collect", soundPreferencesRef.current);
      autoCollectedKeyRef.current = animatedCompletedTrick.key;
      setAnimatedCompletedTrick((current) => {
        if (current?.key !== animatedCompletedTrick.key) return current;
        return pendingTricksRef.current.shift() ?? null;
      });
    }, {
      wait: (ms, callback) => { const timer = window.setTimeout(callback, ms); return () => window.clearTimeout(timer); },
      frame: (callback) => { const frame = window.requestAnimationFrame(callback); return () => window.cancelAnimationFrame(frame); },
    });
  }, [presentationActive, presentationScope, state.roundNumber, animatedCompletedTrick, effectiveTrickPresentationPolicy.autoCollect, effectiveTrickPresentationPolicy.delayMs]);

  const dismissPresentedTrick = () => {
    playPreferenceSound("trick-collect", preferences);
    setAnimatedCompletedTrick((current) => current ? pendingTricksRef.current.shift() ?? null : current);
  };
  const lastTrick = state.completedTricks.at(-1) ?? null;
  const showRoundHelp = !minimalHud && !immersiveMobileLandscape && ((showLiveScore && preferences.assistance.showLivePoints)
    || (preferences.assistance.showContractProgress && state.contract !== null));

  if (resultVisible && replaceWithCompletion) return <>{completion}</>;
  return (<>
    <section
      data-game-phase={state.phase}
      data-game-state-key={`${state.phase}:${state.roundNumber}:${state.currentPlayerId}:${state.bids.length}:${state.completedTricks.length}:${state.currentTrick.cards.length}:${cardsFor(seats.bottom)}:${state.totalScore[0]}:${state.totalScore[1]}`}
      className={[
        "coinche-game-table coinche-game-scene relative isolate min-h-0 w-full max-w-full flex-1 overflow-hidden rounded-[1.4rem] border border-white/10 bg-cover bg-center text-stone-900",
        immersiveMobileLandscape ? "rounded-none border-0 shadow-none" : "",
      ].join(" ")}
    >
      {trickLayers.map((layer, layerIndex) => {
        const collecting = layer.kind === "completed" && animatedCompletedTrick && effectiveTrickPresentationPolicy.autoCollect && effectiveTrickPresentationPolicy.delayMs > 0;
        const offset = collecting ? trickCollectionOffset(animatedCompletedTrick.trick.winnerId, seats) : null;
        return <div className={`pointer-events-none absolute inset-0 ${collecting && isPreferenceAnimationEnabled(preferences, "trick", effectiveReducedMotion) ? "coinche-trick-collect" : ""}`}
          data-trick-key={layer.key} data-trick-layer={layer.kind} key={layer.key}
          style={{ zIndex: 25 + layerIndex, ...(offset ? {
            "--coinche-trick-collect-x": offset.x,
            "--coinche-trick-collect-y": offset.y,
            animationDelay: cardPlayEnabled ? `${Math.min(240, effectiveTrickPresentationPolicy.delayMs)}ms` : undefined,
            animationDuration: `${Math.max(0, effectiveTrickPresentationPolicy.delayMs - (cardPlayEnabled ? 240 : 0))}ms`,
          } : {}) } as React.CSSProperties}>
          <TrickCenter animatedKeys={new Set(cardPresentations.get(layer.key)?.animatedKeys)} cards={layer.cards} seats={seats} />
        </div>;
      })}
      {showRoundHelp ? <RoundHelpOverlay showLiveScore={showLiveScore && preferences.assistance.showLivePoints} state={state} /> : null}
      {animatedCompletedTrick && !effectiveTrickPresentationPolicy.autoCollect ? <button className="coinche-collect-trick absolute bottom-2 left-1/2 z-40 -translate-x-1/2 club-table-on-felt px-5 py-2.5 text-xs font-semibold" onClick={dismissPresentedTrick} type="button"><span className="block">Ramasser le pli</span><span className="club-table-on-felt-muted block text-[10px] font-normal">{nameFor(animatedCompletedTrick.trick.winnerId)} gagne · {animatedCompletedTrick.trick.points} pts</span></button> : null}
      {preferences.assistance.showLastTrick && lastTrick && !presentedTrick ? <button aria-expanded={showLastTrick} className="coinche-show-last-trick absolute bottom-2 left-2 z-20 club-table-on-felt px-2 py-1 text-[10px] font-semibold" onClick={() => setShowLastTrick((visible) => !visible)} type="button"><span>Dernier pli</span></button> : null}
      {showLastTrick && lastTrick && !presentedTrick ? <LastTrickTable nameFor={nameFor} onClose={() => setShowLastTrick(false)} seats={seats} trick={lastTrick} /> : null}
      <GameHud bottomPlayerId={seats.bottom} state={state}
        showLiveScore={immersiveMobileLandscape && !minimalHud && showLiveScore && preferences.assistance.showLivePoints}
        showProgress={immersiveMobileLandscape && !minimalHud && preferences.assistance.showContractProgress} />
      {state.phase === "bidding" && !biddingControls && !inactiveMessage ? <p className="club-table-waiting club-table-on-felt" role="status">Enchères en cours</p> : null}
      {state.phase === "bidding" && biddingControls ? <div className="coinche-scene-bidding absolute left-1/2 z-30 w-[min(700px,calc(100%-2rem))] -translate-x-1/2">{biddingControls}</div> : null}
      {hand ? <div className="coinche-scene-hand absolute inset-x-0 bottom-0 z-20 flex justify-center">{hand}</div> : null}

      <div className="coinche-top-seat absolute left-1/2 top-2 -translate-x-1/2 sm:top-3">
        {topAnnouncement ? (
          <AnnouncementBubble
            key={topAnnouncement.bubbleKey}
            animate={topAnnouncement.animate}
            className={`coinche-bubble-top ${bubblePositionClasses(2)}`}
            content={topAnnouncement.content}
            isDominant={topAnnouncement.isDominant}
          />
        ) : null}
        <PlayerPanel
          cardsRemaining={cardsFor(seats.top)}
          hasLead={leadPlayerId === seats.top}
          isBotTakeover={takeoverFor(seats.top)}
          isConnected={connectionFor(seats.top)}
          isCurrent={state.currentPlayerId === seats.top}
          isHost={hostFor(seats.top)}
          isRanked={roomPlayerFor(seats.top)?.is_ranked}
          name={nameFor(seats.top)}
          playerId={seats.top}
          rank={roomPlayerFor(seats.top)?.rank}
          rating={roomPlayerFor(seats.top)?.rating}
          turnSecondsRemaining={turnSecondsRemaining}
        />
      </div>
      <div className="coinche-left-seat absolute left-1 top-1/2 -translate-y-1/2 sm:left-3">
        {leftAnnouncement ? (
          <AnnouncementBubble
            key={leftAnnouncement.bubbleKey}
            animate={leftAnnouncement.animate}
            className={`coinche-bubble-left ${bubblePositionClasses(3)}`}
            content={leftAnnouncement.content}
            isDominant={leftAnnouncement.isDominant}
          />
        ) : null}
        <PlayerPanel
          cardsRemaining={cardsFor(seats.left)}
          hasLead={leadPlayerId === seats.left}
          isBotTakeover={takeoverFor(seats.left)}
          isConnected={connectionFor(seats.left)}
          isCurrent={state.currentPlayerId === seats.left}
          isHost={hostFor(seats.left)}
          isRanked={roomPlayerFor(seats.left)?.is_ranked}
          name={nameFor(seats.left)}
          playerId={seats.left}
          rank={roomPlayerFor(seats.left)?.rank}
          rating={roomPlayerFor(seats.left)?.rating}
          turnSecondsRemaining={turnSecondsRemaining}
        />
      </div>
      <div className="coinche-right-seat absolute right-1 top-1/2 -translate-y-1/2 sm:right-3">
        {rightAnnouncement ? (
          <AnnouncementBubble
            key={rightAnnouncement.bubbleKey}
            animate={rightAnnouncement.animate}
            className={`coinche-bubble-right ${bubblePositionClasses(1)}`}
            content={rightAnnouncement.content}
            isDominant={rightAnnouncement.isDominant}
          />
        ) : null}
        <PlayerPanel
          cardsRemaining={cardsFor(seats.right)}
          hasLead={leadPlayerId === seats.right}
          isBotTakeover={takeoverFor(seats.right)}
          isConnected={connectionFor(seats.right)}
          isCurrent={state.currentPlayerId === seats.right}
          isHost={hostFor(seats.right)}
          isRanked={roomPlayerFor(seats.right)?.is_ranked}
          name={nameFor(seats.right)}
          playerId={seats.right}
          rank={roomPlayerFor(seats.right)?.rank}
          rating={roomPlayerFor(seats.right)?.rating}
          turnSecondsRemaining={turnSecondsRemaining}
        />
      </div>
      <div className="coinche-bottom-seat absolute bottom-2 left-1/2 -translate-x-1/2 sm:bottom-3">
        {bottomAnnouncement ? (
          <AnnouncementBubble
            key={bottomAnnouncement.bubbleKey}
            animate={bottomAnnouncement.animate}
            className={`coinche-bubble-bottom ${bubblePositionClasses(0)}`}
            content={bottomAnnouncement.content}
            isDominant={bottomAnnouncement.isDominant}
          />
        ) : null}
        <PlayerPanel
          cardsRemaining={cardsFor(seats.bottom)}
          hasLead={leadPlayerId === seats.bottom}
          isBotTakeover={takeoverFor(seats.bottom)}
          isConnected={connectionFor(seats.bottom)}
          isCurrent={state.currentPlayerId === seats.bottom}
          isHost={hostFor(seats.bottom)}
          isRanked={roomPlayerFor(seats.bottom)?.is_ranked}
          name={nameFor(seats.bottom)}
          playerId={seats.bottom}
          rank={roomPlayerFor(seats.bottom)?.rank}
          rating={roomPlayerFor(seats.bottom)?.rating}
          turnSecondsRemaining={turnSecondsRemaining}
        />
      </div>
    </section>
    {resultVisible ? completion : null}
    </>
  );
}
