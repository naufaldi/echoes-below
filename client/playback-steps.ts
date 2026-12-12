import type {PresentationFrame} from '../shared/types.js';
import {actorDisplayName} from '../shared/visual-identity.js';

/** The two rulesets break ties differently. Read the committed order and
 * leave the chronological snapshots intact for movement, HP and narration. */
export function initiativeRows(group:PresentationFrame[],order?:readonly string[]){
 const rank=new Map(order?.map((id,i)=>[id,i]));
 return group.map(f=>{
  const actor=[...f.party,...f.enemies].find(a=>a.id===f.actorId);
  return {id:f.actorId,name:actor?actorDisplayName(actor,f.enemies):f.actorId,roll:f.log.rolls[0]};
 }).sort((a,b)=>b.roll.total-a.roll.total||(rank.get(a.id)??rank.size)-(rank.get(b.id)??rank.size));
}
export const isInitiative=(f?:PresentationFrame)=>f?.log.rolls[0]?.purpose.toLowerCase()==='initiative';
/** Consecutive initiative rolls play as one step: they are already saved, and one confirmation per combatant only delays the first turn. */
export function playbackSteps(frames:PresentationFrame[]):[number,number][]{
 const steps:[number,number][]=[];
 for(let i=0;i<frames.length;i++){let end=i;if(isInitiative(frames[i]))while(isInitiative(frames[end+1]))end++;steps.push([i,end]);i=end;}
 return steps;
}
