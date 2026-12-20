import type {Save} from './game.js';
import {living} from './stone-handoffs.js';

/** NAU-490: what led the party to the glassblower, on a page after the stall's recorded description. The ferry clue counts when it was read at all, since a missed reading still keeps the split sun. Without it, the glassblower knows Mira's face. */
export function stallTrail(s:Save){
 if(s.facts.some(f=>f.id==='evidence:archive-8'))return 'The split sun on the token from Tavin’s records is painted over her stall. It led you straight to her bench.';
 return living(s,'mira')?'The glassblower picks Mira out of the crowd and calls her over. Mira has her brother’s face, she says, and the token in the cracked lamp was his.':'The glassblower hears you ask after Tavin and calls you over to her bench. The token in the cracked lamp was his, she says.';
}
/** NAU-490: both stall routes hand over the lamp the Rootlift uses, on a page after the recorded outcome. Hurrying still leaves the refugee lamps broken. */
const LAMP_HANDOFF=['Last of all, she mends Tavin’s lamp, token and all, and hands it over with his map. The map ends at the lift down to the prison. The lamp shows roots behind stone.','She prises Tavin’s cracked lamp off the bench, token and all, and hands it over with his map. The map ends at the lift down to the prison. Cracked or not, the lamp still shows roots behind stone.'] as const;
export const lampHandoff=(room:string,choice:0|1)=>room==='market-2'?LAMP_HANDOFF[choice]:undefined;
