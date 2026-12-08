import { useLayoutEffect, useRef, useState } from "react";
import { TextInput } from "react-native";
import { useAccount } from "@/auth/AccountProvider";
import { supabase } from "@/lib/supabase";
import { cleanUsername, profileErrorMessage, validateUsername } from "@/lib/profiles";
import { ClubText as Text } from "@/components/club-text";
import { Button, styles } from "@/components/ui";
import { PageFlow } from "@/components/page-flow";
import { tokens as t } from "@/theme/tokens";
import { ClubPage } from "./pages";

export function AccountScreen() {
  const account = useAccount(), [draft, edit] = useState(account.username ?? ""), [busy, setBusy] = useState(false), [notice, setNotice] = useState<string | null>(null);
  const identity = useRef(account.session?.user.id);
  useLayoutEffect(() => { identity.current = account.session?.user.id; return () => { identity.current = undefined; }; }, [account.session?.user.id]);
  async function save() {
    const owner = account.session?.user.id;
    if (!supabase || !owner || busy) return;
    const invalid = validateUsername(draft);
    if (invalid) { setNotice(invalid); return; }
    setBusy(true); setNotice(null);
    try {
      const username = cleanUsername(draft);
      const result = await supabase.from("profiles").update({ username }).eq("id", owner).select("username").single();
      const error = result.error?.code === "PGRST116" ? (await supabase.from("profiles").insert({ id: owner, username })).error : result.error;
      if (identity.current !== owner) return;
      if (error) setNotice(profileErrorMessage(error));
      else { edit(username); setNotice("Pseudo enregistré."); account.reload(); }
    } catch { if (identity.current === owner) setNotice("Enregistrement impossible. Ton pseudo saisi est conservé."); }
    finally { if (identity.current === owner) setBusy(false); }
  }
  return <ClubPage title="Mon compte"><PageFlow contentContainerStyle={{ justifyContent: "center", gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}>
    <Text style={styles.heading}>Modifier mon pseudo</Text><TextInput accessibilityLabel="Nouveau pseudo" autoCapitalize="none" maxLength={40} value={draft} onChangeText={edit} editable={!busy} returnKeyType="done" onSubmitEditing={() => void save()} style={{ minHeight: 44, borderWidth: 1, borderColor: t.colors.border, color: t.colors.text, backgroundColor: t.colors.surface, borderRadius: 6, padding: 10, fontFamily: "Inter-Regular" }} />
    <Text accessibilityLiveRegion="polite" style={styles.hint}>{notice ?? "Le même pseudo est utilisé sur PC et iPhone."}</Text><Button label={busy ? "Enregistrement…" : "Enregistrer le pseudo"} disabled={busy} onPress={() => void save()} />
  </PageFlow></ClubPage>;
}
