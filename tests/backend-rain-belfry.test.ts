import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {belfryBeat,cue,throwPlaque,wrap} from '../client/rooms/briarwatch/rim.js';

const game=createSave({campaign:'seventh-chime',name:'Kes',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moss'});
const site=applyAction(game,'chime:go:belfry',()=>4);
const missed=applyAction(structuredClone(site),'chime:roll',()=>1);
const beat=(save:typeof site)=>belfryBeat(publicSave(save).journey!);

test('The beam shears on a miss without losing the rim or releasing Kes',()=>{
 assert.equal(beat(site),'hanging');assert.equal(beat(missed),'sheared');
 const end=cue(beat(site),beat(missed),2);
 assert.equal(end.split,1);assert.equal(end.release,0);
 const middle=new Group(),move=throwPlaque(3,beat(site),beat(missed));
 move(middle,0);const start=middle.position.clone();move(middle,2);
 assert.ok(middle.visible&&middle.position.y<start.y-.1&&middle.position.y>1);
});

test('The last pull starts from the split strip and leaves the same tableau as a reload',()=>{
 for(const outcome of ['people','proof','lost','both'] as const){
  const base=outcome==='both'?site:missed;
  const after=applyAction(structuredClone(base),'chime:'+(outcome==='both'?'roll':outcome),()=>20);
  const from=beat(base),to=beat(after);assert.equal(to,outcome);
  const neck=new Group();neck.position.set(-1.56,1.38,-1.38);neck.rotation.y=.41;
  const points=Array.from({length:7},(_,i)=>{
   const p=new Group(),before=new Group(),reload=new Group();
   if(to==='both')neck.add(p,reload);
   const fly=throwPlaque(i,from,to);
   throwPlaque(i,from,from)(before,2);fly(p,0);
   assert.ok(p.getWorldPosition(new Vector3()).distanceTo(before.position)<1e-6);
   fly(p,2);throwPlaque(i,to,to)(reload,2);
   assert.ok(p.position.distanceTo(reload.position)<1e-6);
   assert.equal(p.visible,to!=='lost');assert.equal(p.visible,reload.visible);
   return p.position;
  });
  if(to==='both')assert.ok(points.every(p=>p.length()<.36&&p.y<0));
  if(to==='proof')assert.ok(points.every(p=>p.distanceTo(wrap)<.46));
  if(to==='people')assert.ok(points.every((p,i)=>p.y<.06&&points.slice(i+1).every(q=>p.distanceTo(q)>.26)));
 }
});
