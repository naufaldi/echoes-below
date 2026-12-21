import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave} from '../server/game.js';
import {crossingCompany} from '../client/crossing-company.js';
import type {Journey} from '../shared/journey.js';
import {travel} from './support/chime-route.js';

const start=()=>createSave({campaign:'seventh-chime',name:'Mira',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moss'});
const wheel=[-2.521,0,-1.814] as const;
test('At the Orchard either guide can step from their lookout to Jory without displacing the others',()=>{
 const fork=travel({name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon'},{side:0,plan:'pass',until:'roots-1'});
 const orchard=applyAction(fork,'chime:go:orchard',()=>4),jory=[.008,0,-2.56] as const;
 const stage=(s:typeof orchard)=>{
  const v=publicSave(s);
  return crossingCompany(v.party,v.journey!,jory,false,v);
 };
 const before=stage(orchard);
 assert.deepEqual(before.waiting.map(a=>a.id),['mira','oren']);
 for(const ally of before.waiting){
  const after=stage(applyAction(orchard,'chime:ask:'+ally.id,()=>4));
  assert.equal(after.guide?.id,ally.id);
  assert.deepEqual(after.enterFrom,ally.position);
  assert.notDeepEqual(after.guide?.position,ally.position);
  assert.deepEqual(after.guideFace,before.heroFace);
  assert.deepEqual(after.waiting,before.waiting.filter(a=>a.id!==ally.id));
  assert.deepEqual(after.hero.position,before.hero.position);
  assert.deepEqual(after.host,before.host);
 }
 orchard.party[1].hp=0;
 assert.deepEqual(stage(orchard).waiting.map(a=>a.id),['oren']);
 assert.deepEqual(stage(applyAction(orchard,'chime:ask:oren',()=>4)).waiting,[]);
});
test('At the Belfry only companions who can help watch Kes, and each steps from their own place',()=>{
 const site=applyAction(start(),'chime:go:belfry',()=>4),kes=[.712,.98,-2.474] as const;
 const stage=(s:typeof site)=>{
  const v=publicSave(s);
  return crossingCompany(v.party,v.journey!,kes,false,v);
 };
 const before=stage(site);
 assert.deepEqual(before.waiting.map(a=>a.id),['mira','oren']);
 assert.notDeepEqual(before.waiting[0].position,before.waiting[1].position);
 for(const ally of before.waiting){
  const after=stage(applyAction(site,'chime:ask:'+ally.id,()=>4));
  assert.equal(after.guide?.id,ally.id);
  assert.deepEqual(after.enterFrom,ally.position);
  assert.deepEqual(after.waiting.map(a=>a.position),before.waiting.filter(a=>a.id!==ally.id).map(a=>a.position));
  assert.notDeepEqual(after.guide?.position,ally.position);
  assert.deepEqual(after.hero.position,before.hero.position);
  assert.deepEqual(after.host,before.host);
  assert.deepEqual(after.guideFace,before.heroFace);
 }
 site.party[1].hp=0;
 assert.deepEqual(stage(site).waiting.map(a=>a.id),['oren']);
});
for(const id of ['mira','oren'] as const)test(`The hero keeps their place when ${id} steps in at the sorting wheel`,()=>{
 const post=applyAction(start(),'chime:go:post',()=>4);
 const view=publicSave(post),before=crossingCompany(view.party,view.journey!,wheel,false);
 assert.deepEqual(before.heroFace,[-2.521,1.814]);
 const spoken=applyAction(post,'chime:ask:'+id,()=>4),game=publicSave(spoken);
 const prior=structuredClone(game);
 const scene=crossingCompany(game.party,game.journey!,wheel,false);
 assert.deepEqual(scene.hero.position,before.hero.position);
 assert.equal(scene.hero.id,'hero');assert.equal(scene.guide?.id,id);
 assert.deepEqual(scene.heroFace,scene.guide!.position);assert.deepEqual(scene.guideFace,scene.hero.position);
 assert.equal(scene.advising,true);
 const points=[scene.hero.position,scene.guide!.position,scene.host];
 for(const [i,[x,y]] of points.entries())for(const [a,b] of points.slice(i+1))assert(Math.hypot(x-a,y-b)>1.15);
 const roll=crossingCompany(game.party,game.journey!,wheel,true);
 assert.deepEqual(roll.guide!.position,scene.guide!.position);
 assert.deepEqual(roll.heroFace,[-2.521,1.814]);assert.deepEqual(roll.guideFace,roll.heroFace);assert.deepEqual(roll.hostFace,roll.heroFace);
 assert.equal(roll.advising,false);assert.equal(scene.guide!.motion,undefined);
 assert.deepEqual(game,prior);
 const loss=applyAction(spoken,'chime:roll',()=>1),again=publicSave(loss);
 assert.equal(again.journey!.stage,'setback');
 const help=crossingCompany(again.party,again.journey!,wheel,false);
 assert.deepEqual(help.guide?.id,id);assert.deepEqual(help.heroFace,roll.heroFace);
 const rescued=publicSave(applyAction(loss,'chime:people',()=>1));
 const safe=crossingCompany(rescued.party,rescued.journey!,[-1.56,0,-1.38],false);
 assert.equal(safe.guide?.id,id);assert.deepEqual(safe.guide?.position,scene.enterFrom);assert.deepEqual(safe.heroFace,[-1.56,1.38]);
 assert.deepEqual(crossingCompany(rescued.party,rescued.journey!,null,false).heroFace,safe.host);
});
test('Nell holds the letter toward the hero and Pip’s guest reply keeps both listeners',()=>{
 const initial=publicSave(start()),j=initial.journey!;
 const fork=crossingCompany(initial.party,j,null,false);
 assert.equal(fork.guide,undefined);assert.deepEqual(fork.heroFace,fork.host);assert.deepEqual(fork.hostFace,fork.hero.position);
 const reply:Journey={...j,stage:'reply',guide:'mira',guest:{name:'Nell Vale'}};
 const company=crossingCompany(initial.party,reply,null,false);
 assert.equal(company.hero.id,'hero');assert.equal(company.guide?.id,'mira');
 assert.deepEqual(company.heroFace,company.guide!.position);
 assert.deepEqual(company.guideFace,company.host);
 assert.equal(company.advising,false);
 const alone=crossingCompany([initial.party[0]],reply,null,false);
 assert.equal(alone.guide,undefined);assert.deepEqual(alone.heroFace,alone.host);
});
