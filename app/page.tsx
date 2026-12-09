import Link from "next/link";
import { HomeProgressionCard } from "@/components/progression/ProgressionCard";
import { HomeRating } from "@/components/rating/HomeRating";
import type { Metadata } from "next";
import { AppPage, appPrimaryActionClass, appSecondaryActionClass } from "@/components/ui/AppShell";
export const metadata: Metadata = { title: "Accueil" };
export default function HomePage() {
  return <AppPage className="coinche-home-page" width="wide">
    <header className="club-home-heading"><h1>Jouer</h1><p>Contrée classique</p></header>
    <div className="club-home-grid">
      <section className="club-home-modes"><h2>Parties</h2>
        <article className="club-home-mode"><div><h3>Multijoueur</h3><p>Crée une table ou rejoins tes amis.</p></div><Link className={appPrimaryActionClass} href="/multiplayer">Multijoueur</Link></article>
        <article className="club-home-mode"><div><h3>Solo</h3><p>Une partie contre trois bots.</p></div><Link className={appSecondaryActionClass} href="/solo">Jouer en solo</Link></article>
        <article className="club-home-mode club-home-mode--training"><div><h3>Entraînement</h3><p>Travaille tes annonces et tes plis.</p></div><Link className={appSecondaryActionClass} href="/training">Entraînement</Link></article>
        <Link className="club-home-rules" href="/rules">Voir les règles ↗</Link>
      </section>
      <aside className="club-home-summary"><h2>Classement</h2><HomeRating /><HomeProgressionCard /></aside>
    </div>
  </AppPage>;
}
