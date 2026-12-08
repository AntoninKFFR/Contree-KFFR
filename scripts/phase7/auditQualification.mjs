import { strict as assert } from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkGroup, report } from "./qualification.mjs";

const [root] = process.argv.slice(2);
assert.ok(root, "Indiquer le dossier local qualification-204d756");
const protocol = JSON.parse(readFileSync(new URL("./protocole.json", import.meta.url), "utf8"));
const saved = JSON.parse(readFileSync(join(root, "summary.json"), "utf8"));
assert.deepEqual(saved.protocol, protocol);
assert.equal(saved.protocolHash, "7650b0de92ede28a32c19c6cd262edb745d214531ca51149c315821cc2fcfeb7");
assert.deepEqual(saved.seedAudit.overlap, []);

function withoutArchivePaths(result) {
  return {
    ...result,
    groups: result.groups.map(group => {
      const fields = { ...group };
      delete fields.file;
      return fields;
    }),
  };
}

const seeds = new Set();
let games = 0;
const result = protocol.runs.map((run, runIndex) => {
  const directory = join(root, "bruts", run.id);
  assert.equal(readdirSync(directory).filter(name => /^groupe-\d\d\.json$/.test(name)).length, 4);
  const items = run.seeds.map((seed, groupIndex) => {
    const file = join(directory, `groupe-${String(groupIndex + 1).padStart(2, "0")}.json`);
    const value = checkGroup(file, run, seed);
    assert.equal(value.sha256, readFileSync(file + ".sha256", "utf8").trim());
    assert.equal(value.sha256, saved.results[runIndex].groups[groupIndex].sha256);
    for (const pair of value.pairs) {
      assert.ok(!seeds.has(pair.seed), `Seed déjà auditée ${pair.seed}`);
      seeds.add(pair.seed);
    }
    games += value.group.games;
    return { ...value, file };
  });
  const verified = report(run, items, runIndex);
  // Archive paths can differ when auditing a read-only copy.
  assert.deepEqual(withoutArchivePaths(verified), withoutArchivePaths(saved.results[runIndex]));
  return verified;
});
assert.equal(games, 1400);
assert.equal(seeds.size, 700);
assert.equal(saved.statisticalCriteriaMet, result.every(run => run.classification === "critere_statistique_atteint"));

console.log(JSON.stringify({
  commit: protocol.commit,
  games,
  seeds: seeds.size,
  statisticalCriteriaMet: saved.statisticalCriteriaMet,
  result: result.map(run => ({
    id: run.id,
    overall: run.overall,
    groups: run.groups.map(({ seed, sha256, stats }) => ({ seed, sha256, stats })),
    sensitivity: run.excludeOneGroupAtATime,
    reference: run.reference,
    candidate: run.candidate,
  })),
}, null, 2));
