import { strict as assert } from "node:assert";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const worktree = join(homedir(), ".codex", "worktrees", "contree-phase6-benchmarks", "Contree-KFFR");
const history = join(homedir(), "Documents", "Contree-KFFR-Benchmarks-Phase6");
const protocolBytes = readFileSync(join(here, "protocole.json"));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const protocol = JSON.parse(protocolBytes);
const protocolHash = hash(JSON.stringify(protocol));
assert.equal(protocolHash, "7650b0de92ede28a32c19c6cd262edb745d214531ca51149c315821cc2fcfeb7", "Empreinte du protocole préenregistré");
const root = join(here, "Resultats", "qualification-204d756");
const runner = join(worktree, "node_modules", "vite-node", "vite-node.mjs");
let child;
let interrupted = false;
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  interrupted = true;
  process.exitCode = 130;
  child?.kill();
});

function git(...args) {
  return execFileSync("git", args, { cwd: worktree, encoding: "utf8" }).trim();
}
function verifyHead() {
  assert.equal(git("rev-parse", "HEAD"), protocol.commit, "SHA du worktree");
  assert.equal(git("status", "--porcelain", "--untracked-files=normal"), "", "Worktree Git propre requis");
  assert.ok(existsSync(runner), "Dépendances du worktree : npm ci");
  assert.ok(!interrupted, "Exécution interrompue.");
}
const range = (start, length) => Array.from({ length }, (_, i) => start + i);

function verifySeeds() {
  const planned = [...protocol.runs, ...protocol.smoke].flatMap(run => run.seeds.flatMap(seed => range(seed, run.pairs)));
  assert.equal(new Set(planned).size, 702, "700 seeds de qualification et 2 de smoke, disjointes");
  const historic = new Set();
  let jsonFiles = 0;
  const unreadable = [];
  const emptyFiles = [];
  function collect(node) {
    if (!node || typeof node !== "object") return;
    if (Number.isSafeInteger(node.seed)) historic.add(node.seed);
    if (Number.isSafeInteger(node.seedBase)) {
      historic.add(node.seedBase);
      const pairs = node.pairedSeeds ?? node.pairs;
      if (Number.isSafeInteger(pairs) && pairs > 0 && pairs <= 10000) {
        for (let i = 0; i < pairs; i++) historic.add(node.seedBase + i);
      }
    }
    for (const [k,v] of Object.entries(node)) {
      if (/^(seeds|seedBases)$/i.test(k) && Array.isArray(v)) for (const s of v) if (Number.isSafeInteger(s)) historic.add(s);
      if (v && typeof v === "object") collect(v);
    }
  }
  function scan(dir) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) scan(file);
      if (entry.isFile() && entry.name.endsWith(".json")) {
        try {
          const bytes=readFileSync(file);
          if (!bytes.length) { emptyFiles.push(file); continue; }
          const encoding=bytes[0]===0xff&&bytes[1]===0xfe?"utf16le":"utf8";
          collect(JSON.parse(bytes.toString(encoding).replace(/^\uFEFF/, "")));
          jsonFiles++;
        } catch { unreadable.push(file); }
      }
    }
  }
  scan(join(worktree, "reports"));
  scan(join(worktree, "benchmarks-local"));
  scan(history);
  scan(join(homedir(),"Documents","Contree-KFFR","reports"));
  assert.deepEqual(unreadable, [], "Fichiers historiques JSON illisibles");
  const overlap = planned.filter(s => historic.has(s));
  assert.deepEqual(overlap, [], "Seeds déjà présentes dans le corpus historique");
  return { jsonFiles, observedSeeds: historic.size, emptyFiles, overlap };
}

function checkGroup(path, run, seed) {
  const bytes = readFileSync(path);
  const x = JSON.parse(bytes);
  const g = x.variants?.[run.variant];
  assert.deepEqual(Object.keys(x.variants ?? {}), [run.variant]);
  assert.equal(x.sha, protocol.commit);
  assert.equal(x.reference, protocol.arms.reference);
  assert.equal(x.candidate, protocol.arms.candidate);
  assert.ok(g && g.opening === null, "Aucune enchère forcée");
  assert.equal(g.seedBase, seed);
  assert.equal(g.pairedSeeds, run.pairs);
  assert.equal(g.games, run.pairs * 2);
  assert.equal(g.gamesDetail.length, g.games);
  const bySeed = new Map();
  for (const entry of g.gamesDetail) {
    assert.ok(entry.seed >= seed && entry.seed < seed + run.pairs && Number.isSafeInteger(entry.seed));
    assert.ok(entry.candidateTeam === 0 || entry.candidateTeam === 1);
    const team = entry.candidateTeam;
    assert.ok(Object.values(entry.score).every(Number.isSafeInteger));
    assert.ok(Math.max(entry.score[0],entry.score[1]) >= protocol.scoring.target);
    assert.equal(entry.differential, entry.score[team] - entry.score[1-team]);
    assert.ok(entry.differential !== 0);
    assert.equal(entry.won, entry.differential > 0);
    assert.ok(entry.rounds.length);
    for (const camp of [0,1]) {
      assert.equal(entry.score[camp], entry.rounds.reduce((n,r)=>n+r.result.roundScore[camp],0));
    }
    const rounds = entry.rounds.filter(r=>r.result.kind==="played");
    assert.ok(rounds.every(r=>r.result.scoringMode==="ffb" && r.result.contract.contractMode.kind==="suit"));
    if (run.variant === "classic-reference") {
      assert.ok(rounds.every(r=>Object.values(r.result.announcementPointsByTeam).every(x=>x===0)));
    }
    const hits = bySeed.get(entry.seed) ?? [];
    assert.ok(!hits.some(e=>e.candidateTeam===team));
    hits.push(entry);
    bySeed.set(entry.seed,hits);
  }
  assert.equal(g.candidate.wins, g.gamesDetail.filter(x=>x.won).length);
  assert.equal(g.official.wins + g.candidate.wins, g.games);
  const pairs = range(seed,run.pairs).map(seed=>{
    const v=bySeed.get(seed);
    assert.equal(v?.length,2,"Deux camps par seed");
    return {seed,wins:Number(v[0].won)+Number(v[1].won),differential:v[0].differential+v[1].differential};
  });
  return { group:g, pairs, sha256:hash(bytes) };
}

function seal(path, digest) {
  const marker = path + ".sha256";
  if (existsSync(marker)) assert.equal(readFileSync(marker,"utf8").trim(),digest,"Empreinte du groupe validé");
  else writeFileSync(marker,digest+"\n",{flag:"wx"});
}

function recoverCheckpoint(dir,label,run,seed) {
  const final=join(dir,label+".json");
  assert.ok(!existsSync(final),"Le groupe validé ne doit pas être écrasé");
  for(const name of readdirSync(dir).filter(n=>n.startsWith(label+".part-"))) {
    const partial=join(dir,name);
    let valid;
    try { valid=checkGroup(partial,run,seed); } catch { continue; }
    renameSync(partial,final);
    seal(final,valid.sha256);
    return { ...valid, file:final };
  }
  return null;
}

async function obtain(run, seed, index, mode) {
  verifyHead();
  const dir = join(root,mode,run.id);
  mkdirSync(dir,{recursive:true});
  const label = `groupe-${String(index+1).padStart(2,"0")}`;
  const final = join(dir,label+".json");
  if (existsSync(final)) {
    const saved=checkGroup(final,run,seed);
    seal(final,saved.sha256);
    console.log(`[${run.id}] ${label} vérifié, conservé.`);
    return { ...saved, file:final };
  }
  const recovered=recoverCheckpoint(dir,label,run,seed);
  if(recovered){
    console.log(`[${run.id}] ${label} récupéré après interruption.`);
    return recovered;
  }
  console.log(`[${run.id}] ${label}/${run.seeds.length}, seed ${seed}, ${run.pairs*2} parties`);
  const temporary = join(dir,`${label}.part-${randomUUID()}`);
  const fd=openSync(temporary,"wx");
  try {
    await new Promise((resolve,reject)=>{
      child=spawn(process.execPath,[runner,"--config","vitest.config.ts","scripts/benchmarkAdvancedRules.ts",
        "--match=A:E",`--pairs=${run.pairs}`,`--seed=${seed}`,`--variant=${run.variant}`,
        "--exact-seed",`--sha=${protocol.commit}`],
        { cwd: worktree, stdio: ["ignore",fd,"inherit"] });
      child.on("error",reject);
      child.on("close",(code)=>{
        child=undefined;
        if(code===0) resolve();
        else reject(new Error(`Groupe interrompu ou en échec (${code}). Brut incomplet conservé : ${temporary}`));
      });
    });
  } finally { closeSync(fd); }
  verifyHead();
  const valid=checkGroup(temporary,run,seed);
  renameSync(temporary,final);
  seal(final,valid.sha256);
  return { ...valid, file:final };
}

function bootstrap(strata, offset) {
  let state=(protocol.bootstrap.randomSeed + offset)>>>0;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const n=strata.reduce((n,x)=>n+x.length,0)*2;
  const wins=[],scores=[];
  for(let i=0;i<protocol.bootstrap.replicates;i++){
    let w=0,s=0;
    for(const group of strata)for(let k=0;k<group.length;k++){
      const item=group[Math.floor(random()*group.length)];
      w+=item.wins;s+=item.differential;
    }
    wins.push(w/n);scores.push(s/n);
  }
  const limits=x=>{
    x.sort((a,b)=>a-b);
    const tail=(1-protocol.bootstrap.confidence)/2;
    return [x[Math.ceil(x.length*tail-1e-8)-1], x[Math.ceil(x.length*(1-tail)-1e-8)-1]];
  };
  return {winRate:limits(wins),differential:limits(scores)};
}

function stats(strata, offset) {
  const pairs=strata.flat();
  const histogram=[0,1,2].map(n=>pairs.filter(p=>p.wins===n).length);
  const n=histogram[0]+histogram[2];
  let p=1;
  if(n){
    let mass=2**(-n), tail=mass;
    for(let i=1;i<=Math.min(histogram[0],histogram[2]);i++){
      mass*=(n-i+1)/i;tail+=mass;
    }
    p=Math.min(1,2*tail);
  }
  const games=pairs.length*2;
  const wins=histogram[1]+2*histogram[2];
  return { games,wins,winRate:wins/games,histogram,exactTwoSidedP:p,
    differential:pairs.reduce((s,x)=>s+x.differential,0)/games,CI95:bootstrap(strata,offset) };
}

const sum = xs=>xs.reduce((a,b)=>a+b,0);
function aggregate(items,arm) {
  const m=items.map(x=>x.group[arm]);
  const counts=["decisions","validWorlds","targetWorlds","rejectedWorlds","partial","belowHalf",
    "fewWorlds","noAssignment","budgetFallback","legacyValid","legacyInvalid"];
  const simulation=Object.fromEntries(counts.map(k=>[k,sum(m.map(x=>x.simulation[k]??0))]));
  const d=simulation.decisions;
  const contracts=sum(m.flatMap(x=>Object.values(x.contracts).map(c=>c.requested)));
  const successfulContracts=sum(m.flatMap(x=>Object.values(x.contracts).map(c=>c.succeeded)));
  return { contracts,successfulContracts,contractSuccessRate:contracts?successfulContracts/contracts:null,
    simulation:{...simulation,meanValidWorlds:d?simulation.validWorlds/d:null,
      rejectionRate:d?simulation.rejectedWorlds/Math.max(1,simulation.validWorlds+simulation.rejectedWorlds):null,
      partialRate:d?simulation.partial/d:null,
      fewWorldsRate:d?simulation.fewWorlds/d:null,
      zeroWorlds:simulation.noAssignment+simulation.budgetFallback,
      zeroWorldsRate:d?(simulation.noAssignment+simulation.budgetFallback)/d:null},
    latencyByGroup:m.map((x,i)=>({ seed:items[i].group.seedBase,
      card:{p50:null,...x.cardMs}, biddings:{p50:null,...x.bidMs}, cpuMsPerGame:x.cpuMsPerGame })) };
}

function report(run, items, runIndex) {
  const strata=items.map(x=>x.pairs);
  const offset=1000*(runIndex+1);
  const overall=stats(strata,offset);
  const d=protocol.decision;
  const lower=overall.CI95.winRate[0];
  const upper=overall.CI95.winRate[1];
  const threshold=runIndex===0?d.classicNull:d.referenceRate-d.announcementMargin;
  const success=runIndex===0 ? lower>threshold&&overall.exactTwoSidedP<d.exactAlpha&&overall.winRate>=d.classicMinObserved
    : lower>threshold;
  return {id:run.id, variant:run.variant,overall,threshold,
    classification:success?"critere_statistique_atteint":upper<threshold?"signal_defavorable":"non_concluant",
    groups:items.map((x,i)=>({ seed:x.group.seedBase,file:x.file,sha256:x.sha256,stats:stats([x.pairs],offset+1+i),
      originalPairedBootstrap95:x.group.pairedBootstrap95,reference:x.group.official,candidate:x.group.candidate })),
    excludeOneGroupAtATime:items.length===1?[]:items.map((x,i)=>({excludedSeed:x.group.seedBase,
      ...stats(strata.filter((_,k)=>k!==i),offset+100+i)})),
    reference:aggregate(items,"official"),candidate:aggregate(items,"candidate") };
}

async function runAll(runs, mode) {
  const all=[];
  for(const run of runs){
    const files=[];
    for(const [index,seed] of run.seeds.entries())files.push(await obtain(run,seed,index,mode));
    all.push(files);
  }
  return all;
}

export { checkGroup, seal, recoverCheckpoint, stats, report };

async function main() {
const args=process.argv.slice(2);
assert.ok(!args.length||(args.length===1&&args[0]==="--prepare"),"Seule option : --prepare (smoke uniquement)");
const lock=createServer();
try {
  await new Promise((resolve,reject)=>{
    lock.once("error",reject);
    lock.listen("\\\\.\\pipe\\KFFR-Phase7-204d756-qualification",resolve);
  });
  verifyHead();
  const seedAudit=verifySeeds();
  console.log(`SHA ${protocol.commit} ; seeds historiques contrôlées : ${seedAudit.observedSeeds}`);
  const smoke=await runAll(protocol.smoke,"smoke");
  const smokeAnnouncements=smoke[1][0].group;
  assert.ok(smokeAnnouncements.official.announcementPoints+smokeAnnouncements.candidate.announcementPoints>0,
    "Le smoke Annonces doit observer des annonces comptabilisées.");
  console.log("Smoke validé dans les deux règles.");
  if(!args.length){
    const data=await runAll(protocol.runs,"bruts");
    verifyHead();
    const results=protocol.runs.map((run,i)=>report(run,data[i],i));
    const summary=join(root,"summary.json");
    const statisticalCriteriaMet=results.every(result=>result.classification==="critere_statistique_atteint");
    const payload={protocolHash,protocol,seedAudit,statisticalCriteriaMet,
      smoke:smoke.flat().map(x=>({file:x.file,sha256:x.sha256})),results};
    if(existsSync(summary)) {
      const previous=JSON.parse(readFileSync(summary,"utf8"));
      // Le corpus historique peut s'enrichir entre deux consultations.
      assert.deepEqual({...previous,seedAudit},payload,"La synthèse existante ne correspond plus aux bruts validés.");
    } else {
      const tmp=join(root,`summary.part-${randomUUID()}`);
      writeFileSync(tmp,JSON.stringify(payload,null,2)+"\n",{flag:"wx"});
      renameSync(tmp,summary);
    }
    console.log(`Résumé Phase 7 à transmettre : ${summary}`);
  }
} catch(error) {
  console.error(error.code==="EADDRINUSE"?"Une qualification Phase 7 est déjà en cours.":error.message);
  process.exitCode=interrupted?130:1;
} finally {
  if(lock.listening) lock.close();
}

}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
