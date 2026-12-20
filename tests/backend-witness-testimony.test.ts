import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

// NAU-491: what the Witness Vault leaves (copied voices kept, or only names once the masks are released) reaches the Ferry of Names, the Ember Theatre and the Council of Three.
type Campaign='classic'|'seventh-chime';type Scrit='ally'|'wary';type Masks='release'|'keep';
const certain=(sides:number)=>sides;
const ids=(s:Save)=>legalActions(s).map(a=>a.id);
const label=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.label;
const take=(s:Save,id:string)=>{assert.ok(ids(s).includes(id),`${s.sceneId} cannot take ${id}`);return JSON.parse(JSON.stringify(applyAction(s,id,certain))) as Save;};
/** What the story box shows for the latest step, page by page. */
const pages=(s:Save)=>storyPages(publicSave(s));
const read=(s:Save)=>pages(s).map(p=>p.text).join(' ');
/** Chapter I fed Scrit under Echo rules (an ally at the theatre), or talked past him under Curated rules without feeding him (a stranger, so the troupe is wary). */
const ALLY=['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
const WARY=['tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
function start(campaign:Campaign,scrit:Scrit){
 let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',rulesVersion:scrit==='ally'?'echo-v1':CURATED_RULES_VERSION,...(campaign==='seventh-chime'?{campaign}:{})});
 if(ids(s).includes('chime:pass'))s=take(s,'chime:pass');
 for(const id of scrit==='ally'?ALLY:WARY)if(scrit==='ally'||ids(s).includes(id))s=take(s,id);
 assert.equal(s.flags.fed,scrit==='ally'?true:undefined);
 return s;
}
/** Walk forward room by room, taking each room's listed option (the first otherwise), and stop on arrival at `until`. */
function walk(s:Save,until:string,choices:Record<string,0|1>={}){
 for(const room of EXPEDITION.slice(EXPEDITION.findIndex(r=>r.id===s.sceneId))){
  if(ids(s).includes('chime:pass'))s=take(s,'chime:pass');
  assert.equal(s.sceneId,room.id);
  if(room.id===until)return s;
  if(!s.flags[`${room.id}:resolved`])s=take(s,`exp_choice:${choices[room.id]??0}`);
  s=take(s,'exp_next');
 }
 throw new Error(`never reached ${until}`);
}
const vault=(masks:Masks)=>({'archive-5':masks==='release'?0:1} as const);

for(const campaign of ['classic','seventh-chime'] as const){
 test(`${campaign}: the ferry offers what the Witness Vault actually left`,()=>{
  const released=walk(start(campaign,'ally'),'archive-8',vault('release')),kept=walk(start(campaign,'ally'),'archive-8',vault('keep'));
  assert.equal(label(released,'exp_choice:0'),'Send the recovered names to Briarwatch');
  assert.equal(label(released,'exp_choice:1'),'Carry the recovered names to the market council');
  assert.equal(label(kept,'exp_choice:0'),'Send the names and the sealed testimony to Briarwatch');
  assert.equal(label(kept,'exp_choice:1'),'Carry the sealed testimony to the market council');
 });

 for(const [masks,option,expect,never] of [
  ['release',0,/Only the names go up.*stays with you, the living people who heard it/,/testimony rides|copied voices|from living people/],
  ['keep',0,/sealed testimony rides up with the names.*copies/,/Only the names|last words/],
  ['release',1,/masks are silent.*names.*living witnesses/,/sealed testimony|copied voices/],
  ['keep',1,/sealed testimony.*copies.*Oren’s promise/,/masks are silent|last words/],
 ] as const)test(`${campaign}: after the masks are ${masks==='release'?'released':'kept'}, ${option===0?'sending the names home':'carrying them to the market'} says what travels`,()=>{
  let s=walk(start(campaign,'ally'),'archive-8',vault(masks));
  s=take(s,`exp_choice:${option}`);
  assert.match(read(s),expect);
  assert.doesNotMatch(read(s),never);
 });

 for(const scrit of ['ally','wary'] as const)for(const [masks,option,expect] of [
  ['keep',1,/sealed testimony.*copied/],
  ['release',1,/names you carry/],
  ['release',0,/went home to Briarwatch.*from you.*living witnesses/],
  ['keep',0,/went home to Briarwatch.*from you.*living witnesses/],
 ] as const)test(`${campaign}, ${scrit} troupe: the theatre says what the true testimony can be when the masks were ${masks==='release'?'released':'kept'} and the names went ${option===0?'home':'to the market'}`,()=>{
  const s=walk(start(campaign,scrit),'market-5',{...vault(masks),'archive-8':option});
  const text=read(s);
  assert.match(text,scrit==='ally'?/Scrit’s cousin/:/audience hisses/,'the room page for this troupe still opens the scene');
  assert.match(text,expect);
 });

 for(const [masks,option,expect] of [
  ['keep',0,/sealed testimony.*inquiry.*public record/],
  ['keep',1,/council signs for the sealed testimony.*Briarwatch.*each family/],
  ['release',0,/names you carried.*inquiry.*public record/],
  ['release',1,/council signs for the names you carried.*Briarwatch.*each family/],
 ] as const)test(`${campaign}: a carried packet of ${masks==='release'?'names':'sealed testimony'} has a destination under ${option===0?'public accounting':'restitution'}`,()=>{
  let s=walk(start(campaign,'ally'),'market-7',{...vault(masks),'archive-8':1});
  s=take(s,`exp_choice:${option}`);
  assert.match(read(s),expect);
 });

 test(`${campaign}: names sent home leave no packet at the council, and Ilyra's records stay her own aid`,()=>{
  let s=walk(start(campaign,'ally'),'market-7',{'archive-3':0,'archive-8':0});
  assert.ok(ids(s).includes('exp_ally:librarian-record'),'Ilyra’s messenger still offers her records');
  s=take(take(s,'exp_ally:librarian-record'),'exp_choice:0');
  assert.match(read(s),/surrender their ledgers/);
  assert.doesNotMatch(read(s),/signs for|public record|names you carried|sealed testimony/);
 });
}

test('the new pages are silent, and the recorded pages around them keep their narration',async()=>{
 const voiced=async(text:string)=>(await passageTakes({text})).length;
 let s=walk(start('classic','ally'),'archive-8',vault('keep'));
 assert.equal(await voiced(pages(s).find(p=>p.text.startsWith('The ferryman waits'))!.text),2);
 s=take(s,'exp_choice:1');
 assert.equal(await voiced(pages(s).find(p=>p.text.startsWith('You keep the testimony together'))!.text),1);
 assert.equal(await voiced(pages(s).find(p=>/sealed testimony/.test(p.text))!.text),0);
 s=walk(s,'market-5');
 assert.equal(await voiced(publicSave(s).scene.description),4);
 assert.equal(await voiced(pages(s).find(p=>/sealed testimony/.test(p.text))!.text),0);
});
