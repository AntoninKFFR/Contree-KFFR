declare const __DEV__: boolean;

/** Loaded by Expo only when explicitly running the isolated LAN preview. */
export function privatePreviewOrigin(value: string | undefined, port: string): URL | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" || url.port !== port || url.username || url.password
      || url.pathname !== "/" || url.search || url.hash) return undefined;
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname)) return undefined;
    const octets = url.hostname.split(".").map(Number);
    const [first, second] = octets;
    if (octets.length !== 4 || !(first === 10 || first === 172 && second >= 16 && second <= 31
      || first === 192 && second === 168)) return undefined;
    return url;
  } catch {
    return undefined;
  }
}

function previewOrigins() {
  if (typeof __DEV__ === "undefined" || !__DEV__ || process.env.EXPO_PUBLIC_KFFR_LAN_PREVIEW !== "1") {
    return null;
  }
  const api = privatePreviewOrigin(process.env.EXPO_PUBLIC_KFFR_LAN_API, "3115");
  const auth = privatePreviewOrigin(process.env.EXPO_PUBLIC_SUPABASE_URL, "56421");
  if (!api || !auth || api.hostname !== auth.hostname) {
    throw new Error("La preview KFFR doit utiliser le même PC privé pour l’API et l’authentification locale.");
  }
  return { api: api.origin, auth: auth.origin };
}

export const localPreview = previewOrigins();
