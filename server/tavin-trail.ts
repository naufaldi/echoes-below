import type {Save} from './game.js';
import {absentAt,living} from './room-company.js';
import {roomFork} from './playstyle.js';

/** NAU-490: what led the party to the glassblower, on a page after the stall's recorded description. The ferry clue counts when it was read at all, since a missed reading still keeps the split sun. Without it, the glassblower knows Mira's face. */
export function stallTrail(s:Save){
 if(s.facts.some(f=>f.id==='evidence:archive-8'))return 'The split sun on the token from Tavin’s records is painted over her stall. The lamp holds a different token.';
 return living(s,'mira')?'The glassblower picks Mira out of the crowd and calls her over. Mira has her brother’s face, she says, and the token in the cracked lamp was his.':'The glassblower hears you ask after Tavin and calls you over to her bench. The token in the cracked lamp was his, she says.';
}
/** NAU-490: both stall routes hand over the lamp the Rootlift uses, on a page after the recorded outcome. Hurrying still leaves the refugee lamps broken. */
const LAMP_HANDOFF=['Last of all, she mends Tavin’s lamp, token and all, and hands it over with his map. The map ends at the lift down to the prison. The lamp shows roots behind stone.','She prises Tavin’s cracked lamp off the bench, token and all, and hands it over with his map. The map ends at the lift down to the prison. Cracked or not, the lamp still shows roots behind stone.'] as const;
export const lampHandoff=(room:string,choice:0|1)=>room==='market-2'?LAMP_HANDOFF[choice]:undefined;
/** NAU-494: in Curated a companion can die and stay dead. A dead Mira is never handed the map or promised a reunion; the party carries the map instead. */
const partyMap=(s:Save)=>!living(s,'mira')||s.flags['roots-4:choice:1']&&absentAt(s,'roots-4','mira');
/** NAU-494: on the evacuation plan Tavin rides up with the first group from his survey camp, the map ends with Mira (or with the party when she is dead), and he says how he will come back. A page after the recorded outcome, by who led the camp. */
const FIRST_GROUP={
 mira:'At the lift you fold the map into Mira’s hands. Tavin rides up with the first group and promises to bring the cage back down for the last of them.',
 oren:'At the lift Tavin folds his map into Mira’s hands before she has decided anything. He rides up with the first group and promises to bring the cage back down for the last of them.',
} as const;
const FIRST_GROUP_WITHOUT_MIRA={
 mira:'You keep the map. Tavin rides up with the first group and promises to bring the cage back down for the last of them.',
 oren:'At the lift Tavin leaves his map with you. He rides up with the first group and promises to bring the cage back down for the last of them.',
} as const;
export const firstGroupUp=(s:Save,room:string,choice:0|1)=>room==='roots-4'&&choice===1?(partyMap(s)?FIRST_GROUP_WITHOUT_MIRA:FIRST_GROUP)[roomFork(s,'roots-4')!.key as 'mira'|'oren']:undefined;
/** NAU-494: A Place Without Locks after the evacuation plan. Tavin comes back down for the last captives, and his map is already Mira’s, or still the party’s. Without Mira the channel plan's handover goes to the party. */
const CAGE_RETURNS='The last captives gather at the rootlift. The cage comes back down with Tavin in it, as he promised. His map is already in Mira’s coat. From deeper stone comes a choir with one voice missing.';
const CAGE_RETURNS_WITHOUT_MIRA='The last captives gather at the rootlift. The cage comes back down with Tavin in it, as he promised. His map is still with you. From deeper stone comes a choir with one voice missing.';
const HANDOVER_WITHOUT_MIRA='The last captives gather at the rootlift. Tavin presses his map into your hands. From deeper stone comes a choir with one voice missing.';
export function rootliftArrival(s:Save,room:string){
 if(room!=='roots-8')return;
 if(absentAt(s,room,'mira'))return s.flags['roots-4:choice:1']?CAGE_RETURNS_WITHOUT_MIRA:HANDOVER_WITHOUT_MIRA;
 if(!s.flags['roots-4:choice:1'])return living(s,'mira')?undefined:HANDOVER_WITHOUT_MIRA;
 if(!partyMap(s))return CAGE_RETURNS;
 return living(s,'mira')?CAGE_RETURNS_WITHOUT_MIRA.replace('His map is still with you.','His map is still with you. Mira holds out her hand for it and tucks it inside her coat.'):CAGE_RETURNS_WITHOUT_MIRA;
}
/** NAU-494: who goes up from A Place Without Locks, and where Mira (or the party, without her) can find him, on a page after the departure and the Rootlift letters. */
const LAST_CAGE=[
 'When the plates are cleared, Tavin rides up with the last captives. The lift is marked on the map in Mira’s coat, and he will be waiting at the top when she comes back up.',
 'Tavin rides up with the last captives, one hand raised until the dark takes the cage. The lift is marked on the map in Mira’s coat, and he will be waiting at the top when she comes back up.',
] as const;
const LAST_CAGE_WITHOUT_MIRA=[
 'When the plates are cleared, Tavin rides up with the last captives. The lift is marked on the map you carry, and he will be waiting at the top when you come back up.',
 'Tavin rides up with the last captives, one hand raised until the dark takes the cage. The lift is marked on the map you carry, and he will be waiting at the top when you come back up.',
] as const;
export const lastCageUp=(s:Save,room:string,choice:0|1)=>room==='roots-8'?(absentAt(s,room,'mira')?LAST_CAGE_WITHOUT_MIRA:LAST_CAGE)[choice]:undefined;
