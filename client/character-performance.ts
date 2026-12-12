import {animationClip,attackCue} from '../shared/animation-cues.js';
import type {Actor,AnimationCue,Entity,Scene} from '../shared/types.js';
import {reactionFor,type TimedCue} from './combat-cue.js';

export type Pose='idle'|'walk'|'signature'|'talk'|'guard'|'dodge'|'hit'|'item'|'letter'|'map'|'taste'|'share'|'press'|'listen'|'captive'|'injured'|'pour'|'worried'|'struggle';
const socialClips={seated:'Sit_Chair_Idle',pour:'Pour',tap:'Tap',reach:'Reach',press:'Press',struggle:'Struggle',worried:'Worried',investigate:'Investigate',tend:'Tend',letter:'Offer',map:'Unroll',captive:'Captive',injured:'Injured',taste:'Taste',share:'Share',listen:'Listen'} as const;
export type StoryPose=keyof typeof socialClips;
export type Activity=StoryPose|'braced';
export function witnessActivity(npc:Entity,scene:Scene):Activity|undefined{
 if(npc.id==='encounter'&&scene.id==='roots-4')return 'seated';
 if(npc.id==='guards'&&!scene.entities.some(e=>e.id==='passage'&&e.open))return 'braced';
 if(npc.id==='field-medic'&&scene.infirmary&&!scene.infirmary.rescued)return scene.infirmary.drained?'reach':'tap';
 if(npc.id==='vark')return 'press';
 if(npc.id==='scrit')return scene.mealShared?'share':'taste';
 if(npc.id==='courier')return scene.entities.some(e=>e.id==='gate'&&!e.open)?'captive':'injured';
 if(npc.id==='ink-apprentice'||npc.id==='apprentice'||npc.id==='ally:apprentice-testimony')return 'listen';
}
export type Motion=AnimationCue|StoryPose|'idle'|'talk'|'walk'|'guard'|'braced'|'recover'|'death'|'hit'|'rest'|'stroll';
type Performer=Pick<Actor,'id'|'guard'|'classId'|'hp'|'enemyRole'|'assetId'>;
export function movementFor(actor:Performer,cue?:TimedCue){
 if(!cue)return;
 const reaction=reactionFor(cue,actor);
 if(reaction)return {...reaction,key:cue.key};
 if(cue.actorId===actor.id&&cue.kind)return {key:cue.key,kind:cue.kind,delay:0,damage:0};
}
export function performance(actor:Performer,stage:{pose?:Pose|StoryPose;activity?:Activity;combat:boolean;moving:boolean;talking:boolean;move?:Motion}):Motion{
 const {pose,combat,moving,talking,move}=stage;
 if(pose)return pose==='signature'?(actor.enemyRole==='goblin_scout'||actor.enemyRole==='bone_archer'?'ranged':attackCue(actor.classId)):pose==='idle'?'rest':pose;
 if(actor.hp<=0)return 'death';
 if(move)return move;
 if(moving)return combat?'walk':'stroll';
 if(combat)return actor.guard?'braced':'idle';
 if(stage.activity==='captive'||stage.activity==='press'||stage.activity==='seated')return stage.activity;
 return talking?'talk':stage.activity??'rest';
}
function isStory(motion:Motion):motion is StoryPose{return Object.hasOwn(socialClips,motion);}
export function performanceClip(names:string[],motion:Motion,actor:Performer){
 const first=(...options:string[])=>options.map(n=>names.find(m=>m===n||m.endsWith('|'+n))).find(Boolean);
 const fallback=animationClip(names,'idle',actor);
 const rest=()=>first('Rest')??fallback??first('Unarmed_Idle');
 if(motion==='listen'&&actor.id==='hero')return first('Nod','Listen')??rest();
 if(isStory(motion))return first(socialClips[motion])??(motion==='struggle'?first('Worried'):motion==='pour'?first('Talk','Speak','Interact'):undefined)??rest();
 switch(motion){
  case 'talk':return first('Talk','Speak','Interact')??rest();
  case 'rest':return rest();
  case 'walk':return animationClip(names,'walk',actor)??first('Stroll')??rest();
  case 'stroll':return first('Stroll','Walking_B')??animationClip(names,'walk',actor)??rest();
  case 'guard':return first('Guard','Block','Block_Hit','Dodge','Duck','Hit')??fallback;
  case 'braced':return first('Guard_Idle','Blocking')??fallback;
  case 'recover':return first('Victory','Cheer','Interact','Nod')??fallback;
  case 'dodge':return first('Dodge','Dodge_Left','Dodge_Backward','Duck','Block')??fallback;
  default:return animationClip(names,motion,actor)??fallback;
 }
}
export const isPeaceful=(motion:Motion)=>isStory(motion)||motion==='rest'||motion==='talk'||motion==='stroll'||motion==='recover';
