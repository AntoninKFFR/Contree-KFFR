import { detectAnnouncements, resolveAnnouncements } from "@/engine/announcements";
import { playBeloteCard } from "@/engine/belote";
import { PLAYER_IDS } from "@/engine/activePlayers";
import { cardId, createDeck } from "@/engine/cards";
import { resolveContractMode } from "@/engine/contractMode";
import { isLegalCard } from "@/engine/rules";
import { resolveGameRules } from "@/engine/rulesets/resolve";
import type { Card, CardAnnouncement, GameState, PlayerId, Rank, Trick } from "@/engine/types";
import { publicAnnouncements } from "@/engine/views";

type Hands = GameState["hands"];
type HistoryEntry = { trick: Trick; card: Card; player: PlayerId; laterCards: Card[] };
type World = Pick<GameState, "hands" | "announcements" | "belote">;
type Slot = { card: Card; seats: PlayerId[] };
const sequence: Rank[] = ["7", "8", "9", "10", "J", "Q", "K", "A"];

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

function revealedRanks(announcement: CardAnnouncement): Rank[] {
  if (!announcement.suit || !announcement.highestRank) return [];
  const high = sequence.indexOf(announcement.highestRank);
  const length = announcement.type === "tierce" ? 3 : announcement.type === "fifty" ? 4 : 5;
  return sequence.slice(Math.max(0, high - length + 1), high + 1);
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
  const { entries, played } = historyOf(state);
  const deck = createDeck();
  const known = new Set([...own, ...PLAYER_IDS.flatMap(id => played[id])].map(cardId));
  const unknown = deck.filter(card => !known.has(cardId(card)));
  const quotas = PLAYER_IDS.map(id => id === actor ? 0 : 8 - played[id].length);
  const publicInfo = state.announcements && publicAnnouncements(state.announcements);
  const expectedAnnouncements = publicInfo?.declarations.map(announcementKey).sort().join("|");
  const expectedBelote = beloteKey(state.belote);
  const mandatoryOwner = new Map<string, PlayerId>();
  let contradictory = quotas.some(n => n < 0) || own.length + played[actor].length !== 8
    || known.size !== own.length + entries.length || quotas.reduce((a, b) => a + b, 0) !== unknown.length;

  function requireCard(card: Card, seat: PlayerId) {
    const key = cardId(card);
    const previous = mandatoryOwner.get(key);
    if (previous !== undefined && previous !== seat) contradictory = true;
    mandatoryOwner.set(key, seat);
    if (known.has(key) && !played[seat].some(c => cardId(c) === key)
      && !(seat === actor && own.some(c => cardId(c) === key))) contradictory = true;
  }

  for (const declaration of publicInfo?.declarations ?? []) {
    const squareRank = declaration.squareRank ?? (declaration.type === "square"
      ? declaration.value === 200 ? "J" : declaration.value === 150 ? "9" : undefined
      : undefined);
    if (squareRank) {
      for (const card of deck.filter(c => c.rank === squareRank)) requireCard(card, declaration.playerId);
    } else if (declaration.suit) {
      for (const rank of revealedRanks(declaration)) requireCard({ suit: declaration.suit, rank }, declaration.playerId);
    }
  }
  const belotes = state.belote?.declarations ?? (state.belote?.declaration ? [state.belote.declaration] : []);
  for (const declaration of belotes) {
    const suit = declaration.suit ?? (mode.kind === "suit" ? mode.suit : undefined);
    if (!suit) continue;
    for (const rank of ["K", "Q"] as const) requireCard({ suit, rank }, declaration.playerId);
  }

  const slots: Slot[] = unknown.map(card => ({
    card,
    seats: PLAYER_IDS.filter(id => quotas[id] > 0 && (mandatoryOwner.get(cardId(card)) ?? id) === id),
  }));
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
  const slotWeights = slots.map(slot => PLAYER_IDS.map(id => weight(id, slot.card)));

  // Dynamic programming counts possible continuations by seat quota. This samples
  // without a greedy escape hatch and without rejection on the quota constraints.
  const memo = new Map<number, number>();
  function completions(index: number, left: number[]): number {
    if (index === slots.length) return 1;
    const key = left[0] + left[1] * 9 + left[2] * 81 + left[3] * 729;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let total = 0;
    for (const id of slots[index].seats) {
      if (!left[id]) continue;
      left[id]--;
      total += slotWeights[index][id] * completions(index + 1, left);
      left[id]++;
    }
    memo.set(key, total);
    return total;
  }
  const total = contradictory ? 0 : completions(0, [...quotas]);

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
      announcements = declared.length === PLAYER_IDS.length
        ? resolveAnnouncements(reconstructed, declared, mode)
        : { ...publicInfo, declarations: reconstructed };
      if (announcements.winningTeam !== publicInfo.winningTeam
        || publicAnnouncements(announcements).declarations.map(announcementKey).sort().join("|") !== expectedAnnouncements) return null;
    }
    return { hands, announcements, belote: state.belote === undefined ? undefined : belote ?? state.belote };
  }

  function sample(random: () => number): World | null {
    if (!total) return null;
    const hands: Hands = { 0: [], 1: [], 2: [], 3: [] };
    hands[actor] = [...own];
    const left = [...quotas];
    for (const [index, slot] of slots.entries()) {
      let draw = random() * completions(index, left);
      let chosen: PlayerId | undefined;
      for (const id of slot.seats) {
        if (!left[id]) continue;
        left[id]--;
        const mass = slotWeights[index][id] * completions(index + 1, left);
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
  return { possibleOwners: new Map(slots.map(slot => [cardId(slot.card), slot.seats])),
    hasAssignments: total > 0, sample, validate };
}
