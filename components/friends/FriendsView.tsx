"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { GameInvitationsSnapshot, SocialSearchResult, SocialSnapshot } from "@/lib/socialApi";
import { ClubPageTabs } from "@/components/ui/ClubPageTabs";
import { sortFriendsByPresence } from "@/lib/friendPresence";
import {
  AppPage,
  AppPageHeader,
  appPrimaryActionClass,
} from "@/components/ui/AppShell";

const friendTabs = [{ id: "list", label: "Mes amis" }, { id: "requests", label: "Demandes" }, { id: "invites", label: "Invitations" }] as const;
type FriendTab = typeof friendTabs[number]["id"];
type Friend = SocialSnapshot["friends"][number];

export type FriendsPageState = "loading" | "unavailable" | "signed-out" | "username-required" | "error" | "ready";

type FriendsViewProps = {
  state: FriendsPageState;
  snapshot: SocialSnapshot | null;
  pageError?: string | null;
  actionMessage?: string | null;
  gameInvitations?: GameInvitationsSnapshot | null;
  currentUserId?: string | null;
  query: string;
  searchResults: SocialSearchResult[];
  searchState: "idle" | "loading" | "ready" | "error";
  searchError?: string | null;
  pendingAction?: string | null;
  onlineIds?: ReadonlySet<string>;
  onRetry?: () => void;
  onRefresh?: () => Promise<void>;
  onSearch?: () => void;
  onQueryChange?: (value: string) => void;
  onSend?: (userId: string) => void;
  onAccept?: (requestId: string) => void;
  onDecline?: (requestId: string) => void;
  onCancelGameInvitation?: (invitationId: string) => void;
  onDeclineGameInvitation?: (invitationId: string) => void;
  onJoinGameInvitation?: (invitationId: string) => void;
  onCancel?: (requestId: string) => void;
  onRemove?: (userId: string, username: string) => void;
  onPlayWithFriend?: (userId: string, username: string) => void;
  onTrainWithFriend?: (userId: string, username: string) => void;
};

export function FriendsView(props: FriendsViewProps) {
  const { state } = props;
  if (state !== "ready") {
    const content = state === "loading"
      ? { title: "Chargement…", body: "Nous préparons ton espace amis." }
      : state === "signed-out"
        ? { title: "Non connecté", body: "Connecte-toi pour retrouver tes amis et tes demandes." }
        : state === "username-required"
          ? { title: "Choisis d’abord ton pseudo", body: "Ton pseudo est nécessaire pour être trouvé et ajouter des amis." }
          : state === "unavailable"
            ? { title: "Service indisponible", body: "Vérifie la configuration Supabase puis recharge la page." }
            : { title: "Impossible de charger tes amis", body: props.pageError ?? "Réessaie dans un instant." };
    return (
      <AppPage width="wide">
        <AppPageHeader eyebrow="Espace social" title={content.title} description={content.body}>
          {state === "signed-out" ? <Link className={`${appPrimaryActionClass} mt-5`} href="/login?next=%2Ffriends">Se connecter</Link> : null}
          {state === "username-required" ? <Link className={`${appPrimaryActionClass} mt-5`} href="/profile">Choisir mon pseudo</Link> : null}
          {state === "error" && props.onRetry ? <button className={`${appPrimaryActionClass} mt-5`} onClick={props.onRetry} type="button">Réessayer</button> : null}
        </AppPageHeader>
      </AppPage>
    );
  }

  const snapshot = props.snapshot;
  if (!snapshot) return null;
  return <FriendsReadyView {...props} snapshot={snapshot} />;
}

function FriendsReadyView(props: FriendsViewProps & { snapshot: SocialSnapshot }) {
  const { snapshot } = props;
  const [moreId, setMoreId] = useState<string | null>(null);
  const [tab, setTab] = useState<FriendTab>("list");
  const [requestToFocus, setRequestToFocus] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const focusLastItem = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const hasFriends = snapshot.friends.length > 0;
  const menuOpen = tab === "list" && moreId !== null && !props.pendingAction && snapshot.friends.some((friend) => friend.userId === moreId);

  function closeMenu(restoreFocus = false) {
    setMoreId(null);
    if (restoreFocus && triggerRef.current?.isConnected && !triggerRef.current.disabled) triggerRef.current.focus({ preventScroll: true });
  }

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const containWheel = (event: WheelEvent) => {
      // WebKit can chain wheel scrolling despite CSS overscroll containment.
      // Leave scrolling within the list and user zoom entirely native.
      if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (max <= 0) return;
      const unit = event.deltaMode === 1 ? parseFloat(getComputedStyle(scroller).lineHeight) || 24
        : event.deltaMode === 2 ? scroller.clientHeight : 1;
      const next = scroller.scrollTop + event.deltaY * unit;
      if (next < 0 || next > max) { event.preventDefault(); scroller.scrollTop = Math.max(0, Math.min(max, next)); }
    };
    scroller.addEventListener("wheel", containWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", containWheel);
  }, [hasFriends, tab]);

  useEffect(() => {
    if (!menuOpen) { if (moreId !== null) setMoreId(null); return; }
    const menu = menuRef.current!;
    const items = menu.querySelectorAll<HTMLElement>("[role=menuitem]");
    const item = focusLastItem.current ? items[items.length - 1] : items[0];
    item?.focus({ preventScroll: true });
    // Inline expansion stays in the list's flow. Reveal it using only that scroller.
    const scroller = menu.closest<HTMLElement>(".friend-presence-scroll");
    if (scroller) {
      const bounds = scroller.getBoundingClientRect();
      const item = menu.getBoundingClientRect();
      if (item.bottom > bounds.bottom) scroller.scrollTop += item.bottom - bounds.bottom;
    }
    // Read the current trigger: another row can open its menu in the same click.
    const owns = (target: EventTarget | null) => triggerRef.current?.closest(".friends-more")?.contains(target as Node);
    let pointerActive = false;
    const pointerStart = () => { pointerActive = true; };
    const pointerEnd = () => { pointerActive = false; };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeMenu(true); }
    };
    const outside = (event: MouseEvent) => {
      if (!owns(event.target)) {
        const interactive = (event.target as Element).closest?.("a, button, input, select, textarea, [tabindex]");
        closeMenu(!interactive);
      }
    };
    // A pointer's focus precedes its click. Keep the inline row in place until
    // that click so another row's control does not move away under the pointer.
    const focusOutside = (event: FocusEvent) => { if (!pointerActive && !owns(event.target)) closeMenu(); };
    document.addEventListener("pointerdown", pointerStart, true);
    document.addEventListener("pointerup", pointerEnd, true);
    document.addEventListener("pointercancel", pointerEnd, true);
    document.addEventListener("keydown", keydown);
    document.addEventListener("click", outside);
    document.addEventListener("focusin", focusOutside);
    return () => {
      document.removeEventListener("pointerdown", pointerStart, true);
      document.removeEventListener("pointerup", pointerEnd, true);
      document.removeEventListener("pointercancel", pointerEnd, true);
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("click", outside);
      document.removeEventListener("focusin", focusOutside);
    };
  }, [menuOpen, moreId]);
  useEffect(() => {
    if (tab !== "requests" || !requestToFocus) return;
    const target = document.getElementById("friend-request-" + requestToFocus);
    target?.scrollIntoView?.({ block: "nearest" });
    target?.focus({ preventScroll: true });
    setRequestToFocus(null);
  }, [tab, requestToFocus]);

  function handleMenuKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const index = items.findIndex(item => item === document.activeElement);
    const last = items.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last
      : event.key === "ArrowDown" ? (index + 1) % items.length : (index + last) % items.length;
    event.preventDefault();
    items[next]?.focus();
  }

  async function refresh() {
    setRefreshing(true);
    try { await props.onRefresh?.(); }
    finally { setRefreshing(false); }
  }

  const sorted = sortFriendsByPresence(snapshot.friends, props.onlineIds ?? new Set());
  const online = sorted.filter(friend => props.onlineIds?.has(friend.userId));
  const offline = sorted.filter(friend => !props.onlineIds?.has(friend.userId));
  const invitations = props.gameInvitations?.invitations.filter(invitation => invitation.status === "pending") ?? [];
  const received = invitations.filter(invitation => invitation.inviteeId === props.currentUserId);
  const sent = invitations.filter(invitation => invitation.inviterId === props.currentUserId);
  const counts = { list: snapshot.counts.friends, requests: snapshot.counts.received, invites: received.length };
  const pending = Boolean(props.pendingAction);

  function friendAction(friend: Friend, isOnline: boolean) {
    const ownedMenu = menuOpen && moreId === friend.userId;
    const description = "friend-presence-" + menuId + "-" + friend.userId;
    const profilePath = "/friends/" + friend.userId;
    const presence = isOnline ? "En ligne" : "Hors ligne";
    const identity = <>
      <Avatar username={friend.username} />
      <span className="club-friend-name">
        <strong title={friend.username}>{friend.username}</strong>
        <small id={description}>
          {friend.level != null ? <span>Niv. {friend.level} </span> : null}
          <span><i aria-hidden="true" className="club-friend-dot" data-online={isOnline || undefined} />{presence}</span>
        </small>
      </span>
    </>;
    const label = "Voir le profil de " + friend.username;
    return <li className="club-social-row friend-presence-row" key={friend.userId}>
      {pending ? <button className="friends-identity" disabled aria-disabled="true" aria-describedby={description} aria-label={label} title={friend.username} type="button">{identity}</button>
        : <Link className="friends-identity" href={profilePath} tabIndex={0} aria-describedby={description} aria-label={label} title={friend.username}>{identity}</Link>}
      <div className="friends-actions">
        <button className="club-multi-button club-multi-primary" disabled={pending} onClick={() => props.onPlayWithFriend?.(friend.userId, friend.username)} type="button">
          {props.pendingAction === "play:" + friend.userId || props.pendingAction === "train:" + friend.userId ? "Création…" : "Jouer"}
        </button>
        <div className="friends-more">
          <button className="club-multi-button friends-more-trigger" type="button" disabled={pending}
            aria-label={"Plus d’actions pour " + friend.username} aria-haspopup="menu" aria-expanded={ownedMenu} aria-controls={ownedMenu ? menuId : undefined}
            onClick={event => {
              if (ownedMenu) closeMenu(true);
              else { triggerRef.current = event.currentTarget; focusLastItem.current = false; setMoreId(friend.userId); }
            }}
            onKeyDown={event => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault();
              const last = event.key === "ArrowUp";
              triggerRef.current = event.currentTarget;
              focusLastItem.current = last;
              if (ownedMenu) {
                const items = menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]");
                if (items) (last ? items[items.length - 1] : items[0])?.focus();
              } else setMoreId(friend.userId);
            }}>Plus</button>
          {ownedMenu ? <div className="friends-more-menu" id={menuId} ref={menuRef} role="menu" aria-label={"Actions pour " + friend.username} onKeyDown={handleMenuKey}>
            <Link className="club-multi-button" href={profilePath} onClick={() => closeMenu()} role="menuitem" tabIndex={-1}>Consulter le profil</Link>
            <button className="club-multi-button" onClick={() => { closeMenu(true); props.onTrainWithFriend?.(friend.userId, friend.username); }}
              role="menuitem" tabIndex={-1} type="button">S’entraîner ensemble</button>
            <button className="club-multi-button" onClick={() => { closeMenu(true); props.onRemove?.(friend.userId, friend.username); }}
              role="menuitem" tabIndex={-1} type="button">Retirer de mes amis</button>
          </div> : null}
        </div>
      </div>
      {props.pendingAction === "friend:" + friend.userId ? <p className="friends-remove-status" role="status">Suppression…</p> : null}
    </li>;
  }

  return <main className="coinche-app-page club-social-page club-friends-page">
    <div>
      <header className="club-social-header">
        <div><h1>Amis</h1><p>Retrouve tes partenaires et joue ensemble.</p></div>
        <button className="club-multi-button" disabled={pending || refreshing} onClick={() => void refresh()} type="button">{refreshing ? "Actualisation…" : "Actualiser"}</button>
      </header>
      {props.actionMessage ? <p className="club-social-status" role="status">{props.actionMessage}</p> : null}
      <ClubPageTabs label="Rubriques Amis" tabs={friendTabs.map(item => ({ ...item, count: counts[item.id] }))} active={tab} onChange={setTab}>
        {tab === "list" ? <div className="club-social-grid">
          <section>
            <h2>{snapshot.counts.friends} {snapshot.counts.friends === 1 ? "ami" : "amis"} <small>· {online.length} en ligne</small></h2>
            {hasFriends ? <div className="friend-presence-scroll" data-testid="friends-presence-scroll" data-short={sorted.length <= 6 || undefined} ref={scrollerRef}>
              {([["En ligne", online, true], ["Hors ligne", offline, false]] as const).map(([label, group, isOnline]) => group.length ? <div className="friend-presence-group" key={label}>
                <h3 className="friend-presence-heading">{label} · {group.length}</h3>
                <ul className="club-social-list">{group.map(friend => friendAction(friend, isOnline))}</ul>
              </div> : null)}
            </div> : <p className="club-social-empty">Tu n&apos;as pas encore d&apos;amis ajoutés.</p>}
          </section>
          <aside className="club-social-aside">
            <h2>Ajouter un ami</h2>
            <form className="club-social-search" onSubmit={event => {
              event.preventDefault();
              if (props.query.trim().length >= 3) props.onSearch?.();
            }}>
              <label>Pseudo<input autoComplete="off" disabled={pending} maxLength={40}
                onChange={event => props.onQueryChange?.(event.target.value)} placeholder="Ex. Maxime" value={props.query} /></label>
              <button className="club-multi-button" disabled={pending || props.query.trim().length < 3 || props.searchState === "loading"} type="submit">Rechercher</button>
            </form>
            <SearchResults {...props} snapshot={snapshot} onAnswerRequest={id => { setTab("requests"); setRequestToFocus(id); }} />
            <div className="club-social-shortcut">
              <h2>À plusieurs</h2><p>Crée une table ou retrouve une invitation.</p>
              <Destination pending={pending} href="/multiplayer">Multijoueur</Destination>
            </div>
          </aside>
        </div> : tab === "requests" ? <div className="club-social-grid">
          <section>
            <h2>Demandes reçues</h2>
            {snapshot.received.length ? <ul className="club-social-list">
              {snapshot.received.map(request => <li className="club-social-row friends-request-row" id={"friend-request-" + request.id} key={request.id} tabIndex={-1}>
                <Sender username={request.username}>Demande d’amitié</Sender>
                <div className="club-social-actions">
                  <button className="club-multi-button club-multi-primary" disabled={pending} onClick={() => props.onAccept?.(request.id)} type="button">
                    {props.pendingAction === "request:" + request.id ? "En cours…" : "Accepter"}
                  </button>
                  <button className="club-multi-button" disabled={pending} onClick={() => props.onDecline?.(request.id)} type="button">Refuser</button>
                </div>
              </li>)}
            </ul> : <p className="club-social-empty">Aucune demande reçue.</p>}
          </section>
          <section className="club-social-aside">
            <h2>Demandes envoyées</h2>
            {snapshot.sent.length ? <ul className="club-social-list">
              {snapshot.sent.map(request => <li className="club-social-row friends-request-row" key={request.id}>
                <Sender username={request.username}>En attente</Sender>
                {props.onCancel ? <button className="club-multi-button" disabled={pending} onClick={() => props.onCancel?.(request.id)} type="button">
                  {props.pendingAction === "request:" + request.id ? "Annulation…" : "Annuler"}
                </button> : null}
              </li>)}
            </ul> : <p className="club-social-empty">Aucune demande en attente.</p>}
          </section>
        </div> : <div className="club-social-grid">
          <section>
            <h2>Invitations reçues</h2>
            {received.length ? <ul className="club-social-list">
              {received.map(invitation => <li className="club-social-row friends-invitation-row" key={invitation.id}>
                <Sender username={invitation.otherUsername}>Table {invitation.roomCode} · expire {formatInvitationExpiry(invitation.expiresAt)}</Sender>
                <div className="club-social-actions">
                  <button className="club-multi-button club-multi-primary" disabled={pending} onClick={() => props.onJoinGameInvitation?.(invitation.id)} type="button">
                    {props.pendingAction === "game-invitation:" + invitation.id ? "Vérification…" : "Rejoindre"}
                  </button>
                  <button className="club-multi-button" disabled={pending} onClick={() => props.onDeclineGameInvitation?.(invitation.id)} type="button">Refuser</button>
                </div>
              </li>)}
            </ul> : <p className="club-social-empty">Aucune invitation reçue.</p>}
          </section>
          <section className="club-social-aside">
            <h2>Invitations envoyées</h2>
            {sent.length ? <ul className="club-social-list">
              {sent.map(invitation => <li className="club-social-row friends-invitation-row" key={invitation.id}>
                <Sender username={invitation.otherUsername}>Table {invitation.roomCode} · En attente</Sender>
                {props.onCancelGameInvitation ? <button className="club-multi-button" disabled={pending} onClick={() => props.onCancelGameInvitation?.(invitation.id)} type="button">
                  {props.pendingAction === "game-invitation:" + invitation.id ? "Annulation…" : "Annuler"}
                </button> : null}
              </li>)}
            </ul> : <p className="club-social-empty">Aucune invitation envoyée.</p>}
            <Destination pending={pending} href="/multiplayer">Créer une table</Destination>
          </section>
        </div>}
      </ClubPageTabs>
    </div>
  </main>;
}

function Destination({ pending, href, children }: { pending: boolean; href: string; children: string }) {
  const title = <>{children} <span aria-hidden="true">→</span></>;
  return pending ? <button className="club-multi-link" type="button" disabled>{title}</button> : <Link className="club-multi-link" href={href}>{title}</Link>;
}

function Avatar({ username }: { username: string }) {
  return <span aria-hidden="true" className="club-friend-avatar">{Array.from(username)[0]?.toLocaleUpperCase("fr")}</span>;
}

function Sender({ username, children }: { username: string; children: ReactNode }) {
  return <div className="club-social-sender">
    <Avatar username={username} />
    <div className="club-friend-name"><p title={username}>{username}</p><small>{children}</small></div>
  </div>;
}

function formatInvitationExpiry(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "bientôt" : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function SearchResults({ snapshot, onAnswerRequest, onSend, pendingAction, query, searchResults, searchError, searchState }: FriendsViewProps & {
  snapshot: SocialSnapshot;
  onAnswerRequest: (id: string) => void;
}) {
  if (query.trim().length < 3) return <p className="club-social-search-note">La recherche démarre à partir de 3 caractères.</p>;
  if (searchState === "loading") return <p className="club-social-search-note">Recherche…</p>;
  if (searchState === "error") return <p className="club-social-search-note" role="alert">{searchError ?? "Recherche impossible."}</p>;
  if (searchState === "ready" && searchResults.length === 0) return <p className="club-social-search-note">Aucun joueur trouvé.</p>;
  const friendIds = new Set(snapshot.friends.map(friend => friend.userId));
  const sentIds = new Set(snapshot.sent.map(request => request.userId));
  const received = new Map(snapshot.received.map(request => [request.userId, request.id]));
  const pending = Boolean(pendingAction);
  return <ul className="club-social-list club-social-search-results">
    {searchResults.map(result => {
      const request = received.get(result.userId);
      return <li className="club-social-row friends-search-row" key={result.userId}>
        <p title={result.username}>{result.username}</p>
        {friendIds.has(result.userId) ? <small>Déjà ami</small>
          : sentIds.has(result.userId) ? <small>Demande envoyée</small>
            : request ? <button aria-label="Répondre à la demande" className="club-multi-button" disabled={pending} onClick={() => onAnswerRequest(request)} type="button">Demande reçue</button>
              : <button className="club-multi-button" disabled={pending} onClick={() => onSend?.(result.userId)} type="button">
                {pendingAction === "search:" + result.userId ? "Envoi…" : "Ajouter"}
              </button>}
      </li>;
    })}
  </ul>;
}
