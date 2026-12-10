import type { Metadata } from "next";
import { RulesGuide } from "@/components/rules/RulesGuide";

export const metadata: Metadata = { title: "Conventions d’annonces | Entraînement" };

export default function BiddingConventionsPage() {
  return <RulesGuide fromTraining />;
}
