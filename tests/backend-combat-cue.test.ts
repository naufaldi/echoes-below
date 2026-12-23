import {test} from 'node:test';
import assert from 'node:assert/strict';
import {type WorldCue,cueFor,startBeat,combatOffset,tickCue,timeCue,reactionFor} from '../client/combat-cue.js';
import type {Actor} from '../shared/types.js';
const actor=(id:string,name:string,hp:number,side='enemy')=>({id,name,hp,side,maxHp:10,position:[0,0]} as unknown as Actor);
test('echo enemy attacks name their weapon and duplicate enemies keep their numbered labels',()=>{
 const party=actor('hero','Alden',16,'party'),a=actor('g-a','Goblin guard',8),b=actor('g-b','Goblin guard',8);
 assert.equal(cueFor('log-4','g-b','melee','Goblin guard 2 attacks Alden with rusty blade: miss.',[party,a,b],[party,a,b]).missTargetId,'hero');
 assert.equal(cueFor('log-5','hero','melee','Alden attacks Goblin guard 2: miss.',[party,a,b],[party,a,b]).missTargetId,'g-b');
});
test('an Echo attack log without a saved cue still presents a scout shot or an adept spell',()=>{
 const scout={...actor('mira','Mira',30,'party'),classId:'scout'} as Actor,adept={...actor('hero','Alden',20,'party'),classId:'adept'} as Actor,skeleton={...actor('s1','Bound skeleton',19),classId:'skeleton'} as Actor;
 assert.equal(cueFor('log-6','mira',undefined,'Mira attacks Bound skeleton: 6 damage.',[scout,skeleton],[scout,{...skeleton,hp:13}]).kind,'ranged');
 assert.equal(cueFor('log-7','hero',undefined,'Alden attacks Bound skeleton: miss.',[adept,skeleton],[adept,skeleton]).kind,'spell');
 assert.equal(cueFor('log-8','s1',undefined,'Bound skeleton attacks Mira: miss.',[scout,skeleton],[scout,skeleton]).kind,'melee');
 assert.equal(cueFor('log-9','mira',undefined,'Mira guards.',[scout],[scout]).kind,undefined);
 assert.equal(cueFor('log-10','mira','item','Mira attacks Bound skeleton: miss.',[scout,skeleton],[scout,skeleton]).kind,'item');
});

import {movementFor,performance,performanceClip} from '../client/character-performance.js';
import {PROJECTILE_FLIGHT_SECONDS} from '../client/projectile-presentation.js';
const socket=()=>({releaseSeconds:17/30});
const elf={...actor('hero','Lane',16,'party'),classId:'scout',potions:2,guard:false} as Actor;
const goblin={...actor('foe','Cook',10),classId:'goblin',guard:false} as Actor;
const result={kind:'attack',actorId:'hero',targetId:'foe',skill:'attack',sides:20,natural:1,modifier:3,total:4,dc:12,success:false} as const;
test('a saved target owns the miss even with conflicting words, and guards and dodges are different reactions',()=>{
 const other={...goblin,id:'extra',name:'Tom'},cast=[elf,goblin,other];
 const cue=timeCue(cueFor('a','hero',undefined,'Lane attacks Tom: miss.',cast,cast,result),cast,false,socket);
 assert.deepEqual(cue.changes,[]);assert.equal(cue.targetId,'foe');assert.equal(cue.missTargetId,'foe');assert.equal(cue.style,'arrow');
 assert.equal(cue.impact,17/30+PROJECTILE_FLIGHT_SECONDS);
 assert.deepEqual(movementFor(elf,cue),{key:'a',kind:'ranged',delay:0,damage:0});
 assert.equal(movementFor(other,cue),undefined);
 assert.deepEqual(reactionFor(cue,goblin),{kind:'dodge',delay:cue.impact-.22,damage:0});
 assert.equal(reactionFor(cue,{...goblin,guard:true})?.kind,'guard');
 const still=timeCue(cue,cast,true,socket);assert.equal(still.impact,0);assert.equal(reactionFor(still,goblin)?.delay,0);
});
test('attacks wait for contact, magic saves show the defender, and loading a save does not replay a strike',()=>{
 const cast=[elf,goblin],after=[elf,{...goblin,hp:0}];
 const hit=timeCue(cueFor('b','hero','melee','',cast,after,{...result,success:true}),after,false,socket);
 assert.deepEqual(hit.changes,[{actorId:'foe',delta:-10}]);
 assert.deepEqual(reactionFor(hit,goblin),{kind:'hit',delay:.51,damage:10});
 assert.equal(hit.missTargetId,undefined);assert.equal(movementFor(elf),undefined);
 const spell=timeCue(cueFor('c','hero','spell','',cast,cast,{...result,kind:'save',actorId:goblin.id,targetId:undefined,success:true}),cast,false,()=>({releaseSeconds:0}));
 assert.equal(spell.style,'spell');assert.equal(spell.missTargetId,goblin.id);
 assert.equal(spell.release,.48);assert.equal(reactionFor(spell,goblin)?.kind,'dodge');
});
test('a single turn can be a guard, a potion or a recovery, never an old attack',()=>{
 const guarded={...elf,guard:true},braced={combat:true,moving:false,talking:false};
 assert.equal(cueFor('d','hero',undefined,'',[elf],[guarded]).kind,'guard');
 const potion=cueFor('e','hero',undefined,'',[elf],[{...elf,potions:1,hp:22}]);
 assert.equal(potion.kind,'item');assert.deepEqual(potion.changes,[{actorId:'hero',delta:6}]);
 assert.equal(cueFor('f','hero','item','Lane uses Second Wind.',[elf],[elf]).kind,'recover');
 assert.equal(performance(guarded,braced),'braced');
 assert.equal(performance(guarded,{...braced,combat:false}),'rest');
 assert.equal(performance(guarded,{...braced,combat:false,moving:true}),'stroll');
 assert.equal(performance({...guarded,hp:0},{...braced,move:'guard'}),'death');
 for(const [pose,clip] of [['idle','Rest'],['walk','Walk'],['signature','Attack_Ranged'],['guard','Guard'],['dodge','Dodge'],['hit','Hit'],['item','Use_Item'],['talk','Talk']] as const){
  const state=performance(elf,{...braced,combat:false,pose});
  assert.equal(performanceClip(['Idle','Hit',clip],state,elf),clip);
 }
});

test('a camp activity never replaces movement, conversation, death or a combat beat',()=>{
 const acting={combat:false,moving:false,talking:false,activity:'investigate' as const};
 assert.equal(performance(elf,acting),'investigate');
 assert.equal(performanceClip(['Idle','Rest','Investigate'],'investigate',elf),'Investigate');
 assert.equal(performanceClip(['Idle','Rest'],'tend',elf),'Rest');
 assert.equal(performance(elf,{...acting,moving:true}),'stroll');
 assert.equal(performance(elf,{...acting,talking:true}),'talk');
 assert.equal(performance({...elf,hp:0},acting),'death');
 assert.equal(performance(elf,{...acting,combat:true,move:'dodge'}),'dodge');
});

test('critical and lethal feedback follows public attack flags and enemy HP crossings only',()=>{
 const cast=[elf,goblin],fallen=[elf,{...goblin,hp:0}];
 const crit={...result,success:true,natural:19,critical:true} as const;
 const hit=cueFor('crit','hero','melee','',cast,fallen,crit);
 assert.equal(hit.critical,true);assert.equal(hit.lethal,true);
 const ordinary=cueFor('ordinary','hero','melee','critical hit',cast,[elf,{...goblin,hp:2}],{...result,natural:20,success:true});
 assert.equal(ordinary.critical,false);assert.equal(ordinary.lethal,false);
 assert.equal(cueFor('later','hero','melee','',fallen,fallen).lethal,false);
 assert.equal(cueFor('party','foe','melee','',cast,[{...elf,hp:0},goblin]).lethal,false);
 assert.equal(cueFor('save','hero','spell','',cast,fallen,{...crit,kind:'save'}).critical,false);
});

test('the attacker reaches forward at impact, a dodge clears the shot and recoil settles back on the cell',()=>{
 const cue={...timeCue(cueFor('motion','hero','melee','',[elf,goblin],[elf,goblin],result),[elf,goblin],false,socket),elapsed:.51};
 assert.ok(combatOffset(cue,'melee',false)>0);
 assert.ok(combatOffset(cue,'dodge',false)<0);
 assert.equal(Math.abs(combatOffset(cue,'hit',true)),0);
 cue.elapsed+=.09;
 assert.ok(combatOffset(cue,'hit',true)<combatOffset(cue,'hit',false));
 assert.ok(combatOffset(cue,'guard',false)<0);
 cue.elapsed+=1;
 for(const kind of ['melee','dodge','hit','guard'] as const)assert.equal(Math.abs(combatOffset(cue,kind,true)),0);
});

test('rapid advance lands once and waits through contact even when motion changes',()=>{
 const shot={...timeCue(cueFor('shot','hero','ranged','',[elf,goblin],[elf,goblin],result),[elf,goblin],false,socket),elapsed:-1};
 let rolls=0,steps=0;
 const beat=startBeat(1250,settle=>{rolls++;shot.onSettled=settle;},()=>steps++,()=>assert.fail('normal completion'));
 beat.land();beat.land();beat.advance();beat.advance();
 assert.equal(tickCue(shot,shot.release,false,false),'launch');
 assert.equal(tickCue(shot,.01,true,false),undefined);
 assert.equal(steps,0);
 assert.equal(tickCue(shot,1,false,false),'contact');
 assert.equal(tickCue(shot,.01,false,true),undefined);
 assert.equal(steps,0);
 tickCue(shot,.16,true,true);
 assert.equal(steps,0);
 assert.equal(tickCue(shot,.68,false,true),undefined);
 assert.equal(steps,0);
 assert.equal(tickCue(shot,.02,false,true),undefined);
 assert.equal(steps,1);
 assert.equal(tickCue(shot,.5,false,true),undefined);
 assert.equal(tickCue(shot,1,false,true),'finish');
 beat.advance();beat.cancel();assert.equal(rolls,1);assert.equal(steps,1);
});

test('long frames and reduced motion still allow time to read before advancing',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const reduced of [true,false]){
  const after=[elf,{...goblin,hp:0}];
  const shot={...timeCue(cueFor('hit','hero','ranged','',[elf,goblin],after,{...result,success:true}),after,reduced,socket),elapsed:-1};
  let steps=0;
  const beat=startBeat(100,settle=>{shot.onSettled=settle;},()=>steps++,()=>assert.fail());
  t.mock.timers.tick(100);
  assert.equal(tickCue(shot,reduced?0:2,reduced,false),'both');
  assert.equal(tickCue(shot,1,reduced,false),undefined);
  tickCue(shot,.01,reduced,true);tickCue(shot,.84,reduced,true);
  if(reduced)beat.advance();
  assert.equal(steps,0);tickCue(shot,.02,reduced,true);
  if(!reduced){assert.equal(steps,0);beat.advance();}
  assert.equal(steps,1);
 }
});

test('queued advance holds floating results for reading but keeps guard brief',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const damage={changes:[{actorId:'foe',delta:-4}]};
 const cases:[Omit<WorldCue,'key'|'actorId'>,number,number][]=[
  [damage,.4,.85],[{...damage,critical:true},.58,.85],[{...damage,lethal:true},.85,.85],
  [{changes:[{actorId:'hero',delta:4}]},.4,.85],[{changes:[],missTargetId:'foe'},.4,.85],
  [{changes:[],kind:'guard'},.4,.15]
 ];
 for(const [feedback,normal,still] of cases){
  for(const reduced of [false,true]){
   const shot={...timeCue({key:'read',actorId:'hero',...feedback},[elf,goblin],reduced,socket),elapsed:-1};
   let steps=0;
   const beat=startBeat(100,settle=>{shot.onSettled=settle;},()=>steps++,()=>assert.fail());
   beat.land();beat.advance();beat.advance();
   assert.equal(tickCue(shot,0,reduced,false),'both');
   tickCue(shot,.01,reduced,true);
   const hold=reduced?still:normal;
   tickCue(shot,hold-.01,reduced,true);assert.equal(steps,0);
   tickCue(shot,.02,reduced,true);assert.equal(steps,1);
  }
 }
});
