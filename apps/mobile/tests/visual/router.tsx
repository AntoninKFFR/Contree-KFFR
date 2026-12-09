import { cloneElement, createContext, useContext, useEffect, type ReactElement, type EffectCallback } from "react";
export type VisualHref = string | { pathname: string; params?: Record<string, unknown> };
export const RouteContext = createContext<{ push: (route: VisualHref) => void; replace: (route: VisualHref) => void; canGoBack: () => boolean; back: () => void }>({
  push: () => {}, replace: () => {}, canGoBack: () => false, back: () => {},
});
export const SearchParamsContext = createContext<Record<string, string>>({});
export function useLocalSearchParams<T>() { return useContext(SearchParamsContext) as T; }
export function useRouter() { const route = useContext(RouteContext); return { ...route, navigate: route.push }; }
export function useFocusEffect(effect: EffectCallback) { useEffect(effect, [effect]); }
export function Link({ children, href, ...props }: { children: ReactElement<{ onPress?: () => void }>; href: string; asChild?: boolean; replace?: boolean }) {
  const route = useContext(RouteContext);
  return cloneElement(children, { onPress: () => (props.replace ? route.replace : route.push)(href) });
}
