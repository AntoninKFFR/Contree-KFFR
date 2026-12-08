"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { getMyRatingSummary, type RatingSummary } from "@/lib/rating/queries";

export function HomeRating() {
  const [state, setState] = useState<"loading" | "guest" | "ready" | "error">("loading");
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) { setState("guest"); return; }
    let live = true, generation = 0;
    const load = async () => {
      const current = ++generation;
      setState("loading"); setSummary(null);
      try {
        const { data } = await client.auth.getSession();
        if (!live || current !== generation) return;
        if (!data.session) { setState("guest"); return; }
        const result = await getMyRatingSummary(client);
        if (live && current === generation) { setSummary(result); setState("ready"); }
      } catch { if (live && current === generation) setState("error"); }
    };
    void load();
    const { data: { subscription } } = client.auth.onAuthStateChange(() => { void load(); });
    return () => { live = false; generation++; subscription.unsubscribe(); };
  }, [retry]);
  return <section className="club-home-rating" aria-label="Mon classement">
    {state === "loading" ? <p role="status">Chargement du classement…</p> : state === "guest" ? <>
      <h3>Mon classement</h3><p>Retrouve ton Elo et ta progression avec ton compte KFFR.</p><Link href="/login">Se connecter →</Link>
    </> : state === "error" ? <><p role="alert">Classement indisponible.</p><button className="coinche-secondary-action coinche-action" onClick={() => setRetry(v => v + 1)}>Réessayer</button></>
      : summary ? <><strong>{new Intl.NumberFormat("fr-FR").format(summary.rating)} <small className="text-sm font-normal">Elo</small></strong>
        <p>{summary.isRanked ? `${summary.rank} · #${summary.position}` : `Placement · ${summary.placementGames} / 5 parties`}</p><Link href="/leaderboard">Voir le classement →</Link></> : null}
  </section>;
}
