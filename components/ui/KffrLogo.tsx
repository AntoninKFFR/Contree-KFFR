import { ClubCards } from "./ClubLogo";

export function KffrLogo({ alt = "KFFR Contrée", className = "", variant = "full" }: {
  alt?: string; className?: string; variant?: "full" | "compact" | "icon";
}) {
  return <span aria-label={alt || undefined} aria-hidden={!alt || undefined} role={alt ? "img" : undefined}
    className={`coinche-brand-logo coinche-brand-logo--${variant} ${className}`}>
    <ClubCards />{variant !== "icon" ? <span>KFFR</span> : null}
  </span>;
}
