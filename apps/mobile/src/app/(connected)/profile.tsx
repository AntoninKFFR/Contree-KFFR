import { StyleSheet, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { useAccount } from "@/auth/AccountProvider";
import { AccountGate } from "@/components/AccountGate";
import { Button, ErrorMessage, Screen, Username, styles, useGameLayout } from "@/components/ui";
import { useRouter } from "expo-router";
import { getMyRatingSummary } from "@/lib/rating/queries";
import { getMyProgression } from "@/lib/progression/queries";
import { useClubResource } from "@/club/resource";
import { tokens as t } from "@/theme/tokens";

const number = new Intl.NumberFormat("fr-FR");

export default function ProfileScreen() {
  return <AccountGate bottomInset><Profile /></AccountGate>;
}

function Profile() {
  const account = useAccount();
  const router = useRouter();
  const { largeText } = useGameLayout();
  const progression = useClubResource(getMyProgression);
  const rating = useClubResource(getMyRatingSummary);
  const progress = progression.data;
  const elo = rating.data;

  function retry() {
    if (progression.error) progression.refresh();
    if (rating.error) rating.refresh();
    if (account.error) account.reload();
  }

  return <Screen bottomInset title="Mon profil" back>
    <View testID="game-panel" style={local.panel}>
      <View style={local.row}>
        <View style={local.name}><Username username={account.username} /></View>
        <Button label={largeText ? "Modifier" : "Modifier le pseudo"} accessibilityLabel="Modifier le pseudo" secondary onPress={() => router.navigate("/account")} />
      </View>
      <View style={local.metrics}>
        <Metric label="Niveau" value={progress ? number.format(progress.level) : "—"} />
        <Metric label="XP total" value={progress ? number.format(progress.totalXp) : "—"} />
        <Metric label="Elo" value={elo ? number.format(elo.rating) : "—"} />
        <Metric label="Parties Elo" value={elo ? number.format(elo.ratedGames) : "—"} />
        <Metric label="Victoires" value={elo ? number.format(elo.wins) : "—"} />
      </View>
      <View style={local.row}>
        <View style={local.name}>
          {account.error ? <ErrorMessage message={account.error} />
            : <Text style={styles.hint} accessibilityLiveRegion="polite">
              {rating.error || progression.error ? "Données indisponibles"
                : rating.loading || progression.loading ? "Chargement…"
                : elo?.isRanked ? `#${number.format(elo.position!)} · ${elo.rank}`
                : elo ? `${elo.placementGames} / 5 parties de placement` : null}
            </Text>}
        </View>
        {account.error || rating.error || progression.error ? <Button label="Réessayer" secondary onPress={retry} disabled={account.submitting} /> : null}
        <Button label={account.submitting ? "Déconnexion…" : "Se déconnecter"} secondary onPress={account.signOut} disabled={account.submitting} />
      </View>
    </View>
  </Screen>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={local.metric}>
    <Text style={styles.hint}>{label}</Text>
    <Text style={styles.heading}>{value}</Text>
  </View>;
}

const local = StyleSheet.create({
  panel: { flex: 1, minHeight: 0, width: "100%", maxWidth: 720, alignSelf: "center", justifyContent: "space-evenly", gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, minWidth: 0 },
  metrics: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.colors.border },
  metric: { minWidth: 48, gap: 2 },
});
