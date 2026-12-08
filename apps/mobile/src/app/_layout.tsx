import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AccountProvider, useAccount } from "@/auth/AccountProvider";
import { tokens } from "@/theme/tokens";
import { LandscapeFrame } from "@/components/LandscapeFrame";
import { warmGameImages } from "@/components/image-assets";
import { ClubThemeProvider } from "@/theme/provider";
import { useFonts } from "expo-font";
import { soloEnvironment } from "@/solo/environment";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    "Inter-Regular": require("../../assets/fonts/Inter-Regular.ttf"),
    "Inter-Medium": require("../../assets/fonts/Inter-Medium.ttf"),
    "Inter-SemiBold": require("../../assets/fonts/Inter-SemiBold.ttf"),
    "Inter-Bold": require("../../assets/fonts/Inter-Bold.ttf"),
  });
  useEffect(() => { void warmGameImages(); }, []);
  if (!fontsLoaded && !fontError) return null;
  return <AccountProvider><ClubThemeProvider storage={soloEnvironment.storage}><LandscapeFrame><AccountRoutes /></LandscapeFrame></ClubThemeProvider></AccountProvider>;
}
function AccountRoutes() {
  const { navigationIdentity } = useAccount();
  return <>
    <StatusBar style="light" hidden />
    <Stack screenOptions={{ headerShown: false, orientation: "landscape", contentStyle: { backgroundColor: tokens.colors.background } }}>
      <Stack.Protected guard={!navigationIdentity}><Stack.Screen name="login" /></Stack.Protected>
      <Stack.Protected guard={Boolean(navigationIdentity)}><Stack.Screen name="(connected)" /></Stack.Protected>
    </Stack>
  </>;
}
