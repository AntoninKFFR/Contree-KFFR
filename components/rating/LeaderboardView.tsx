import { AppSurface, appSecondaryActionClass } from "@/components/ui/AppShell";
import { RankEmblem } from "@/components/rating/RankEmblem";
import type { LeaderboardEntry } from "@/lib/rating/queries";

export type LeaderboardViewProps = {
  state: "loading" | "error" | "ready";
  entries: LeaderboardEntry[];
  page: number;
  hasNext: boolean;
  username: string | null;
  filtered: boolean;
  locating: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onRetry: () => void;
};

const number = new Intl.NumberFormat("fr-FR");

export function LeaderboardView({ state, entries, page, hasNext, username, filtered, locating, onPrevious, onNext, onRetry }: LeaderboardViewProps) {
  return (
    <AppSurface className="club-leaderboard-table">
      {state === "loading" ? (
        <p className="py-6 text-sm text-[var(--text-muted)]" role="status">Chargement du classement…</p>
      ) : state === "error" ? (
        <div className="space-y-4 py-4">
          <p className="text-sm text-[var(--text-secondary)]" role="alert">Impossible de charger le classement pour le moment.</p>
          <button className={appSecondaryActionClass} onClick={onRetry} type="button">Réessayer</button>
        </div>
      ) : entries.length === 0 ? (
        <p className="py-6 text-sm text-[var(--text-muted)]" role="status">{filtered ? "Aucun joueur ne correspond à cette recherche." : "Aucun joueur classé pour le moment."}</p>
      ) : (
        <table aria-labelledby="leaderboard-general-title">
          <thead>
            <tr><th scope="col">Position</th><th scope="col">Joueur</th><th scope="col">Rang</th><th scope="col">Elo</th></tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const isMe = username === entry.username;
              return (
              <tr
                className="club-leaderboard-row"
                data-personal-rank={isMe || undefined}
                data-leader={entry.position === 1 || undefined}
                tabIndex={isMe ? -1 : undefined}
                key={entry.username}
              >
                <td>#{number.format(entry.position)}</td>
                <th scope="row" className="club-leaderboard-player">
                  <strong>{entry.username}</strong>{isMe ? <small>Moi</small> : null}
                </th>
                <td>
                  <div className="club-leaderboard-rank">
                    <RankEmblem decorative rating={entry.rating} showDivision={false} size="xs" />
                    <span>{entry.rank}</span>
                  </div>
                </td>
                <td className="club-leaderboard-score">{number.format(entry.rating)}</td>
              </tr>
            );})}
          </tbody>
        </table>
      )}
      {state === "ready" && (page > 0 || hasNext) ? (
        <nav aria-label="Pages du classement" className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <button aria-label="Page précédente du classement" className="club-multi-button" disabled={locating || page === 0} onClick={onPrevious} type="button">Précédent</button>
          <span className="text-xs font-semibold text-[var(--text-muted)]">Page {page + 1}</span>
          <button aria-label="Page suivante du classement" className="club-multi-button" disabled={locating || !hasNext} onClick={onNext} type="button">Suivant</button>
        </nav>
      ) : null}
    </AppSurface>
  );
}
