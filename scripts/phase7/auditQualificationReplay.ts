import { strict as assert } from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { cardId, sameCard } from "@/engine/cards";
import { createInitialGame, makeBid, playCard, playableCardsForCurrentPlayer, startNextRound } from "@/engine/game";
import { resolveContractMode } from "@/engine/contractMode";
import { createSeededRandom } from "@/engine/random";
import { cloneRulesetSnapshot, CONTREE_KFFR_RULESET } from "@/engine/rulesets/presets";
import type { Bid, RoundResult, TeamId } from "@/engine/types";
import { chooseStrategyBid, chooseStrategyCard, ADVANCED_RULES_TACTICAL, ADVANCED_RULES_V4_STRATEGY } from "@/simulation/botRegistry";
import { normalizeStrategyBid } from "@/simulation/tournament";

type Game = {seed:number;candidateTeam:TeamId;rounds:{bids:Bid[];result:RoundResult}[]};
function shape(bid: Bid | ReturnType<typeof chooseStrategyBid>) {
  if(bid.action==="bid"||bid.action==="capot"||bid.action==="generale"){
    return [bid.action,bid.action==="bid"?bid.value:null,resolveContractMode(bid)];
  }
  return [bid.action];
}
const [root] = process.argv.slice(2);
assert.ok(root,"Dossier de qualification requis.");
let games=0, bids=0, rounds=0, cards=0;
const replayed=[];
const specialBids = { coinche: 0, surcoinche: 0, capot: 0, generale: 0 };
for(const [folder,variant] of [["7A-classique","classic-reference"],["7B-annonces","announcements"]] as const){
  const dir=join(root,"bruts",folder);
  const preset=cloneRulesetSnapshot(CONTREE_KFFR_RULESET);
  const ruleset=variant==="announcements" ? {...preset,
    announcements:{enabled:true,tierce:true,fifty:true,hundred:true,squares:true},
    contractSuccess:{...preset.contractSuccess,announcementsCount:true},
  } : preset;
  for(const file of readdirSync(dir).filter(name=>/^groupe-\d\d\.json$/.test(name)).sort()){
    const raw=JSON.parse(readFileSync(join(dir,file),"utf8")) as {variants:Record<string,{seedBase:number;gamesDetail:Game[]}>};
    const group=raw.variants[variant];
    for(const game of group.gamesDetail){
      games++;
      const random=createSeededRandom(game.seed);
      let state=createInitialGame(random,{ruleset});
      for(const [index, round] of game.rounds.entries()){
        rounds++;
        if(index)state=startNextRound({...state,phase:"finished"},random);
        for(const archived of round.bids){
          bids++;
          if (archived.action !== "pass" && archived.action !== "bid") specialBids[archived.action]++;
          assert.equal(state.currentPlayerId,archived.playerId);
          const a=normalizeStrategyBid(state,chooseStrategyBid(state,ADVANCED_RULES_V4_STRATEGY));
          assert.deepEqual(shape(a),shape(archived));
          state=makeBid(state,archived.playerId,archived);
        }
        assert.notEqual(state.phase,"bidding");
        if(round.result.kind!=="played")continue;
        assert.deepEqual(state.contract,round.result.contract);
        if(index!==0||game.seed!==group.seedBase||file!=="groupe-01.json")continue;
        let played=0;
        const moves=[];
        while(state.phase==="playing"){
          const strategy=state.currentPlayerId%2===game.candidateTeam?ADVANCED_RULES_TACTICAL:ADVANCED_RULES_V4_STRATEGY;
          const card=chooseStrategyCard(state,strategy);
          assert.ok(playableCardsForCurrentPlayer(state).some(legal=>sameCard(card,legal)));
          played++;
          moves.push({id:state.currentPlayerId,card:cardId(card)});
          state=playCard(state,state.currentPlayerId,card);
        }
        cards+=played;
        assert.deepEqual(state.result,round.result);
        replayed.push({variant,seed:game.seed,candidateTeam:game.candidateTeam,cards:played,moves});
      }
    }
  }
}
assert.equal(games,1400);
assert.equal(replayed.length,4);
assert.deepEqual(specialBids, { coinche: 0, surcoinche: 0, capot: 0, generale: 0 });
console.log(JSON.stringify({games,bids,rounds,cards,specialBids,replayed},null,2));
