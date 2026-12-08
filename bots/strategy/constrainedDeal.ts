import { detectAnnouncements, resolveAnnouncements } from "@/engine/announcements";
import { playBeloteCard } from "@/engine/belote";
import { activePlayersForRound, inactivePlayerId, PLAYER_IDS } from "@/engine/activePlayers";
import { cardId, createDeck } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { isLegalCard } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { Card, CardAnnouncement, GameState, PlayerId, Trick } from "@/engine/types";
import { publicAnnouncements } from "@/engine/views";
import { announcementWitnesses } from "@/bots/strategy/announcementWitnesses";

type Hands = GameState["hands"];
type HistoryEntry = { trick: Trick; card: Card; player: PlayerId; laterCards: Card[] };
type World = Pick<GameState, "hands" | "announcements" | "belote">;
type Slot = { card: Card; seats: PlayerId[] };
const GUIDED_CACHE_LIMIT = 16;

function historyOf(state: GameState): { entries: HistoryEntry[]; played: Hands } {
  const entries: HistoryEntry[] = [];
  const played: Hands = { 0: [], 1: [], 2: [], 3: [] };
  for (const trick of [...state.completedTricks, state.currentTrick].reverse()) {
    for (let i = trick.cards.length - 1; i >= 0; i--) {
      const { playerId, card } = trick.cards[i];
      entries.push({ trick: { leaderId: trick.leaderId, cards: trick.cards.slice(0, i) },
        card, player: playerId, laterCards: [...played[playerId]] });
      played[playerId].push(card);
    }
  }
  return { entries: entries.reverse(), played };
}

function announcementKey(announcement: CardAnnouncement): string {
  return [announcement.playerId, announcement.teamId, announcement.type, announcement.value, announcement.suit,
    announcement.highestRank, announcement.squareRank].join(":");
}

function beloteKey(belote: GameState["belote"]): string {
  if (!belote?.declaration) return "";
  const declarations = belote.declarations ?? [belote.declaration];
  return JSON.stringify([declarations.map(d => [d.playerId, d.teamId, d.firstRank, d.completed, d.suit]),
    belote.pointsByTeam[0], belote.pointsByTeam[1]]);
}

/** Everything here is derived from the acting hand and information in a player view. */
export function prepareConstrainedDeal(
  state: GameState,
  weight: (seat: PlayerId, card: Card) => number = () => 1,
) {
  const actor = state.currentPlayerId;
  const own = state.hands[actor];
  const resolvedMode = resolveContractMode(state);
  if (!resolvedMode) throw new Error("Constrained deals require a contract mode.");
  const mode = resolvedMode;
  const rules = resolveGameRules(state.settings);
  const active = activePlayersForRound(state);
  const inactive = inactivePlayerId(state);
  const { entries, played } = historyOf(state);
  const deck = createDeck();
  const known = new Set([...own, ...PLAYER_IDS.flatMap(id => played[id])].map(cardId));
  const unknown = deck.filter(card => !known.has(cardId(card)));
  const quotas = PLAYER_IDS.map(id => id === actor ? 0 : 8 - played[id].length);
  const publicInfo = state.announcements && publicAnnouncements(state.announcements);
  const expectedAnnouncements = publicInfo?.declarations.map(announcementKey).sort().join("|");
  const expectedBelote = beloteKey(state.belote);
  const mandatoryOwner = new Map<string, PlayerId>();
  const observedOwner = new Map([
    ...own.map(card => [cardId(card), actor] as const),
    ...PLAYER_IDS.flatMap(id => played[id].map(card => [cardId(card), id] as const)),
  ]);
  let contradictory = quotas.some(n => n < 0) || own.length + played[actor].length !== 8
    || known.size !== own.length + entries.length || quotas.reduce((a, b) => a + b, 0) !== unknown.length
    || !active.includes(actor) || (inactive !== null && played[inactive].length > 0);

  function requireCard(key: string, seat: PlayerId) {
    const previous = mandatoryOwner.get(key);
    if (previous !== undefined && previous !== seat) contradictory = true;
    mandatoryOwner.set(key, seat);
    if (known.has(key) && observedOwner.get(key) !== seat) contradictory = true;
  }

  const evidence = (publicInfo?.declarations ?? []).map(declaration => ({
    seat: declaration.playerId, options: announcementWitnesses(declaration),
  }));
  for (const { seat, options } of evidence) {
    if (options.length === 1) for (const key of options[0]) requireCard(key, seat);
  }
  const belotes = state.belote?.declarations ?? (state.belote?.declaration ? [state.belote.declaration] : []);
  const beloteSeen = new Set<string>();
  for (const declaration of belotes) {
    const suit = declaration.suit ?? (mode.kind === "suit" ? mode.suit : undefined);
    if (!suit) continue;
    beloteSeen.add(`${declaration.playerId}:${suit}`);
    for (const rank of ["K", "Q"] as const) requireCard(cardId({ suit, rank }), declaration.playerId);
  }

  const slots: Slot[] = unknown.map(card => ({
    card,
    seats: PLAYER_IDS.filter(id => quotas[id] > 0 && (mandatoryOwner.get(cardId(card)) ?? id) === id),
  }));
  const byKey = new Map(slots.map(slot => [cardId(slot.card), slot]));
  if (state.belote && rules.belote.enabled) {
    for (const { card, player } of entries) {
      const eligibleSuit = mode.kind === "suit" ? mode.suit === card.suit
        : mode.kind === "all-trump" && rules.belote.allowInAllTrump;
      if (!eligibleSuit || (card.rank !== "K" && card.rank !== "Q") || beloteSeen.has(`${player}:${card.suit}`)) continue;
      const other = cardId({ suit: card.suit, rank: card.rank === "K" ? "Q" : "K" });
      if (observedOwner.get(other) === player) contradictory = true;
      const slot = byKey.get(other);
      if (slot) slot.seats = slot.seats.filter(id => id !== player);
    }
  }
  // With obligatory following, adding cards cannot legalize an illegal observed play.
  // With optional following, adding the led suit can change the rule branch. In that case
  // we defer all exclusions from play to full replay, rather than eliminating valid worlds.
  if (rules.cardPlay.mustFollowSuit) {
    for (const { trick, card, player, laterCards } of entries) {
      if (player === actor || trick.cards.length === 0) continue;
      const knownAtPlay = [card, ...laterCards];
      for (const slot of slots) {
        if (slot.seats.includes(player)
          && !isLegalCard([...knownAtPlay, slot.card], trick, card, player, mode, rules.cardPlay)) {
          slot.seats = slot.seats.filter(id => id !== player);
        }
      }
    }
  }
  slots.sort((a, b) => a.seats.length - b.seats.length);
  // An unknown declaration denotes a disjunction. Keep all compatible witnesses.
  const domains = evidence.filter(item => item.options.length > 1).map(({ seat, options }) => ({
    seat,
    options: options.filter(option => option.every(key => {
      const knownSeat = observedOwner.get(key);
      return knownSeat === undefined ? byKey.get(key)?.seats.includes(seat) : knownSeat === seat;
    })).map(option => ({
      cards: option,
      extra: option.filter(key => !known.has(key)),
    })),
  })).sort((a, b) => a.options.length - b.options.length);
  const slotWeights = slots.map(slot => PLAYER_IDS.map(id => weight(id, slot.card)));

  function createCounter(pins: Map<string, PlayerId>) {
    const seats = slots.map(slot => {
      const seat = pins.get(cardId(slot.card));
      return seat === undefined ? slot.seats : [seat];
    });
    const memo = new Map<number, number>();
    function completions(index: number, left: number[]): number {
      if (index === slots.length) return 1;
      const key = left[0] + left[1] * 9 + left[2] * 81 + left[3] * 729;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let total = 0;
      for (const id of seats[index]) {
        if (!left[id]) continue;
        left[id]--;
        total += slotWeights[index][id] * completions(index + 1, left);
        left[id]++;
      }
      memo.set(key, total);
      return total;
    }
    return { seats, completions, total: completions(0, [...quotas]) };
  }
  const base = contradictory ? null : createCounter(new Map());
  const guided = new Map<string, ReturnType<typeof createCounter>>();
  function guidedCounter(random: () => number) {
    if (!domains.length) return base;
    const pins = new Map<string, PlayerId>();
    const reserved = new Set(evidence.filter(item => item.options.length === 1).flatMap(item => item.options[0]));
    for (const { seat, options } of domains) {
      const compatible = options.filter(option => option.cards.every(key => !reserved.has(key)));
      const witness = compatible[Math.floor(random() * compatible.length)];
      if (!witness) return null;
      for (const key of witness.cards) reserved.add(key);
      for (const key of witness.extra) pins.set(key, seat);
    }
    const signature = [...pins].sort(([a], [b]) => a.localeCompare(b)).map(([key, seat]) => `${key}:${seat}`).join("|");
    const cached = guided.get(signature);
    if (cached) return cached;
    const counter = createCounter(pins);
    if (guided.size === GUIDED_CACHE_LIMIT) guided.delete(guided.keys().next().value!);
    guided.set(signature, counter);
    return counter;
  }

  function validate(hands: Hands): World | null {
    if (contradictory || PLAYER_IDS.some(id => hands[id].length + played[id].length !== 8)) return null;
    if (new Set(PLAYER_IDS.flatMap(id => [...played[id], ...hands[id]]).map(cardId)).size !== deck.length
      || own.some(card => !hands[actor].some(c => cardId(c) === cardId(card)))) return null;
    let belote: GameState["belote"];
    for (const { trick, card, player, laterCards } of entries) {
      const atPlay = [card, ...laterCards, ...hands[player]];
      if (!isLegalCard(atPlay, trick, card, player, mode, rules.cardPlay)) return null;
      if (rules.belote.enabled && state.belote !== undefined) {
        belote = playBeloteCard(belote, atPlay, player, card, mode, rules.belote.points, rules.belote.allowInAllTrump);
      }
    }
    if (state.belote !== undefined && beloteKey(belote) !== expectedBelote) return null;

    let announcements: GameState["announcements"];
    if (publicInfo) {
      const declared = publicInfo.declaredPlayerIds;
      const reconstructed = declared.flatMap(id => detectAnnouncements(
        [...played[id], ...hands[id]], id, mode, rules.announcements,
      ));
      const settled = active.every(id => declared.includes(id)) && (inactive === null || declared.includes(inactive));
      announcements = settled
        ? resolveAnnouncements(reconstructed, declared, mode)
        : { ...publicInfo, declarations: reconstructed };
      if (announcements.winningTeam !== publicInfo.winningTeam
        || publicAnnouncements(announcements).declarations.map(announcementKey).sort().join("|") !== expectedAnnouncements) return null;
    }
    return { hands, announcements, belote: state.belote === undefined ? undefined : belote ?? state.belote };
  }

  function sample(random: () => number): World | null {
    if (!hasAssignments) return null;
    const counter = guidedCounter(random);
    if (!counter?.total) return null;
    const hands: Hands = { 0: [], 1: [], 2: [], 3: [] };
    hands[actor] = [...own];
    const left = [...quotas];
    for (const [index, slot] of slots.entries()) {
      let draw = random() * counter.completions(index, left);
      let chosen: PlayerId | undefined;
      for (const id of counter.seats[index]) {
        if (!left[id]) continue;
        left[id]--;
        const mass = slotWeights[index][id] * counter.completions(index + 1, left);
        left[id]++;
        if (!mass) continue;
        chosen = id;
        draw -= mass;
        if (draw < 0) break;
      }
      if (chosen === undefined) return null;
      hands[chosen].push(slot.card);
      left[chosen]--;
    }
    return validate(hands);
  }

  // These are pre-search domains: absence is certain, presence is only eligible.
  const hasAssignments = Boolean(base?.total) && domains.every(domain => domain.options.length > 0);
  return { possibleOwners: new Map(slots.map(slot => [cardId(slot.card), slot.seats])),
    hasAssignments, sample, validate };
}
