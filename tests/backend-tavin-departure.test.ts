import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {CHOICE_TRUST,playstyleLedger} from '../server/playstyle.js';
import {chimeEpilogues} from '../server/chime-endings.js';
import type {ChimeState} from '../server/chime.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-494: on either lead and either plan at Tavin’s Survey Camp, the party can tell who goes up, who keeps the map and how Mira finds her brother again; Mira’s Chime letter names the commitment that was actually made (STORY_BIBLE §4.1, §6, §11). */
type Campaign='classic'|'seventh-chime';type Lead='mira'|'oren';
const high=(sides:number)=>sides;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,lead:Lead,plan:0|1,rulesVersion:'echo-v1'|'curated-srd-5.2.1-v1'='echo-v1'){
 let s=createSave({name:'Map keeper',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion,...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,high)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 const pick=(room:string)=>room==='roots-4'?plan:CHOICE_TRUST[room]?.[0]===lead?0:CHOICE_TRUST[room]?.[1]===lead?1:1;
 const to=(room:string)=>{
  while(s.sceneId!==room){
   pass();advance();
   if(!s.flags[s.sceneId+':resolved']){const p=pick(s.sceneId);take(ids().includes(`exp_choice:${p}`)?`exp_choice:${p}`:'exp_choice:1');}
   take('exp_next');
  }
  pass();advance();
 };
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 return {s:()=>s,take,to,kill:(id:'mira')=>{s.party.find(a=>a.id===id)!.hp=0;s.tactical!.actors[id]!.hp=0;s.tactical!.actors[id]!.dead=true;}};
}
const pages=(s:Save)=>storyPages(publicSave(s),{}).map(p=>p.text);
const LEADS={mira:'Mira reaches him first',oren:'Oren, who has stood beside your harder decisions, goes in first'} as const;
const DEPARTURE=['Mira and Tavin share an awkward, ordinary meal.','The lift rises with every captive accounted for.'] as const;
const RECORDED_ROOTLIFT='The last captives gather at the rootlift. Tavin presses his map into Mira’s hands. From deeper stone comes a choir with one voice missing.';
const toMira=/into Mira’s hands/g;

const CASES=[
 ['classic','mira',0,0],['classic','mira',1,1],['classic','oren',0,1],['classic','oren',1,0],
 ['seventh-chime','mira',0,1],['seventh-chime','mira',1,0],['seventh-chime','oren',0,0],['seventh-chime','oren',1,1],
] as const;
for(const [campaign,lead,plan,departure] of CASES)
test(`${campaign}, ${lead} leads, plan ${plan}, departure ${departure}: Tavin goes up once, the map reaches Mira once, and the reunion has a place`,async()=>{
 const run=reach(campaign,lead,plan);
 run.to('roots-4');
 assert.ok(publicSave(run.s()).scene.description.includes(LEADS[lead]),`${lead} leads at the survey camp`);
 run.take(`exp_choice:${plan}`);
 const camp=pages(run.s()).join(' ');
 if(plan===1){
  assert.match(camp,/Tavin rides up with the first group|He rides up with the first group/,'the evacuation says Tavin goes up');
  assert.match(camp,/into Mira’s hands/,'the map ends with Mira');
  assert.match(camp,/bring the cage back down/,'he says how he will come back');
 }else assert.doesNotMatch(camp,/rides up/,'on the channel plan Tavin stays to work');

 run.to('roots-8');
 const rootlift=publicSave(run.s()).scene.description;
 if(plan===0){
  assert.ok(rootlift.startsWith(RECORDED_ROOTLIFT));
  assert.ok(await voiced(RECORDED_ROOTLIFT),'the rootlift keeps its recorded narration');
 }else{
  assert.doesNotMatch(rootlift,/presses his map/,'no second handover of a map Mira already holds');
  assert.match(rootlift,/cage comes back down with Tavin/,'his return is explained before the meal or the farewell');
  assert.match(rootlift,/already in Mira’s coat/);
  assert.match(rootlift,/choir with one voice missing/);
 }

 run.take(`exp_choice:${departure}`);
 assert.ok(run.s().flags[`roots-8:choice:${departure}`]);
 const all=pages(run.s()),i=all.findIndex(p=>p.includes(DEPARTURE[departure]));
 assert.ok(i>=0&&await voiced(all[i]!),'the departure keeps its recorded narration');
 const after=all.slice(i+1),letters=after.findIndex(p=>/letters|envelope/.test(p)),up=after.findIndex(p=>/Tavin rides up/.test(p));
 assert.ok(letters>=0,'the Rootlift letters page is still there');
 assert.ok(up>letters,'Tavin goes up after the letters are answered');
 if(departure===0)assert.match(after[up]!,/When the plates are cleared, Tavin rides up with the last captives/);
 else assert.match(after[up]!,/^Tavin rides up with the last captives, one hand raised/);
 assert.match(after[up]!,/waiting at the top when she comes back up/,'the reunion has a place');
 for(const p of after.slice(up))assert.ok(!(await voiced(p)),`no recording claims "${p}"`);

 const told=run.s().logs.map(l=>l.text).join(' ');
 assert.equal(told.match(toMira)?.length,1,'the map is put into Mira’s hands exactly once');
 assert.equal(told.match(/Tavin rides up|He rides up/g)?.length,plan===1?2:1,'every departure upward is told');
});

const miraLetter=(s:Save)=>chimeEpilogues(s,s.chime!,playstyleLedger(s)).find(e=>e.who==='Mira')!.text;
test('Chime: when Mira promised to open the channel with Tavin, her letter keeps that promise',()=>{
 const run=reach('seventh-chime','mira',0);run.to('roots-4');run.take('exp_choice:0');
 assert.match(miraLetter(run.s()),/Mira and Tavin keep their promise/);
});
test('Chime: when Oren drew up the release schedule with Tavin, Mira’s letter does not call it her promise',()=>{
 const run=reach('seventh-chime','oren',0);run.to('roots-4');run.take('exp_choice:0');
 const letter=miraLetter(run.s());
 assert.doesNotMatch(letter,/promise/);
 assert.equal(letter,'Tavin keeps the schedule he and Oren drew up. A little launch takes families across the old prison channel on time, free of charge.');
});
test('Chime: Mira’s own correspondence still replaces the channel letter when she guided two crossings',()=>{
 const run=reach('seventh-chime','oren',0);run.to('roots-4');run.take('exp_choice:0');
 const s=run.s();s.chime!.visits=[{guide:'mira'},{guide:'mira'}] as unknown as ChimeState['visits'];
 assert.match(miraLetter(s),/cipher Mira taught you/);
});

/** Captain follow-up on NAU-494: in Curated a companion can die and stay dead. A dead Mira is never handed the map or promised a reunion; the party keeps the map and Tavin waits for the party. */
const DEAD=[['classic','mira',1,0],['seventh-chime','oren',1,1],['classic','oren',0,1],['seventh-chime','mira',0,0]] as const;
for(const [campaign,lead,plan,departure] of DEAD)
test(`Curated ${campaign}, ${lead} leads, plan ${plan}, departure ${departure}, Mira died before the camp: the party keeps the map and Tavin waits for the party`,async()=>{
 const run=reach(campaign,lead,plan,'curated-srd-5.2.1-v1');
 run.to('roots-4');
 assert.ok(publicSave(run.s()).scene.description.includes(LEADS[lead]));
 run.kill('mira');
 const before=run.s().logs.length;
 run.take(`exp_choice:${plan}`);
 const camp=pages(run.s()).join(' ');
 if(plan===1){
  assert.match(camp,lead==='mira'?/You keep the map\. Tavin rides up with the first group/:/At the lift Tavin leaves his map with you\. He rides up with the first group/);
  assert.match(camp,/bring the cage back down/);
 }
 run.to('roots-8');
 const rootlift=publicSave(run.s()).scene.description;
 assert.match(rootlift,plan===1?/His map is still with you\./:/Tavin presses his map into your hands\./,'the party holds the map');
 run.take(`exp_choice:${departure}`);
 const up=pages(run.s()).find(p=>/Tavin rides up/.test(p))!;
 assert.match(up,/The lift is marked on the map you carry, and he will be waiting at the top when you come back up\./);
 for(const p of pages(run.s()).slice(-1))assert.ok(!(await voiced(p)));
 const told=run.s().logs.slice(before).map(l=>l.text).join(' ')+' '+rootlift;
 assert.doesNotMatch(told,/Mira’s hands|Mira’s coat|when she comes back up/,'nothing new is handed to Mira or promised to her');
});
