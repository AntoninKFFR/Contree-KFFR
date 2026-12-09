import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useAccount } from "@/auth/AccountProvider";
import { supabase } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Focus and identity fences prevent a previous account's response being displayed. */
export function useClubResource<T>(load: (client: SupabaseClient, owner: string) => Promise<T>, scope = "") {
  const account = useAccount(), owner = account.session?.user.id, token = account.session?.access_token;
  const loader = useRef(load);
  useLayoutEffect(() => { loader.current = load; }, [load]);
  const [snapshot, setSnapshot] = useState<{ owner: string; scope: string; data: T } | null>(null);
  const [error, setError] = useState<string | null>(null), [loading, setLoading] = useState(true), [retry, refresh] = useState(0);
  useFocusEffect(useCallback(() => {
    void retry;
    let active = true;
    setSnapshot(null); setError(null); setLoading(true);
    if (!owner || !token || !supabase) { setLoading(false); setError("Connexion au compte indisponible. Réessaie."); return; }
    void loader.current(supabase, owner).then(data => {
      if (active) setSnapshot({ owner, scope, data });
    }).catch(() => { if (active) setError("Chargement impossible. Vérifie ta connexion et réessaie."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [owner, token, scope, retry]));
  return { data: snapshot && snapshot.owner === owner && snapshot.scope === scope ? snapshot.data : null, error, loading,
    refresh: () => refresh(v => v + 1) };
}
