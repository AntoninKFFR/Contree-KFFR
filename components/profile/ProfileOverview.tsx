import Link from "next/link";
import { RatingCard, type RatingCardProps } from "@/components/rating/RatingCard";
import type { DetailedPlayerStats } from "@/lib/detailedPlayerStats";
import { ProfileMetrics, ProfileRecentForm, ProfileRows, profileCounts, profileNumber, profileRate } from "./ProfileStatsLayout";

type Props = {
  stats: DetailedPlayerStats;
  mode: "multiplayer" | "solo";
  error: string | null;
  rating: RatingCardProps;
  onDetails: () => void;
};

export function ProfileOverview({ stats, mode, error, rating, onDetails }: Props) {
  return <div className="club-profile-grid">
    <div>
      <section className="club-profile-section">
        <h2>Résultats · {mode === "multiplayer" ? "Multijoueur" : "Solo"}</h2>
        {error ? <p className="club-profile-empty" role="alert">Impossible de charger les statistiques : {error}</p> : <>
          <ProfileMetrics items={[
            ["Parties jouées", stats.total], ["Victoires", stats.wins], ["Défaites", stats.losses], ["Taux de victoire", profileRate(stats.winrate)],
          ]} />
          <ProfileRecentForm stats={stats} />
          <ProfileRows items={profileCounts(stats)} />
        </>}
        <Link className="club-profile-link" href="/history">Voir mon historique <span aria-hidden="true">→</span></Link>
      </section>
    </div>
    <div>
      {mode === "multiplayer" ? <RatingCard {...rating} /> : null}
      {!error ? <section className="club-profile-section">
        <h2>Analyse de jeu</h2>
        <ProfileRows items={[
          ["Réussite en attaque", profileRate(stats.attackSuccessRate)],
          ["Contrats adverses mis en échec", profileRate(stats.defenseSuccessRate)],
          ["Contrat moyen", profileNumber(stats.averageBid)],
        ]} />
        <button className="club-profile-link" onClick={onDetails} type="button">Toutes les statistiques <span aria-hidden="true">→</span></button>
      </section> : null}
    </div>
  </div>;
}
