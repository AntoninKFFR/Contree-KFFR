import { cardId, SUITS } from "@/engine/cards";
import type { CardAnnouncement, Rank } from "@/engine/types";

const sequence: readonly Rank[] = ["7", "8", "9", "10", "J", "Q", "K", "A"];
const squares = { 100: ["Q", "K", "10", "A"], 150: ["9"], 200: ["J"] } as const;

/** Necessary cards for one possible interpretation of a public declaration. */
export function announcementWitnesses(declaration: CardAnnouncement): string[][] {
  if (declaration.type === "square") {
    const ranks = declaration.value === 100 || declaration.value === 150 || declaration.value === 200
      ? squares[declaration.value] : [];
    return ranks.filter(rank => !declaration.squareRank || rank === declaration.squareRank)
      .map(rank => SUITS.map(suit => cardId({ suit, rank })));
  }
  const [length, value] = declaration.type === "tierce" ? [3, 20]
    : declaration.type === "fifty" ? [4, 50] : [5, 100];
  if (declaration.value !== value) return [];
  const result: string[][] = [];
  for (const suit of SUITS) {
    if (declaration.suit && declaration.suit !== suit) continue;
    for (let end = length - 1; end < sequence.length; end++) {
      if (declaration.highestRank && declaration.highestRank !== sequence[end]) continue;
      // Five cards witness a cent. The engine can still recognize six, seven or eight.
      result.push(sequence.slice(end - length + 1, end + 1).map(rank => cardId({ suit, rank })));
    }
  }
  return result;
}
