import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';

/** NAU-486: a party that never examines evidence or hears its companions must still learn what the tuning stones are, why it gathers them and what the founders built, before the story relies on it. */
type Run={campaign:'classic'|'seventh-chime';rules:'echo-v1'|typeof CURATED_RULES_VERSION};
const RUNS:Run[]=[{campaign:'classic',rules:'echo-v1'},{campaign:'classic',rules:CURATED_RULES_VERSION},{campaign:'seventh-chime',rules:'echo-v1'}];
/** Everything the party has been shown, as the story log keeps it. */
const read=(s:Save)=>s.logs.map(l=>l.text).join('\n');
function walkWithoutClues(run:Run){
 let s=createSave({name:'Quiet reader',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:run.rules,...(run.campaign==='seventh-chime'?{campaign:run.campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,n=>n)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const seen:Record<string,string>={};
 pass();
 const start=run.rules===CURATED_RULES_VERSION?['enter','counterweight:read','counterweight:pawl','counterweight:weight','counterweight:pin','quick']:['enter','ledge'];
 for(const id of [...start,'offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
 for(const room of EXPEDITION){
  assert.equal(s.sceneId,room.id);pass();
  for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}
  seen[room.id]=read(s);
  take('exp_choice:0');if(!s.flags[room.id+':resolved'])take('exp_choice:1');
  if(room.id!=='depth-8'||!run.campaign.startsWith('seventh'))take('exp_next');
 }
 for(const room of EXPEDITION){assert.ok(!s.flags[room.id+':evidence']&&!s.flags[room.id+':talk'],room.id+' was read or heard');}
 return seen;
}
const SIX=/\bsix\b[^.]*\btuning stones\b/i,SEAL=/\bseal\b/i,KEEPER=/\bkeeper\b/i;
for(const run of RUNS)test(`NAU-486: a ${run.campaign} ${run.rules} party that skips every clue still learns the circuit before it is needed`,()=>{
 const seen=walkWithoutClues(run);
 // Before Archivist Sel offers the second stone: six stones, the seal among them, and the keeper they stand in for.
 const beforeSel=seen['archive-7']!.split('\n').filter(l=>SIX.test(l));
 assert.ok(beforeSel.some(l=>SEAL.test(l)&&KEEPER.test(l)),'six stones, the seal and the keeper they replace are named before Sel');
 // The Choir of Stone shows how six stones take a keeper's place before the party demonstrates or challenges.
 const choir=seen['choir-4']!.split('\n').at(-1)!;
 assert.match(choir,/\bsix sockets?\b/i);assert.match(choir,/\bkeeper\b[^.]*\bstones\b|\bstones\b[^.]*\bkeeper\b/i);
 // The founders' refuge was meant to last a war, and it is said before the final choice.
 const founders=seen['depth-1']!.split('\n').at(-1)!;
 assert.match(founders,/\bwar\b/i);
 assert.match(seen['depth-7']!.split('\n').at(-1)!,/\bwar\b/i,'the Heart Below names the war the refuge was built for');
 // Neris is told what the party learned; nothing assumes the Chime lesson.
 assert.match(seen['depth-4']!.split('\n').at(-1)!,/\banother takes her place\b/i);
 assert.doesNotMatch(seen['depth-7']!,/one inch short/);
 // Deeper history stays with a successful reading.
 assert.doesNotMatch(seen['depth-7']!,/later invention/);
 assert.doesNotMatch(seen['depth-7']!,/hidden this sequence/);
});
test('NAU-486: the force Choir of Stone also explains the six sockets before its choice',()=>{
 const fork=runProfile('aggressive','echo-v1').forks.find(f=>f.room==='choir-4')!;
 assert.equal(fork.variant,'force');
 assert.match(fork.description,/\bweapons raised\b/);
 assert.match(fork.description,/\bsix sockets?\b/i);assert.match(fork.description,/\bkeeper\b[^.]*\bstones\b|\bstones\b[^.]*\bkeeper\b/i);
});
test('NAU-486: a successful reading still reveals the deeper history and grants advantage',()=>{
 let s=createSave({name:'Close reader',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1'});
 const take=(id:string)=>{s=JSON.parse(JSON.stringify(applyAction(s,id,n=>n)));};
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
 while(s.sceneId!=='depth-1'){take('exp_choice:0');if(!s.flags[s.sceneId+':resolved'])take('exp_choice:1');take('exp_next');}
 assert.doesNotMatch(read(s),/later invention/);
 take('exp_evidence');
 assert.match(read(s),/Permanent keeper duty was a later invention\./);
 assert.equal(publicSave(s).actions.find(a=>a.id==='exp_choice:0')?.check?.advantage,'Evidence');
});
