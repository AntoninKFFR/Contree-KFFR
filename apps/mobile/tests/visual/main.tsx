import "./club-fonts.css";
import { ClubThemeProvider } from "../../src/theme/provider";
import { soloEnvironment } from "./solo-environment";
import { LeaderboardScreen, ProgressionScreen, HistoryScreen, RulesScreen, StatsScreen, SettingsScreen } from "../../src/club/pages";
import { FriendsScreen } from "../../src/club/friends";
import { AccountScreen } from "../../src/club/account-screen";
import { NativeTraining } from "./training";
import { SearchParamsContext, RouteContext, type VisualHref } from "./router";
import { Profiler, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { View } from "react-native";
import type { Session } from "@supabase/supabase-js";
import Home from "../../src/app/(connected)/index";
import Profile from "../../src/app/(connected)/profile";
import Login from "../../src/app/login";
import Multiplayer from "../../src/app/(connected)/multiplayer";
import Solo from "../../src/app/(connected)/solo";
import { WindowGuard } from "../../src/components/LandscapeFrame";
import { VisualAccountContext } from "./account";
import { initialAccountState } from "../../src/lib/account";
import SalonProposal from "./proposals/salon";
import { localBackend } from "./local-backend";
const params = new URLSearchParams(location.search);
const renders: { phase: string; duration: number }[] = [];
Object.assign(globalThis, { __nativeRenderMetrics: renders });
function Harness() {
  const [route, setRoute] = useState(params.get("screen") || "home");
  const [search, setSearch] = useState<Record<string, string>>({ axis: params.get("axis") || "", level: params.get("level") || "1", mode: params.get("mode") || "" });
  const [status, setStatus] = useState(params.get("state") || "ready");
  const history = useRef<{ route: string; search: Record<string, string> }[]>([]);
  function navigate(href: VisualHref) {
    if (typeof href !== "string") {
      setSearch(Object.fromEntries(Object.entries(href.params ?? {}).map(([key, value]) => [key, String(value)])));
      setRoute(href.pathname.startsWith("/training/") ? "training" : href.pathname.slice(1));
    } else {
      if (href === "/training") setSearch({});
      setRoute(href === "/" ? "home" : href.slice(1));
    }
  }
  const navigation = {
    push(href: VisualHref) {
      history.current.push({ route, search });
      navigate(href);
    },
    replace: navigate,
    canGoBack: () => history.current.length > 0,
    back() {
      const previous = history.current.pop();
      if (previous) { setRoute(previous.route); setSearch(previous.search); }
    },
  };
  const connected = route !== "login";
  const session = connected && status === "ready" ? localBackend?.session ?? { user: { id: "visual-test-only" }, access_token: "visual-test-only-token" } as Session : null;
  return <VisualAccountContext.Provider value={{
    ...initialAccountState, session, username: session ? params.get("username") || "Antonin KFFR" : null,
    configured: status !== "configuration", loading: status === "loading", signOutRequired: ["offline", "logout"].includes(status),
    signOutIncomplete: status === "logout", error: status === "offline" ? "Connexion au serveur impossible. Vérifie ton réseau et réessaie." : null,
    reload: () => setStatus("ready"), signOut: () => { history.current = []; setRoute("login"); setStatus("ready"); },
    signIn: async () => { setRoute("home"); setStatus("ready"); return true; },
  }}><ClubThemeProvider storage={soloEnvironment.storage}>
    <SearchParamsContext.Provider value={search}><RouteContext.Provider value={navigation}>
      <View style={{ flex: 1, height: "100%" }}>
        <Profiler id="native-route" onRender={(_id, phase, duration) => { if (params.has("perf")) renders.push({ phase, duration }); }}><WindowGuard>
          {route === "login" ? <Login /> : <View style={{ flex: 1, minHeight: 0 }}>
            {route === "account" ? <AccountScreen /> : route === "leaderboard" ? <LeaderboardScreen /> : route === "friends" ? <FriendsScreen /> : route === "progression" ? <ProgressionScreen /> : route === "history" ? <HistoryScreen /> : route === "rules" ? <RulesScreen /> : route === "stats" ? <StatsScreen /> : route === "settings" ? <SettingsScreen /> : route === "training" ? <NativeTraining axis={search.axis} /> : route === "profile" ? <Profile /> : route === "solo" ? <Solo /> : route === "multiplayer" ? <Multiplayer /> : params.get("proposal") === "salon" ? <SalonProposal /> : <Home />}
          </View>}
        </WindowGuard></Profiler>
      </View>
    </RouteContext.Provider></SearchParamsContext.Provider>
  </ClubThemeProvider></VisualAccountContext.Provider>;
}
createRoot(document.getElementById("root")!).render(<Harness />);
