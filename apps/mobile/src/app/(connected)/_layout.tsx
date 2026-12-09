import { useNavigation } from "expo-router";
import { Stack } from "expo-router/stack";
import { CommonActions } from "expo-router/react-navigation";
import { useEffect, useRef } from "react";
import { useAccount } from "@/auth/AccountProvider";
import { tokens } from "@/theme/tokens";

export const unstable_settings = { initialRouteName: "index" };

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
    <Stack screenOptions={{
      headerShown: false,
      contentStyle: { backgroundColor: tokens.colors.background },
    }}>
      <Stack.Screen name="index" options={{ title: "Accueil" }} />
      <Stack.Screen name="profile" options={{ title: "Profil" }} />
      <Stack.Screen name="solo" options={{ title: "Solo" }} />
      <Stack.Screen name="multiplayer" options={{ title: "Multijoueur" }} />
      <Stack.Screen name="training" options={{ title: "Entraînement" }} />
    </Stack>
  );
}
