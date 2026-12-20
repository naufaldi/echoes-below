import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {confirmationFor,decisionNote} from '../client/confirmation.js';
// NAU-513: the last preparation says it settles the room's dilemma, and the room then names what is left to do.
const noDice=()=>{assert.fail('A prepared rescue never rolls');return 1;};
const room=(sceneId:string,chime:boolean)=>{const s=createSave({name:'Prep QA',classId:'guardian',backgroundId:'delver',appearanceId:'ember',rulesVersion:CURATED_RULES_VERSION,...(chime?{campaign:'seventh-chime' as const}:{})});s.sceneId=sceneId as Save['sceneId'];return s;};
const play=(s:Save,ids:string[])=>ids.reduce((x,id)=>applyAction(x,id,noDice),s);
const offered=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id);
const choices=(s:Save)=>legalActions(s).filter(a=>a.id.startsWith('exp_choice:')).map(a=>a.id);
const ROOMS=[
 {sceneId:'archive-2',steps:['ink:inspect','ink:ask','ink:sleeve'],last:'ink:wick',question:'Find a light for the apprentice. What can you afford to burn?',left:'Leave with the apprentice, her lantern and the protected pages.',rush:'You’ll give up sharing the lantern while some names burn.',other:'You’ll give up preserving the pages without her.'},
 {sceneId:'archive-4',steps:['infirmary:inspect','infirmary:brace'],last:'infirmary:drain',question:'Bring the medic down from the ceiling.',left:'Help the medic from the lowered cot.',rush:'You’ll give up breaking the pocket over his medicine.',other:'You’ll give up opening the maintenance drain first.'},
];
for(const r of ROOMS)for(const chime of [false,true]){
 const name=`${r.sceneId} ${chime?'Seventh Chime':'Classic'}`;
 test(`${name}: unprepared, the room keeps both choices and its dilemma`,()=>{
  const s=play(room(r.sceneId,chime),r.steps);
  assert.deepEqual(choices(s),['exp_choice:0','exp_choice:1']);assert.ok(offered(s,'exp_choice:0')!.check);
  if(chime)assert.equal(publicSave(s).scene.objective,r.question);
 });
 test(`${name}: the last preparation warns that it replaces both choices, then the room names the one rescue left`,()=>{
  let s=play(room(r.sceneId,chime),r.steps);const last=offered(s,r.last)!;
  assert.doesNotMatch(last.description,/does not commit|still choose/i);assert.match(last.description,/only choice left/);
  assert.equal(confirmationFor(last),'strong');assert.deepEqual(decisionNote(last)!.lines,[r.rush,r.other]);
  s=applyAction(s,r.last,noDice);const view=publicSave(s);
  assert.deepEqual(choices(s),['exp_choice:0']);assert.equal(offered(s,'exp_choice:0')!.check,undefined);
  assert.equal(view.scene.objective,r.left);assert.doesNotMatch(view.scene.description,/cutting away pages|float against the ceiling/);
  s=applyAction(s,'exp_choice:0',noDice);assert.equal(s.flags[r.sceneId+':choice:0'],true);assert.notEqual(publicSave(s).scene.objective,r.left);
 });
 test(`${name}: after a missed rescue, the last preparation names only the choice still open`,()=>{
  let s=applyAction(room(r.sceneId,chime),'exp_choice:0',()=>1);assert.deepEqual(choices(s),['exp_choice:1']);
  s=play(s,r.steps.filter(id=>!/signal/.test(id)));
  assert.deepEqual(decisionNote(offered(s,r.last)!)!.lines,[r.other]);
  s=applyAction(s,r.last,noDice);assert.deepEqual(choices(s),['exp_choice:0']);assert.equal(publicSave(s).scene.objective,r.left);
 });
}
