import { strict as assert } from "node:assert";
import { existsSync, readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkGroup, seal, recoverCheckpoint, stats, report } from "./qualification.mjs";
const protocol=JSON.parse(readFileSync(new URL("./protocole.json",import.meta.url)));
test("un score par seed et deux camps dans les archives",()=>{
  for(const [index,run] of protocol.smoke.entries()){
    const raw=process.env.KFFR_PHASE7_SMOKE_DIR
      ? join(process.env.KFFR_PHASE7_SMOKE_DIR,run.id,"groupe-01.json")
      : new URL(`./Resultats/qualification-204d756/smoke/${run.id}/groupe-01.json`,import.meta.url);
    const g=checkGroup(raw,run,run.seeds[0]);
    const r=report(run,[{...g,file:String(raw)}],index);
    assert.equal(r.overall.games,2);
    assert.equal(r.candidate.latencyByGroup[0].card.p50,null);
    assert.equal(r.groups[0].sha256,g.sha256);
    const invalid=JSON.parse(readFileSync(raw,"utf8"));
    invalid.variants[run.variant].gamesDetail[1].candidateTeam=invalid.variants[run.variant].gamesDetail[0].candidateTeam;
    const fixture=join(mkdtempSync(join(tmpdir(),"kffr-phase7-")),"invalid.json");
    writeFileSync(fixture,JSON.stringify(invalid),{flag:"wx"});
    assert.throws(()=>checkGroup(fixture,run,run.seeds[0]),{name:"AssertionError"});
    seal(fixture,g.sha256);
    seal(fixture,g.sha256);
    assert.throws(()=>seal(fixture,"incorrect"),/Empreinte/);
  }
});
test("bootstrap et test exact donnent les valeurs connues",()=>{
  const tied=stats([[{wins:1,differential:0}],[{wins:1,differential:2}]],1);
  assert.deepEqual(tied.CI95.winRate,[0.5,0.5]);
  assert.equal(tied.exactTwoSidedP,1);
  assert.equal(tied.differential,0.5);
  const win=stats([Array.from({length:5},()=>({wins:2,differential:10}))],2);
  assert.equal(win.exactTwoSidedP,0.0625);
  assert.deepEqual(win.CI95.winRate,[1,1]);
});

test("reprise : récupération d’un groupe terminé, conservation de l’incomplet",()=>{
  const run=protocol.smoke[0];
  const raw=process.env.KFFR_PHASE7_SMOKE_DIR
    ? join(process.env.KFFR_PHASE7_SMOKE_DIR,run.id,"groupe-01.json")
    : new URL(`./Resultats/qualification-204d756/smoke/${run.id}/groupe-01.json`,import.meta.url);
  const dir=mkdtempSync(join(tmpdir(),"kffr-phase7-resume-"));
  const broken=join(dir,"groupe-01.part-0");
  writeFileSync(broken,"{",{flag:"wx"});
  assert.equal(recoverCheckpoint(dir,"groupe-01",run,run.seeds[0]),null);
  writeFileSync(join(dir,"groupe-01.part-1"),readFileSync(raw),{flag:"wx"});
  const result=recoverCheckpoint(dir,"groupe-01",run,run.seeds[0]);
  assert.equal(result.group.games,2);
  assert.ok(existsSync(broken));
  assert.equal(readFileSync(result.file+".sha256","utf8").trim(),result.sha256);
  assert.throws(()=>recoverCheckpoint(dir,"groupe-01",run,run.seeds[0]),/écrasé/);
});