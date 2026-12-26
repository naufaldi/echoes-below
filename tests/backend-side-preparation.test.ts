import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,type Save} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {SIDE_ADVENTURES} from '../server/side-adventures.js';
const win=(n:number)=>n,lose=()=>1;
// NAU-514: each hand-in that prepares the same room's check, with the words the room uses to name it.
const HAND_INS=[
 {id:'borrowed-memory',start:'archive-5',answer:'With Sera’s agreement, lodge the record as testimony',other:'Help Sera keep a silent recording',lost:'Sera’s testimony against Sel'},
 {id:'stolen-play',start:'market-5',answer:'Help the workers organise a public reading',other:'Negotiate back pay directly with the theatre',lost:'the workers’ public reading'},
 {id:'evacuation-list',start:'roots-5',answer:'Give a meal to the stretcher team',other:'Send the corrected list ahead with Dara',lost:'Dara’s stretcher team at the bridge'},
 {id:'unpaid-oath',start:'choir-5',answer:'Ask Hale to speak to the conductor',other:'Help Hale pack for the surface',lost:'Hale’s word with the conductor'},
 {id:'keeper-keepsake',start:'depth-5',answer:'Ask Iven to help inspect the final circuit first',other:'Give Neris her unopened parcel',lost:'Iven’s second reading of the final circuit'},
] as const;
const go=(s:Save,...ids:string[])=>ids.reduce((s,id)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${id} should be legal in ${s.sceneId}`);return applyAction(s,id,win);},s);
const find=(s:Save,label:string)=>legalActions(s).find(a=>a.label===label);
const desc=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.description??'';
/** Accept, investigate, then arrive in the hand-in room through legal actions only. */
function handIn(h:typeof HAND_INS[number],{accept=true,investigate=true}={}){
 let s=previewSave(h.start,'curated');s.party[0].rations=Math.max(2,s.party[0].rations);
 if(accept)s=go(s,`side:${h.id}:accept`);s=go(s,'exp_choice:1','exp_next');
 if(investigate&&accept)s=go(s,`side:${h.id}:investigate`);s=go(s,'exp_choice:1','exp_next');
 return s;
}
for(const h of HAND_INS){
 test(`NAU-514 ${h.id}: resolving the room says it ends the side answer while it is on offer`,()=>{
  const s=handIn(h);
  assert.ok(find(s,h.answer),'the preparing answer is on offer');assert.match(find(s,h.answer)!.description,/reduces the related check by 3/);
  const alt=legalActions(s).find(a=>a.id==='exp_choice:1')!;
  assert.equal(alt.dangerous,true);assert.match(alt.description,new RegExp(`Closes: .*${h.lost}\\.$`));
  assert.match(desc(s,'exp_choice:0'),new RegExp(`${h.lost} if the check succeeds`));
  assert.doesNotMatch(desc(s,'exp_fight'),new RegExp(h.lost),'winning the fight keeps the answer');
  const given=go(s,find(s,h.answer)!.id);
  assert.doesNotMatch(desc(given,'exp_choice:1'),new RegExp(h.lost),'already handed in');
 });
 test(`NAU-514 ${h.id}: a missed check keeps both answers but no stale help; a settled room drops only the preparing answer`,()=>{
  const s=handIn(h);
  const missed=applyAction(s,'exp_choice:0',lose);
  assert.ok(!missed.flags[`${missed.sceneId}:resolved`]);
  assert.ok(find(missed,h.answer)&&find(missed,h.other),'both answers remain legal');
  assert.doesNotMatch(find(missed,h.answer)!.description,/reduces/,'no check is left to reduce');
  assert.doesNotMatch(find(missed,h.answer)!.description,/\s$/);
  assert.match(desc(missed,'exp_choice:1'),new RegExp(`Closes: .*${h.lost}\\.$`));
  for(const [name,settled] of [['success',applyAction(s,'exp_choice:0',win)],['alternative',applyAction(s,'exp_choice:1',win)]] as const){
   assert.ok(!find(settled,h.answer),`${name}: the preparing answer is gone`);
   assert.ok(find(settled,h.other),`${name}: the other answer stays`);
   assert.ok(legalActions(settled).every(a=>!a.description.includes(h.lost)),name);
  }
 });
 test(`NAU-514 ${h.id}: no warning for a request never accepted, uninvestigated or set aside`,()=>{
  for(const s of [handIn(h,{accept:false}),handIn(h,{investigate:false})]){
   assert.ok(!find(s,h.answer));
   assert.ok(legalActions(s).every(a=>!a.description.includes(h.lost)));
  }
  const declined=go(handIn(h),'quest:decline:'+SIDE_ADVENTURES.find(a=>a.id===h.id)!.questId);
  assert.ok(!find(declined,h.answer));assert.ok(legalActions(declined).every(a=>!a.description.includes(h.lost)));
 });
}
test('NAU-514: defeating the defenders keeps the answer, warns plainly and stops promising a check reduction',()=>{
 const h=HAND_INS[0];const s=handIn(h);s.flags[`${s.sceneId}:defendersDefeated`]=true;
 assert.doesNotMatch(find(s,h.answer)!.description,/reduces/);
 assert.match(desc(s,'exp_choice:0'),new RegExp(`Closes: .*${h.lost}\\.$`));assert.doesNotMatch(desc(s,'exp_choice:0'),/if the check succeeds/);
});
test('NAU-514: future-room preparations keep their reduction and add no room warning',()=>{
 let s=previewSave('archive-1','curated');s=go(s,'side:water-names:accept','exp_choice:1','exp_next','side:water-names:investigate','exp_choice:1','exp_next');
 const answer=find(s,'Authenticate the correction for the public inquiry')!;assert.match(answer.description,/reduces the related check by 3/);
 assert.doesNotMatch(desc(s,'exp_choice:1'),/Elian/);
});
