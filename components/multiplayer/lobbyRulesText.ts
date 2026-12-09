import type { GameRulesetSnapshot } from "@/engine/rulesets/types";
import { PRODUCT_GAME_LABEL, scoringModeLabel } from "@/lib/productGame";

const points = new Intl.NumberFormat("fr-FR");

export function lobbyRulesText(rules: GameRulesetSnapshot): string {
  const label = rules.id === "contree-kffr" ? PRODUCT_GAME_LABEL
    : rules.id.startsWith("legacy-") ? scoringModeLabel(rules.scoring.mode) : "Variante personnalisée";
  return `${label} · ${points.format(rules.game.targetScore)} pts`;
}
