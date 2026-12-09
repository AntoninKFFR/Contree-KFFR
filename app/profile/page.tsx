"use client";

import Link from "next/link";
import { ProfileBadge, ProfileFrame, ProfileTitle } from "@/components/profile/ProfileCosmetics";
import { useProgression } from "@/components/progression/ProgressionProvider";
import { ProfileProgressionPanel } from "@/components/profile/ProfileProgressionPanel";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { AccessibleDialog } from "@/components/ui/AccessibleDialog";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ensureProfile, saveProfileUsername } from "@/lib/profiles";
import { cosmeticRenderers, equippedCosmetics, type BadgeVariant, type FrameVariant } from "@/lib/profileCosmetics";
import {
  getUserMultiplayerGames,
  type MultiplayerHistoryGame,
} from "@/lib/multiplayerHistory";
import {
  getUserGames,
  type GameRow,
} from "@/lib/stats";
import { calculateDetailedPlayerStats, multiplayerGamesForDetailedStats, soloGamesForDetailedStats } from "@/lib/detailedPlayerStats";
import { DetailedStatsDashboard } from "@/components/profile/DetailedStatsDashboard";
import { getMyRatingSummary, type RatingSummary } from "@/lib/rating/queries";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  AppPage,
  AppPageHeader,
  appPrimaryActionClass,
  appInputClass,
} from "@/components/ui/AppShell";

type PageState = "loading" | "ready" | "signed-out" | "unavailable";
const profileTabs = [
  { id: "profile-overview", label: "Vue d’ensemble" },
  { id: "profile-statistics", label: "Statistiques détaillées" },
  { id: "profile-progression", label: "Progression" },
] as const;
type ProfileTab = typeof profileTabs[number]["id"];

export default function ProfilePage() {
  const router = useRouter();
  const progression = useProgression();
  const [games, setGames] = useState<GameRow[]>([]);
  const [multiplayerGames, setMultiplayerGames] = useState<MultiplayerHistoryGame[]>([]);
  const [pageState, setPageState] = useState<PageState>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [identityMessage, setIdentityMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statsMode, setStatsMode] = useState<"solo" | "multiplayer">("multiplayer");
  const [activeTab, setActiveTab] = useState<ProfileTab>("profile-overview");
  const [ratingState, setRatingState] = useState<"loading" | "ready" | "error">("loading");
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [ratingRevision, setRatingRevision] = useState(0);
  const ratingUserId = session?.user.id;

  useEffect(() => {
    function syncTab() {
      const selected = profileTabs.find(tab => `#${tab.id}` === window.location.hash);
      setActiveTab(selected?.id ?? "profile-overview");
    }
    syncTab();
    window.addEventListener("hashchange", syncTab);
    return () => window.removeEventListener("hashchange", syncTab);
  }, []);

  function selectTab(id: ProfileTab, focus = false) {
    setActiveTab(id);
    if (window.location.hash !== `#${id}`) window.history.pushState(null, "", `#${id}`);
    if (focus) document.getElementById(`${id}-tab`)?.focus();
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = profileTabs.length - 1;
    const positions: Record<string, number> = {
      ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last,
    };
    const position = positions[event.key];
    if (typeof position !== "number") return;
    event.preventDefault();
    selectTab(profileTabs[position].id, true);
  }

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (!supabase) {
      setPageState("unavailable");
      return;
    }

    const client = supabase;
    let isCancelled = false;

    async function loadProfile() {
      setPageState("loading");
      setErrorMessage(null);

      const { data: sessionData } = await client.auth.getSession();
      const nextSession = sessionData.session;

      if (isCancelled) return;

      setSession(nextSession);

      if (!nextSession) {
        setPageState("signed-out");
        return;
      }

      const [nextUsername, gamesResult, multiplayerResult] = await Promise.all([
        ensureProfile(client, nextSession.user),
        getUserGames(client, nextSession.user.id),
        getUserMultiplayerGames(client),
      ]);

      if (isCancelled) return;

      setUsername(nextUsername);
      setUsernameDraft(nextUsername ?? "");

      const historyError = gamesResult.error ?? multiplayerResult.error;
      if (historyError) {
        setErrorMessage(historyError.message);
        setGames([]);
        setMultiplayerGames([]);
      } else {
        setGames((gamesResult.data ?? []) as GameRow[]);
        setMultiplayerGames(multiplayerResult.data);
      }

      setPageState("ready");
    }

    loadProfile();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(() => {
      loadProfile();
    });

    return () => {
      isCancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!ratingUserId) return;
    const client = getSupabaseClient();
    if (!client) { setRatingState("error"); return; }
    let cancelled = false;
    setRatingState("loading");
    void getMyRatingSummary(client)
      .then((summary) => {
        if (cancelled) return;
        setRatingSummary(summary);
        setRatingState("ready");
      })
      .catch(() => { if (!cancelled) setRatingState("error"); });
    return () => { cancelled = true; };
  }, [ratingUserId, ratingRevision]);

  useEffect(() => {
    if (!ratingUserId || ratingState !== "ready" || !ratingSummary?.pendingMatches) return;
    const client = getSupabaseClient();
    if (!client) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const refresh = () => {
      if (document.hidden) return;
      void getMyRatingSummary(client).then((summary) => {
        if (!cancelled) setRatingSummary(summary);
      }).catch(() => { /* Keep the last valid rating; the next tick can retry. */ });
    };
    const syncVisibility = () => {
      if (timer) { clearInterval(timer); timer = null; }
      if (!document.hidden) {
        refresh();
        timer = setInterval(refresh, 5000);
      }
    };
    document.addEventListener("visibilitychange", syncVisibility);
    syncVisibility();
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      if (timer) clearInterval(timer);
    };
  }, [ratingUserId, ratingState, ratingSummary?.pendingMatches]);

  const soloStats = useMemo(() => calculateDetailedPlayerStats(soloGamesForDetailedStats(games)), [games]);
  const multiplayerStats = useMemo(() => calculateDetailedPlayerStats(multiplayerGamesForDetailedStats(multiplayerGames)), [multiplayerGames]);

  async function handleSaveUsername() {
    const client = getSupabaseClient();
    if (!client || !session) return;
    setIsSavingUsername(true);
    setIdentityMessage(null);
    try {
      const result = await saveProfileUsername(client, session.user.id, usernameDraft);
      if (result.error) { setIdentityMessage(result.error); return; }
      setUsername(result.username);
      setUsernameDraft(result.username ?? "");
      setIsEditingUsername(false);
      setIdentityMessage("Pseudo enregistré.");
      setRatingRevision((value) => value + 1);
    } catch {
      setIdentityMessage("Erreur réseau. Réessaie.");
    } finally { setIsSavingUsername(false); }
  }

  async function handleSignOut() {
    await getSupabaseClient()?.auth.signOut();
    router.push("/");
    router.refresh();
  }

  function closeUsernameEditor() {
    if (isSavingUsername) return;
    setUsernameDraft(username ?? "");
    setIdentityMessage(null);
    setIsEditingUsername(false);
  }

  if (pageState === "unavailable") {
    return (
      <ProfileShell>
        <StatusCard title="Supabase indisponible">
          Vérifie la configuration dans .env.local, puis recharge la page.
        </StatusCard>
      </ProfileShell>
    );
  }

  if (pageState === "signed-out") {
    return (
      <ProfileShell>
        <StatusCard title="Non connecté">
          Connecte-toi pour voir ton profil et tes statistiques.
          <Link
            className={`${appPrimaryActionClass} mt-4`}
            href="/login?next=%2Fprofile"
          >
            Se connecter
          </Link>
        </StatusCard>
      </ProfileShell>
    );
  }

  if (pageState === "loading") return <ProfileShell><StatusCard title="Chargement…">
    <span role="status">Chargement du profil et des statistiques…</span>
  </StatusCard></ProfileShell>;

  const ownProgression = progression.userId === ratingUserId ? progression : null;
  const { badge, frame, title } = equippedCosmetics(ownProgression?.cosmeticsSnapshot);
  const ratingStatus = ratingState !== "ready" || !ratingSummary ? null
    : ratingSummary.isRanked ? "Joueur classé" : ratingSummary.ratedGames < 5 ? "En placement" : "Pseudo requis pour le classement";
  const identityMeta = [ownProgression?.summary ? `Niveau ${ownProgression.summary.level}` : null, ratingStatus].filter(Boolean).join(" · ");
  const isEditing = !username || isEditingUsername;
  const stats = statsMode === "solo" ? soloStats : multiplayerStats;
  const editForm = <form className="club-profile-edit-form" id="profile-edit-username"
    onSubmit={event => { event.preventDefault(); void handleSaveUsername(); }}>
    <label>Ton pseudo
      <input aria-label="Pseudo" className={appInputClass} disabled={isSavingUsername} maxLength={40}
        onChange={event => setUsernameDraft(event.target.value)} value={usernameDraft} />
    </label>
    {!username ? <button className={appPrimaryActionClass} disabled={isSavingUsername} type="submit">{isSavingUsername ? "Enregistrement…" : "Enregistrer"}</button> : null}
    {identityMessage && isEditing ? <p className="club-profile-note" role="status">{identityMessage}</p> : null}
  </form>;

  return <main className="coinche-app-page club-profile-page">
    <div>
      <header className="club-profile-identity" id="profile-username">
        <ProfileFrame variant={frame ? cosmeticRenderers[frame.key].variant as FrameVariant : undefined}>
          <span aria-hidden="true" className="club-profile-avatar">{username ? Array.from(username)[0].toLocaleUpperCase("fr") : "?"}</span>
        </ProfileFrame>
        <div className="club-profile-name">
          <h1>{username ?? "Profil sans pseudo"}</h1>
          {identityMeta || badge || title ? <p className="club-profile-note club-profile-meta">
            {identityMeta}{badge ? <ProfileBadge mini variant={cosmeticRenderers[badge.key].variant as BadgeVariant} /> : null}
            <ProfileTitle item={title ?? undefined} />
          </p> : null}
        </div>
        <div className="club-profile-account">
          {username ? <button className="club-multi-button" onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            setIsEditingUsername(true);
            setIdentityMessage(null);
          }} type="button">Modifier mon pseudo</button> : null}
          <button className="club-profile-link" onClick={() => void handleSignOut()} type="button">Se déconnecter</button>
        </div>
      </header>
      {!username ? editForm : null}
      {identityMessage && !isEditing ? <p className="club-profile-note" role="status">{identityMessage}</p> : null}
      {username && isEditingUsername ? <AccessibleDialog backdropClassName="club-profile-edit" minimalHeader onClose={closeUsernameEditor}
        title="Modifier mon pseudo" width="medium"
        footer={<div className="club-profile-edit-actions">
          <button className="club-profile-link" disabled={isSavingUsername} onClick={closeUsernameEditor} type="button">Annuler</button>
          <button className={appPrimaryActionClass} disabled={isSavingUsername} form="profile-edit-username" type="submit">{isSavingUsername ? "Enregistrement…" : "Enregistrer"}</button>
        </div>}>
        {editForm}
      </AccessibleDialog> : null}

      <div aria-label="Rubriques du profil" className="club-profile-tabs" role="tablist">
        {profileTabs.map(({ id, label }, index) => <button key={id} id={`${id}-tab`} aria-controls={id} aria-selected={activeTab === id}
          onClick={() => selectTab(id)} onKeyDown={event => navigateTabs(event, index)}
          role="tab" tabIndex={activeTab === id ? 0 : -1} type="button">{label}</button>)}
      </div>
      {activeTab !== "profile-progression" ? <div className="club-profile-filter">
        <div aria-label="Mode des statistiques" className="club-profile-modes" role="group">
          <button aria-pressed={statsMode === "multiplayer"} onClick={() => setStatsMode("multiplayer")} type="button">Multijoueur</button>
          <button aria-pressed={statsMode === "solo"} onClick={() => setStatsMode("solo")} type="button">Solo</button>
        </div>
        <p className="club-profile-note">Parties terminées · Toutes les règles</p>
      </div> : null}

      {profileTabs.map(({ id }) => <section key={id} className="club-profile-panel" aria-labelledby={`${id}-tab`} hidden={activeTab !== id}
        id={id} role="tabpanel" tabIndex={activeTab === id ? 0 : undefined}>
        {activeTab !== id ? null : id === "profile-overview" ? <ProfileOverview stats={stats} mode={statsMode} error={errorMessage}
          rating={ratingState === "ready" && ratingSummary ? { state: "ready", summary: ratingSummary } : { state: ratingState === "error" ? "error" : "loading" }}
          onDetails={() => selectTab("profile-statistics", true)} />
          : id === "profile-statistics" ? <>{errorMessage ? <p className="club-profile-empty" role="alert">Impossible de charger les statistiques : {errorMessage}</p>
            : <DetailedStatsDashboard stats={stats} />}</>
            : <ProfileProgressionPanel profileId={ratingUserId} />}
      </section>)}
    </div>
  </main>;
}

function ProfileShell({ children }: { children: React.ReactNode }) {
  return <AppPage width="wide">{children}</AppPage>;
}

function StatusCard({ children, title }: { children: React.ReactNode; title: string }) {
  return <AppPageHeader eyebrow="Profil joueur" title={title}>
    <div className="text-sm text-[var(--text-secondary)]">{children}</div>
  </AppPageHeader>;
}
