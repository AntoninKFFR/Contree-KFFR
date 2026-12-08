import { useState, type ReactNode } from "react";
import { Link, useRouter } from "expo-router";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { ClubText as Text } from "@/components/club-text";
import { SafeAreaView } from "react-native-safe-area-context";
import { WindowGuard } from "@/components/LandscapeFrame";
import { tokens } from "@/theme/tokens";
import Animated from "react-native-reanimated";
import { useMotionPreference } from "@/components/use-motion-preference";
import { PageFlow } from "./page-flow";
import { useClubTheme } from "@/theme/provider";

export function useGameLayout() {
  const { height, fontScale } = useWindowDimensions();
  return { compact: height < 380 || fontScale > 1.3, largeText: fontScale > 1.3, fontScale };
}
export function Brand({ placement = "header" }: { placement?: "header" | "table" }) {
  return <View accessible accessibilityLabel="KFFR Contrée" aria-label="KFFR Contrée" style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
    <View style={{ width: 31, height: 32 }}><View style={{ position: "absolute", left: 4, top: 5, width: 15, height: 23, borderWidth: 1.8, borderRadius: 2, borderColor: tokens.colors.text, transform: [{ rotate: "-10deg" }] }} /><View style={{ position: "absolute", left: 11, top: 4, width: 15, height: 23, borderWidth: 1.8, borderRadius: 2, borderColor: tokens.colors.text, backgroundColor: tokens.colors.background, alignItems: "center", justifyContent: "center", transform: [{ rotate: "7deg" }] }}><Text style={{ color: tokens.colors.text, fontSize: 15 }}>♦</Text></View></View>
    <Text style={{ color: tokens.colors.text, fontSize: placement === "table" ? 28 : 19, fontWeight: "700" }}>KFFR</Text>
  </View>;
}
export function Screen({ children, bottomInset = false, title = "KFFR Contrée", back = false, profileLink = false, minimalHeader = false, headerAction }: {
  children: ReactNode; bottomInset?: boolean; title?: string; back?: boolean; profileLink?: boolean; minimalHeader?: boolean; headerAction?: ReactNode;
}) {
  const theme = useClubTheme();
  const { width, fontScale } = useWindowDimensions();
  const router = useRouter();
  const [menu, showMenu] = useState(false);
  const [focusedLink, setFocusedLink] = useState<"back" | "profile" | null>(null);
  return (
    <SafeAreaView testID="game-screen" style={styles.screen} edges={bottomInset ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]}>
      <View testID="game-header" style={styles.header}>
        <View style={styles.headerSide}>
          {back ? <Link href="/" replace asChild><Pressable accessibilityRole="link" accessibilityLabel="Retour à l’accueil" onFocus={() => setFocusedLink("back")} onBlur={() => setFocusedLink(null)} style={StyleSheet.flatten([styles.headerButton, focusedLink === "back" && tokens.focus])}><Text style={styles.headerLink}>‹ Accueil</Text></Pressable></Link>
            : minimalHeader ? <Brand /> : <Text style={styles.headerTitle}>{title}</Text>}
        </View>
        {!minimalHeader ? fontScale <= 1.3 ? <Brand /> : null : <View style={{ flexDirection: "row", gap: 12 }}>
          {(fontScale > 1.3 ? [] : width < 740 ? [["Accueil", "/"]] as const : [ ["Accueil", "/"], ["Classement", "/leaderboard"], ["Amis", "/friends"] ] as const).map(([label, path]) => <Pressable key={path} accessibilityRole="link" onPress={() => router.push(path)} style={styles.headerButton}><Text style={{ ...tokens.type.caption, color: tokens.colors.muted }}>{label}</Text></Pressable>)}
        </View>}
        <View style={[styles.headerSide, styles.headerRight]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel={theme.theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"} onPress={() => theme.setTheme(theme.theme === "dark" ? "light" : "dark")} style={styles.headerButton}><Text style={styles.headerLink}>{theme.theme === "dark" ? "☼" : "☾"}</Text></Pressable>
          {profileLink ? <Link href="/profile" asChild><Pressable accessibilityRole="link" accessibilityLabel="Voir mon profil" onFocus={() => setFocusedLink("profile")} onBlur={() => setFocusedLink(null)} style={StyleSheet.flatten([styles.headerButton, focusedLink === "profile" && tokens.focus])}><Text style={styles.headerLink}>Profil ›</Text></Pressable></Link>
            : headerAction ?? (back ? <Text accessibilityRole="header" style={styles.headerTitle}>{title}</Text> : null)}
          <Pressable accessibilityRole="button" accessibilityLabel="Menu KFFR" onPress={() => showMenu(true)} style={styles.headerButton}><Text style={styles.headerLink}>☰</Text></Pressable>
          </View>
        </View>
      </View>
      <DetailDialog visible={menu} title="Menu KFFR" onClose={() => showMenu(false)}>
        {([ ["Profil", "/profile"], ["Mon compte", "/account"], ["Statistiques", "/stats"], ["Classement", "/leaderboard"], ["Amis", "/friends"], ["Historique", "/history"], ["Progression", "/progression"], ["Entraînement", "/training"], ["Règles", "/rules"], ["Paramètres", "/settings"] ] as const).map(([label, path]) => <Button key={path} label={label} secondary onPress={() => { showMenu(false); router.push(path); }} />)}
      </DetailDialog>
      <KeyboardAvoidingView testID="game-content" style={styles.content} behavior={Platform.OS === "ios" ? "padding" : undefined}>{children}</KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Button({ label, onPress, disabled = false, secondary = false, accessibilityLabel }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; accessibilityLabel?: string;
}) {
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useMotionPreference();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[styles.buttonTarget, focused && !disabled && tokens.focus]}>
    <Animated.View style={[styles.button, secondary && styles.secondaryButton, {
      transform: [{ scale: pressed && !disabled && !reducedMotion ? tokens.motion.pressScale : 1 }],
      transitionProperty: "transform", transitionDuration: reducedMotion ? 0 : tokens.motion.pressDuration,
      transitionTimingFunction: tokens.motion.easing,
    }, pressed && !disabled && (secondary ? styles.secondaryPressed : styles.primaryPressed), disabled && styles.unavailable]}>
      <Text style={[styles.buttonText, (secondary || disabled) && styles.secondaryText]}>{label}</Text>
    </Animated.View>
  </Pressable>;
}

/** Landscape modal with explicit pages; no screen or modal scroll containers. */
export function DetailDialog({ visible, title, onClose, children, reduceMotion = false }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; reduceMotion?: boolean }) {
  const reducedMotion = useMotionPreference() || reduceMotion;
  return <Modal visible={visible} transparent animationType={reducedMotion ? "none" : "fade"} presentationStyle="overFullScreen"
    supportedOrientations={["landscape-left", "landscape-right"]} onRequestClose={onClose}>
    <WindowGuard>
      <SafeAreaView style={styles.modalSafe} edges={["top", "bottom", "left", "right"]}>
        <KeyboardAvoidingView style={styles.modalKeyboard} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <View style={styles.dialogHeader}>
              <Text accessibilityRole="header" style={[styles.heading, { flex: 1 }]}>{title}</Text>
              <Button label="Fermer" secondary onPress={onClose} />
            </View>
            <PageFlow testID="dialog-pages" contentContainerStyle={styles.dialogContent}>{children}</PageFlow>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </WindowGuard>
  </Modal>;
}

export function Username({ username }: { username: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(0);
  const [overflow, setOverflow] = useState<{ username: string; width: number; fontScale: number } | null>(null);
  const { largeText, fontScale } = useGameLayout();
  if (!username) return <Text style={styles.heading}>Pseudo indisponible</Text>;
  // Conservatively route wide unbroken names to the full-text modal. Native text
  // measurement also catches multi-line scripts without truncation or font shrinking.
  const wideWord = width > 0 && username.split(/\s+/).some((word) =>
    Array.from(word).reduce((sum, char) => sum + (/[A-ZMWmw]/.test(char) ? 20 : char.charCodeAt(0) > 255 ? 24 : 13), 0) > width);
  // A portrait measurement must not keep a fitting name in the modal after rotation.
  const tooManyLines = overflow?.username === username && overflow.width === width && overflow.fontScale === fontScale;
  const needsDialog = Array.from(username).length > 22 || largeText || wideWord || tooManyLines;
  return <View testID="username-container" style={{ alignSelf: "stretch" }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
    {!needsDialog ? <Text accessibilityLabel={"Pseudo KFFR : " + username} style={styles.heading}
      onTextLayout={(event) => { if (event.nativeEvent.lines.length > 2) setOverflow({ username, width, fontScale }); }}>{username}</Text> : <>
    <Button label={largeText ? "Mon pseudo" : "Voir mon pseudo"} accessibilityLabel="Voir mon pseudo" secondary onPress={() => setExpanded(true)} />
    <DetailDialog visible={expanded} title="Pseudo KFFR" onClose={() => setExpanded(false)}>
      <Text accessibilityLabel={"Pseudo KFFR : " + username} style={styles.heading}>{username}</Text>
    </DetailDialog>
    </>}
  </View>;
}
export function ErrorMessage({ message }: { message: string }) {
  const [expanded, setExpanded] = useState(false);
  const { largeText } = useGameLayout();
  if (!largeText) return <Text accessibilityRole="alert" style={styles.error}>{message}</Text>;
  return <>
    <Button label="Détails" accessibilityLabel="Détails de l’erreur" secondary onPress={() => setExpanded(true)} />
    <DetailDialog visible={expanded} title="Connexion KFFR" onClose={() => setExpanded(false)}>
      <Text accessibilityRole="alert" style={styles.error}>{message}</Text>
    </DetailDialog>
  </>;
}
export const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: tokens.colors.background },
  header: { borderBottomWidth: 1, borderColor: tokens.colors.border, height: 51, flexDirection: "row", alignItems: "center", paddingHorizontal: tokens.spacing.md, gap: tokens.spacing.xs },
  headerSide: { flex: 1, minWidth: 0 },
  headerRight: { alignItems: "flex-end" },
  headerButton: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  headerTitle: { ...tokens.type.caption, color: tokens.colors.muted, fontWeight: "600", letterSpacing: 0 },
  headerLink: { ...tokens.type.label, color: tokens.colors.accent },
  logo: { width: 80, height: 34 },
  tableLogo: { width: 160, height: 104, maxWidth: "100%" },
  content: { flex: 1, minHeight: 0, paddingHorizontal: tokens.spacing.md, paddingTop: tokens.spacing.xxs, paddingBottom: tokens.spacing.xs },
  heading: { ...tokens.type.heading, color: tokens.colors.text },
  body: { ...tokens.type.body, color: tokens.colors.muted },
  hint: { ...tokens.type.caption, color: tokens.colors.muted },
  panel: { flex: 1, minWidth: 0, padding: tokens.spacing.md, gap: tokens.spacing.sm, borderRadius: tokens.radius.lg, borderCurve: "continuous", borderWidth: 1, borderColor: tokens.colors.border, backgroundColor: tokens.colors.surface, boxShadow: tokens.shadow.panel, justifyContent: "center" },
  row: { flex: 1, minHeight: 0, flexDirection: "row", gap: tokens.spacing.sm },
  buttonTarget: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  button: { minHeight: 44, paddingHorizontal: tokens.spacing.sm, paddingVertical: tokens.spacing.xs, borderRadius: tokens.radius.md, borderCurve: "continuous", borderWidth: 1, borderColor: tokens.colors.accent, backgroundColor: tokens.colors.accent, boxShadow: tokens.shadow.button, alignItems: "center", justifyContent: "center" },
  buttonText: { ...tokens.type.label, color: tokens.colors.accentInk, textAlign: "center" },
  secondaryButton: { backgroundColor: tokens.colors.inset, borderColor: tokens.colors.border, boxShadow: "none" },
  secondaryText: { color: tokens.colors.accent },
  primaryPressed: { backgroundColor: tokens.colors.accentPressed, boxShadow: "none" },
  secondaryPressed: { backgroundColor: tokens.colors.raised, borderColor: tokens.colors.accent },
  unavailable: { backgroundColor: tokens.colors.surface, borderColor: tokens.colors.border, boxShadow: "none" },
  error: { ...tokens.type.caption, color: tokens.colors.danger },
  modalSafe: { flex: 1, backgroundColor: tokens.colors.scrim, padding: tokens.spacing.xs },
  modalKeyboard: { flex: 1, justifyContent: "center", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 720, flex: 1, minHeight: 0, borderRadius: tokens.radius.lg, borderCurve: "continuous", backgroundColor: tokens.colors.surface, borderWidth: 1, borderColor: tokens.colors.border, boxShadow: tokens.shadow.panel },
  dialogHeader: { flexDirection: "row", alignItems: "center", padding: tokens.spacing.xs, paddingLeft: tokens.spacing.md, gap: tokens.spacing.sm, borderBottomWidth: 1, borderColor: tokens.colors.hairline },
  dialogContent: { paddingHorizontal: tokens.spacing.sm, paddingVertical: 4, gap: tokens.spacing.xs },
});
