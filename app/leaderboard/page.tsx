"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LeaderboardView } from "@/components/rating/LeaderboardView";
import { PersonalRating } from "@/components/rating/PersonalRating";
import { AppEmptyState, AppPage, AppPageHeader, appPrimaryActionClass } from "@/components/ui/AppShell";
import { getProfileUsername, MAX_USERNAME_LENGTH } from "@/lib/profiles";
import { getRecentRatingHistory, type RatingHistoryPoint } from "@/lib/rating/history";
import { getMyRatingSummary, getRatingLeaderboard, scanRatingLeaderboard, type LeaderboardEntry, type RatingSummary } from "@/lib/rating/queries";
import { getSupabaseClient } from "@/lib/supabaseClient";

const PAGE_SIZE = 50;
const normalizeUsername = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");

type List = { entries: LeaderboardEntry[]; hasNext: boolean };
type LoadState = "loading" | "error" | "ready";

function ConnectedLeaderboard({ userId }: { userId: string }) {
  const [listing, setListing] = useState<List | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [page, setPage] = useState(0);
  const [listRetry, setListRetry] = useState(0);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<LeaderboardEntry[] | null>(null);
  const [searchState, setSearchState] = useState<LoadState>("loading");
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [history, setHistory] = useState<RatingHistoryPoint[] | "loading" | "error">("loading");
  const [personalRetry, setPersonalRetry] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locateNotice, setLocateNotice] = useState("");
  const [focusOwnRow, setFocusOwnRow] = useState(false);
  const locateAbort = useRef<AbortController | null>(null);
  const board = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const controller = new AbortController();
    const { signal } = controller;
    setSummaryFailed(false);
    setHistory("loading");
    void getProfileUsername(client, userId).then(name => {
      if (!signal.aborted) setUsername(name);
    }).catch(() => { if (!signal.aborted) setUsername(null); });
    void getMyRatingSummary(client).then((value) => {
      if (signal.aborted) return;
      setSummary(value);
      if (value.ratedGames < 2) { setHistory([]); return; }
      void getRecentRatingHistory(client, signal).then(points => {
        if (!signal.aborted) setHistory(points);
      }).catch(() => { if (!signal.aborted) setHistory("error"); });
    }).catch(() => { if (!signal.aborted) setSummaryFailed(true); });
    return () => controller.abort();
  }, [userId, personalRetry]);

  useEffect(() => {
    if (query) return;
    const client = getSupabaseClient();
    if (!client) return;
    let active = true;
    setState("loading");
    void getRatingLeaderboard(client, { limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }).then(rows => {
      if (!active) return;
      setListing({ entries: rows.slice(0, PAGE_SIZE), hasNext: rows.length > PAGE_SIZE });
      setState("ready");
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [query, page, listRetry]);

  useEffect(() => {
    if (!query) return;
    const client = getSupabaseClient();
    if (!client) return;
    const controller = new AbortController();
    const result: LeaderboardEntry[] = [];
    setSearchState("loading");
    setMatches(null);
    void scanRatingLeaderboard(client, controller.signal, (rows) => {
      result.push(...rows.filter(row => normalizeUsername(row.username).includes(query)));
    }).then(() => {
      if (!controller.signal.aborted) { setMatches(result); setSearchState("ready"); }
    }).catch(() => { if (!controller.signal.aborted) setSearchState("error"); });
    return () => controller.abort();
  }, [query, listRetry]);

  useEffect(() => () => locateAbort.current?.abort(), []);

  useEffect(() => {
    if (!focusOwnRow || query || state === "loading") return;
    const row = board.current?.querySelector<HTMLElement>("[data-personal-rank=true]");
    if (state === "error") setLocateNotice("Impossible d’afficher ta ligne. Réessaie.");
    else if (row) {
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "nearest" });
      const position = listing?.entries.find(entry => entry.username === username)?.position;
      if (position) setSummary(value => value?.isRanked ? { ...value, position } : value);
    } else setLocateNotice("Ta position a changé. Réessaie.");
    setFocusOwnRow(false);
  }, [focusOwnRow, query, state, listing, username]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocateNotice("");
    const next = normalizeUsername(draft.trim());
    if (next !== query) {
      setPage(0);
      setSearchState("loading");
      setMatches(null);
      setQuery(next);
    }
  }

  function clearSearch() {
    setDraft("");
    setPage(0);
    setState("loading");
    setQuery("");
  }

  async function findMe() {
    const client = getSupabaseClient();
    if (!client || !username || !summary?.isRanked || locating) return;
    const controller = new AbortController();
    locateAbort.current = controller;
    setLocating(true);
    setLocateNotice("");
    let rowIndex = -1;
    try {
      // Dense ranks can share a position. Locate the exact row before opening its page.
      await scanRatingLeaderboard(client, controller.signal, (rows, offset) => {
        const match = rows.findIndex(row => row.username === username);
        if (match < 0) return;
        rowIndex = offset + match;
        return false;
      });
      if (controller.signal.aborted) return;
      if (rowIndex < 0) { setLocateNotice("Ta ligne ne figure plus dans le classement. Actualise ton Elo."); return; }
      clearSearch();
      setPage(Math.floor(rowIndex / PAGE_SIZE));
      setListRetry(value => value + 1);
      setFocusOwnRow(true);
    } catch {
      if (!controller.signal.aborted) setLocateNotice("Impossible de trouver ta ligne. Réessaie.");
    } finally {
      if (!controller.signal.aborted) setLocating(false);
    }
  }

  const filtered = Boolean(query);
  const visibleState = filtered ? searchState : state;
  const entries = filtered ? (matches ?? []).slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : listing?.entries ?? [];
  const hasNext = filtered ? (matches?.length ?? 0) > (page + 1) * PAGE_SIZE : listing?.hasNext ?? false;

  return <div className="club-leaderboard-grid">
    <section ref={board} aria-labelledby="leaderboard-general-title">
      <h2 id="leaderboard-general-title">Classement général</h2>
      <div className="club-leaderboard-tools">
        <form role="search" aria-label="Recherche dans le classement" onSubmit={search}>
          <input type="search" aria-label="Rechercher un joueur" placeholder="Rechercher un joueur" maxLength={MAX_USERNAME_LENGTH} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button type="submit" className="club-multi-button" disabled={locating}>Rechercher</button>
        </form>
        {query ? <button className="club-text-action" disabled={locating} onClick={clearSearch} type="button">Effacer la recherche</button> : null}
      </div>
      <LeaderboardView state={visibleState} entries={entries} page={page} hasNext={hasNext} username={username} filtered={filtered} locating={locating}
        onNext={() => setPage(value => value + 1)} onPrevious={() => setPage(value => Math.max(0, value - 1))}
        onRetry={() => setListRetry(value => value + 1)} />
    </section>
    <PersonalRating summary={summary} failed={summaryFailed} history={history} onRetry={() => setPersonalRetry(value => value + 1)}
      locate={summary?.isRanked && username ? { pending: locating, notice: locateNotice, onClick: () => void findMe() } : undefined} />
  </div>;
}

export default function LeaderboardPage() {
  const [identity, setIdentity] = useState<{ userId: string | null } | "checking" | "unavailable">("checking");

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) { setIdentity("unavailable"); return; }
    let active = true;
    let sawAuthEvent = false;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      sawAuthEvent = true;
      if (active) setIdentity({ userId: session?.user.id ?? null });
    });
    void client.auth.getSession().then(({ data, error }) => {
      if (active && !sawAuthEvent) setIdentity(error ? "unavailable" : { userId: data.session?.user.id ?? null });
    }).catch(() => { if (active && !sawAuthEvent) setIdentity("unavailable"); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  return <AppPage width="wide" className="club-leaderboard-page">
    <AppPageHeader description="Contrée classique · 5 parties de placement" eyebrow="Elo officiel" title="Classement" />
    {identity === "checking" ? <p role="status">Chargement du classement…</p>
      : identity === "unavailable" ? <p className="coinche-notice" data-tone="warning" role="alert">Impossible de charger le classement pour le moment.</p>
      : identity.userId ? <ConnectedLeaderboard key={identity.userId} userId={identity.userId} />
      : <AppEmptyState title="Le classement t’attend" description="Connecte-toi pour consulter les joueurs classés.">
        <Link className={appPrimaryActionClass} href="/login?next=%2Fleaderboard">Se connecter</Link>
      </AppEmptyState>}
  </AppPage>;
}
