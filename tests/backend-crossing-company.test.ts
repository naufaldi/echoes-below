import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave} from '../server/game.js';
import {calledForward,crossingCompany,steppingIn} from '../client/crossing-company.js';
import {residentAt,witnessAt} from '../client/crossing-residents.js';
import type {Save} from '../server/game.js';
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

const traveler={name:'Asha',classId:'adept',raceId:'elf',appearanceId:'moss',backgroundId:'delver'} as const;
const act=(s:Save,id:string,roll=20)=>applyAction(structuredClone(s),id,()=>roll);
const sites:Save[]=[],guests:Save[]=[],lofts:Save[]=[];
for(const side of [0,1] as const)travel(traveler,{side,plan:'people',campAnswer:'bond',onCamp:s=>{if(!side)guests.push(structuredClone(s));},
 beforeRoom:s=>{if(!side&&publicSave(s).actions.some(a=>a.id==='chime:meet:open'))guests.push(act(s,'chime:meet:open'));},
 afterRoom:s=>{if(!side&&s.sceneId==='archive-5')lofts.push(act(s,'chime:mail:open'));}},s=>{sites.push(structuredClone(s));});
/** Read the page back as a reload would. */
const staged=(s:Save)=>{const v=publicSave(JSON.parse(JSON.stringify(s)) as Save),j=v.journey!;return {j,scene:crossingCompany(v.party,j,witnessAt(j)?.at??null,false,v)};};
type Staged=ReturnType<typeof staged>;
const places=({scene}:Staged)=>Object.fromEntries(scene.company.map(a=>[a.id,a.position]));
function clear({j,scene}:Staged){
 const cast:[string,readonly number[]][]=[['hero',scene.hero.position],['speaker',scene.host],...scene.company.map(a=>[a.id,a.position] as [string,readonly number[]])];
 const local=residentAt(j);if(local)cast.push([local.person.name,[local.at[0],-local.at[2]]]);
 for(const [i,[a,p]] of cast.entries())for(const [b,q] of cast.slice(i+1))if([a,b].some(id=>id==='mira'||id==='oren'))
  assert(Math.hypot(p[0]-q[0],p[1]-q[1])>.85,[j.location??j.guest?.name??j.stop,j.stage,a,b].join(' '));
}
/** Nobody who is standing still may be walked through. */
function clearPath({j,scene}:Staged){
 const [x,y]=scene.enterFrom,[tx,ty]=scene.guide!.position,length=Math.hypot(tx-x,ty-y);
 assert(length>.5,'a step should be visible');
 for(const [px,py] of [scene.hero.position,scene.host,...scene.waiting.map(a=>a.position)]){
  const t=Math.max(0,Math.min(1,((px-x)*(tx-x)+(py-y)*(ty-y))/length**2));
  assert(Math.hypot(x+(tx-x)*t-px,y+(ty-y)*t-py)>.6,[j.location??j.guest?.name??j.stop,scene.guide!.id].join(' '));
 }
}
test('At all twelve locations both companions wait in view, one steps up, and nobody leaves on any outcome',()=>{
 assert.equal(new Set(sites.map(s=>publicSave(s).journey!.location)).size,12);
 for(const site of sites){
  const before=staged(site),home=places(before);
  assert.deepEqual(Object.keys(home),['mira','oren']);assert.equal(before.scene.guide,undefined);clear(before);
  for(const id of [undefined,'mira','oren'] as const){
   const asked=id?act(site,'chime:ask:'+id):site,now=staged(asked);
   const missed=act(asked,'chime:roll',1);
   if(id){
    assert.equal(now.scene.guide?.id,id);assert.deepEqual(now.scene.enterFrom,home[id]);clear(now);clearPath(now);
    assert.deepEqual(places(staged(missed)),places(now),'a miss moves nobody');
   }
   for(const result of [act(asked,'chime:people'),act(asked,'chime:proof'),act(asked,'chime:roll'),...(id==='oren'?[act(missed,'chime:people')]:[act(missed,'chime:lost')])]){
    const after=staged(result);
    assert.equal(after.j.stage,'result');assert.deepEqual(places(after),home);clear(after);
    assert.deepEqual(after.scene.hero.position,before.scene.hero.position);
   }
   for(const shot of [now,staged(missed)]){
    assert.deepEqual(shot.scene.hero.position,before.scene.hero.position);assert.deepEqual(shot.scene.host,before.scene.host);
    for(const a of shot.scene.waiting)assert.deepEqual(a.position,home[a.id]);
   }
  }
 }
});
test('All nine travelers find the company already there, and only the one addressed steps in',()=>{
 assert.equal(new Set(guests.map(s=>publicSave(s).journey!.guest!.name)).size,9);
 for(const guest of guests){
  const before=staged(guest),home=places(before);
  assert.deepEqual(Object.keys(home),['mira','oren']);clear(before);
  assert.deepEqual(places(staged(act(guest,'chime:meet:lesson'))),home);
  const reply=staged(act(guest,'chime:meet:bond')),{guide,waiting,enterFrom,hero,host}=reply.scene;
  assert.ok(guide);assert.equal(waiting.length,1);assert.deepEqual(enterFrom,home[guide.id]);assert.deepEqual(waiting[0].position,home[waiting[0].id]);
  assert.deepEqual([hero.position,host],[before.scene.hero.position,before.scene.host]);clear(reply);clearPath(reply);
  const lost=structuredClone(guest);lost.party.find(a=>a.id===guide.id)!.hp=0;
  assert.deepEqual(staged(lost).scene.company.map(a=>a.id),[waiting[0].id]);
 }
});
test('In the pigeon loft the writer walks from their place to the desk while the other stays',()=>{
 const loft=lofts[0],before=staged(loft),home=places(before);
 assert.equal(before.j.stop,'roost');assert.deepEqual(Object.keys(home),['mira','oren']);clear(before);
 assert.deepEqual(places(staged(act(loft,'chime:mail:home'))),home);
 for(const id of ['mira','oren'] as const){
  const sent=staged(act(loft,'chime:mail:'+id));
  assert.equal(steppingIn(sent.j),id);assert.deepEqual(sent.scene.enterFrom,home[id]);
  assert.deepEqual(sent.scene.waiting.map(a=>a.position),[home[id==='mira'?'oren':'mira']]);
  assert.deepEqual([sent.scene.hero.position,sent.scene.host],[before.scene.hero.position,before.scene.host]);clear(sent);clearPath(sent);
 }
});
test('Speech waits for one arrival, and never for a reload, a result or an answer without a helper',()=>{
 const turn=(s:Save,id:string,roll=20)=>{const next=act(s,id,roll),before=publicSave(s),after=publicSave(next);return {next,key:calledForward(after,{before,after}),reloaded:calledForward(publicSave(next),null),stale:calledForward(publicSave(next),{before,after})};};
 for(const [from,id] of [[sites[0],'chime:ask:mira'],[guests[0],'chime:meet:bond'],[lofts[0],'chime:mail:oren']] as const){
  const {next,key,reloaded,stale}=turn(from,id);
  assert.equal(key,next.id+':'+next.revision);assert.equal(reloaded,'');assert.equal(stale,'');
 }
 const helped=act(sites[0],'chime:ask:oren');
 for(const roll of [1,20])assert.equal(turn(helped,'chime:roll',roll).key,'');
 assert.equal(turn(sites[0],'chime:people').key,'');
 assert.equal(turn(guests[0],'chime:meet:lesson').key,'');assert.equal(turn(lofts[0],'chime:mail:home').key,'');
 assert.equal(turn(act(guests[0],'chime:meet:bond'),'chime:meet:return').key,'');
});
