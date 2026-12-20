import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {passageTakes} from '../client/recording-cues.js';
import {travel} from './support/chime-route.js';
import type {CreateSaveRequest} from '../shared/types.js';

/** NAU-505: after the Heart Below, a party that left Ione on the treadle learns what that choice settled for her watch and what is still at stake. */
const input:CreateSaveRequest={name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon',campaign:'seventh-chime'};
type Plan='people'|'proof'|'roll'|'lost';
const lastCrossing=(side:0|1,plan:Plan)=>[...Array.from({length:5},()=>'pass' as const),{side,plan}];
const atVow=(side:0|1,plan:Plan,watch=false)=>{const s=travel(input,{side:0,plan:'people',stops:lastCrossing(side,plan),watch}),v=publicSave(s);assert.equal(v.journey?.stage,'vow');return {s,v};};
const VOW='At first light the brass key is still warm. In the square a bell begins to swing. Nell opens her satchel. “Where shall I send them?”';
const STILL='But Ione’s note was never part of the circuit. She is still on the treadle, holding the Row between two notes until it no longer needs to hide.';
const CLOSED='Below, the circuit closed and freed every keeper. Nobody is left for the council to collect.';
const SHARED='Below, the core sits under a voluntary watch, with the circuit bearing its weight. Nobody can be collected for it now.';
const CAST='The bronze cast in your pack still shows whose hand signed the order.';
const SPENT='You reached the heart on the time Ione bought you. The cast that showed whose hand signed the order is gone.';

test('taking the cast or losing it at the Seventh Mould: the last bell says what each Heart choice settled for Ione, and that she is still holding the note',()=>{
 const routes=[['proof',false,CAST,CLOSED],['proof',true,CAST,SHARED],['lost',false,SPENT,CLOSED],['lost',true,SPENT,SHARED]] as const;
 for(const [plan,watch,known,heart] of routes){
  const name=`${plan}, ${watch?'shared watch':'circuit closed'}`,{v}=atVow(1,plan,watch);
  assert.equal(v.journey!.reckoning!.watch,[known,heart,STILL].join(' '),name);
  assert.doesNotMatch(v.journey!.reckoning!.watch!,/steps (down|free)|walks off|lets go of the treadle|\b(engine|presentation|saved|server)\b/i,name+': no rescue the party did not make, and no system words');
 }
});

test('the vow choices, the voiced last-bell page and both silent and explicit vows are unchanged by what Ione still holds',async()=>{
 for(const plan of ['proof','lost'] as const){
  const {s,v}=atVow(1,plan);
  assert.equal(v.scene.description,plan==='proof'?'The handprint matches the impression on the council seal. '+VOW:VOW);
  assert.ok((await passageTakes({text:VOW})).length>0,'the last bell keeps its narration');
  assert.deepEqual(legalActions(s).map(a=>a.id).sort(),['chime:vow:house','chime:vow:relay']);
  for(const vow of ['chime:vow:relay','chime:vow:house']){const end=publicSave(applyAction(s,vow,n=>n));assert.equal(end.mode,'complete');assert.ok(end.recap?.endingId,vow);}
 }
});

test('a party that freed Ione, went to the kitchen or kept to the road is not told she is still treading',()=>{
 for(const [side,plan] of [[1,'people'],[1,'roll'],[0,'proof'],[0,'lost']] as const){
  const {v}=atVow(side,plan),k=v.journey!.reckoning!;
  assert.equal(k.watch,undefined,`${side?'mould':'kitchen'} ${plan}`);
  assert.ok(![v.scene.description,...k.seen.map(i=>i.text),k.inferred].join(' ').includes('treadle'));
 }
 const road=travel(input,{side:0,plan:'people',stops:[{side:0,plan:'people'},'pass','pass','pass','pass','pass']}),v=publicSave(road);
 assert.equal(v.journey?.stage,'vow');assert.equal(v.journey!.reckoning!.watch,undefined);
 assert.ok(!JSON.stringify(v.journey).includes('Ione'));
});

test('the note waits for the last bell: it is not there before the Heart is chosen',()=>{
 const s:Save=travel(input,{side:0,plan:'people',stops:lastCrossing(1,'proof'),until:'depth-8'});
 assert.equal(publicSave(s).journey?.reckoning,undefined);
});
