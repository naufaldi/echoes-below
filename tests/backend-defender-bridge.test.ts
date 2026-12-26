import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-500: before a Chapter II–VI fight the party sees who would stand against it and who stays out of it; after the win a page says who yielded or went still, and that the people the dilemma needs can still answer. No one dies to make a choice possible (STORY_BIBLE §11 items 3 and 6). */
type Campaign='classic'|'seventh-chime';type Rules='echo'|'curated';type Opening='ally'|'wary';
const high=(n:number)=>n;
const OPENINGS={ally:['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'],wary:['enter','ledge','distract','prison','pick','ledger','bell']};
function win(get:()=>Save,set:(s:Save)=>void,start:string){
 get().party.forEach(a=>{a.hp=999;a.maxHp=999;});set(applyAction(get(),start,high));
 for(let n=0;n<400&&get().mode==='combat';n++){const o=legalActions(get());set(applyAction(get(),(o.find(a=>a.id==='tactical:auto')??o.find(a=>a.kind==='attack')??o.find(a=>a.id==='end_turn'||a.id==='continue'||a.id==='tactical:end')!).id,high));}
 assert.equal(get().mode,'explore','the fight is won');
}
const TARGETS=['archive-7','roots-4','choir-7','depth-2'];
function walk(campaign:Campaign,rules:Rules,opening:Opening){
 let s=createSave({name:'Bridge walker',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:rules==='echo'?'echo-v1':CURATED_RULES_VERSION,...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=applyAction(s,id,high);};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 pass();
 if(opening==='ally')for(const id of OPENINGS.ally)take(id);
 else{for(const id of OPENINGS.wary)take(id);win(()=>s,next=>s=next,'fight');take('secure');take('continue_campaign');}
 const at:Record<string,string>={};
 while(true){
  pass();advance();
  if(TARGETS.includes(s.sceneId))at[s.sceneId]=JSON.stringify(s);
  if(s.sceneId==='depth-2')break;
  take(ids().includes('exp_choice:1')?'exp_choice:1':'exp_choice:0');take('exp_next');
 }
 return (id:string):Save=>JSON.parse(at[id]!);
}
const runs:Record<string,ReturnType<typeof walk>>={};
const room=(campaign:Campaign,rules:Rules,id:string,opening:Opening='ally')=>(runs[campaign+rules+opening]??=walk(campaign,rules,opening))(id);
const fightOption=(s:Save)=>legalActions(s).find(a=>a.id==='exp_fight');
function fought(s:Save){let after=s;const before=s.logs.length;win(()=>after,next=>after=next,'exp_fight');return {s:after,pages:storyPages(publicSave(after)).map(p=>p.text),fresh:after.logs.slice(before).map(l=>l.text).join(' ')};}
const DEATH=/\b(dead|dies|died|killed|slain|corpse|lifeless)\b/i;
const OUTCOME={'archive-7':['Sel is forced to honour the original agreement. He surrenders the tuning stone and his authority over the witnesses.','You surrender the institution’s invented history. Sel loses his leverage, though some records become impossible to untangle.'],
 'choir-7':['The choir falls silent together. Aras steps out and hears his own breath for the first time in decades.','The cage fractures. Aras is freed, but the shattered pipes can never sing the old song again.']} as const;

for(const campaign of ['classic','seventh-chime'] as const)for(const rules of ['echo','curated'] as const){
 const sel=campaign==='seventh-chime'||rules==='curated';
 test(`${campaign}, ${rules}: at the Keeper of Debts the fight names who resists, and after it Sel can still answer for his contract`,async()=>{
  const s=room(campaign,rules,'archive-7');
  const offer=fightOption(s)!;
  assert.ok(offer,'a fight is on offer');
  assert.doesNotMatch(offer.label,/chamber’s defenders/,'not a generic confrontation');
  if(sel)assert.match(offer.label,/^Fight Archivist Sel\b/,offer.label);
  else{assert.match(offer.label,/^Fight three bound skeletons$/,offer.label);assert.match(offer.description,/Archivist Sel is not part of the fight\./);}
  const won=fought(s);
  assert.ok(won.s.flags['archive-7:defendersDefeated'],'the win still counts for the ledger');
  assert.doesNotMatch(won.fresh,/The defenders fall|defeated the defenders|consequential decision/);
  assert.doesNotMatch(won.fresh,DEATH);
  if(sel)assert.ok(won.pages.some(p=>/Sel stays down and lowers his hands, winded but awake\. The contract still lies open, and he can still answer for it\./.test(p)),won.fresh);
  else assert.ok(won.pages.some(p=>p.startsWith('Three bound skeletons go still. Archivist Sel is unhurt.')),won.fresh);
  for(const choice of [0,1] as const){
   assert.ok(legalActions(won.s).some(a=>a.id===`exp_choice:${choice}`),`option ${choice} stays open after the win`);
   const after=applyAction(won.s,`exp_choice:${choice}`,high);
   assert.ok(after.flags[`archive-7:choice:${choice}`]);
   assert.ok(storyPages(publicSave(after)).some(p=>p.text.includes(OUTCOME['archive-7'][choice])),'the recorded outcome is shown');
   assert.ok((await passageTakes({text:OUTCOME['archive-7'][choice]})).length>0,'and keeps its recording');
  }
 });
 test(`${campaign}, ${rules}: Conductor Aras is never fought into silence before the rest can release him`,async()=>{
  const s=room(campaign,rules,'choir-7');
  const offer=fightOption(s)!;
  if(sel)assert.match(offer.label,/^Fight Conductor Aras\b/,offer.label);else assert.match(offer.description,/Conductor Aras is not part of the fight\./,offer.description);
  const won=fought(s);
  assert.doesNotMatch(won.fresh,DEATH);
  if(sel)assert.ok(won.pages.some(p=>/Aras sinks down inside the cage of sound, spent but breathing\. The song still holds him\./.test(p)),won.fresh);
  else assert.ok(won.pages.some(p=>/Conductor Aras is unhurt\./.test(p)),won.fresh);
  const released=applyAction(won.s,'exp_choice:0',high);
  assert.ok(storyPages(publicSave(released)).some(p=>p.text.includes(OUTCOME['choir-7'][0])));
 });
 test(`${campaign}, ${rules}: at Tavin’s camp a fight keeps Tavin out of it, or is not offered`,()=>{
  const s=room(campaign,rules,'roots-4'),offer=fightOption(s);
  if(rules==='curated'){assert.ok(!offer,'Curated has no encounter at the survey camp');return;}
  assert.match(offer!.description,/Tavin is not part of the fight\./,offer!.description);
  const won=fought(s);
  assert.ok(won.pages.some(p=>/Tavin is unhurt\./.test(p)),won.fresh);
  assert.doesNotMatch(won.fresh,DEATH);
 });
 for(const opening of ['ally','wary'] as const)
 test(`${campaign}, ${rules}, ${opening} relay: at the Abandoned Watch the goblins are named, warned about when they lowered their spears, and yield alive`,()=>{
  const s=room(campaign,rules,'depth-2',opening),offer=fightOption(s)!;
  assert.match(offer.label,/^Fight .*goblin/i,offer.label);
  if(opening==='ally'){assert.match(offer.description,/They lowered their spears before you spoke\. You would strike first\./);assert.match(offer.description,/Scrit’s runner is not part of the fight\./,'the allied runner is not one of the goblins you would fight');}
  else assert.doesNotMatch(offer.description,/strike first|runner/);
  const won=fought(s);
  assert.ok(won.pages.some(p=>/ yields?, bruised but breathing\./.test(p)),won.fresh);
  if(opening==='ally')assert.match(won.fresh,/Scrit’s runner is unhurt\./);
  assert.doesNotMatch(won.fresh,DEATH);
  assert.ok(legalActions(won.s).some(a=>a.id==='exp_choice:0')&&legalActions(won.s).some(a=>a.id==='exp_choice:1'));
 });
}

test('a room settled without a fight shows no battle',()=>{
 for(const rules of ['echo','curated'] as const){
  const s=room('classic',rules,'archive-7'),before=s.logs.length;
  const after=applyAction(s,'exp_choice:1',high),fresh=after.logs.slice(before).map(l=>l.text).join(' ');
  assert.ok(!after.flags['archive-7:defendersDefeated']);
  assert.doesNotMatch(fresh,/yield|go still|goes still|unhurt|not part of the fight|winded/,fresh);
 }
});
