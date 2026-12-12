import {revealedScene} from './playback-scene.js';
import {isInitiative} from './playback-steps.js';
import type {PublicSave,PresentationFrame} from '../shared/types.js';
type Turn=PublicSave['turn'];
/** A turn may only name someone who fights: the narrator's closing line (#94) carries no turn, and tactical controls need the actor's record. */
const combatant=(save:Pick<PublicSave,'tactical'|'party'|'enemies'>,id?:string)=>!!id&&[...save.party,...save.enemies].some(a=>a.id===id)&&(!save.tactical||!!save.tactical.actors[id]);
function turnFor(save:Pick<PublicSave,'tactical'|'party'|'enemies'>,turn:Turn|undefined,actorId?:string):Turn{
 if(!turn)return null;if(combatant(save,actorId))return {...turn,actorId:actorId!};return combatant(save,turn.actorId)?turn:null;
}
// Curated logs initiative before projecting cells onto actors. Only use the committed
// formation when initiative finishes the action, so later movement or HP cannot leak.
const openingTurn=(after:PublicSave,frames:PresentationFrame[],index:number)=>
 !!after.tactical&&!!after.turn&&isInitiative(frames[index])&&frames.slice(index+1).every(isInitiative);
/** The visible save while a step's dice are in the air. Its frames are committed outcomes; nothing here rolls or writes game state. */
export function playbackStartSave(before:PublicSave,after:PublicSave,frames:PresentationFrame[],index:number):PublicSave{
 const frame=frames[index],previous=index?frames[index-1]:null,room=frame.sceneId===before.scene.id?before:after;
 if(openingTurn(after,frames,index))return {...room,mode:after.mode,party:after.party,enemies:after.enemies,tactical:after.tactical,turn:turnFor(after,after.turn),actions:[],logs:before.logs};
 // The first frame can already contain the attack's final HP. Keep the same-room opponents
 // from the pre-action save until reveal, but show new combatants when initiative starts.
 const enemies=previous?.enemies.length?previous.enemies:!previous&&room===before&&before.enemies.length?before.enemies:frame.enemies;
 // Echo can move an actor and attack in one frame. Use the roll for the approach.
 // Carry over only the actor's destination. HP, reactions and other results wait.
 const approach=!room.tactical&&room.scene.id===before.scene.id&&frame.log.check?.kind==='attack'
  ?[...frame.party,...frame.enemies].find(a=>a.id===frame.actorId):undefined;
 const entering=(actors:PublicSave['party'])=>approach?actors.map(a=>a.id===approach.id?{...a,position:approach.position}:a):actors;
 const visible={...room,activeReaction:frame.log.actionKind==='reaction'?frame.actorId:undefined,mode:frame.mode??room.mode,actions:[],party:entering(previous?.party??before.party),enemies:entering(enemies),logs:before.logs};
 // A frame without a turn keeps none, unless a combatant speaks it (initiative is rolled before the first turn opens).
 const turn=frame.turn??(combatant(after,frame.actorId)?after.turn:null);
 return {...visible,turn:turnFor(visible,turn,frame.actorId)};
}
/** The visible save once a step (one frame, or a run of initiative rolls) has landed. */
export function playbackRevealSave(before:PublicSave,after:PublicSave,frames:PresentationFrame[],index:number,last:number):PublicSave{
 const start=playbackStartSave(before,after,frames,index),frame=frames[index],final=frames[last],group=frames.slice(index,last+1);
 const revealed={...start,scene:revealedScene(before,after,final,last===frames.length-1),logs:[...before.logs,...group.map(f=>f.log)]};
 if(openingTurn(after,frames,index))return revealed;
 const visible={...revealed,tactical:final.tactical??start.tactical,party:final.party,enemies:final.enemies};
 const turn=frame.turn??(combatant(after,frame.actorId)?after.turn:null);
 return {...visible,turn:turnFor(visible,turn,group.length>1?(final.turn??after.turn)?.actorId??final.actorId:final.actorId)};
}
