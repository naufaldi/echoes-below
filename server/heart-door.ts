import type {Save} from './game.js';
import {tally} from './chime.js';

/** NAU-506: with three lanterns and three testimonies the Row's doorway at the last bell needs the Heart's circuit closed (choice 0); the shared watch keeps the completed circuit working but never closes it. Said only to a Chime party holding both, so no other run hears of a doorway. */
export const HEART_DOOR={
 close:'With three lanterns and three testimonies, only a closed circuit lets the Row choose its doorway at the last bell.',
 watch:'The completed circuit carries the weight while the watch stands, but it is never closed.',
 loss:'the Row’s doorway at the last bell, which needs a closed circuit',
 missed:'The watch would leave the circuit unclosed and the Row’s doorway shut.',
 fight:'Defeat the defenders, and closing the circuit is still yours to choose.',
 recover:'Win, and you can still close the circuit.',
 watched:'The six stones carry the weight, and the watch keeps a living hand at the core. The circuit works, but it is not closed. The doorway your lanterns and testimony were opening stays shut. The Row’s other answers still wait at the last bell.',
};
export function doorAtStake(s:Save,room:string=s.sceneId){
 if(room!=='depth-7'||!s.chime)return false;
 const {lanterns,proof}=tally(s.chime);
 return lanterns>=3&&proof>=3;
}
