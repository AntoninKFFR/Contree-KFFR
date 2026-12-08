import { readFileSync } from "node:fs";
import { botReviewScenarioToGameState, type BotReviewBundleV2, type BotReviewScenarioV1 } from "@/bots/botReview";
import { getBotProfile } from "@/bots/profiles";
import { chooseAdvancedRulesCard, chooseAdvancedRulesTrumpCandidate, chooseExperimentalCard, chooseTacticalCard, choosePartnerPlanCard } from "@/bots/strategy/advancedRulesCard";
import { auditLegacyWorlds } from "@/bots/strategy/monteCarloCardStrategy";
import { chooseProfileCardToPlay } from "@/bots/strategy/cardStrategy";
import { chooseAdvancedModeCard } from "@/bots/strategy/advancedModeCard";
import { resolveContractMode } from "@/engine/contractMode";

const [, , file, decisionId] = process.argv;
if (!file) throw new Error("Usage: reviewTrumpLead.ts <Bot Review JSON> [decisionId]");
const input = JSON.parse(readFileSync(file, "utf8")) as BotReviewScenarioV1 | BotReviewBundleV2;
const scenario = input.version === 2
  ? input.decisions.find(entry => entry.decisionId === (decisionId ?? input.selectedDecisionId))
  : input;
if (!scenario || scenario.phase !== "playing") throw new Error("Sélectionne une décision de jeu de la carte.");

const state = botReviewScenarioToGameState(scenario);
const candidate = chooseAdvancedRulesTrumpCandidate(state);
console.log(JSON.stringify({
  decisionId: scenario.decisionId,
  capturedCard: scenario.chosenCard,
  heuristic: resolveContractMode(state)?.kind === "suit"
    ? chooseProfileCardToPlay(state, getBotProfile("main")) : chooseAdvancedModeCard(state),
  v4: chooseAdvancedRulesCard(state),
  candidate: candidate.card,
  trumpLead: candidate.trumpLead ?? null,
  constrainedOnly: chooseExperimentalCard(state, false, true, true),
  constrainedAndPurge: chooseExperimentalCard(state, true, true, true),
  tactical: chooseTacticalCard(state, true),
  partnerPlan: choosePartnerPlanCard(state, false, true),
  partnerRollout: choosePartnerPlanCard(state, true, true),
  legacySample: auditLegacyWorlds(state, 16),
}, null, 2));
