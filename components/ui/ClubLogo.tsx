export function ClubCards({ className = "" }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 40 40" fill="none">
    <rect x="8" y="7" width="19" height="27" rx="2" stroke="currentColor" strokeWidth="2.3" transform="rotate(-10 17 20)" />
    <rect x="16" y="6" width="19" height="27" rx="2" fill="var(--app-bg)" stroke="currentColor" strokeWidth="2.3" transform="rotate(7 25 20)" />
    <path d="M25 14L29 19L25 24L21 19Z" fill="currentColor" />
  </svg>;
}
