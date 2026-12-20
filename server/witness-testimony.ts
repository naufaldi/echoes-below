import type {Save} from './game.js';
import {absentAt,living} from './room-company.js';

/** NAU-491: what the Witness Vault left travels on. Kept masks leave sealed testimony, copies of what the masks repeated; released masks leave only the recovered names and the party's own memory. Every line is its own page, so the recorded room pages and outcomes keep their narration. */
type Left='kept'|'released';
const left=(s:Save):Left=>s.flags['archive-5:choice:1']?'kept':'released';
const carried=(s:Save)=>!!s.flags['archive-8:choice:1'];
const FERRY_CHOICES:Record<Left,[string,string]>={
 kept:['Send the names and the sealed testimony to Briarwatch','Carry the sealed testimony to the market council'],
 released:['Send the recovered names to Briarwatch','Carry the recovered names to the market council'],
};
export const ferryChoices=(s:Save)=>FERRY_CHOICES[left(s)];
const FERRY:Record<Left,[string,string]>={
 kept:['The sealed testimony rides up with the names, as Oren promised: what the masks repeated, marked plainly as copies. No one above will mistake it for the travellers coming home.','You carry the sealed testimony with the names: what the masks repeated, kept as copies and packed as evidence. Oren’s promise to the families waits until the market council has answered.'],
 released:['The masks are silent, so no voice goes up with the pages. Only the names go up, written in your hand. What the masks said stays with you, the living people who heard it.','The masks are silent now. You carry the recovered names in your own hand, and what the masks said lives only in your memory. At the market, you are the living witnesses.'],
};
const COUNCIL:Record<Left,[string,string]>={
 kept:['The sealed testimony becomes the first exhibit of the market’s inquiry, read into its public record name by name and marked as copies. Oren asks that the pages go home to the families when the inquiry closes, and the clerk writes that down too.','The council signs for the sealed testimony and sends it up to Briarwatch with the first restitution, one payment to each family it names. Oren’s promise goes with it.'],
 released:['The names you carried become the first exhibit of the market’s inquiry, read into its public record one by one, with your account of what the masks said beside them.','The council signs for the names you carried and sends them up to Briarwatch with the first restitution, one payment to each family on the list.'],
};
/** After the Ferry of Names outcome: what went home or what the party carries. After the Council of Three outcome: where a carried packet goes. */
export function testimonyAfter(s:Save,room:string,choice:0|1){
 if(left(s)==='kept'){
  const alone=absentAt(s,'archive-5','oren');
  if(room==='archive-8'&&alone)return choice===0?'The sealed testimony rides up with the names. Each page is marked as a copy for the families.':'You carry the sealed testimony with the names, marked as copies and packed as evidence.';
  if(room==='market-7'&&carried(s)){
   if(choice===0&&!living(s,'oren'))return 'The sealed testimony becomes the first exhibit of the market’s inquiry. The clerk marks each page as a copy and takes down the families’ addresses.';
   if(choice===1&&alone)return 'The council signs for the sealed testimony and sends it up to Briarwatch with the first restitution, one payment to each family it names.';
  }
 }
 if(room==='archive-8')return FERRY[left(s)][choice];
 if(room==='market-7'&&carried(s))return COUNCIL[left(s)][choice];
}
const THEATRE={
 kept:'In your pack, the sealed testimony waits: what the masks repeated, copied from the missing travellers. If the troupe tells the truth tonight, it can read it aloud as what it is, a copy, and say every name.',
 released:'The masks are silent, but the names you carry are enough. If the troupe tells the truth tonight, it reads those names, and you tell what the masks said before they went quiet.',
 home:{kept:'The recovered names and the sealed testimony went home to Briarwatch, but you read every name at the ferry. If the troupe tells the truth tonight, the names will come from you: living witnesses, not masks.',released:'The recovered names went home to Briarwatch, but you read every one of them at the ferry. If the troupe tells the truth tonight, the names will come from you: living witnesses, not masks.'},
};
/** On arrival at the Ember Theatre, in either troupe: what the true testimony can be. */
export function theatreReading(s:Save){
 if(!s.flags['archive-8:resolved'])return;
 return carried(s)?THEATRE[left(s)]:THEATRE.home[left(s)];
}
