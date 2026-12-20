import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages,type StoryPage} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-496: a room's choices and companion lines only name what the party can see or has read. Acting without the clue shows what the action uncovered; reading it first gives the precise choice, the companion's own line and advantage (STORY_BIBLE §3.2 rule 5, §7, §11 item 2). */
type Campaign='classic'|'seventh-chime';
type Reading='skipped'|'missed'|'read';
const high=(n:number)=>n,low=()=>1;
const voiced=async(p:StoryPage)=>(await passageTakes({text:p.text,role:p.name??''})).length>0;
interface Room {id:string;secret:RegExp;reveals:'missed'|'read';label?:[0|1,string];line?:[string,string];found?:0|1}
const ROOMS:Room[]=[
 {id:'archive-7',secret:/altered|crossed|original agreement/i,reveals:'read',label:[0,'Challenge the altered contract'],found:0},
 {id:'market-5',secret:/route/i,reveals:'missed',label:[1,'Keep the route secret and change the ending'],found:1},
 {id:'market-8',secret:/warning|never agree/i,reveals:'missed',line:['Mira','He left a warning because he thought someone might come after him. I wish that did not make me hopeful.']},
 {id:'choir-2',secret:/\brest\b|pause|silence/i,reveals:'read',label:[0,'Teach the choir the missing rest'],line:['Mira','Everything down here is so loud about what it needs. No wonder nobody heard the pause.'],found:0},
 {id:'choir-5',secret:/\blie\b|conceal|hid/i,reveals:'read',line:['Oren','I made promises in their name. I can keep the promises without keeping the lie.'],found:0},
 {id:'depth-4',secret:/sequence|can leave/i,reveals:'missed',label:[0,'Explain the complete release sequence'],found:0},
 {id:'depth-6',secret:/no one remains|command/i,reveals:'read',label:[0,'Speak the founders’ release command'],line:['Oren','No one remains. That is an order I can follow.'],found:0},
];
const knows=(room:Room,reading:Reading)=>reading==='read'||reading==='missed'&&room.reveals==='missed';

const OPENINGS={ally:['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'],wary:['enter','ledge','distract','prison','pick','ledger','bell']};
function walk(campaign:Campaign,opening:'ally'|'wary',picks:Record<string,0|1>={}){
 let s=createSave({name:'Lead reader',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=applyAction(s,id,dice);};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 pass();
 if(opening==='ally')for(const id of OPENINGS.ally)take(id);
 else{for(const id of OPENINGS.wary)take(id);win(()=>s,next=>s=next,'fight');take('secure');take('continue_campaign');}
 const at:Record<string,string>={};
 const targets=new Set(ROOMS.map(r=>r.id));
 while(true){
  pass();advance();
  if(targets.has(s.sceneId))at[s.sceneId]=JSON.stringify(s);
  if(s.sceneId==='depth-6')break;
  const pick=picks[s.sceneId];take(pick!==undefined?`exp_choice:${pick}`:ids().includes('exp_choice:1')?'exp_choice:1':'exp_choice:0');take('exp_next');
 }
 return (id:string)=>JSON.parse(at[id]!) as Save;
}
function win(get:()=>Save,set:(s:Save)=>void,start:string){
 get().party.forEach(a=>{a.hp=999;a.maxHp=999;});set(applyAction(get(),start,high));
 for(let n=0;n<400&&get().mode==='combat';n++){const o=legalActions(get());set(applyAction(get(),(o.find(a=>a.kind==='attack')??o.find(a=>a.id==='end_turn'||a.id==='continue')!).id,high));}
 assert.equal(get().mode,'explore','the fight is won');
}
const runs:Record<string,ReturnType<typeof walk>>={};
const room=(campaign:Campaign,id:string,opening:'ally'|'wary'='ally')=>(runs[campaign+opening]??=walk(campaign,opening))(id);
function read(s:Save,reading:Reading){return reading==='skipped'?s:applyAction(s,'exp_evidence',reading==='read'?high:low);}
const pages=(s:Save)=>storyPages(publicSave(s));
const label=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.label;
/** Everything the party is shown before it commits: both choices, the way forward and the companion's line. */
function shown(s:Save){
 const talk=applyAction(s,'exp_talk',high),line=pages(talk).at(-1)!;
 return {choices:[label(s,'exp_choice:0'),label(s,'exp_choice:1')].filter(Boolean) as string[],way:publicSave(s).scene.entities.find(e=>e.id==='encounter')!.description,line};
}
/** Pages that appeared after the action, as the player pages through them. */
const added=(before:Save,after:Save)=>{const old=new Set(pages(before).map(p=>p.key+p.text));return pages(after).filter(p=>!old.has(p.key+p.text));};

for(const campaign of ['classic','seventh-chime'] as const)for(const [library,teach] of [['skipped',false],['missed',false],['read',false],['skipped',true]] as const)
test(`${campaign}, Last Conductor after ${library} Library evidence and ${teach?'teaching the choir':'keeping the score'}`,async()=>{
 let s=read(room(campaign,'choir-2'),library);
 for(let i=0;i<5;i++){
  s=applyAction(s,i===0&&teach?'exp_choice:0':'exp_choice:1',high);
  s=applyAction(s,'exp_next',high);
 }
 assert.equal(publicSave(s).scene.title,'The Last Conductor');
 for(const reading of ['skipped','missed','read'] as const){
  const at=read(s,reading),{choices,way}=shown(at);
  assert.equal(choices[1],'Disable the cage by force');
  if(campaign==='classic')assert.equal(way,choices[0]);
  if(teach||library==='read'||reading==='read')assert.equal(choices[0],'Perform the rest and release Aras');
  else{
   assert.doesNotMatch(`${choices[0]} ${way}`,/\brest\b|silent|silence|pause|stop together/i);
   assert.match(choices[0]!,/song|choir|Aras/i);
  }
 }
 for(const choice of [0,1]){
  const freed=applyAction(s,`exp_choice:${choice}`,high);
  const outcome=added(s,freed).find(p=>(choice===0?/Aras steps out/:/Aras is freed/).test(p.text));
  assert.ok(outcome&&await voiced(outcome),'Aras walks free in the recorded outcome');
  assert.match(publicSave(applyAction(freed,'exp_next',high)).scene.description,/Five stones answer from your pack/);
 }
});

for(const campaign of ['classic','seventh-chime'] as const)for(const r of ROOMS)for(const reading of ['skipped','missed','read'] as const)
test(`${campaign}, ${r.id}, evidence ${reading}: choices and companion lines name only what the party knows`,async()=>{
 const s=read(room(campaign,r.id),reading),known=knows(r,reading),seen=shown(s);
 assert.equal(seen.choices.length,2,'both ways forward are offered');
 if(!known){
  for(const c of seen.choices)assert.doesNotMatch(c,r.secret,`"${c}" names what the party has not found`);
  assert.doesNotMatch(seen.way,r.secret,'the way forward names what the party has not found');
  assert.doesNotMatch(seen.line.text,r.secret,`${seen.line.name} says what no one has found: "${seen.line.text}"`);
  if(r.line){assert.equal(seen.line.name,r.line[0],'the same companion speaks');assert.ok(!(await voiced(seen.line)),'no recording claims the new line');}
 }else{
  if(r.label)assert.equal(seen.choices[r.label[0]],r.label[1],'the precise choice once the party knows');
  if(r.line){assert.equal(seen.line.text,r.line[1],'the companion’s own line once the party knows');assert.ok(await voiced(seen.line),'and its recording plays');}
 }
 if(reading==='read'&&label(s,'exp_choice:0'))assert.equal(legalActions(s).find(a=>a.id==='exp_choice:0')!.check?.advantage,'Evidence','reading the evidence still grants advantage');
 if(r.found===undefined)return;
 const after=applyAction(s,`exp_choice:${r.found}`,high),told=added(s,after);
 assert.ok(after.flags[`${r.id}:choice:${r.found}`],'the choice is taken');
 const outcome=told.findIndex(p=>!p.name&&/./.test(p.text));
 assert.ok(outcome>=0&&await voiced(told[outcome]!),'the recorded outcome plays');
 const uncovered:StoryPage[]=[];for(const p of told.slice(outcome+1))if(r.secret.test(p.text)&&!(await voiced(p)))uncovered.push(p);
 if(known)assert.equal(uncovered.length,0,'no page repeats what the party already read');
 else{
  assert.equal(uncovered.length,1,'one page after the outcome says what the action uncovered');
  assert.ok(!uncovered[0]!.name,'the narrator tells it');
  assert.equal(told.findIndex(p=>p===uncovered[0]),outcome+1,'right after the recorded outcome');
  const later=applyAction(applyAction(s,`exp_choice:${r.found}`,high),'exp_talk',high);
  if(r.line)assert.equal(pages(later).at(-1)!.text,r.line[1],'afterwards the companion can say it');
 }
});

for(const campaign of ['classic','seventh-chime'] as const)for(const r of ROOMS.filter(r=>r.found===0))
test(`${campaign}, ${r.id}: a failed attempt uncovers nothing and leaves the alternative and the fight`,()=>{
 const s=room(campaign,r.id),failed=applyAction(s,'exp_choice:0',low);
 assert.ok(!added(s,failed).some(p=>r.secret.test(p.text)),'a failure tells nothing new');
 assert.ok(label(failed,'exp_choice:1'),'the alternative remains');
 assert.ok(label(failed,'exp_fight'),'the fight remains');
});

for(const campaign of ['classic','seventh-chime'] as const)for(const r of ROOMS.filter(r=>r.found!==undefined))
test(`${campaign}, ${r.id}: after the defenders are beaten both choices stay open, and the action still shows what it uncovered`,()=>{
 let s=room(campaign,r.id);win(()=>s,next=>s=next,'exp_fight');
 for(const choice of [0,1] as const){
  assert.ok(label(s,`exp_choice:${choice}`),`choice ${choice} stays open after the fight`);
  if(r.label&&choice===r.label[0])assert.doesNotMatch(label(s,`exp_choice:${choice}`)!,r.secret);
  const after=applyAction(s,`exp_choice:${choice}`,high);assert.ok(after.flags[`${r.id}:choice:${choice}`]);
  if(choice===r.found)assert.ok(added(s,after).some(p=>!p.name&&r.secret.test(p.text)),'the action shows what it uncovered');
 }
});

for(const campaign of ['classic','seventh-chime'] as const)for(const troupe of ['ally','wary'] as const)for(const reading of ['skipped','missed','read'] as const)
test(`${campaign}, Ember Theatre with the ${troupe} troupe, evidence ${reading}: both versions of the play stay open`,async()=>{
 const s=read(room(campaign,'market-5',troupe),reading);
 assert.match(publicSave(s).scene.description,troupe==='ally'?/Scrit’s cousin/:/No one from the relay/,'the troupe this run earned');
 const secret=label(s,'exp_choice:1')!;
 if(reading==='skipped')assert.doesNotMatch(secret,/route/i);else assert.equal(secret,'Keep the route secret and change the ending');
 for(const choice of [0,1] as const)assert.ok(applyAction(s,`exp_choice:${choice}`,high).flags[`market-5:choice:${choice}`]);
});

for(const campaign of ['classic','seventh-chime'] as const)
test(`${campaign}, Keeper of Debts after the apprentice offers her copy: the party challenges the altered contract by name`,()=>{
 let s=walk(campaign,'ally',{'archive-2':0})('archive-7');
 assert.doesNotMatch(label(s,'exp_choice:0')!,/altered/,'before she speaks');
 s=applyAction(s,'exp_ally:apprentice-testimony',high);
 assert.equal(label(s,'exp_choice:0'),'Challenge the altered contract','her unaltered copy is the lead');
 const after=applyAction(s,'exp_choice:0',high);
 assert.ok(!added(s,after).some(p=>!p.name&&/crossed|struck/i.test(p.text)),'no page repeats the discovery');
});

for(const campaign of ['classic','seventh-chime'] as const)for(const r of ROOMS.filter(r=>r.found!==undefined))
test(`${campaign}, ${r.id}: a save that took the uncovering choice before this change still knows what it found`,()=>{
 const s=applyAction(room(campaign,r.id),`exp_choice:${r.found}`,high);
 delete s.flags[`${r.id}:found`];
 if(r.line){const later=applyAction(s,'exp_talk',high);assert.equal(pages(later).at(-1)!.text,r.line[1],'the companion still says what the party found');}
});

for(const r of ROOMS.filter(r=>r.line))
test(`classic, ${r.id}: a fallen ${r.line![0]} says nothing, and the room still offers both choices`,()=>{
 const s=room('classic',r.id),who=r.line![0].toLowerCase() as 'mira'|'oren';
 assert.ok(label(s,'exp_talk'),`${r.line![0]} speaks while standing`);
 const fallen=JSON.parse(JSON.stringify(s)) as Save;fallen.party.find(p=>p.id===who)!.hp=0;
 assert.ok(!label(fallen,'exp_talk'),`a fallen ${r.line![0]} is not offered to speak`);
 for(const choice of [0,1] as const)assert.ok(label(fallen,`exp_choice:${choice}`),`choice ${choice} stays open`);
});
