import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';
import {guardsArrival,waitsForPage} from '../client/action-focus.js';
import {pageBudget} from '../client/reading-settings.js';

// NAU-520: on arrival at the Abandoned Watch, before any evidence is inspected, the party learns why the packed goblins still wait.
type Campaign='classic'|'seventh-chime';type Scrit='ally'|'wary';
const certain=(sides:number)=>sides;
const ids=(s:Save)=>legalActions(s).map(a=>a.id);
const label=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.label;
const take=(s:Save,id:string)=>{assert.ok(ids(s).includes(id),`${s.sceneId} cannot take ${id}`);return JSON.parse(JSON.stringify(applyAction(s,id,certain))) as Save;};
const pages=(s:Save)=>storyPages(publicSave(s),{readAloud:true,budget:pageBudget('larger')});
const read=(s:Save)=>pages(s).map(p=>p.text).join(' ');
/** Chapter I fed Scrit under Echo rules (an ally at the watch), or talked past him under Curated rules without feeding him (a stranger, so the watch is wary). */
const ALLY=['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
const WARY=['tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
function arrive(campaign:Campaign,scrit:Scrit){
 let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',rulesVersion:scrit==='ally'?'echo-v1':CURATED_RULES_VERSION,...(campaign==='seventh-chime'?{campaign}:{})});
 if(ids(s).includes('chime:pass'))s=take(s,'chime:pass');
 for(const id of scrit==='ally'?ALLY:WARY)if(scrit==='ally'||ids(s).includes(id))s=take(s,id);
 for(const room of EXPEDITION.slice(EXPEDITION.findIndex(r=>r.id===s.sceneId))){
  if(ids(s).includes('chime:pass'))s=take(s,'chime:pass');
  assert.equal(s.sceneId,room.id);
  if(!s.flags[`${room.id}:resolved`])s=take(s,'exp_choice:0');
  const departure=publicSave(s);
  s=take(s,'exp_next');
  if(s.sceneId==='depth-2')return {s,before:departure};
 }
 throw new Error('never reached the Abandoned Watch');
}
const VARIANT={
 ally:{opens:/Scrit’s mark/,why:/runner.*news.*guard the seal.*order to go home never came/i,choices:['Offer the guards safe passage upward','Ask them to help hold the escape route'],passage:/Scrit’s directions/,watch:/agree to one final watch/},
 wary:{opens:/shield wall/,why:/shield.*guard the seal.*order to go home never came/i,choices:['Lower your weapons and offer safe passage upward','Order them to hold the escape route'],passage:/still glancing back/,watch:/no other choice/},
} as const;

for(const campaign of ['classic','seventh-chime'] as const)for(const scrit of ['ally','wary'] as const){
 test(`${campaign}, ${scrit} watch: hear why the guards wait before skipping or missing the evidence`,async()=>{
  const {s,before}=arrive(campaign,scrit),v=VARIANT[scrit],text=read(s),after=publicSave(s);
  assert.match(text,v.opens,'the room page for this watch still opens the scene');
  assert.match(pages(s).at(-1)!.text,v.why);
  const held=guardsArrival(before,after);
  for(const id of ['exp_evidence','exp_choice:0','exp_choice:1']){
   assert.ok(after.actions.some(a=>a.id===id));
   assert.ok(waitsForPage({id},{reply:false,arrival:held}),`${id} waits for the explanation`);
  }
  assert.doesNotMatch(text,/Vark (is|was|lives|waits|answers|died|fell)\b|Vark’s (death|grave|cell)|in Briarwatch/,'the page never says where Vark is');
  assert.equal(label(s,'exp_choice:0'),v.choices[0]);
  assert.equal(label(s,'exp_choice:1'),v.choices[1]);
  assert.match(read(take(s,'exp_choice:0')),v.passage);
  const missed=applyAction(s,'exp_evidence',()=>1);
  assert.ok(publicSave(missed).logs.some(l=>l.check?.success===false&&l.revision===missed.revision));
  assert.match(read(take(missed,'exp_choice:1')),v.watch);
  assert.equal((await passageTakes({text:after.scene.description})).length,3);
 });
}
