import {actorDisplayName} from '../shared/visual-identity.js';
import {attackCue} from '../shared/animation-cues.js';
import type {Actor,AnimationCue,OutcomeCheck} from '../shared/types.js';
import {projectileStyle,PROJECTILE_FLIGHT_SECONDS} from './projectile-presentation.js';

/** One revealed playback beat. A replay of the log history is never a new cue. */
export interface WorldCue {lethal?:boolean;critical?:boolean;onSettled?:()=>void;key:string;actorId:string;kind?:AnimationCue|'guard'|'recover';changes:{actorId:string;delta:number}[];missTargetId?:string;targetId?:string;}
export interface TimedCue extends WorldCue {style?:ReturnType<typeof projectileStyle>;release:number;impact:number}
export interface RunningCue extends TimedCue {elapsed:number;contactAt?:number;readingHold?:boolean;settled?:boolean}

/** Negative initial time distinguishes an immediate release from an already played one. */
export function tickCue(cue:RunningCue,dt:number,reduced:boolean,contactVisible:boolean){
 const previous=cue.elapsed;
 cue.elapsed=Math.max(0,previous)+dt;
 if(previous<cue.release&&cue.elapsed>=cue.release)return cue.elapsed>=cue.impact?'both':'launch';
 if(previous<cue.impact&&cue.elapsed>=cue.impact)return 'contact';
 if(!contactVisible)return;
 cue.contactAt??=cue.elapsed;
 const age=cue.elapsed-cue.contactAt;
 // Keep the full reading window even if motion is restored during contact.
 if(reduced&&(cue.changes.length||cue.missTargetId))cue.readingHold=true;
 const hold=cue.readingHold?.85:reduced?.15:cue.lethal?.85:cue.critical?.58:.4;
 if(!cue.settled&&age>=hold){cue.settled=true;cue.onSettled?.();return;}
 if(age>1.6)return 'finish';
}

/** A press lands the die once. Further presses wait for visible contact.
 * Cleanup after normal advance leaves the impact ringing. */
export function startBeat(delay:number,reveal:(settle:()=>void)=>void,next:()=>void,silence:()=>void){
 let phase:'rolling'|'waiting'|'pending'|'ready'|'closed'='rolling';
 let timer=setTimeout(land,delay);
 function land(){if(phase!=='rolling')return;phase='waiting';clearTimeout(timer);reveal(settle);}
 function finish(){phase='closed';clearTimeout(timer);next();}
 function settle(){if(phase==='pending')finish();else if(phase==='waiting')phase='ready';}
 function advance(){
  if(phase==='ready')return finish();
  // A suspended canvas must never strand the reader.
  if(phase==='waiting'){phase='pending';timer=setTimeout(settle,3000);}
 }
 function cancel(){if(phase==='closed')return;phase='closed';clearTimeout(timer);silence();}
 return {land,advance,cancel};
}

// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 50, limit 40); shrink it, never grow it
export function cueFor(key:string,actorId:string,kind:AnimationCue|undefined,text:string,before:Actor[],after:Actor[],check?:OutcomeCheck):WorldCue{
 const changes=after.flatMap(a=>{const old=before.find(b=>b.id===a.id);return old&&old.hp!==a.hp?[{actorId:a.id,delta:a.hp-old.hp}]:[];});
 const prev=before.find(a=>a.id===actorId),actor=after.find(a=>a.id===actorId)??prev;
 const attack=check?.kind==='attack'&&check.actorId===actorId?check:undefined;
 const checked=attack&&after.find(a=>a.id===attack.targetId&&a.id!==actorId);
 const saved=kind==='spell'&&check?.kind==='save'&&check.actorId!==actorId?after.find(a=>a.id===check.actorId):undefined;
 // Older saves name the target only in the transcript. Match the longest numbered name.
 const named=!check?/ attacks (.+?):\s*miss\b/i.exec(text)?.[1]?.trim().toLowerCase():undefined;
 const enemies=after.filter(a=>a.side==='enemy');
 const fallback=named&&after.filter(a=>a.id!==actorId).map(a=>({id:a.id,name:actorDisplayName(a,enemies).toLowerCase()}))
  .filter(n=>named===n.name||named.startsWith(n.name+' with ')).sort((x,y)=>y.name.length-x.name.length)[0];
 const missTargetId=saved&&check?.success?saved.id:attack?.success===false?checked?.id:fallback?fallback.id:undefined;
 const targetId=checked?.id??saved?.id??missTargetId??changes.find(c=>c.actorId!==actorId&&c.delta<0)?.actorId;
 const potion=!!prev&&!!actor&&actor.potions<prev.potions;
 const heal=changes.some(c=>c.delta>0);
 // Echo Rally and Oren's automatic aid can come from a class without a casting pose.
 const aid=actor?.classId==='guardian'||actor?.classId==='scout'?'recover':'spell';
 const inferred=actor&&(attack||/ attacks /.test(text))?attackCue(actor.classId):actor?.guard&&prev&&!prev.guard?'guard':potion?'item':heal&&/ restores /.test(text)?aid:undefined;
 const action=kind==='item'&&!potion&&/second wind/i.test(text)?'recover':kind??inferred;
 const lethal=changes.some(c=>c.delta<0&&enemies.some(a=>a.id===c.actorId&&a.hp===0));
 const critical=!!(checked&&attack?.success&&attack.critical);
 return {key,actorId,kind:action,changes,missTargetId,targetId,lethal,critical};
}

/** A single timeline keeps the projectile, target and floating result together, even on a miss. */
export function timeCue(cue:WorldCue,actors:Actor[],reduced:boolean,socket:(id:string,style:'arrow'|'acid'|'venom'|'spell')=>{releaseSeconds:number;present?:boolean}):TimedCue{
 const source=actors.find(a=>a.id===cue.actorId);
 const style=source&&cue.targetId&&(cue.kind==='ranged'||cue.kind==='spell')?
  projectileStyle(cue.kind,source,source.enemyRole==='venom_stalker'&&socket(source.id,'venom').present):undefined;
 const release=style&&!reduced?socket(cue.actorId,style).releaseSeconds||(style==='spell'?.48:.38):0;
 const impact=reduced?0:style?release+PROJECTILE_FLIGHT_SECONDS:cue.kind==='melee'?.51:cue.kind==='item'||cue.kind==='recover'||cue.kind==='spell'?.48:0;
 return {...cue,style,release,impact};
}
type Movement=NonNullable<WorldCue['kind']>|'hit';
export function movementFor(actor:Pick<Actor,'id'|'guard'>,cue?:TimedCue):{key:string;kind:Movement;delay:number;damage:number}|undefined{
 if(!cue)return;
 const change=cue.changes.find(c=>c.actorId===actor.id);
 if(change&&change.delta<0)return {key:cue.key,kind:'hit',delay:cue.impact,damage:-change.delta};
 if(cue.missTargetId===actor.id)return {key:cue.key,kind:actor.guard?'guard':'dodge',delay:Math.max(0,cue.impact-.22),damage:0};
 if(cue.actorId===actor.id&&cue.kind)return {key:cue.key,kind:cue.kind,delay:0,damage:0};
}

/** Local displacement only. The animated model returns to its cell without moving
 * the tactical ring, changing facing, or drifting as turns accumulate. */
function pulse(t:number,peak:number,end:number){
 if(t<=0||t>=end)return 0;
 const x=t<peak?t/peak:(end-t)/(end-peak);
 return x*x*(3-2*x);
}
export function combatOffset(cue:RunningCue,kind:Movement,fallen:boolean){
 const t=cue.elapsed-cue.impact;
 switch(kind){
  case 'melee':return -.08*pulse(t+.48,.22,.4)+(cue.critical?.38:.27)*pulse(t+.22,.22,.56);
  case 'ranged':return -.08*pulse(cue.elapsed-cue.release,.06,.3);
  case 'hit':return -(fallen?.32:cue.critical?.29:.16)*pulse(t,.09,fallen?.8:.4);
  case 'dodge':return -.36*pulse(t+.22,.22,.54);
  case 'guard':return -.09*pulse(t,.07,.31);
  default:return 0;
 }
}
