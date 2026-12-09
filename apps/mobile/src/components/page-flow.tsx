import { Children, createContext, Fragment, isValidElement, use, useState, type ReactNode, type ReactElement } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewProps, type StyleProp, type ViewStyle } from "react-native";
import { ClubText as Text } from "./club-text";
import { tokens as t } from "@/theme/tokens";
const AvailableHeight = createContext<number | null>(null);

type Block = { node: ReactNode; key: string };
/** Structural groups become pages; interactive component state stays mounted. */
function blocks(children: ReactNode, prefix = ""): Block[] {
  return Children.toArray(children).flatMap((node, i) => {
    const key = `${prefix}/${isValidElement(node) ? node.key ?? i : i}`;
    if (!isValidElement(node)) return [{ node, key }];
    const element = node as ReactElement<ViewProps & { children?: ReactNode }>;
    const style = StyleSheet.flatten(element.props.style);
    if (element.type === Fragment || element.type === View && !element.props.testID && !element.props.onLayout
      && !element.props.accessibilityRole && style?.flexDirection !== "row" && element.props.children) return blocks(element.props.children, key);
    return [{ node, key }];
  });
}
export function PageFlow({ children, contentContainerStyle, testID = "page-flow" }: {
  children: ReactNode; contentContainerStyle?: StyleProp<ViewStyle>; testID?: string;
  keyboardShouldPersistTaps?: string; automaticallyAdjustKeyboardInsets?: boolean; keyboardDismissMode?: string;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const inheritedHeight = use(AvailableHeight);
  const [size, setSize] = useState({ width: 600, height: Math.max(140, windowHeight - 130) });
  const [measurements, measure] = useState<Record<string, number>>({});
  const [navigation, navigate] = useState<{ page: number; anchor: string | null }>({ page: 0, anchor: null });
  const nodes = blocks(children), contentStyle = StyleSheet.flatten(contentContainerStyle);
  const padding = Number(contentStyle?.paddingVertical ?? contentStyle?.padding ?? 0) * 2;
  const gap = Number(contentStyle?.gap ?? 8);
  function group(capacity: number) {
    const result: Block[][] = [[]]; let used = 0;
    nodes.forEach(({node, key}) => {
      const props = isValidElement(node) ? node.props as { style?: StyleProp<ViewStyle>; children?: ReactNode } : {};
      const style = StyleSheet.flatten(props.style);
      const text = typeof props.children === "string" ? props.children : "";
      const estimate = style?.height && typeof style.height === "number" ? style.height
        : style?.minHeight && typeof style.minHeight === "number" ? style.minHeight
        : text ? Math.max(24, Math.ceil(text.length / Math.max(20, size.width / 8)) * 20) : 44;
      const h = measurements[`${key}:${Math.round(size.width)}`] ?? estimate;
      if (result.at(-1)!.length && used + h + gap > capacity) { result.push([]); used = 0; }
      result.at(-1)!.push({node, key}); used += h + gap;
    });
    return result;
  }
  let capacity = Math.max(44, size.height - padding);
  let pages = group(capacity);
  if (pages.length > 1) { capacity = Math.max(44, capacity - 48); pages = group(capacity); }
  const anchored = navigation.anchor === null ? -1 : pages.findIndex(page => page.some(block => block.key === navigation.anchor));
  const current = anchored >= 0 ? anchored : Math.min(navigation.page, pages.length - 1);
  const setPage = (page: number) => navigate({ page, anchor: pages[page]?.[0]?.key ?? null });
  return <View testID={testID} style={inheritedHeight === null ? { flex: 1, minHeight: 0 } : { height: inheritedHeight, minHeight: 0 }} onLayout={e => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  }}>
    <View testID="pagination-content" style={[{ flex: 1, minHeight: 0, gap }, contentContainerStyle]}>
      {pages.flatMap((page, index) => page.map(({ node, key }) => <View key={key} style={{ flexShrink: 0, display: index === current ? "flex" : "none" }} onLayout={e => {
        const value = e.nativeEvent.layout.height, id = `${key}:${Math.round(size.width)}`;
        if (value > 0 && Math.abs((measurements[id] ?? 0) - value) > 1) measure(prev => ({ ...prev, [id]: value }));
      }}><AvailableHeight value={capacity}>{node}</AvailableHeight></View>))}
    </View>
    {pages.length > 1 ? <View accessibilityLabel="Pagination" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, height: 48, borderTopWidth: 1, borderColor: t.colors.border }}>
      <PageButton label="Précédent" disabled={current === 0} onPress={() => setPage(current - 1)} />
      <Text accessibilityLiveRegion="polite" style={{ color: t.colors.muted, fontSize: 12 }}>{current + 1} / {pages.length}</Text>
      <PageButton label="Suivant" disabled={current === pages.length - 1} onPress={() => setPage(current + 1)} />
    </View> : null}
  </View>;
}
function PageButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minWidth: 80, minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: disabled ? .5 : 1, backgroundColor: pressed ? t.colors.raised : "transparent" })}>
    <Text style={{ color: t.colors.text, fontSize: 12 }}>{label}</Text>
  </Pressable>;
}
