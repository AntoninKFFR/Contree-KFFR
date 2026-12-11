
import { appendFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function select(files, exhaustive = false) {
  const categories = new Set();
  for (const file of files) {
    if (/^(docs\/|reports\/)|\.md$/i.test(file) && !file.endsWith("AGENTS.md")) categories.add("documentation");
    else if (/^(\.github\/|scripts\/ci\/)|(^|\/)(package(-lock)?\.json|.*config\.[^/]+|AGENTS\.md)$/.test(file)) categories.add("infrastructure");
    else if (/^supabase\/|^lib\/(server\/|supabase|profiles|roomIntent)|^app\/api\//.test(file)) categories.add("security");
    else if (/^(engine|bots)\//.test(file)) categories.add("engine");
    else if (/^apps\/mobile\//.test(file)) categories.add("native");
    else if (/^lib\/(preferences\/webPlayerPreferences|ui\/appNavigation)/.test(file)) categories.add("web");
    else if (/^lib\/(preferences\/|ui\/|solo|trick|multiplayer|room|social.*Contracts)/.test(file)) categories.add("shared");
    else if (/^app\/multiplayer\//.test(file)) categories.add("multiplayer");
    else if (/^(app|components)\/training\/|^lib\/training/.test(file)) categories.add("training");
    else if (/^(app|components)\/(profile|progression|leaderboard)|^lib\/(progression|rating|profileCosmetics)/.test(file)) categories.add("progression");
    else if (/^(app|components|public)\//.test(file)) categories.add("web");
    else if (/^(e2e|tests|scripts)\//.test(file)) categories.add("unknown");
    else categories.add("unknown");
  }
  const full = exhaustive || ["infrastructure", "security", "engine", "unknown"].some(c => categories.has(c));
  const code = [...categories].some(c => c !== "documentation");
  const native = full || categories.has("native") || categories.has("shared") || (categories.has("training") && files.some(file => file.startsWith("lib/training")));
  const web = full || [...categories].some(c => ["web", "multiplayer", "training", "progression", "shared"].includes(c));
  return {
    categories: [...categories].sort(), full,
    checks: full || code,
    web: web || native,
    mobile: web,
    progression: full || web,
    native,
    social: full || categories.has("multiplayer"),
    rating: full || categories.has("multiplayer") || categories.has("progression"),
    training: full || categories.has("training"),
    duo: full || categories.has("training"),
    xp: full || categories.has("progression"),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const full = process.env.GITHUB_EVENT_NAME !== "pull_request";
  const files = full ? [] : execFileSync("git", ["diff", "--name-only", "-z", event.pull_request.base.sha, "HEAD"], { encoding: "utf8" }).split("\0").filter(Boolean);
  const selected = select(files, full);
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(selected).map(([k, v]) => k + "=" + JSON.stringify(v)).join("\n") + "\n");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, "## Sélection CI\n\nMode " + (selected.full ? "exhaustif" : "ordinaire") + "\n\n" + Object.entries(selected).map(([k,v])=>"- " + k + " · " + JSON.stringify(v)).join("\n") + "\n\nUne suite non sélectionnée est ignorée, elle n’est pas déclarée exécutée.\n");
}
