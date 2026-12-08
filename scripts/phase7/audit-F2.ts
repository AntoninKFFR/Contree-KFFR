import {readFileSync,readdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {strict as assert} from "node:assert";
import {createInitialGame,makeBid,startNextRound} from "@/engine/game";
import {createSeededRandom} from "@/engine/random";
import {chooseStrategicBid} from "@/bots/strategy/strategicBidding";
import type { Bid, PlayerId, RoundResult, TeamId } from "@/engine/types";

type Played = Extract<RoundResult,{kind:"played"}>;
type BidRound = { bids: Bid[] };
type Game = { seed: number; candidateTeam: TeamId; rounds: BidRound[] };
type Divergence = {
  seed: number; round: number; turn: number; actor: PlayerId; team: TeamId; scoreSwing: number;
  publicPrefix: Bid[]; actual: Played; inverted: Played;
};
const [audit,raw,phase5,out]=process.argv.slice(2);
const cases=JSON.parse(readFileSync(audit,"utf8")) as Divergence[];
assert.equal(cases.length,315);
const games=new Map<string,Game>();
for(const f of readdirSync(raw)){
 const data=JSON.parse(readFileSync(join(raw,f),"utf8")) as {variants:Record<string,{gamesDetail:Game[]}>};
 for(const g of data.variants["classic-reference"].gamesDetail)games.set(`${g.seed}:${g.candidateTeam}`,g);
}
const rows=cases.map(x=>{
 const random=createSeededRandom(x.seed);
 let state=createInitialGame(random);
 for(let i=1;i<x.round;i++)state=startNextRound({...state,phase:"finished"},random);
 for(const bid of x.publicPrefix)state=makeBid(state,bid.playerId,bid);
 const f=chooseStrategicBid(state);
 assert.equal(f.reason,"avoid-repeating-probe");
 assert.equal(f.base.currentContract?.value,100);
 assert.equal(f.base.finalAction.action==="bid"&&f.base.finalAction.value,110);
 const tr=f.base.suitTrace!;
 const ev=tr.evaluations.find(e=>e.trump===tr.trump)!;
 const team=x.actor%2;
 const game=games.get(`${x.seed}:${x.team}`);
 assert.ok(game?.rounds[x.round-1]);
 const auction=game.rounds[x.round-1].bids;
 const rival=x.publicPrefix.filter(b=>b.action==="bid"&&b.playerId%2!==team).at(-1);
 const rivalPrior=rival?.action==="bid"?rival.value:null;
 const rivalResumes=auction.slice(x.turn).some(b=>b.action==="bid"&&b.playerId%2!==team);
 const fit={grade:tr.partnerFit,trumps:ev.trumpQuantity,outsideAces:ev.outsideAces,protectedTens:ev.protectedOutsideTens,
  intrinsic:tr.intrinsicCeiling,dependency:tr.dependency};
 const refMadeOwn=x.inverted.contract.teamId===team&&x.inverted.contractSucceeded;
 const candidateMadeOwn=x.actual.contract.teamId===team&&x.actual.contractSucceeded;
 return {seed:x.seed,round:x.round,turn:x.turn,actor:x.actor,team:x.team,fit,rivalPrior,rivalResumes,scoreSwing:x.scoreSwing,
   ownContractGivenUp:x.inverted.contract.teamId===team&&x.actual.contract.teamId!==team,
   wonContractGivenUp:refMadeOwn&&x.actual.contract.teamId!==team,
   ownFallAvoided:x.inverted.contract.teamId===team&&!x.inverted.contractSucceeded
    &&(x.actual.contract.teamId!==team||candidateMadeOwn),
   refContract:x.inverted.contract,refPoints:x.inverted.takerPoints,refSucceeded:x.inverted.contractSucceeded,
   candidateContract:x.actual.contract,candidatePoints:x.actual.takerPoints,candidateSucceeded:x.actual.contractSucceeded};
});
type AuditRow = (typeof rows)[number];
function summarize(group: AuditRow[]){
 const count=(filter: (row: AuditRow) => boolean)=>group.filter(filter).length;
 return {cases:group.length,rivalResumes:count(x=>x.rivalResumes),giveups:count(x=>x.ownContractGivenUp),
  madeGiveups:count(x=>x.wonContractGivenUp),fallsAvoided:count(x=>x.ownFallAvoided),
  positive:count(x=>x.scoreSwing>0),neutral:count(x=>x.scoreSwing===0),negative:count(x=>x.scoreSwing<0),
  swing:group.reduce((n,x)=>n+x.scoreSwing,0)};
}
const strata=Object.fromEntries(([
 ["all",rows],["priorRival",rows.filter(x=>x.rivalPrior!==null)],["noPriorRival",rows.filter(x=>x.rivalPrior===null)],
 ["atLeastFourTrumps",rows.filter(x=>x.fit.trumps>=4)],["withOutsideAceOrProtectedTen",rows.filter(x=>x.fit.outsideAces>0||x.fit.protectedTens>0)],
 ["noOutsideAceOrProtectedTen",rows.filter(x=>x.fit.outsideAces===0&&x.fit.protectedTens===0)],
] satisfies [string,AuditRow[]][]).map(([key,value])=>[key,summarize(value)]));
const old=JSON.parse(readFileSync(phase5,"utf8")) as {targeted?: {label:string}[]};
const doubles=old.targeted?.filter(x=>["master-run","possible-belote","no-opening-lead","existing-overbid","existing-redouble"].includes(x.label))??[];
writeFileSync(out,JSON.stringify({strata,rows,documentedDoubles:doubles},null,2));
console.log(JSON.stringify({strata,phase5Rows:doubles.length,exampleGiveup:rows.find(x=>x.wonContractGivenUp),
 exampleFall:rows.find(x=>x.ownFallAvoided&&x.scoreSwing>300)}));
