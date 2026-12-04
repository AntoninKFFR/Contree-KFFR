import { Tabs, useNavigation } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";
import { useEffect, useRef } from "react";
import { useAccount } from "@/auth/AccountProvider";
import { tokens } from "@/theme/tokens";

export const unstable_settings = { anchor: "index" };

export default function ConnectedLayout() {
  const { navigationIdentity } = useAccount();
  const navigation = useNavigation();
  const previousIdentity = useRef(navigationIdentity);
  useEffect(() => {
    if (previousIdentity.current !== navigationIdentity) {
      const state = navigation.getState();
      if (!state) return;
      previousIdentity.current = navigationIdentity;
      navigation.dispatch(CommonActions.reset({
        ...state,
        index: 0,
        routes: [{ name: "(connected)" }],
      }));
    }
  }, [navigationIdentity, navigation]);
  return (
    <Tabs backBehavior="initialRoute" tabBar={() => null} screenOptions={{
      // The routes are kept for auth/session navigation; no bottom tab bar anywhere.
      headerShown: false,
      sceneStyle: { backgroundColor: tokens.colors.background },
    }}>
      <Tabs.Screen name="index" options={{ title: "Accueil" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
      <Tabs.Screen name="solo" options={{ title: "Solo" }} />
      <Tabs.Screen name="multiplayer" options={{ title: "Multijoueur" }} />
      <Tabs.Screen name="training" options={{ title: "Entraînement" }} />
    </Tabs>
  );
}
