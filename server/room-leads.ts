import type {Save} from './game.js';
import type {ExpeditionRoom} from '../shared/campaign.js';
import {sidePreparation} from './side-adventures.js';

/** NAU-496: what a room's choices and companion line may name before the party has found its hidden fact (STORY_BIBLE §11 item 2).
 * `reveals`: the evidence reading that tells it (a missed reading keeps the clue's first sentence). `lead`: other things the party saw that tell it.
 * `choice`: the option shown as an intent the party can form from what it sees. `voice`: the companion's line before anyone knows.
 * `found`: the option whose action uncovers the fact, and the narrator page that says so after the recorded outcome. */
interface RoomLead {reveals:'missed'|'read';lead?:(s:Save)=>boolean;choice?:[0|1,string];voice?:string;found?:[0|1,string]}
const ROOM_LEADS:Record<string,RoomLead>={
 'archive-7':{reveals:'read',lead:s=>!!s.flags['aid:apprentice-testimony']||sidePreparation('archive-7',s.flags)>0,choice:[0,'Ask to read Sel’s terms before you pay'],
  found:[0,'Under Sel’s fresh ink the old clause still shows: a written record may stand in for a living memory. He crossed it out himself.']},
 'market-5':{reveals:'missed',choice:[1,'Rewrite the ending from the council’s script'],
  found:[1,'Rewriting the last act, you see what the stage directions hide. Their scene changes trace a route down to the prison. Off the stage, it stays secret.']},
 'market-8':{reveals:'missed',voice:'Mira: That is his hand. He marked the cage because he thought someone might come after him. I wish that did not make me hopeful.'},
 'choir-2':{reveals:'read',choice:[0,'Work out the missing measure with the choir'],voice:'Mira: Everything down here is so loud about what it needs. I want to know what the first keeper left off the page.',
  found:[0,'The missing measure was never a note. It is a rest, and the singers have just learned to keep it.']},
 'choir-5':{reveals:'read',voice:'Oren: I made promises in their name. Before I keep them, I want to know what they sealed in there.',
  found:[0,'The names run on long after the last loss the company ever reported. They knew the keeper system was failing, and they hid their dead behind this seal so no one above would panic.']},
 'choir-7':{reveals:'read',lead:s=>roomKnown(s,'choir-2'),choice:[0,'Help Aras find the song’s ending']},
 'depth-4':{reveals:'missed',choice:[0,'Tell Neris what the six stones can do'],
  found:[0,'Once the six stones close the circuit, the circle no longer needs a keeper, and Neris can leave it. No one who came before you ever told her that.']},
 'depth-6':{reveals:'read',choice:[0,'Tell the guardian the founders’ war is over'],voice:'Oren: Shelter until the war is over. If the founders left this guard an order, I would like to hear it.',
  found:[0,'Cut into the guardian’s open palm is the order it was waiting for, in the founders’ own hand: no one remains.']},
};
/** Whether the party has read, been shown or uncovered this room's hidden fact. A recorded uncovering choice counts too, so a save resolved before NAU-496 keeps what it learned. Rooms without a lead never hide anything. */
export function roomKnown(s:Save,id:string){
 const lead=ROOM_LEADS[id],f=s.flags;if(!lead)return true;
 return !!f[`${id}:found`]||!!lead.found&&!!f[`${id}:choice:${lead.found[0]}`]||!!lead.lead?.(s)||!!f[`${id}:evidence`]&&(lead.reveals==='missed'||!f[`${id}:evidenceMissed`]);
}
/** The room as the party can see it: a hidden fact stays out of the choices and the companion line until it is known. */
export function groundedRoom(s:Save,room:ExpeditionRoom):ExpeditionRoom{
 const lead=ROOM_LEADS[room.id];if(!lead||roomKnown(s,room.id))return room;
 const choice=[...room.choice] as [string,string];if(lead.choice)choice[lead.choice[0]]=lead.choice[1];
 return {...room,choice,voice:lead.voice??room.voice};
}
/** The narrator page after the recorded outcome when this choice uncovered what the party had not found. Marks the room known. */
export function uncovered(s:Save,id:string,choice:0|1){
 const found=ROOM_LEADS[id]?.found;if(!found||found[0]!==choice||roomKnown(s,id))return;
 s.flags[`${id}:found`]=true;return found[1];
}
