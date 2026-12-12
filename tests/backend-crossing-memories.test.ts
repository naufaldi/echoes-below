import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,publicSave,type Save} from '../server/game.js';
import {travel} from './support/chime-route.js';
import {crossingCompany} from '../client/crossing-company.js';
import {familyMoment,glassAt} from '../client/family-moments.js';
import {aftermath,animalAt,underSail} from '../client/crossing-memories.js';
import type {ChimeSite,Journey} from '../shared/journey.js';

const hero={name:'Asha',classId:'adept',raceId:'elf',appearanceId:'moss',backgroundId:'delver'} as const;
const view=(s:Save)=>publicSave(JSON.parse(JSON.stringify(s))).journey!;
const act=(s:Save,id:string,roll=20)=>applyAction(structuredClone(s),id,()=>roll);
const places:Partial<Record<ChimeSite,Save>>={};
for(const side of [0,1] as const)travel(hero,{side,plan:'people'},s=>{places[view(s).location!]=structuredClone(s);});

test('Only a saved boat carries the pilot away, and the crew raises the list only on a full rescue',()=>{
 const boat=places.barge!;
 assert.equal(underSail(view(boat)),false);
 const miss=act(boat,'chime:roll',1);
 assert.equal(view(miss).stage,'setback');assert.equal(underSail(view(miss)),false);
 for(const [from,choice,result,aboard] of [[boat,'people','people',true],[boat,'proof','proof',false],[boat,'roll','both',true],[miss,'lost','lost',false]] as const){
  const j=view(act(from,'chime:'+choice));
  assert.equal(j.history.at(-1)?.result,result);assert.equal(underSail(j),aboard);
  assert.equal(underSail({...j,location:'press'}),false);
 }
});
test('A completed crossing tells the next scene which animal to remember, independent of prose',()=>{
 for(const [location,animal] of [['orchard','blackbird'],['crypt','dog']] as const){
  const before=view(places[location]!);
  assert.equal(animalAt(before),undefined);
  for(const [choice,rescued] of [['people',true],['roll',true],['proof',false]] as const){
   const answered=act(places[location]!,'chime:'+choice);
   const result=view(answered);
   assert.equal(result.history.at(-1)?.site,location);
   assert.equal(animalAt(result),rescued||location==='orchard'?animal:undefined);
   assert.equal(animalAt(view(act(answered,'chime:return'))),undefined);
   const next:Journey={...result,stage:'fork',chapter:result.chapter+1,location:undefined,history:result.history.map(h=>({...h,title:'',summary:''}))};
   assert.equal(animalAt(next),rescued?animal:undefined);
   assert.equal(animalAt({...next,stage:'question'}),undefined);
   assert.equal(animalAt({...next,history:next.history.slice(0,-1)}),undefined);
   assert.equal(animalAt({...next,history:next.history.map(({site,...h})=>h)}),undefined);
  }
 }
});
test('Only visited locations are disclosed. The other fork and the main road never borrow a callback',()=>{
 for(const side of [0,1] as const)for(const plan of ['people','proof','pass'] as const){
  travel(hero,{side,plan,afterRoom:s=>{
   if(s.sceneId!=='roots-8'&&s.sceneId!=='choir-8')return;
   const fork=publicSave(act(s,'exp_next')),j=fork.journey!;
   assert.equal(j.stage,'fork');assert.equal(j.history.length,j.chapter-1);
   for(const [i,h] of j.history.entries())assert.equal(h.site,s.chime?.visits[i]?.site);
   const description=fork.scene.description;
   const expected=description.includes('blackbird')?'blackbird':description.includes('muddy dog')?'dog':undefined;
   assert.equal(animalAt(j),expected);
   if(plan==='pass')assert.ok(j.history.every(v=>!Object.hasOwn(v,'site')));
  }});
 }
});

test('Harl and both ages of Nell take their places after the choice, including a restored result',()=>{
 for(const [location,people,proof,both] of [['kiln','cool','cool','glass'],['balcony','laugh','coat','laugh'],['hearth','plate','wait','supper']] as const){
  const before=places[location]!;
  assert.equal(familyMoment(view(before)),undefined);
  const miss=act(before,'chime:roll',1);
  assert.equal(familyMoment(view(miss)),undefined);
  assert.equal(familyMoment(view(act(miss,'chime:lost'))),undefined);
  for(const [choice,beat] of [['people',people],['proof',proof],['roll',both]] as const){
   const resolved=act(before,'chime:'+choice);
   const j=view(resolved),moment=familyMoment(j);
   assert.equal(moment?.beat,beat);
   assert.deepEqual(moment,familyMoment(publicSave(resolved).journey!));
   assert.equal(familyMoment(view(act(resolved,'chime:return'))),undefined);
   assert.equal(familyMoment({...j,guest:{name:'A visitor'}}),undefined);
  }
 }
});
test('A helper yields the space between father and daughter at the pane, without moving the saved party',()=>{
 const saved=act(act(places.kiln!,'chime:ask:oren'),'chime:roll'),start=structuredClone(saved.party);
 const j=view(saved),family=familyMoment(j)!;
 const shot=crossingCompany(saved.party,j,null,false);
 assert.deepEqual(saved.party,start);
 assert.equal(shot.guide?.id,'oren');
 assert.deepEqual(shot.host,family.nell);
 assert.deepEqual(shot.hostFace,family.face);
 const [x,,z]=glassAt(0,0,0);
 const side=(a:number,b:number)=>(a-x)*Math.sin(family.yaw)+(b-z)*Math.cos(family.yaw);
 assert.ok(side(shot.host[0],-shot.host[1])>.3);
 assert.ok(side(family.at[0],family.at[2])<-.3);
 assert.ok(Math.abs(shot.guide!.position[1]-shot.host[1])>1);
});

test('Proof and failure keep the people named in the outcome onstage at all twelve locations',()=>{
 const marks:Record<ChimeSite,[string,string]>={
  belfry:['belfry','belfry'],post:['gone','gone'],barge:['shore','shore'],press:['press','gone'],
  kiln:['cool','gone'],mint:['mint','mint'],orchard:['trapped','gone'],switch:['trapped','trapped'],
  balcony:['coat','gone'],crypt:['crypt','crypt'],hearth:['wait','gone'],foundry:['trapped','trapped']
 };
 for(const site of Object.keys(marks) as ChimeSite[]){
  const before=places[site]!,miss=act(before,'chime:roll',1);
  assert.equal(aftermath(view(before)),undefined);
  assert.equal(aftermath(view(miss)),undefined);
  assert.equal(aftermath(view(act(before,'chime:people'))),undefined);
  for(const lost of [false,true]){
   const result=act(lost?miss:before,lost?'chime:lost':'chime:proof'),j=view(result);
   const stay=aftermath(j);
   const pose=familyMoment(j)?.beat??(typeof stay==='object'?stay.gesture:stay);
   assert.equal(pose,marks[site][Number(lost)],site);
   assert.equal(j.history.at(-1)?.result,lost?'lost':'proof');
   assert.equal(underSail(j),false);
   assert.equal(animalAt(j),!lost&&site==='orchard'?'blackbird':undefined);
   assert.equal(aftermath(view(act(result,'chime:return'))),undefined);
  }
 }
});
