import {revealedScene} from './playback-scene.js';
import {isInitiative} from './playback-steps.js';
import type {PublicSave,PresentationFrame} from '../shared/types.js';
type Turn=PublicSave['turn'];
/** A turn may only name someone who fights: the narrator's closing line (#94) carries no turn, and tactical controls need the actor's record. */
const combatant=(save:Pick<PublicSave,'tactical'|'party'|'enemies'>,id?:string)=>!!id&&[...save.party,...save.enemies].some(a=>a.id===id)&&(!save.tactical||!!save.tactical.actors[id]);
function turnFor(save:Pick<PublicSave,'tactical'|'party'|'enemies'>,turn:Turn|undefined,actorId?:string):Turn{
 if(!turn)return null;if(combatant(save,actorId))return {...turn,actorId:actorId!};return combatant(save,turn.actorId)?turn:null;
}
export function playbackViews(before:PublicSave,after:PublicSave,frames:PresentationFrame[],index:number,last:number){
 const frame=frames[index],final=frames[last],previous=frames[index-1],room=frame.sceneId===before.scene.id?before:after;
 const base={...room,actions:[],logs:before.logs};
 const revealed={scene:revealedScene(before,after,final,last===frames.length-1),logs:[...before.logs,...frames.slice(index,last+1).map(f=>f.log)]};
 // playbackSteps groups consecutive initiative rolls. Only a terminal group can
 // use the committed formation without leaking later movement or damage.
 if(after.tactical&&after.turn&&isInitiative(frame)&&last===frames.length-1){
  const start={...base,mode:after.mode,party:after.party,enemies:after.enemies,tactical:after.tactical,turn:turnFor(after,after.turn)};
  return {start,reveal:{...start,...revealed}};
 }
 // The first frame can already contain the attack's final HP. Keep the same-room opponents
 // from the pre-action save until reveal, but show new combatants when initiative starts.
 const enemies=previous?.enemies.length?previous.enemies:!previous&&room===before&&before.enemies.length?before.enemies:frame.enemies;
 // Echo can move an actor and attack in one frame. Use the roll for the approach.
 // Carry over only the actor's destination. HP, reactions and other results wait.
 const approach=!room.tactical&&room.scene.id===before.scene.id&&frame.log.check?.kind==='attack'
  ?[...frame.party,...frame.enemies].find(a=>a.id===frame.actorId):undefined;
 const entering=(actors:PublicSave['party'])=>approach?actors.map(a=>a.id===approach.id?{...a,position:approach.position}:a):actors;
 const visible={...base,activeReaction:frame.log.actionKind==='reaction'?frame.actorId:undefined,mode:frame.mode??room.mode,party:entering(previous?.party??before.party),enemies:entering(enemies)};
 const landed={...visible,...revealed,tactical:final.tactical??room.tactical,party:final.party,enemies:final.enemies};
 // A narrator line without a turn must not inherit a combatant from the next step.
 const turn=frame.turn??(combatant(after,frame.actorId)?after.turn:null);
 const actorId=last>index?(final.turn??after.turn)?.actorId??final.actorId:final.actorId;
 visible.turn=turnFor(visible,turn,frame.actorId);
 landed.turn=turnFor(landed,turn,actorId);
 return {start:visible,reveal:landed};
}
