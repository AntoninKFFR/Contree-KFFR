import { registerClubAccount } from "@/club/sign-up";
import { supabase } from "@/lib/supabase";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { useAccount } from "@/auth/AccountProvider";
import { AccountGate } from "@/components/AccountGate";
import { Button, DetailDialog, Screen, styles, useGameLayout } from "@/components/ui";
import { tokens } from "@/theme/tokens";
import { ClubSignature } from "@/components/table-art";

export default function LoginScreen() {
  const account = useAccount();
  const [visible, setVisible] = useState(false), [signup, setSignup] = useState(false);
  const [username, setUsername] = useState(""), [confirmation, setConfirmation] = useState("");
  const [registering, setRegistering] = useState(false), [notice, setNotice] = useState<string | null>(null), [registrationError, setRegistrationError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);
  const { compact, largeText } = useGameLayout();
  async function signIn() {
    if (await account.signIn(email, password)) { setPassword(""); setVisible(false); }
  }
  async function register() {
    if (!supabase || registering) return;
    setRegistering(true); setRegistrationError(null);
    try {
      const result = await registerClubAccount(supabase, { email, password, username, confirmation });
      setPassword(""); setConfirmation(""); setVisible(false); setSignup(false);
      if (!result.confirmed) setNotice("Confirme ton adresse depuis l’email reçu, puis connecte-toi sur cet iPhone.");
    } catch (error) { setRegistrationError(error instanceof Error ? error.message : "Création impossible. Réessaie."); }
    finally { setRegistering(false); }
  }
  return <AccountGate publicScreen>
    <Screen bottomInset title="Bienvenue" navigation={false}>
      <View style={styles.row} aria-hidden={visible} accessibilityElementsHidden={visible} importantForAccessibility={visible ? "no-hide-descendants" : "auto"}>
        <View style={local.welcome}>
          {!largeText ? <ClubSignature compact={compact} /> : <Text accessibilityRole="header" style={local.title}>À la table KFFR</Text>}
        </View>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.heading}>Connexion</Text>
          {!largeText ? <Text style={styles.body}>Retrouve ton compte habituel.</Text> : null}
          <Button label="Se connecter" onPress={() => { setSignup(false); setVisible(true); }} />
          <Button label="Créer un compte" secondary onPress={() => { setSignup(true); setVisible(true); }} />
          {notice ? <Text style={styles.hint}>{notice}</Text> : null}
        </View>
      </View>
      <DetailDialog visible={visible} title={signup ? "Créer un compte" : "Connexion KFFR"} onClose={() => { setVisible(false); setPassword(""); setConfirmation(""); }}>
        {signup ? <TextInput accessibilityLabel="Pseudo" placeholder="Pseudo" maxLength={40} style={local.input} value={username} onChangeText={setUsername} editable={!registering} placeholderTextColor={tokens.colors.muted} /> : null}
        <Text style={styles.hint}>Adresse email</Text>
        <TextInput style={[local.input, focusedField === "email" && local.focusedInput]} value={email} onChangeText={setEmail} editable={!account.submitting && !registering}
          onFocus={() => setFocusedField("email")} onBlur={() => setFocusedField(null)}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
          accessibilityLabel="Adresse email" placeholder="toi@exemple.fr" placeholderTextColor={tokens.colors.muted} />
        <Text style={styles.hint}>Mot de passe</Text>
        <TextInput style={[local.input, focusedField === "password" && local.focusedInput]} value={password} onChangeText={setPassword} editable={!account.submitting && !registering}
          onFocus={() => setFocusedField("password")} onBlur={() => setFocusedField(null)}
          autoCapitalize="none" autoComplete="current-password" secureTextEntry textContentType="password"
          accessibilityLabel="Mot de passe" returnKeyType="go" onSubmitEditing={() => { if (!signup) void signIn(); }} />
        {account.error ? <Text accessibilityRole="alert" style={styles.error}>{account.error}</Text> : null}
        {signup ? <><TextInput accessibilityLabel="Confirmer le mot de passe" style={local.input} value={confirmation} onChangeText={setConfirmation} editable={!registering} secureTextEntry textContentType="newPassword" placeholder="Confirmer le mot de passe" placeholderTextColor={tokens.colors.muted} />{registrationError ? <Text accessibilityRole="alert" style={styles.error}>{registrationError}</Text> : null}<Button label={registering ? "Création…" : "Créer mon compte"} disabled={registering} onPress={() => void register()} /></>
          : <Button label={account.submitting ? "Connexion…" : "Se connecter"} disabled={account.submitting} onPress={() => void signIn()} />}
      </DetailDialog>
    </Screen>
  </AccountGate>;
}
const local = StyleSheet.create({
  welcome: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  title: { ...tokens.type.heading, color: tokens.colors.text, textAlign: "center" },
  input: { color: tokens.colors.text, backgroundColor: tokens.colors.inset, borderRadius: tokens.radius.sm, borderWidth: 1, borderColor: tokens.colors.border, minHeight: 44, padding: tokens.spacing.sm, fontSize: 16 },
  focusedInput: { borderColor: tokens.colors.accent, backgroundColor: tokens.colors.background },
});
