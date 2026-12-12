import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import type {Actor} from '../shared/types.js';
import {cueFor,timeCue} from '../client/combat-cue.js';
import {performanceClip} from '../client/character-performance.js';
import {registerRangedSocket,rangedPresentation} from '../client/rogue-preview.js';
import {beatSounds} from '../client/audio-cues.js';
import {PROJECTILE_FLIGHT_SECONDS} from '../client/projectile-presentation.js';

test('Resonant bolt keeps its ranged cue and casts from the focus or Aras’s raised hand',()=>{
 const caster={id:'caster',classId:'adept',enemyRole:'resonant_adept'} as Actor;
 const saved={key:'bolt',actorId:caster.id,kind:'ranged' as const,targetId:'hero',changes:[]};
 for(const focus of [true,false]){
  const model=new Group(),hand=new Group(),tip=new Group();
  hand.name='hand_r';hand.position.set(1,2,3);model.add(hand);
  if(focus){tip.name='Cast_Release';tip.position.y=1;hand.add(tip);}
  const cleanup=registerRangedSocket(caster.id,model);
  try{
   const cue=timeCue(saved,[caster],false,rangedPresentation);
   assert.equal(cue.kind,'ranged');assert.equal(cue.style,'spell');
   assert.equal(cue.release,.48);assert.equal(cue.impact,.48+PROJECTILE_FLIGHT_SECONDS);
   assert.equal(beatSounds(cue).launch,'arcane');
   assert.deepEqual(rangedPresentation(caster.id,cue.style).origin()?.toArray(),[1,focus?3:2,3]);
   assert.equal(timeCue(saved,[caster],true,rangedPresentation).impact,0);
  }finally{cleanup();}
 }
});

test('Echo Rally and a scout Oren’s heal use recovery while casters still cast and potions take priority',()=>{
 for(const classId of ['guardian','scout','cleric','adept'] as const){
  const actor={id:'oren',classId,hp:8,potions:1} as Actor,healed={...actor,hp:12};
  const cue=cueFor('restored',actor.id,undefined,'Oren restores 4 health to Oren.',[actor],[healed]);
  assert.ok(cue.kind);
  assert.equal(performanceClip(['Idle','Victory',...(['cleric','adept'].includes(classId)?['Cast_Spell']:[])],cue.kind,actor),
   classId==='guardian'||classId==='scout'?'Victory':'Cast_Spell');
  assert.equal(cueFor('drink',actor.id,undefined,'Oren restores 4 health to Oren.',[actor],[{...healed,potions:0}]).kind,'item');
 }
});

test('a Bone Archer opportunity reaction reaches forward on contact without launching a shot',()=>{
 const archer={id:'archer',enemyRole:'bone_archer',classId:'skeleton'} as Actor;
 const clips=['Attack_Ranged','Guard','Idle'];
 const cue=timeCue({key:'reaction',kind:'melee',actorId:archer.id,targetId:'hero',changes:[]},[archer],false,rangedPresentation);
 assert.equal(cue.style,undefined);assert.equal(cue.impact,.51);
 assert.equal(performanceClip(clips,'melee',archer),'Guard');
 assert.equal(performanceClip(clips,'ranged',archer),'Attack_Ranged');
 assert.equal(performanceClip([...clips,'Attack_Melee'],'melee',archer),'Attack_Melee');
});
