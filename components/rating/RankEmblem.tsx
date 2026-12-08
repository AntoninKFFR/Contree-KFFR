"use client";

import { getRatingPresentation } from "@/lib/rating/presentation";

const SIZE = {
  xs: { pixels: 32, sizes: "32px", className: "h-8 w-8" },
  sm: { pixels: 46, sizes: "46px", className: "h-[46px] w-[46px]" },
  md: { pixels: 68, sizes: "68px", className: "h-[68px] w-[68px]" },
  lg: { pixels: 144, sizes: "144px", className: "h-36 w-36" },
  xl: { pixels: 208, sizes: "(max-width: 640px) 144px, 208px", className: "h-36 w-36 sm:h-[208px] sm:w-[208px]" },
} as const;

export type RankEmblemProps = {
  rating: number;
  size?: keyof typeof SIZE;
  showDivision?: boolean;
  showLabel?: boolean;
  className?: string;
  decorative?: boolean;
};

export function RankEmblem({
  rating,
  size = "md",
  showDivision = true,
  showLabel = false,
  className = "",
  decorative = false,
}: RankEmblemProps) {
  const presentation = getRatingPresentation(rating);
  const dimensions = SIZE[size];

  return (
    <div className={`coinche-rank-emblem inline-flex min-w-0 flex-col items-center text-center ${className}`} data-rank-family={presentation.family}>
      <div className="relative flex items-center justify-center">
        <svg role={decorative || showLabel ? undefined : "img"} aria-hidden={decorative || showLabel || undefined} aria-label={decorative || showLabel ? undefined : `Rang ${presentation.familyLabel}`} viewBox="0 0 40 40" width={dimensions.pixels} height={dimensions.pixels} className={`coinche-rank-emblem-image ${dimensions.className}`} style={{ color: "var(--accent)" }}>
          <rect x="3" y="3" width="34" height="34" rx="5" fill="var(--surface)" stroke="currentColor" />
          <path d={{
            debutant: "M20 11L30 20L20 29L10 20Z",
            "pas-mauvais": "M10 24L20 14L30 24M10 30L20 20L30 30",
            "sait-jouer": "M10 21L20 11L30 21M10 27L20 17L30 27M14 31L20 25L26 31",
            "capot-de-capi": "M20 9L24 16L32 17L26 23L28 31L20 27L12 31L14 23L8 17L16 16Z",
          }[presentation.family]} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
        {showDivision ? (
          <span className="absolute -bottom-1 left-1/2 min-w-6 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-black leading-none tracking-[0.12em] text-[var(--text-primary)] sm:text-[10px]">
            {presentation.division}
          </span>
        ) : null}
      </div>
      {showLabel ? <span className="mt-2 text-sm font-bold text-[var(--text-primary)]">{presentation.label}</span> : null}
    </div>
  );
}
