import type { ReactNode } from "react";
import type { DetailedPlayerStats, ProgressionSample } from "@/lib/detailedPlayerStats";
import { ProfileRecentForm, ProfileRows, profileCounts, profileNumber as num, profileRate as rate } from "./ProfileStatsLayout";

const signed = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : ""}${value} pts`;
const below = (value: number | null) => value === null ? "—" : `-${value} pts`;
const suits = { hearts: "♥ Cœur", spades: "♠ Pique", diamonds: "♦ Carreau", clubs: "♣ Trèfle" };
const falls = { Serrées: "1–9", Moyennes: "10–19", Grosses: "≥20" };

function StatAccordion({ title, summary, children, initiallyOpen }: { title: string; summary: string; children: ReactNode; initiallyOpen?: boolean }) {
  return <details className="club-profile-accordion" open={initiallyOpen}>
    <summary><span>{title}</span><small>{summary}</small><span className="club-profile-disclosure" aria-hidden="true" /></summary>
    <div className="club-profile-detail">{children}</div>
  </details>;
}

function ResultDistribution({ stats }: { stats: DetailedPlayerStats }) {
  return <>
    <h3>Répartition des manches avec contrat</h3>
    {stats.attackShare !== null ? <div className="club-profile-split" role="img"
      aria-label={`${stats.attackShare} % attaque, ${stats.defenseShare} % défense`}>
      <span style={{ width: `${stats.attackShare}%` }} />
      <span aria-hidden="true" className="club-profile-midpoint" />
    </div> : <p className="club-profile-note">Aucune manche avec contrat enregistrée.</p>}
    <ProfileRows items={[["Attaque", rate(stats.attackShare)], ["Défense", rate(stats.defenseShare)]]} />
  </>;
}

function BidDistribution({ stats }: { stats: DetailedPlayerStats }) {
  return <>
    <h3>Répartition par valeur</h3>
    {stats.bidValues.map(({ value, contracts, successes, share }) => {
      const failures = contracts - successes;
      return <div className="club-profile-distribution" key={value}>
        <strong>{value}</strong>
        <div className="club-profile-track" role="img"
          aria-label={`Contrat ${value} : ${rate(share)} des contrats, ${successes} réussi${successes > 1 ? "s" : ""} et ${failures} chuté${failures > 1 ? "s" : ""}`}>
          {contracts ? <div style={{ width: `${share ?? 0}%` }}><span style={{ flexGrow: successes }} /><span style={{ flexGrow: failures }} /></div> : null}
        </div>
        <span>{rate(share)} · {contracts ? `${successes}/${contracts}` : "—"}</span>
      </div>;
    })}
    <p className="club-profile-note">Part des contrats de l’équipe · réussis / joués. Vert pour les réussites, rouge pour les chutes.</p>
  </>;
}

function PerformanceSample({ label, sample }: { label: string; sample: ProgressionSample }) {
  return <div>
    <h3>{label} {sample.rounds} manches</h3>
    <ProfileRows items={[["Réussite attaque", rate(sample.attackSuccessRate)], ["Contrat moyen", num(sample.averageBid)]]} />
    {sample.attackSuccessRate !== null ? <div className="club-profile-bar" aria-hidden="true"><span style={{ width: `${sample.attackSuccessRate}%` }} /></div> : null}
  </div>;
}

export function DetailedStatsDashboard({ stats }: { stats: DetailedPlayerStats }) {
  const usedSuits = stats.suits.filter(suit => suit.contracts > 0).length;
  return <div className="profile-stats">
    {!stats.total ? <p className="club-profile-note club-profile-empty">Aucune partie enregistrée pour ce mode.</p> : null}
    <StatAccordion title="Vue d’ensemble et forme récente" summary={stats.total ? `${stats.total} parties · ${rate(stats.winrate)}` : "Aucune partie"}>
      <div className="club-profile-detail-grid">
        <ProfileRows items={[
          ["Parties jouées", stats.total], ["Victoires", stats.wins], ["Défaites", stats.losses],
          ["Taux global", rate(stats.winrate)], ...profileCounts(stats),
        ]} />
        <div>
          <ProfileRecentForm stats={stats} />
          <ProfileRows items={[["Taux récent", rate(stats.recentForm.winrate)], ["Attaque récente", rate(stats.recentForm.attackSuccessRate)],
            ["Défense récente", rate(stats.recentForm.defenseSuccessRate)]]} />
          <div className="club-profile-subsection"><ResultDistribution stats={stats} /></div>
        </div>
      </div>
    </StatAccordion>
    <StatAccordion title="Attaque" summary={stats.attackSuccessRate === null ? "—" : `${rate(stats.attackSuccessRate)} de réussite`} initiallyOpen>
      <div className="club-profile-detail-grid">
        <div>
          <h3>Mes contrats</h3>
          <ProfileRows items={[
            ["Contrats", num(stats.personalContracts)], ["Réussite personnelle", rate(stats.personalSuccessRate)],
            ["Contrat moyen", num(stats.personalAverageBid)], ["Points faits", num(stats.personalAverageTakerPoints)],
            ["Différentiel", signed(stats.personalAverageBidDifference)],
          ]} />
        </div>
        <div>
          <h3>Contrats du partenaire</h3>
          <ProfileRows items={[
            ["Contrats", num(stats.partnerContracts)], ["Réussite du partenaire", rate(stats.partnerSuccessRate)],
            ["Réussite de l’équipe en attaque", rate(stats.attackSuccessRate)], ["Contrats pris personnellement", rate(stats.personalContractShare)],
          ]} />
        </div>
      </div>
      <div className="club-profile-detail-grid club-profile-subsection">
        <ProfileRows items={[
          ["Contrat moyen de l’équipe", num(stats.averageBid)], ["Points réellement faits", num(stats.averageTakerPoints)],
          ["Différentiel moyen", signed(stats.averageBidDifference)],
        ]} />
        <ProfileRows items={[
          ["Marge sur contrats réussis", signed(stats.averageSuccessfulMargin)], ["Écart moyen lors d’une chute", signed(stats.averageFailedContractGap)],
          ["10 de der sécurisé", rate(stats.tenDeDerRate)],
        ]} />
      </div>
    </StatAccordion>
    <StatAccordion title="Zone de confort · Enchères" summary={stats.averageBid === null ? "—" : `Contrat moyen ${stats.averageBid}`}>
      <div className="club-profile-detail-grid">
        <div><BidDistribution stats={stats} /></div>
        <div>
          <h3>Zones de contrat</h3>
          <table className="club-profile-table">
            <thead><tr><th scope="col">Zone</th><th scope="col">Contrats</th><th scope="col">Réussite</th></tr></thead>
            <tbody>{stats.contractZones.map(zone => <tr key={zone.label}>
              <th scope="row">{zone.label} · {zone.range}</th><td>{stats.rounds === null ? "—" : zone.contracts}</td><td>{rate(zone.successRate)}</td>
            </tr>)}</tbody>
          </table>
          <ProfileRows items={[["Contrat moyen", num(stats.averageBid)], ["Moyenne réussis", num(stats.averageSuccessfulBid)],
            ["Moyenne chutés", num(stats.averageFailedBid)], ["Marge réussite", signed(stats.averageSuccessfulMargin)]]} />
        </div>
      </div>
    </StatAccordion>
    <StatAccordion title="Défense et qualité des chutes" summary={stats.defenseSuccessRate === null ? "—" : `${rate(stats.defenseSuccessRate)} de réussite`}>
      <div className="club-profile-detail-grid">
        <div>
          <h3>Analyse défense</h3>
          <ProfileRows items={[["Contrats adverses mis en échec", rate(stats.defenseSuccessRate)], ["Points moyens en défense", num(stats.averageDefensePoints)],
            ["Écart des contrats adverses chutés (80–160)", signed(stats.averageDefeatedContractGap)], ["10 de der volé en défense", rate(stats.defenseTenDeDerRate)]]} />
        </div>
        <div>
          <h3>Qualité des chutes</h3>
          {stats.fallTotal ? <div className="club-profile-falls club-profile-bar" role="img" aria-label={stats.fallBands.map(band => `${band.label} ${rate(band.share)}`).join(", ")}>
            {stats.fallBands.map(band => <span key={band.label} style={{ flexGrow: band.contracts }} />)}
          </div> : null}
          <ProfileRows items={stats.fallBands.map(band => [`${band.label} · ${falls[band.label]} pts sous annonce`, `${rate(band.share)} · ${stats.rounds === null ? "—" : band.contracts}`])} />
          <p className="club-profile-note">Contrats classiques chutés avec un déficit réel sous l’annonce.</p>
        </div>
      </div>
    </StatAccordion>
    <StatAccordion title="Coinche, Surcoinche et Capots"
      summary={stats.coinchesDeclared === null ? "—" : `${stats.coinchesDeclared} coinches · ${num(stats.capotsMade)} capots`}>
      <div className="club-profile-detail-grid">
        <div>
          <h3>Coinche / Surcoinche</h3>
          <ProfileRows items={[
            ["Coinches annoncées", num(stats.coinchesDeclared)], ["Coinches réussies", rate(stats.coincheSuccessRate)],
            ["Adversaires sous annonce (Coinches gagnantes)", below(stats.winningCoincheAverageGap)],
            ["Nos contrats coinchés", num(stats.ownContractsCoinched)], ["Contrats coinchés tout de même réussis", rate(stats.coinchedContractSuccessRate)],
            ["Marge de mes contrats réussis sous Coinche", signed(stats.personalCoinchedSuccessMargin)],
            ["Surcoinches annoncées", num(stats.surcoinchesDeclared)], ["Surcoinches réussies", rate(stats.surcoincheSuccessRate)],
          ]} />
        </div>
        <div>
          <h3>Capots</h3>
          <ProfileRows items={[
            ["Capots réalisés", num(stats.capotsMade)], ["Capots subis", num(stats.capotsSuffered)],
            ["Capots / 100 manches", stats.capotsPer100Rounds === null ? "—" : `${stats.capotsPer100Rounds.toLocaleString("fr-FR")} / 100`],
            ["Capots annoncés personnellement", num(stats.capotsBidPersonally)], ["Capots annoncés réussis", num(stats.capotsBidSucceeded)],
            ["Réussite des capots annoncés", rate(stats.capotBidSuccessRate)],
          ]} />
        </div>
      </div>
    </StatAccordion>
    <StatAccordion title="Couleurs et modes" summary={usedSuits ? `${usedSuits} couleur${usedSuits > 1 ? "s" : ""}` : "—"}>
      <h3>Contrats par couleur</h3>
      <table className="club-profile-table">
        <thead><tr><th scope="col">Couleur</th><th scope="col">Contrats</th><th scope="col">Part</th><th scope="col">Réussite</th><th scope="col">Moy.</th></tr></thead>
        <tbody>{stats.suits.map(suit => <tr key={suit.suit}>
          <th scope="row">{suits[suit.suit]}</th><td>{stats.rounds === null ? "—" : suit.contracts}</td>
          <td>{rate(suit.share)}</td><td>{rate(suit.successRate)}</td><td>{num(suit.averageBid)}</td>
        </tr>)}</tbody>
      </table>
      <div className="club-profile-subsection">
        <h3>Modes spéciaux</h3>
        {stats.specialModes.length ? <ProfileRows items={stats.specialModes.map(mode => [
          mode.mode === "no-trump" ? "Sans Atout" : "Tout Atout",
          `${mode.contracts} contrats · ${rate(mode.successRate)} réussite · moyenne ${num(mode.averageBid)}`,
        ])} /> : <p className="club-profile-note">Aucun contrat enregistré en Sans Atout et Tout Atout.</p>}
      </div>
    </StatAccordion>
    <StatAccordion title="Évolution des performances" summary={stats.progression ? "Premières / dernières manches" : "—"}>
      {stats.progression ? <div className="club-profile-detail-grid">
        <PerformanceSample label="Premières" sample={stats.progression.first} />
        <PerformanceSample label="Dernières" sample={stats.progression.recent} />
      </div> : <p className="club-profile-note">Il manque des manches avec contrat pour comparer les périodes.</p>}
    </StatAccordion>
  </div>;
}
