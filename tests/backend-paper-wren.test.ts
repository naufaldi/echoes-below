import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {playstyleLedger} from '../server/playstyle.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {confirmationFor} from '../client/confirmation.js';
import {travel} from './support/chime-route.js';

const hero={name:'Pip',backgroundId:'survivor',raceId:'elf',appearanceId:'moss',classId:'scout'} as const;
const ask='chime:meet:open',bond='chime:meet:bond',lesson='chime:meet:lesson',back='chime:meet:return';
const go=(s:Save,id:string,dice=(sides:number)=>sides):Save=>JSON.parse(JSON.stringify(applyAction(s,id,dice)));
const action=(s:Save,id:string)=>legalActions(s).find(o=>o.id===id);
function camp(){
 const start=createSave({...hero,campaign:'seventh-chime'});
 return go(go(go(start,'chime:go:belfry'),'chime:people'),'chime:return');
}

test('only the people who took a detour can meet the wren, and only once',()=>{
 for(const s of [createSave(hero),go(createSave({...hero,campaign:'seventh-chime'}),'chime:pass')]){
  assert.equal(action(s,ask),undefined);assert.throws(()=>go(s,ask));assert.equal(confirmationFor(action(s,'enter')!),'light');
 }
 const before=camp(),nell=publicSave(before).scene.entities.filter(e=>e.id==='chime-nell');
 assert.equal(nell.length,1);assert.equal(action(before,ask)?.targetId,nell[0].id);
 assert.equal(confirmationFor(action(before,'enter')!),'strong');
 assert.throws(()=>go(before,lesson));assert.throws(()=>go(go(before,'enter'),ask));
 const q=go(go(go(before,ask),'chime:meet:leave'),ask),view=publicSave(q);
 assert.equal(view.journey?.guest?.name,'Nell Vale');assert.equal(view.journey?.paperWing,undefined);
 assert.doesNotMatch(JSON.stringify(view),/the scale wrong|three dusty toes|stretches it across|a dog the size/);
 assert.throws(()=>go(q,'enter'));
 const said=go(q,bond);
 assert.equal(playstyleLedger(said).mira,playstyleLedger(before).mira+1);
 assert.equal(publicSave(said).journey?.paperWing,'map');
 assert.throws(()=>go(said,lesson));
 const answered=go(said,back);
 assert.throws(()=>go(answered,ask));assert.equal(confirmationFor(action(answered,'enter')!),'light');
 assert.equal(action(go(answered,'enter'),'inspect:hero')?.check?.dc,13);
});

test('the marked floor advertises the same DC that the server actually rolls against',()=>{
 const hall=go(go(go(go(camp(),ask),lesson),back),'enter');
 const inspect=action(hall,'inspect:hero')!.check!;
 assert.equal(inspect.dc,11);assert.equal(action(hall,'chain:hero')!.check!.dc,10);
 const die=11-inspect.modifier!;
 const found=go(hall,'inspect:hero',()=>die),missed=go(hall,'inspect:hero',()=>die-1);
 assert.ok(found.flags.plate);assert.ok(!missed.flags.plate);
 assert.equal(action(missed,'inspect:hero'),undefined);assert.equal(action(missed,'inspect:mira')?.check?.dc,11);
});

test('the paper mark, archive crossing and letter follow the selected answer through both rulesets',()=>{
 for(const campAnswer of ['bond','lesson'] as const){
  const map=campAnswer==='bond';
  const final=travel({...hero,...(map?{}:{rulesVersion:CURATED_RULES_VERSION})},{campAnswer,side:map?0:1,plan:'people'});
  const outcome=publicSave(go(final,'chime:vow:lamps')),letter=outcome.recap?.epilogues?.find(r=>r.who==='Pip, by return post');
  assert.equal(outcome.journey?.paperWing,map?'map':'thread');
  assert.match(letter!.text,map?/dog the size/:/perfect bow/);
  assert.equal(outcome.chapterRecaps?.[0].choices.filter(c=>c.room==='chime:meet:approach').length,1);
  assert.equal(outcome.recap?.epilogues?.at(-1)?.who,'The last letter');
 }
});
