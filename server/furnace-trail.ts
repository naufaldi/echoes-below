import type {Save} from './game.js';

/** NAU-493: the market furnace shows no flame at the Cinder Gate, yet it has never stopped working. On a page after the gate's recorded description, so the gate and the chapter III title page keep their recorded narration. */
export const FURNACE_AT_GATE='The furnace mouth holds no flame, yet heat rolls off its iron and the market stays warm. No one is feeding it.';
/** NAU-493: the furnace's own young engineer shows the party where its draw goes, from whichever way the party settled the well. On a page after the Furnace Heart's recorded description. */
const ENGINEER=[
 'With the council’s cooling pipe shut, the furnace runs hot and never slackens. The young engineer who tends it lifts a grate in the floor and shows you where its draw goes down, toward the prisoners far below.',
 'The guilds’ filter keeps the well clean and the furnace working. The young engineer who tends the furnace kneels by the filter’s outflow, lifts a grate in the floor and shows you where its draw goes down, toward the prisoners far below.',
] as const;
export function furnaceArrival(s:Save){
 if(s.sceneId==='market-1')return FURNACE_AT_GATE;
 if(s.sceneId!=='market-6')return;
 if(s.flags['market-4:choice:0'])return ENGINEER[0];
 if(s.flags['market-4:choice:1'])return ENGINEER[1];
}
