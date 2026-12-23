import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cueFor} from '../client/combat-cue.js';
import type {Actor} from '../shared/types.js';
const actor=(id:string,name:string,hp:number,side='enemy')=>({id,name,hp,side,maxHp:10,position:[0,0]} as unknown as Actor);
test('a revealed beat reports hit point changes from saved frames only',()=>{
 const cue=cueFor('log-1','hero','melee','Alden attacks Goblin sentry: 4 damage.',[actor('hero','Alden',16,'party'),actor('g1','Goblin sentry',8)],[actor('hero','Alden',16,'party'),actor('g1','Goblin sentry',4)]);
 assert.deepEqual(cue.changes,[{actorId:'g1',delta:-4}]);assert.equal(cue.missTargetId,undefined);
});
test('a miss marks the named target and never the attacker',()=>{
 const before=[actor('hero','Alden',16,'party'),actor('g1','Goblin sentry',8)];
 const cue=cueFor('log-2','hero','spell','Alden attacks Goblin sentry: miss.',before,before);
 assert.equal(cue.missTargetId,'g1');assert.deepEqual(cue.changes,[]);
});
test('unrecognised phrasing shows no miss marker and healing is positive',()=>{
 const cue=cueFor('log-3','oren','item','Oren drinks a potion.',[actor('oren','Oren',10,'party')],[actor('oren','Oren',16,'party')]);
 assert.equal(cue.missTargetId,undefined);assert.deepEqual(cue.changes,[{actorId:'oren',delta:6}]);
});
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

import {advanceGate,combatOffset,tickCue,timeCue,reactionFor} from '../client/combat-cue.js';
import {movementFor,performance,performanceClip} from '../client/character-performance.js';
import {PROJECTILE_FLIGHT_SECONDS} from '../client/projectile-presentation.js';
const socket=()=>({releaseSeconds:17/30});
const elf={...actor('hero','Lane',16,'party'),classId:'scout',potions:2,guard:false} as Actor;
const goblin={...actor('foe','Cook',10),classId:'goblin',guard:false} as Actor;
const result={kind:'attack',actorId:'hero',targetId:'foe',skill:'attack',sides:20,natural:1,modifier:3,total:4,dc:12,success:false} as const;
test('a saved target owns the miss even with conflicting words, and guards and dodges are different reactions',()=>{
 const other={...goblin,id:'extra',name:'Tom'},cast=[elf,goblin,other];
 const cue=timeCue(cueFor('a','hero',undefined,'Lane attacks Tom: miss.',cast,cast,result),cast,false,socket);
 assert.equal(cue.targetId,'foe');assert.equal(cue.missTargetId,'foe');assert.equal(cue.style,'arrow');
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
 assert.deepEqual(reactionFor(hit,goblin),{kind:'hit',delay:.51,damage:10});
 assert.equal(hit.missTargetId,undefined);assert.equal(movementFor(elf),undefined);
 const spell=timeCue(cueFor('c','hero','spell','',cast,cast,{...result,kind:'save',actorId:goblin.id,targetId:undefined,success:true}),cast,false,()=>({releaseSeconds:0}));
 assert.equal(spell.style,'spell');assert.equal(spell.missTargetId,goblin.id);
 assert.equal(spell.release,.48);assert.equal(reactionFor(spell,goblin)?.kind,'dodge');
});
test('a single turn can be a guard, a potion or a recovery, never an old attack',()=>{
 const guarded={...elf,guard:true},braced={combat:true,moving:false,talking:false};
 assert.equal(cueFor('d','hero',undefined,'',[elf],[guarded]).kind,'guard');
 assert.equal(cueFor('e','hero',undefined,'',[elf],[{...elf,potions:1}]).kind,'item');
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

test('reduced motion makes even a lethal shot immediate and settles after a brief still result',()=>{
 const before=[elf,goblin],after=[elf,{...goblin,hp:0}];
 const shot={...timeCue(cueFor('still','hero','ranged','',before,after,{...result,success:true}),after,true,socket),elapsed:-1};
 assert.equal(tickCue(shot,0,true,false),'both');
 assert.equal(tickCue(shot,.01,true,true),undefined);
 assert.equal(tickCue(shot,.16,true,true),'settle');
});

test('a long frame fires launch and impact once and still gives contact time on screen',()=>{
 const shot={...timeCue(cueFor('long','hero','ranged','',[elf,goblin],[elf,goblin],result),[elf,goblin],false,socket),elapsed:-1};
 assert.equal(tickCue(shot,2,false,false),'both');
 assert.equal(tickCue(shot,1,false,false),undefined);
 assert.equal(tickCue(shot,.01,false,true),undefined);
 assert.equal(tickCue(shot,.41,false,true),'settle');
 assert.equal(tickCue(shot,.41,false,true),undefined);
 assert.equal(tickCue(shot,1,false,true),'finish');
});

test('rapid advance waits for the revealed outcome once, skip discards it and slow reading adds no wait',()=>{
 let steps=0;
 const next=()=>{steps++;},fast=advanceGate(next);
 fast.request();fast.request();assert.equal(steps,0);
 fast.settle();fast.settle();fast.request();assert.equal(steps,1);
 const skipped=advanceGate(next);
 skipped.request();skipped.cancel();skipped.settle();assert.equal(steps,1);
 const slow=advanceGate(next);
 slow.settle();assert.equal(steps,1);slow.request();assert.equal(steps,2);
});
