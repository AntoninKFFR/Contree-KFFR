import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.KFFR_CLUB_LOCAL_PREVIEW === "1" ? { distDir: ".club-local/preview-next" } : {}),
  ...(process.env.COINCHE_LOCAL_PLAYTEST === "v5" ? { distDir: ".local-bot-playtest/next" } : {}),
  async headers() {
    return [{ source: "/sw.js", headers: [
      { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      { key: "Service-Worker-Allowed", value: "/" },
    ] }];
  },
};

export default nextConfig;
