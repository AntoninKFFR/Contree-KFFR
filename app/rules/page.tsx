import type { Metadata } from "next";
import { RulesGuide } from "@/components/rules/RulesGuide";

export const metadata: Metadata = { title: "Règles et conventions" };

export default function RulesPage() {
  return <RulesGuide />;
}
