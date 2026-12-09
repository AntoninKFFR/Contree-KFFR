import {spawn} from "node:child_process";
import {resolve} from "node:path";
import {networkInterfaces} from "node:os";

const ip = process.argv[2] ?? Object.values(networkInterfaces()).flat().find(
  (entry) => entry?.family === "IPv4" && !entry.internal && entry.address.startsWith("192.168.")
)?.address;
if (!ip) throw Error("Indique l’adresse IPv4 LAN du PC en argument.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url?.startsWith("https://") || !key?.startsWith("sb_publishable_")) {
  throw Error("La configuration publique Supabase existante est manquante.");
}
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/SUPABASE|^EXPO_PUBLIC_|VERCEL_(OIDC|TOKEN)/i.test(name)
));
Object.assign(env, {
  EXPO_PUBLIC_SUPABASE_URL: url,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  REACT_NATIVE_PACKAGER_HOSTNAME: ip,
});
const child = spawn(process.execPath, [
  resolve("apps/mobile/node_modules/expo/bin/cli"), "start", "--go", "--lan", "--port", "8087",
], {cwd: resolve("apps/mobile"), env, stdio: "inherit"});
process.exitCode = await new Promise((resolve) => child.on("close", resolve));
