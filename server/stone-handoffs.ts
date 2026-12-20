import type {Save} from './game.js';
import {sealAtRelay} from './playstyle.js';

/** NAU-487: the moment each tuning stone from II to V changes hands, whichever way its room was resolved. A living companion says it on a page of its own, so the room's recorded outcome still plays; the narrator says it when neither companion is standing. Each line's first sentence names the transfer, because the chapter recap repeats it. */
export const STONE_HANDOFFS:Record<string,{mira:string;oren:string;narrator:string}>={
 'archive-7':{mira:'Mira: Sel’s second stone is ours now. I will hold it like a stone, not a debt.',oren:'Oren: The second stone is ours now. I will carry it, and remember what it cost.',narrator:'Sel’s second stone passes into your keeping.'},
 'market-7':{mira:'Mira: The council handed us the third stone. Faster than they ever handed over water.',oren:'Oren: The council has handed us the third stone. It will warm no one’s balcony again.',narrator:'The council hands the third stone to your party.'},
 'roots-5':{mira:'Mira: I have the fourth stone. Still warm, and not taking anything from anyone now.',oren:'Oren: I have the fourth stone. No one pays for its light again.',narrator:'You lift the fourth stone free of the amber.'},
 'choir-4':{mira:'Mira: The fifth stone comes with us. Six sockets, and nobody standing in one.',oren:'Oren: The fifth stone comes with us. No one has to stand here in its place.',narrator:'You lift the fifth stone from its circle.'},
};
/** NAU-525: at the Ferry of Names the recovered stone answers a seal that stayed at Briarwatch (NAU-470). A standing companion names the distance on a page of its own, so the landing's recorded description still plays. */
const FERRY_ANSWER={mira:'Mira: That answer comes all the way from Briarwatch. Scrit kept the seal, and its note still found us down here.',oren:'Oren: That answer comes from Briarwatch. Scrit is keeping the seal, and its note still carries this far.'};
export function ferryAnswer(s:Save):{speaker:'mira'|'oren';text:string}|undefined{
 if(s.sceneId!=='archive-8'||!sealAtRelay(s))return;
 const speaker=living(s,'mira')?'mira':living(s,'oren')?'oren':undefined;
 return speaker&&{speaker,text:FERRY_ANSWER[speaker]};
}
export const living=(s:Save,id:'mira'|'oren')=>{const m=s.party.find(p=>p.id===id);return !!m&&m.hp>0&&!s.tactical?.actors[id]?.dead;};
/** Who says the handoff in this room: Mira, then Oren, then the narrator when neither companion is standing. */
export function stoneHandoff(s:Save,room:string):{speaker:'mira'|'oren'|'dm';text:string}|undefined{
 const lines=STONE_HANDOFFS[room];if(!lines)return;
 const speaker=living(s,'mira')?'mira':living(s,'oren')?'oren':'dm';
 return {speaker,text:speaker==='dm'?lines.narrator:lines[speaker]};
}
