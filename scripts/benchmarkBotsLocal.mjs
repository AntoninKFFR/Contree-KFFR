import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, openSync, closeSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const presets = { rapide: 20, standard: 200, approfondi: 1000 };
const rules = ["classic-reference", "announcements", "no-trump", "all-trump", "capot-expanded", "generale",
  "all-compatible", "capot", "generale-stress", "coinche-stress", "surcoinche-stress"];
const help = `benchmarkBotsLocal.cmd --match=E:F --preset=rapide --rules=classic-reference --seeds=62600001
Compare deux stratégies A–H, dans les deux camps, sur chaque seed.
--preset=rapide|standard|approfondi     20, 200 ou 1000 parties par configuration
--games=N                             Taille paire de 2 à 1000 à la place du preset
--rules=CONFIG1,CONFIG2                ${rules.join(", ")}
--seeds=SEED1,SEED2                    Bases distinctes, réparties entre groupes
A V4, B purge, C contraint, D contraint + purge, E tactique, F enchères, G entames, H continuations.
`;
const root = fileURLToPath(new URL("../", import.meta.url));
const runner = join(root, "node_modules", "vite-node", "vite-node.mjs");
const git = args => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const fail = message => { throw new Error(message); };

function parse(argv) {
  const options = new Map();
  for (const arg of argv) {
    const [, name, value] = /^--(match|preset|games|rules|seeds)=(.+)$/.exec(arg) ?? [];
    if (!name || options.has(name)) fail(`Argument inattendu ou répété: ${arg}`);
    options.set(name, value);
  }
  const match = (options.get("match") ?? "E:F").toUpperCase();
  if (!/^[A-H]:[A-H]$/.test(match) || match[0] === match[2]) fail("Indique deux stratégies différentes entre A et H.");
  if (options.has("preset") && options.has("games")) fail("Choisis un preset ou un nombre de parties.");
  const preset = options.get("preset") ?? "rapide";
  const games = options.has("games") ? Number(options.get("games")) : presets[preset];
  if (!Number.isInteger(games) || games < 2 || games > 1000 || games % 2 !== 0) fail("Le nombre de parties doit être pair, de 2 à 1000.");
  const configs = (options.get("rules") ?? "classic-reference").split(",");
  if (new Set(configs).size !== configs.length || configs.some(rule => !rules.includes(rule))) fail("Configurations inconnues ou répétées.");
  const seedArgs = (options.get("seeds") ?? "62600001").split(",");
  const seeds = seedArgs.map(Number);
  const pairs = games / 2;
  if (seeds.length > pairs || seedArgs.some((arg, i) => !/^\d+$/.test(arg)
    || !Number.isSafeInteger(seeds[i]) || seeds[i] > 0xffffffff)) fail("Indique une seed 32 bits par groupe, au plus une par paire.");
  const groups = seeds.map((seed, index) => ({ seed, pairs: Math.floor(pairs / seeds.length) + Number(index < pairs % seeds.length) }));
  const sorted = [...groups].sort((a, b) => a.seed - b.seed);
  if (sorted.some((group, i) => group.seed + group.pairs - 1 > 0xffffffff
    || (i > 0 && sorted[i - 1].seed + sorted[i - 1].pairs > group.seed))) fail("Les plages de seeds dépassent 32 bits ou se chevauchent.");
  return { match, gamesPerRuleset: games, configs, groups };
}

function run(script, args, destination) {
  const fd = openSync(destination, "wx");
  try {
    const child = spawnSync(process.execPath, [runner, "--config", "vitest.config.ts", script, ...args],
      { cwd: root, stdio: ["ignore", fd, "inherit"] });
    if (child.error) throw child.error;
    if (child.status !== 0) fail(`Échec de ${script}. Consulte ${destination}`);
  } finally { closeSync(fd); }
}

try {
  if (process.argv.includes("--help")) {
    console.log(help);
  } else {
    const params = parse(process.argv.slice(2));
    const sha = git(["rev-parse", "HEAD"]);
    const verify = () => {
      if (git(["rev-parse", "HEAD"]) !== sha || git(["status", "--porcelain", "--untracked-files=no"])) {
        fail("Le SHA a changé ou des fichiers suivis sont modifiés. Committe les changements avant le benchmark.");
      }
    };
    verify();
    const timestamp = new Date().toISOString().replaceAll(":", "-");
    const directory = join(root, "benchmarks-local", sha, `${timestamp}-${params.match.replace(":", "")}`);
    const raw = join(directory, "raw");
    mkdirSync(raw, { recursive: true });
    const files = [];
    let strategies;
    for (const config of params.configs) {
      for (const [index, group] of params.groups.entries()) {
        verify();
        const name = `${config}-${params.match.replace(":", "")}-group${index + 1}.json`;
        const path = join(raw, name);
        console.log(`[${params.match}] ${config}, groupe ${index + 1}, ${group.pairs * 2} parties, seed ${group.seed}`);
        run("scripts/benchmarkAdvancedRules.ts", [`--match=${params.match}`, `--pairs=${group.pairs}`,
          `--seed=${group.seed}`, `--variant=${config}`, "--exact-seed", `--sha=${sha}`], path);
        const data = JSON.parse(readFileSync(path, "utf8"));
        if (data.sha !== sha || data.variants[config]?.seedBase !== group.seed
          || data.variants[config]?.games !== group.pairs * 2) fail(`Métadonnées invalides dans ${path}`);
        strategies ??= { reference: data.reference, candidate: data.candidate };
        files.push(`raw/${name}`);
      }
    }
    const summaryPath = join(directory, "summary.json");
    run("scripts/summarizeAdvancedRulesBenchmark.ts", [raw], summaryPath);
    verify();
    const comparisons = JSON.parse(readFileSync(summaryPath, "utf8"));
    if (comparisons.length !== params.configs.length || comparisons.some(result => result.sha !== sha)) fail("Synthèse incomplète ou SHA incohérent.");
    writeFileSync(summaryPath, `${JSON.stringify({ sha, strategies, ...params, files, comparisons })}\n`);
    console.log(`Fichier à transmettre à ChatGPT: ${summaryPath}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
