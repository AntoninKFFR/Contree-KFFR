import { cardId, SUIT_SYMBOLS } from "@/engine/cards";
import { cardAccessibleName } from "@/components/training/CardSelection";
import { SuitText } from "@/components/training/SuitText";
import type { MemoryExercise } from "@/engine/training/memory";
import type { Card, PlayedCard, PlayerId, Suit } from "@/engine/types";

export type TrainingObservation = {
  completedTricks: PlayedCard[][];
  currentCards: PlayedCard[];
  ownHand?: Card[];
};

export function TrainingOwnHand({ cards }: { cards: Card[] }) {
  return <div className="rounded-xl border border-[var(--border)] p-3">
    <h2 className="mb-2 text-sm font-black">Ta main</h2>
    <p className="flex flex-wrap gap-1.5">{cards.map((card) => <span key={cardId(card)} aria-label={cardAccessibleName(card)} className={`rounded-md border border-[var(--border)] bg-[#fffef9] px-2 py-1 font-bold ${card.suit === "hearts" || card.suit === "diamonds" ? "text-red-700" : "text-stone-900"}`}>{card.rank}{SUIT_SYMBOLS[card.suit]}</span>)}</p>
  </div>;
}

function PlayedCards({ cards, playerNames }: { cards: PlayedCard[]; playerNames: Record<PlayerId, string> }) {
  return <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
    {cards.map(({ card, playerId }) => <li key={cardId(card)} className="min-w-0 rounded-lg border border-[var(--border-strong)] bg-[#fffef9] p-1.5 text-center text-stone-900 shadow-sm">
      <span aria-label={cardAccessibleName(card)} className={card.suit === "hearts" || card.suit === "diamonds" ? "font-black text-red-800" : "font-black"}>
        {card.rank}<span aria-hidden="true">{SUIT_SYMBOLS[card.suit]}</span>
      </span>
      <span className="block truncate text-[10px] text-stone-700">{playerNames[playerId]}</span>
    </li>)}
  </ol>;
}

export function TrainingStudyPhase({ observation, trump, playerNames, instruction, onAnswer, felt = false }: {
  observation: TrainingObservation;
  trump: Suit;
  playerNames: Record<PlayerId, string>;
  instruction: string;
  onAnswer: () => void;
  felt?: boolean;
}) {
  return <section aria-label="Phase d’observation">
    <p className="font-semibold">{instruction}</p>
    <p className="mt-1 text-sm text-[var(--text-secondary)]">Atout : <SuitText>{SUIT_SYMBOLS[trump]}</SuitText></p>
    <div className={felt ? "club-training-stage club-memory-stage mt-3" : "contents"}>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {observation.completedTricks.map((cards, index) => <div key={index} className="rounded-xl border border-[var(--border)] p-2">
        <h2 className="mb-2 text-sm font-black">Pli {index + 1}</h2>
        <PlayedCards cards={cards} playerNames={playerNames} />
      </div>)}
      {observation.currentCards.length > 0 ? <div className="rounded-xl border border-[var(--border)] p-2">
        <h2 className="mb-2 text-sm font-black">Pli en cours</h2>
        <PlayedCards cards={observation.currentCards} playerNames={playerNames} />
      </div> : null}
    </div>
    {observation.ownHand ? <div className="mt-4"><TrainingOwnHand cards={observation.ownHand} /></div> : null}
    </div>
    <button type="button" className="mt-5 min-h-11 rounded-xl bg-[var(--accent)] px-5 py-2 font-bold text-white" onClick={onAnswer}>Répondre</button>
  </section>;
}

export function MemoryStudyPhase({ exercise, onAnswer, felt }: { exercise: MemoryExercise; onAnswer: () => void; felt?: boolean }) {
  return <TrainingStudyPhase felt={felt} observation={exercise.observation} trump={exercise.trump} playerNames={exercise.playerNames}
    instruction="Observe les cartes jouées dans l’ordre des plis, puis mémorise-les." onAnswer={onAnswer} />;
}
