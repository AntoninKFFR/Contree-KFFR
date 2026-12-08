import { parseSocialSnapshot, parseSocialSearchResults, parseSocialMutationResult, parseFriendPresence } from "@/lib/socialContracts";
import { parseFriendProfile } from "@/lib/friendProfile";
import { SOLO_ORIGIN, type SoloIdentity } from "@/solo/api";

/** Existing bearer-authenticated social API, with the shared response validators. */
export function createClubSocial(fetcher: typeof fetch = fetch) {
  async function request<T>(who: SoloIdentity, path: string, parse: (raw: unknown) => T, method = "GET", body?: unknown) {
    if (!who.access_token || who.expires_at !== undefined && who.expires_at * 1000 <= Date.now()) throw new Error("Ta session a expiré. Reconnecte-toi.");
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 15000);
    try {
      const response = await fetcher(SOLO_ORIGIN + "/api/social" + path, { method, signal: abort.signal, cache: "no-store", redirect: "error",
        headers: { Authorization: `Bearer ${who.access_token}`, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const raw = await response.text();
      if (abort.signal.aborted || raw.length > 2_000_000) throw new Error("Réponse interrompue. Réessaie.");
      const wire = JSON.parse(raw) as { data?: unknown; error?: string };
      if (!response.ok) throw new Error(response.status === 401 ? "Ta session a expiré. Reconnecte-toi." : wire.error ?? "Action refusée. Actualise la liste.");
      return parse(wire.data);
    } finally { clearTimeout(timer); }
  }
  return {
    snapshot: (who: SoloIdentity) => request(who, "", parseSocialSnapshot),
    presence: (who: SoloIdentity) => request(who, "/presence", parseFriendPresence),
    search: (who: SoloIdentity, query: string) => request(who, "/search?q=" + encodeURIComponent(query), parseSocialSearchResults),
    profile: (who: SoloIdentity, id: string) => request(who, `/friends/${encodeURIComponent(id)}/profile`, parseFriendProfile),
    send: (who: SoloIdentity, id: string) => request(who, "/friend-requests", parseSocialMutationResult, "POST", { recipientId: id }),
    action: (who: SoloIdentity, id: string, action: "accept" | "decline" | "cancel") => request(who, `/friend-requests/${encodeURIComponent(id)}/${action}`, parseSocialMutationResult, "POST"),
    remove: (who: SoloIdentity, id: string) => request(who, `/friends/${encodeURIComponent(id)}`, parseSocialMutationResult, "DELETE"),
  };
}
