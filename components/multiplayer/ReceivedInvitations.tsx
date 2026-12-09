import type { GameInvitationsSnapshot } from "@/lib/socialApi";

type Props = {
  currentUserId: string;
  invitations: GameInvitationsSnapshot | null;
  error: string | null;
  message: string | null;
  pendingInvitation: string | null;
  onJoin: (id: string) => void;
  onDecline: (id: string) => void;
  onRetry: () => void;
};

export function ReceivedInvitations({
  currentUserId, invitations, error, message, pendingInvitation, onJoin, onDecline, onRetry,
}: Props) {
  const received = invitations?.invitations.filter(
    (invitation) => invitation.status === "pending" && invitation.inviteeId === currentUserId,
  ) ?? [];

  return (
    <section className="club-multi-invitations" aria-labelledby="multiplayer-invitations">
      <header><h2 id="multiplayer-invitations">Invitations</h2>
        {invitations && !error ? <p>{received.length} invitation{received.length > 1 ? "s" : ""}</p> : null}
      </header>
      {message ? <p aria-live="polite" className="mt-3 text-sm text-[var(--text-secondary)]">{message}</p> : null}
      {error ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-[var(--text-secondary)]" role="alert">
          <span>{error}</span>
          <button className="club-multi-button" onClick={onRetry} type="button">Réessayer</button>
        </div>
      ) : !invitations ? (
        <p className="mt-4 text-sm text-[var(--text-secondary)]" role="status">Chargement des invitations…</p>
      ) : received.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--text-secondary)]">Aucune invitation en attente.</p>
      ) : (
        <ul>
          {received.map((invitation) => (
            <li key={invitation.id}>
              <span className="club-multi-inviter-initial" aria-hidden="true">{Array.from(invitation.otherUsername.trim())[0]?.toLocaleUpperCase("fr-FR")}</span>
              <div className="club-multi-inviter">
                <strong>{invitation.otherUsername}</strong>
                <small>Table {invitation.roomCode}</small>
              </div>
              <div className="club-multi-invite-actions">
                <button className="club-multi-button" disabled={pendingInvitation !== null} onClick={() => onDecline(invitation.id)} type="button">Refuser</button>
                <button className="club-multi-button club-multi-primary" disabled={pendingInvitation !== null} onClick={() => onJoin(invitation.id)} type="button">
                  {pendingInvitation === invitation.id ? "Vérification…" : "Rejoindre"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
