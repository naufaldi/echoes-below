import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CHAPTER_PAGES,chapterPrologue} from '../shared/chapter-pages.js';
import {storyPages,type StoryPage} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-487: every way through the stone rooms shows the party taking that stone (STORY_BIBLE §3.2 rule 2), the room's recorded outcome still plays, and the count at the last door only claims the pack when the save holds the seal. NAU-470 settled where an entrusted seal stays: at the relay, so four answer from the pack and the fifth from Briarwatch (NAU-525). */
const STONES:Record<string,string>={'archive-7':'second','market-7':'third','roots-5':'fourth','choir-4':'fifth'};
type Campaign='classic'|'seventh-chime';type Seal='secure'|'entrust';
const certain=(sides:number)=>sides;
const voiced=async(p:StoryPage)=>(await passageTakes({text:p.text,role:p.name??''})).length>0;
const names=(text:string,ordinal:string)=>new RegExp(`\\b${ordinal} stone\\b`,'i').test(text);
/** The party holds that stone now, said in the same sentence: ours, handed to us, I have it, it comes with us, into your keeping, to your party, you lift it. */
const held=(text:string,ordinal:string)=>text.split(/(?<=[.!?])\s+/).some(s=>names(s,ordinal)&&/\b(is ours|handed us|I have|comes with us|into your keeping|to your party|you lift)\b/i.test(s));
interface Seen {pages:Record<string,StoryPage[]>;entry:Record<string,StoryPage[]>;clue:string;recaps:string[];s:Save}
function walk(campaign:Campaign,choice:0|1,seal:Seal):Seen{
 let s=createSave({name:'Stone bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const pages:Seen['pages']={},entry:Seen['entry']={};let clue='';
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate',seal,'continue_campaign'])take(id);
 for(const room of EXPEDITION){
  assert.equal(s.sceneId,room.id);pass();
  for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}
  entry[room.id]=storyPages(publicSave(s));
  if(room.id==='choir-7'){take('exp_evidence');clue=storyPages(publicSave(s)).map(p=>p.text).join(' ');}
  take(ids().includes(`exp_choice:${choice}`)?`exp_choice:${choice}`:`exp_choice:${1-choice}`);
  if(!s.flags[room.id+':resolved'])take(`exp_choice:${1-choice}`);
  assert.ok(s.flags[`${room.id}:choice:${choice}`],`${room.id} resolved with option ${choice}`);
  pages[room.id]=storyPages(publicSave(s));
  if(room.id!=='depth-8'||campaign==='classic')take('exp_next');
 }
 return {pages,entry,clue,recaps:(publicSave(s).chapterRecaps??[]).flatMap(r=>r.changes),s};
}
const RUNS=[['classic',0,'entrust'],['classic',1,'secure'],['seventh-chime',0,'secure'],['seventh-chime',1,'entrust']] as const;
const runs=RUNS.map(([campaign,choice,seal])=>({campaign,choice,seal,seen:walk(campaign,choice,seal)}));

for(const {campaign,choice,seal,seen} of runs)test(`NAU-487: ${campaign}, option ${choice}, seal ${seal}: a companion takes each stone on a page of its own, after the room's recorded outcome`,async()=>{
 for(const [room,ordinal] of Object.entries(STONES)){
  const pages=seen.pages[room]!,handoff=pages.find(p=>names(p.text,ordinal));
  assert.ok(handoff,`${room} option ${choice} names the ${ordinal} stone: ${pages.map(p=>p.text).join(' | ')}`);
  assert.ok(held(handoff.text,ordinal),`${room} option ${choice}: the party takes the ${ordinal} stone: ${handoff.text}`);
  assert.equal(handoff.name,'Mira','Mira is standing, so she says it');
  assert.ok(!await voiced(handoff),'no recording is borrowed for the new line');
  const outcome=pages.slice(0,pages.indexOf(handoff)).filter(p=>p.text);
  // NAU-496: a narrator page saying what the action uncovered may sit between the recorded outcome and the handoff.
  const recorded=[];for(const p of outcome)recorded.push(await voiced(p));
  const last=recorded.lastIndexOf(true);
  assert.ok(last>=outcome.length-2&&outcome.slice(last+1).every(p=>!p.name),`${room} option ${choice} keeps its recorded outcome: ${outcome.map(p=>p.text).join(' | ')}`);
  assert.ok(seen.recaps.some(line=>held(line,ordinal)),`the chapter recap says the party took the ${ordinal} stone`);
 }
 // The Last Conductor: the fifth stone has already left its circle when the party reads the cage.
 assert.match(seen.clue,/\bfifth stone has already left its circle\b/);
 assert.doesNotMatch(seen.clue,/\bRemoving the tuning stone will free him\b/);
 // The last door counts the pack only when the save holds the seal.
 const door=seen.entry['choir-8']!.map(p=>p.text).join(' ');
 if(seal==='secure'){assert.match(door,/\bFive stones answer from your pack\b/);assert.ok(await voiced(seen.entry['choir-8']![0]!),'the carried-seal door keeps its recording');}
 else{assert.match(door,/\bFour stones answer from your pack\. The fifth note comes from Briarwatch\b/);assert.doesNotMatch(door,/\bFive stones\b/);}
});
test('NAU-487: the Chapter VI title page claims the pack only when the seal is carried, and keeps its recording then',async()=>{
 const page=CHAPTER_PAGES.find(p=>p.chapter===6)!;
 const carried=chapterPrologue(page,true),left=chapterPrologue(page,false);
 assert.match(carried[0]!,/\bFive stones answer from your pack\b/);
 assert.ok((await passageTakes({text:carried.join(' ')})).length>0,'the carried-seal title keeps its recording');
 assert.match(left[0]!,/\bFour stones answer from your pack\. The fifth note comes from Briarwatch\b/);
 assert.doesNotMatch(left.join(' '),/\bFive stones\b/);
});
test('NAU-487: with Mira down, Oren takes the stone; with both down, the narrator does',()=>{
 const at=(down:string[])=>{
  let s=createSave({name:'Stone bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1'});
  const take=(id:string)=>{s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
  for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
  while(s.sceneId!=='archive-7'){take('exp_choice:1');take('exp_next');}
  for(const m of s.party)if(down.includes(m.id))m.hp=0;
  take('exp_choice:1');
  return storyPages(publicSave(s));
 };
 const oren=at(['mira']).find(p=>names(p.text,'second'));
 assert.equal(oren?.name,'Oren');
 const narrator=at(['mira','oren']).filter(p=>names(p.text,'second'));
 assert.ok(narrator.length&&narrator.every(p=>p.voice==='narrator')&&narrator.some(p=>held(p.text,'second')),'the narrator says the party takes the stone when no companion is standing');
});
test('NAU-487: after fighting through the force choir, either option still hands the party the fifth stone and keeps the outcome recording',async()=>{
 let before:Save|undefined;
 runProfile('aggressive','echo-v1','guardian',s=>{if(s.sceneId==='choir-4'&&s.mode==='explore'&&s.flags['choir-4:defendersDefeated']&&!s.flags['choir-4:resolved'])before=JSON.parse(JSON.stringify(s));});
 assert.ok(before,'the aggressive run fought the choir guardians');
 assert.match(publicSave(before).scene.description,/\bweapons raised\b/,'the force variant of the Choir of Stone was shown');
 for(const choice of [0,1] as const){
  const pages=storyPages(publicSave(applyAction(JSON.parse(JSON.stringify(before)),`exp_choice:${choice}`,certain)));
  const handoff=pages.find(p=>names(p.text,'fifth'));
  assert.ok(handoff&&handoff.voice==='character'&&held(handoff.text,'fifth'),`force option ${choice}: a companion takes the fifth stone: ${pages.map(p=>p.text).join(' | ')}`);
  const outcome=pages.filter(p=>p!==handoff&&p.text).at(-1);
  assert.ok(outcome&&await voiced(outcome),`force option ${choice} keeps its recorded outcome: ${outcome?.text}`);
 }
});
