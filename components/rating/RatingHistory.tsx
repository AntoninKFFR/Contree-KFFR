import type { RatingHistoryPoint } from "@/lib/rating/history";

const number = new Intl.NumberFormat("fr-FR");
const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

export function RatingHistory({ points }: { points: RatingHistoryPoint[] }) {
  const min = Math.min(...points.map(point => point.rating));
  const max = Math.max(...points.map(point => point.rating));
  const range = Math.max(max - min, 1);
  const coordinates = points.map((point, index) => ({
    x: 8 + 304 * index / (points.length - 1),
    y: min === max ? 40 : 72 - 64 * (point.rating - min) / range,
  }));
  return <figure className="club-elo-history">
    <figcaption>Elo après partie</figcaption>
    <svg viewBox="0 0 320 80" aria-hidden="true">
      <path className="club-elo-guide" d="M8 8H312 M8 40H312 M8 72H312" />
      <polyline points={coordinates.map(({ x, y }) => `${x},${y}`).join(" ")} />
      {coordinates.map(({ x, y }, index) => <circle key={points[index].gameId} cx={x} cy={y} r={3}>
        <title>{date.format(new Date(points[index].finishedAt))} · {number.format(points[index].rating)} Elo</title>
      </circle>)}
    </svg>
    <div aria-hidden="true" className="club-elo-dates">
      <span>{date.format(new Date(points[0].finishedAt))}</span>
      <span>{date.format(new Date(points[points.length - 1].finishedAt))}</span>
    </div>
    <details>
      <summary>Valeurs des {points.length} parties</summary>
      <ol>{points.map(point => <li key={point.gameId}><span>{date.format(new Date(point.finishedAt))}</span><strong>{number.format(point.rating)} Elo</strong></li>)}</ol>
    </details>
  </figure>;
}
