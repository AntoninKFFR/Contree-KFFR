import { StyleSheet, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { useAccount } from "@/auth/AccountProvider";
import { AccountGate } from "@/components/AccountGate";
import { Button, ErrorMessage, Screen, styles, Username, useGameLayout } from "@/components/ui";
import { useRouter } from "expo-router";
import { ProfileOverview } from "@/club/profile-overview";
import { tokens } from "@/theme/tokens";

export default function ProfileScreen() {
  const account = useAccount();
  const router = useRouter();
  const { largeText } = useGameLayout();
  return <AccountGate bottomInset>
    <Screen bottomInset title="Mon profil" back>
      {!largeText ? <View style={{ flex: 1, minHeight: 0, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Username username={account.username} /></View>
          <Button label="Stats" accessibilityLabel="Statistiques détaillées" secondary onPress={() => router.push("/stats")} />
          <Button label="Progression" secondary onPress={() => router.push("/progression")} />
          <Button label="Compte" secondary onPress={() => router.push("/account")} />
        </View>
        <ProfileOverview />
        {account.error ? <ErrorMessage message={account.error} /> : null}
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
          <Button label="Actualiser le profil" secondary onPress={account.reload} disabled={account.submitting} />
          <Button label="Paramètres" secondary onPress={() => router.push("/settings")} />
          <Button label={account.submitting ? "Déconnexion…" : "Se déconnecter"} secondary onPress={account.signOut} disabled={account.submitting} />
        </View>
      </View> : <View style={styles.row}>
        <View testID="game-panel" style={styles.panel}>
          <View style={local.identity}>
            {!largeText ? <View style={local.avatar} accessible={false}><Text style={local.initial}>{Array.from(account.username?.trim() || "♠")[0].toLocaleUpperCase("fr")}</Text></View> : null}
            <View style={local.name}>
              {!largeText ? <Text style={local.eyebrow}>JOUEUR KFFR</Text> : null}
              <Username username={account.username} />
            </View>
          </View>
          {!largeText ? <View style={{ flexDirection: "row", gap: 8 }}><Button label="Stats" accessibilityLabel="Statistiques détaillées" secondary onPress={() => router.push("/stats")} /><Button label="Progression" secondary onPress={() => router.push("/progression")} /></View> : null}
          <Button label={largeText ? "Actualiser" : "Actualiser le profil"} accessibilityLabel="Actualiser le profil" secondary onPress={account.reload} disabled={account.submitting} />
        </View>
        <View testID="game-panel" style={styles.panel}>
          {!largeText ? <Text accessibilityRole="header" style={styles.heading}>Ma session</Text> : null}
          {account.error ? <ErrorMessage message={account.error} />
            : !largeText ? <Text style={styles.body}>Déconnexion sur cet appareil uniquement.</Text> : null}
          <Button label="Paramètres" secondary onPress={() => router.push("/settings")} />
          <Button label={account.submitting ? "Déconnexion…" : "Se déconnecter"} secondary onPress={account.signOut} disabled={account.submitting} />
        </View>
      </View>}
    </Screen>
  </AccountGate>;
}
const local = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: tokens.spacing.sm },
  name: { flex: 1, minWidth: 0, gap: tokens.spacing.xxs },
  eyebrow: { ...tokens.type.eyebrow, color: tokens.colors.muted },
  avatar: { width: 52, height: 52, borderRadius: tokens.radius.round, borderWidth: 1, borderColor: tokens.colors.accent, backgroundColor: tokens.colors.inset, boxShadow: tokens.shadow.panel, alignItems: "center", justifyContent: "center" },
  initial: { ...tokens.type.heading, color: tokens.colors.accent },
});
