import { SuitText } from "@/components/training/SuitText";
import { TrainingOwnHand } from "@/components/training/MemoryStudyPhase";
import { formatPublicBidLabel, TRAINING_BID_ROLES } from "@/components/training/bidRoles";
import { formatContractLabel } from "@/engine/contractMode";
import type { BiddingExercise } from "@/engine/training/bidding";

export function BiddingExerciseBoard({ exercise }: { exercise: BiddingExercise }) {
  return <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
    <TrainingOwnHand cards={exercise.ownHand} />
    <section aria-label="Historique public des enchères" className="min-w-0 rounded-xl border border-[var(--border)] p-3">
      <h2 className="text-sm font-black">Enchères publiques</h2>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">Tu joues avec le partenaire en face de toi.</p>
      {exercise.publicBids.length === 0
        ? <p className="mt-3 text-sm">Tu parles en premier.</p>
        : <ol className="mt-3 flex flex-wrap gap-1.5">
          {exercise.publicBids.map((bid, index) => <li key={index} className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-1 text-xs">
            <span className="font-bold">{TRAINING_BID_ROLES[bid.playerId]}</span><span className="text-[var(--text-secondary)]"> · {exercise.playerNames[bid.playerId]}</span>
            <span className="block font-semibold"><SuitText>{formatPublicBidLabel(bid)}</SuitText></span>
          </li>)}
        </ol>}
      {exercise.currentContract ? <p className="mt-3 text-xs font-semibold">Contrat actuel : <SuitText>{formatContractLabel(exercise.currentContract)}</SuitText></p> : null}
    </section>
  </div>;
}
