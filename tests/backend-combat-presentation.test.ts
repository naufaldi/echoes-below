import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {initiativeRows,playbackSteps} from '../client/playback-steps.js';
import {playbackStartSave,playbackRevealSave} from '../client/playback-save.js';
import {checkTag,storyLines,tagText} from '../client/story-pages.js';
import type {OutcomeCheck,Roll} from '../shared/types.js';

function cookfire(classId:'guardian'|'scout'|'cleric',curated=true){
 let s=createSave({name:'Wren',classId,raceId:'elf',appearanceId:'moss',backgroundId:'envoy',campaign:'seventh-chime',...(curated?{rulesVersion:CURATED_RULES_VERSION}:{})});
 for(const id of ['chime:pass','enter',...(curated?['counterweight:read','counterweight:pawl','counterweight:weight','counterweight:pin','quick']:['ledge'])])s=applyAction(s,id,n=>n);
 return s;
}

for(const curated of [true,false])test(`${curated?'Curated':'Echo'} initiative ties follow the committed turn order without reordering playback`,()=>{
 const s=cookfire(curated?'scout':'guardian',curated);
 let i=0;
 const p=publicSave(applyAction(s,'fight',n=>curated?n:[14,12,14,14,14][i++]??1));
 const frames=p.presentation!,snapshot=structuredClone(frames),[start,end]=playbackSteps(frames)[0];
 const group=frames.slice(start,end+1),order=p.turn!.order;
 assert.equal(order[0],curated?'guard-2':'mira');
 assert.deepEqual(initiativeRows(group,order).map(r=>r.id),order);
 assert.deepEqual(frames,snapshot);
 assert.deepEqual(initiativeRows(group).map(r=>r.id),curated?['hero','mira','guard-2','guard-1','oren']:group.map(f=>f.actorId),'sort by total and keep ties stable on old saves');
});

test('Curated initiative places everyone on the first turn grid throughout a three-way tie',()=>{
 const s=cookfire('scout'),before=publicSave(s),after=publicSave(applyAction(s,'fight',n=>n));
 const frames=after.presentation!,snapshot=structuredClone(frames),[index,last]=playbackSteps(frames)[0];
 assert.deepEqual(frames.filter(f=>f.log.rolls[0].total===23).map(f=>f.actorId),['hero','mira','guard-2']);
 assert.equal(after.turn!.actorId,'guard-2');
 const start=playbackStartSave(before,after,frames,index),reveal=playbackRevealSave(before,after,frames,index,last);
 for(const view of [start,reveal]){
  assert.deepEqual(view.tactical!.cells,after.tactical!.cells);
  for(const actor of [...after.party,...after.enemies]){
   const placed=[...view.party,...view.enemies].find(a=>a.id===actor.id)!;
   assert.deepEqual(placed.position,actor.position,actor.id);
   assert.equal(placed.hp,actor.hp);
  }
  assert.deepEqual(view.turn,after.turn);
  assert.deepEqual(view.actions,[]);
 }
 assert.deepEqual(start.logs,before.logs);
 assert.deepEqual(reveal.logs,[...before.logs,...frames.map(f=>f.log)]);
 assert.deepEqual(frames,snapshot);
});

test('a helped Scout hit includes Sneak Attack in combat and journal damage',()=>{
 let i=0,s=applyAction(cookfire('scout'),'fight',()=>[16,20,1,1,1][i++]??1);
 for(const id of ['tactical:takeover','tactical:move:3,5','tactical:help:guard-1','tactical:end'])s=applyAction(s,id,n=>n);
 const p=publicSave(applyAction(s,'tactical:attack:guard-1',n=>n===20?15:2)),log=p.presentation![0].log;
 assert.equal(s.enemies[0].hp-p.enemies[0].hp,7);
 assert.equal(tagText(checkTag(log.check!,log.rolls,p,{short:true,named:false})),'Attack · 20 vs AC 13 · Advantage · 7 dmg');
 assert.match(tagText(storyLines([log],p,{rollTags:true})[0].tag!),/7 damage$/);
});

test('Sacred Flame damages on a failed save, while an evasion and a missed attack cause no damage',()=>{
 for(const [role,die,loss] of [['cleric',1,1],['cleric',20,0],['scout',1,0]] as const){
  let i=0;
  const s=applyAction(cookfire(role),'fight',()=>i++===0?20:1);
  const p=publicSave(applyAction(s,'tactical:attack:guard-1',()=>die)),log=p.presentation![0].log;
  assert.equal(s.enemies[0].hp-p.enemies[0].hp,loss);
  const tag=tagText(checkTag(log.check!,log.rolls,p));
  if(loss)assert.match(tag,/1 damage$/);else assert.doesNotMatch(tag,/damage/);
 }
});

test('use recorded damage totals once, including scaling and already reduced damage, excluding bonus and concentration rolls',()=>{
 const attack:OutcomeCheck={kind:'attack',actorId:'hero',skill:'attack',natural:20,sides:20,modifier:6,total:26,dc:13,critical:true,success:true};
 const cast={party:[],enemies:[]};
 const rolls:Roll[]=[
  {purpose:'Attack',sides:20,values:[20],kept:20,modifier:6,total:26},
  {purpose:'Bless',sides:4,values:[1],kept:1,modifier:0,total:1},
  {purpose:'Damage',sides:10,values:[3,4],kept:7,modifier:0,total:7},
  {purpose:'Fire Bolt scaling',sides:10,values:[2,5],kept:7,modifier:0,total:7},
  {purpose:'Concentration',sides:20,values:[11],kept:11,modifier:1,total:12}
 ];
 assert.match(tagText(checkTag(attack,rolls,cast,{named:false})),/Critical · 14 damage$/);
 const save:OutcomeCheck={kind:'save',actorId:'hero',skill:'dexterity',natural:15,sides:20,modifier:2,total:17,dc:13,success:true};
 const half:Roll={purpose:'Half damage',sides:8,values:[7],kept:7,modifier:0,total:3};
 assert.match(tagText(checkTag(save,[half],cast,{named:false})),/3 damage$/);
});
