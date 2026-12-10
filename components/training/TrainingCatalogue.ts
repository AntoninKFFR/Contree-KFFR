import { BIDDING_LEVEL_NAMES, BIDDING_LEVELS } from "@/engine/training/bidding";
import { BID_READING_LEVEL_NAMES, BID_READING_LEVELS } from "@/engine/training/bidReading";
import { MEMORY_LABELS, MEMORY_LEVELS } from "@/engine/training/memory";
import { OPPONENT_VOIDS_LEVELS } from "@/engine/training/opponentVoids";
import { PILE_COUNT_MODES, PILE_COUNT_SERIES_LENGTH, type PileCountMode } from "@/engine/training/pileCount";
import { formatDuration, PILE_COUNT_MODE_COPY, PILE_COUNT_TITLE } from "./pileCountCopy";
import { isPileCountModeUnlocked, PASSING_SCORE, type LevelProgress, type TrainingProgress } from "./progress";

export const trainingCategories = [
  { id: "calculer", label: "Calculer" }, { id: "memoriser", label: "Mémoriser" },
  { id: "deduire", label: "Déduire" }, { id: "annoncer", label: "Annoncer" },
] as const;
export type TrainingCategory = typeof trainingCategories[number]["id"];
type AxisId = keyof TrainingProgress["axes"];
type Exercise = {
  id: AxisId;
  category: TrainingCategory;
  title: string;
  description: string;
  total: number;
  names?: Readonly<Record<number, string>>;
};

export const trainingCatalogue: readonly Exercise[] = [
  { id: "trick-value", category: "calculer", title: "Valeur d’un pli", description: "Calcule les points d’un pli, avec ou sans atout.",
    total: 2, names: { 1: "Fondamentaux", 2: "Confirmé" } },
  { id: "pile-count", category: "calculer", title: PILE_COUNT_TITLE, description: "Compte les points des cartes de ton équipe en fin de donne.", total: PILE_COUNT_MODES.length },
  ...([
    ["master-cards", "Identifie la carte la plus forte encore en jeu."],
    ["master-in-hand", "Repère les cartes maîtresses dans ta main."],
    ["played-cards", "Retrouve les cartes jouées ou restantes."],
    ["trick-recall", "Rappelle-toi les cartes d’un pli et qui les a jouées."],
  ] as const).map(([id, description]) => ({ id, category: "memoriser" as const, title: MEMORY_LABELS[id], description, total: MEMORY_LEVELS[id] })),
  { id: "opponent-voids", category: "deduire", title: "Jeu des autres", description: "Identifie les couleurs dont tes adversaires sont coupés.", total: OPPONENT_VOIDS_LEVELS },
  { id: "bidding", category: "annoncer", title: "Faire son annonce", description: "Choisis ton annonce selon les conventions KFFR.",
    total: BIDDING_LEVELS, names: BIDDING_LEVEL_NAMES },
  { id: "bid-reading", category: "annoncer", title: "Lire les enchères", description: "Déduis ce qu’une enchère révèle sur le jeu du partenaire ou d’un adversaire.",
    total: BID_READING_LEVELS, names: BID_READING_LEVEL_NAMES },
];

function pileRecord(mode: PileCountMode, progress: TrainingProgress | null) {
  const saved = progress?.axes["pile-count"].modes;
  if (!saved || mode === "free") return null;
  if (mode === "manual") return saved.manual.bestTimeMs !== null ? formatDuration(saved.manual.bestTimeMs) : null;
  return saved[mode].completedSeries ? `${saved[mode].bestScore} / ${PILE_COUNT_SERIES_LENGTH}` : null;
}

export function exerciseLevels(exercise: Exercise, progress: TrainingProgress | null) {
  if (exercise.id === "pile-count") return PILE_COUNT_MODES.map((mode) => ({
    name: PILE_COUNT_MODE_COPY[mode].name,
    href: `/training/puzzle/pile-count?mode=${mode}`,
    unlocked: progress ? isPileCountModeUnlocked(progress, mode) : mode !== "normal",
    record: pileRecord(mode, progress),
    description: PILE_COUNT_MODE_COPY[mode].description,
    lock: `Réussis ${PASSING_SCORE}/${PILE_COUNT_SERIES_LENGTH} en Débutant pour débloquer ce mode.`,
  }));
  const saved = progress?.axes[exercise.id];
  const levels: Readonly<Record<number, LevelProgress>> | undefined = saved?.levels;
  return Array.from({ length: exercise.total }, (_, index) => {
    const level = index + 1;
    const record = levels?.[level];
    return {
      name: exercise.names?.[level] ?? `Niveau ${level}`,
      href: `/training/puzzle/${exercise.id}?level=${level}`,
      unlocked: level <= (saved?.unlockedLevel ?? 1),
      record: record?.completedSeries ? `${record.bestScore} / 10` : null,
      description: exercise.description,
      lock: `Réussis ${PASSING_SCORE}/10 au niveau précédent.`,
    };
  });
}
