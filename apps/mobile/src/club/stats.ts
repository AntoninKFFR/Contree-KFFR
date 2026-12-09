import type { DetailedPlayerStats } from "@/lib/detailedPlayerStats";
type ScalarKey = { [K in keyof DetailedPlayerStats]: DetailedPlayerStats[K] extends number | null ? K : never }[keyof DetailedPlayerStats];
export const statLabels: Record<ScalarKey, string> = {
  total: "Parties jouées", wins: "Victoires", losses: "Défaites", winrate: "Taux de victoire",
  currentStreak: "Série actuelle", bestStreak: "Meilleure série", rounds: "Manches jouées", missingHistoryGames: "Parties sans détail",
  capotsMade: "Capots réalisés", capotsSuffered: "Capots subis", capotsPer100Rounds: "Capots pour 100 manches",
  attackRounds: "Manches en attaque", defenseRounds: "Manches en défense", attackShare: "Part en attaque", defenseShare: "Part en défense",
  attackSuccessRate: "Réussite en attaque", personalContractShare: "Part des contrats personnels", averageBid: "Annonce moyenne d’équipe",
  averageTakerPoints: "Points moyens du preneur", averageBidDifference: "Différentiel moyen", averageFailedContractGap: "Écart moyen des chutes",
  tenDeDerRate: "10 de der en attaque", tenDeDerKnown: "Manches au dernier pli connu", defenseTenDeDerRate: "10 de der en défense",
  personalContracts: "Contrats personnels", personalSuccessRate: "Réussite personnelle", personalAverageBid: "Annonce personnelle moyenne",
  personalAverageTakerPoints: "Points personnels moyens", personalAverageBidDifference: "Différentiel personnel", partnerContracts: "Contrats du partenaire",
  partnerSuccessRate: "Réussite du partenaire", averageSuccessfulBid: "Annonce moyenne réussie", averageFailedBid: "Annonce moyenne chutée",
  averageSuccessfulMargin: "Marge sur contrats réussis", fallTotal: "Total de chutes", defenseSuccessRate: "Réussite en défense",
  averageDefensePoints: "Points moyens en défense", averageDefeatedContractGap: "Écart moyen des contrats battus",
  capotsBidPersonally: "Capots annoncés personnellement", capotsBidSucceeded: "Capots annoncés réussis", capotBidSuccessRate: "Réussite des capots annoncés",
  coinchesDeclared: "Coinches déclarées", coincheSuccessRate: "Réussite des coinches", ownContractsCoinched: "Contrats personnels coinchés",
  coinchedContractSuccessRate: "Réussite des contrats coinchés", winningCoincheAverageGap: "Écart des coinches gagnantes", personalCoinchedSuccessMargin: "Marge personnelle sous coinche",
  surcoinchesDeclared: "Surcoinches déclarées", surcoincheSuccessRate: "Réussite des surcoinches",
};
const value = (n: number | null, percent = false) => n === null ? "—" : `${n}${percent ? " %" : ""}`;
export function statRows(s: DetailedPlayerStats): [string, string][] {
  const rows = (Object.keys(statLabels) as ScalarKey[]).map((key): [string, string] => [statLabels[key], value(s[key], /Rate$|Share$|winrate/.test(key))]);
  s.bidValues.forEach(b => rows.push([`Contrat ${b.value} · joués / réussis`, `${b.contracts} / ${b.successes}`], [`Contrat ${b.value} · part / réussite`, `${value(b.share, true)} / ${value(b.successRate, true)}`]));
  s.contractZones.forEach(z => rows.push([`${z.label} · ${z.range}`, `${z.contracts} · ${value(z.successRate, true)}`]));
  s.fallBands.forEach(f => rows.push([`Chutes ${f.label.toLocaleLowerCase("fr")}`, `${f.contracts} · ${value(f.share, true)}`]));
  const suits = { hearts: "Cœur", spades: "Pique", diamonds: "Carreau", clubs: "Trèfle" };
  s.suits.forEach(c => rows.push([`${suits[c.suit]} · contrats / part`, `${c.contracts} / ${value(c.share, true)}`], [`${suits[c.suit]} · réussite / annonce`, `${value(c.successRate, true)} / ${value(c.averageBid)}`]));
  s.specialModes.forEach(m => rows.push([`${m.mode === "no-trump" ? "Sans Atout" : "Tout Atout"} · contrats / réussite / annonce`, `${m.contracts} / ${value(m.successRate, true)} / ${value(m.averageBid)}`]));
  rows.push(["Forme récente · parties / victoires", `${s.recentForm.sampleSize} / ${s.recentForm.wins}`], ["Taux de victoire récent", value(s.recentForm.winrate, true)], ["Attaque récente", value(s.recentForm.attackSuccessRate, true)], ["Défense récente", value(s.recentForm.defenseSuccessRate, true)], ["Résultats récents, du plus ancien au plus récent", s.recentForm.results.map(w => w ? "V" : "D").join(" · ") || "—"]);
  if (s.progression) for (const [label, sample] of [["Débuts", s.progression.first], ["Récent", s.progression.recent]] as const) rows.push([`${label} · manches / attaque / annonce`, `${sample.rounds} / ${value(sample.attackSuccessRate, true)} / ${value(sample.averageBid)}`]);
  return rows;
}
