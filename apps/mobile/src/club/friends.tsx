import { useLayoutEffect, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useAccount } from "@/auth/AccountProvider";
import { Button, DetailDialog, styles } from "@/components/ui";
import { ClubText as Text } from "@/components/club-text";
import { tokens as t } from "@/theme/tokens";
import { ClubPage, DataState, Line, Tabs } from "./pages";
import { useClubResource } from "./resource";
import { createClubSocial } from "./social";
import type { FriendProfile } from "@/lib/friendProfile";
import type { SocialSearchResult } from "@/lib/socialContracts";
import { soloEnvironment } from "@/solo/environment";

const api = createClubSocial(soloEnvironment.fetcher);
export function FriendsScreen() {
  const account = useAccount(), router = useRouter(), [tab, select] = useState("Amis"), [page, change] = useState(0);
  const [query, edit] = useState(""), [search, setSearch] = useState<SocialSearchResult[] | null>(null);
  const [profile, show] = useState<FriendProfile | null>(null), [remove, confirm] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const identity = useRef(account.session);
  useLayoutEffect(() => { identity.current = account.session; }, [account.session]);
  const resource = useClubResource(async () => {
    if (!account.session) throw new Error("Session expirée");
    const [snapshot, presence] = await Promise.all([api.snapshot(account.session), api.presence(account.session)]);
    return { snapshot, presence };
  });
  async function run<T,>(action: (who: NonNullable<typeof account.session>) => Promise<T>, onSuccess?: (value: T) => void) {
    const who = account.session;
    if (!who || busy) return;
    setBusy(true); setError(null); setNotice(null);
    try { const result = await action(who); if (identity.current?.access_token === who.access_token) { onSuccess?.(result); resource.refresh(); } }
    catch (e) { if (identity.current?.access_token === who.access_token) setError(e instanceof Error ? e.message : "Connexion interrompue. Réessaie."); }
    finally { if (identity.current?.access_token === who.access_token) setBusy(false); }
  }
  const list = tab === "Rechercher" ? search ?? [] : tab === "Demandes" ? resource.data?.snapshot.received ?? [] : tab === "Envoyées" ? resource.data?.snapshot.sent ?? [] : resource.data?.snapshot.friends ?? [];
  return <ClubPage title="Amis"><Tabs items={["Amis", "Demandes", "Envoyées", "Rechercher"]} value={tab} onChange={v => { select(v); change(0); }} />
    {tab === "Rechercher" ? <View style={{ flexDirection: "row", gap: 8 }}><TextInput accessibilityLabel="Rechercher un joueur" placeholder="Pseudo" placeholderTextColor={t.colors.muted} value={query} maxLength={40} onChangeText={edit} autoCapitalize="none" style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: t.colors.border, color: t.colors.text, padding: 8, borderRadius: 6 }} /><Button label="Rechercher" disabled={busy || query.trim().length < 3} onPress={() => void run(who => api.search(who, query.trim()), result => { setSearch(result); change(0); })} /></View> : <DataState resource={resource} />}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : notice ? <Text accessibilityLiveRegion="polite" style={styles.hint}>{notice}</Text> : null}
    <View style={{ flex: 1, minHeight: 0 }}>{list.slice(page * 2, page * 2 + 2).map(person => <View key={person.userId} style={{ minHeight: 56, flexDirection: "row", gap: 8, alignItems: "center", borderBottomWidth: 1, borderColor: t.colors.border }}><View style={{ flex: 1 }}><Text style={styles.body}>{person.username}</Text><Text style={styles.hint}>{tab === "Amis" ? resource.data?.presence.has(person.userId) ? "En ligne" : "Hors ligne" : tab === "Demandes" ? "Demande reçue" : tab === "Envoyées" ? "En attente" : "Joueur KFFR"}</Text></View>
      {tab === "Amis" ? <Button label="Profil" secondary disabled={busy} onPress={() => void run(who => api.profile(who, person.userId), value => { show(value); confirm(false); })} />
        : tab === "Demandes" && "id" in person ? <><Button label="Accepter" disabled={busy} onPress={() => void run(who => api.action(who, String(person.id), "accept"))} /><Button label="Refuser" secondary disabled={busy} onPress={() => void run(who => api.action(who, String(person.id), "decline"))} /></>
        : tab === "Envoyées" && "id" in person ? <Button label="Annuler" secondary disabled={busy} onPress={() => void run(who => api.action(who, String(person.id), "cancel"))} />
        : <Button label="Ajouter" disabled={busy} onPress={() => void run(who => api.send(who, person.userId), () => setNotice("Demande envoyée ou déjà enregistrée."))} />}
    </View>)}{!resource.loading && !resource.error && list.length === 0 ? <Text style={styles.body}>{tab === "Rechercher" && search === null ? "Saisis au moins trois caractères." : "Aucun joueur à afficher."}</Text> : null}</View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Button label="Précédent" secondary disabled={page === 0} onPress={() => change(page - 1)} /><Text style={styles.hint}>{page + 1}</Text><Button label="Suivant" secondary disabled={(page + 1) * 2 >= list.length} onPress={() => change(page + 1)} /><Button label="Invitations" secondary onPress={() => router.push({ pathname: "/multiplayer", params: { panel: "invitations" } })} /></View>
    <DetailDialog visible={Boolean(profile)} title={profile?.username ?? "Profil ami"} onClose={() => show(null)}>{profile ? <><Line label="Niveau" value={profile.level} /><Line label="Solo · parties / victoires" value={`${profile.solo.games} / ${profile.solo.wins}`} /><Line label="Multi · parties / victoires" value={`${profile.multiplayer.games} / ${profile.multiplayer.wins}`} /><Line label="Classement" value={profile.rating ? `${profile.rating.rank} · ${profile.rating.rating} Elo · #${profile.rating.position}` : "Non classé"} /><Button label="Jouer ensemble" onPress={() => { show(null); router.push("/multiplayer"); }} /><Button label="S’entraîner ensemble" secondary onPress={() => { show(null); router.push({ pathname: "/training/[axis]", params: { axis: "duo" } }); }} /><Button label={remove ? "Confirmer le retrait" : "Retirer de mes amis"} secondary disabled={busy} onPress={() => remove ? void run(who => api.remove(who, profile.userId), () => show(null)) : confirm(true)} />{error ? <Text style={styles.error}>{error}</Text> : null}</> : null}</DetailDialog>
  </ClubPage>;
}
