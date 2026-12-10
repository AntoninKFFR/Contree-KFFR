"use client";

import { useState } from "react";
import type { RatingHistoryPoint } from "@/lib/rating/history";

const number = new Intl.NumberFormat("fr-FR");
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const fullDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

export function RatingHistory({ points }: { points: RatingHistoryPoint[] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const active = points.find(point => point.gameId === (hovered ?? focused ?? selected));
  const min = Math.min(...points.map(point => point.rating));
  const max = Math.max(...points.map(point => point.rating));
  const lower = min === max ? Math.max(0, min - 1) : min;
  const upper = Math.max(lower + 2, max + (min === max ? 1 : 0));
  const middle = Math.floor(lower + (upper - lower) / 2);
  const yTicks = [upper, middle, lower];
  const plotWidth = 320;
  const plotY = (value: number) => 92 - 84 * (value - lower) / (upper - lower);
  const coordinates = points.map((point, index) => ({
    x: plotWidth * (index + 0.5) / points.length,
    y: plotY(point.rating),
  }));

  return <figure className="club-elo-history">
    <figcaption>Elo après partie</figcaption>
    <div className="club-elo-chart">
      <div className="club-elo-axis" aria-hidden="true">
        {yTicks.map(value => <span key={value} style={{ top: plotY(value) + "%" }}>{number.format(value)}</span>)}
      </div>
      <div className="club-elo-plot" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setSelected(null);
      }} onKeyDown={event => {
        if (event.key !== "Escape" || !active) return;
        event.stopPropagation();
        setHovered(null);
        setFocused(null);
        setSelected(null);
      }}>
        <svg viewBox={`0 0 ${plotWidth} 100`} preserveAspectRatio="none" aria-hidden="true">
          <path className="club-elo-guide" d={yTicks.map(value => `M0 ${plotY(value)}H${plotWidth}`).join(" ")} />
          <polyline points={coordinates.map(({ x, y }) => `${x},${y}`).join(" ")} />
          {coordinates.map(({ x, y }, index) => <circle key={points[index].gameId} cx={x} cy={y}
            r={active?.gameId === points[index].gameId ? 5 : 3.5} />)}
        </svg>
        <div className="club-elo-points" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
          role="group" aria-label="Points de la courbe Elo" onPointerLeave={() => setHovered(null)}>
          {points.map(point => <button key={point.gameId} type="button"
            aria-label={`${fullDate.format(new Date(point.finishedAt))} · ${number.format(point.rating)} Elo`}
            aria-pressed={selected === point.gameId}
            onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(point.gameId); }}
            onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setFocused(point.gameId); }}
            onBlur={() => setFocused(null)}
            onClick={() => setSelected(value => value === point.gameId ? null : point.gameId)} />)}
        </div>
        {active ? <div className="club-elo-tooltip" aria-hidden="true">
          <time dateTime={active.finishedAt}>{fullDate.format(new Date(active.finishedAt))}</time>
          <strong>{number.format(active.rating)} Elo</strong>
        </div> : null}
      </div>
      <div aria-hidden="true" className="club-elo-dates">
        <time dateTime={points[0].finishedAt}>{day.format(new Date(points[0].finishedAt))}</time>
        <time dateTime={points[points.length - 1].finishedAt}>{day.format(new Date(points[points.length - 1].finishedAt))}</time>
      </div>
    </div>
    <details>
      <summary>Valeurs des {points.length} parties</summary>
      <ol>{points.map(point => <li key={point.gameId}>
        <time dateTime={point.finishedAt}>{fullDate.format(new Date(point.finishedAt))}</time><strong>{number.format(point.rating)} Elo</strong>
      </li>)}</ol>
    </details>
  </figure>;
}
