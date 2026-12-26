import type {ExpeditionRoom} from '../shared/campaign.js';
import type {CompanionStory} from '../shared/companion-stories.js';
import type {Save} from './game.js';

type Companion='mira'|'oren';
export const living=(s:Save,id:Companion|'hero')=>s.party.some(a=>a.id===id&&a.hp>0)&&!s.tactical?.actors[id]?.dead;
export const roomSpeaker=(room:ExpeditionRoom)=>room.voice.startsWith('Mira')?'mira':'oren';
export const absentAt=(s:Save,room:string,id:Companion)=>!!s.flags[`${room}:without:${id}`];
export function bondOpening(s:Save,story:CompanionStory){
 if(story.id!=='mira-home'||!absentAt(s,'roots-4','mira')||!absentAt(s,'roots-8','mira'))return story.opening;
 return story.opening.replace('“He asked whether I was coming home. I told him I had people to finish something with.” She looks up. “I meant that. I am still working out what it means.”','“I missed him. All that way, and I missed him.” She looks up. “But he’s up there. I could go home tomorrow and find him.”');
}
export function bondAnswer(s:Save,story:CompanionStory,choice:0|1){
 const answer=story.responses[choice].answer;
 if(story.id!=='oren-promise'||living(s,'mira'))return answer;
 if(choice===1)return answer.replace('Later, you hear him asking Mira where she would prefer to stand watch.','Later, he puts down his pencil and asks where you would prefer to stand watch.');
 return answer.replace('leaves the third for Mira',s.tactical?.actors.mira?.dead?'turns the third upside down':'covers the third with a saucer to keep the tea warm');
}
export function recordCompany(s:Save){
 if(!['archive-5','archive-6','roots-4','roots-8','depth-3','depth-8'].includes(s.sceneId))return;
 for(const id of ['mira','oren'] as const)if(!living(s,id))s.flags[`${s.sceneId}:without:${id}`]=true;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 41, limit 40); shrink it, never grow it
export function companyRoom(s:Save,room:ExpeditionRoom,lead?:string):ExpeditionRoom{
 const here=(id:Companion)=>!absentAt(s,room.id,id)&&(room.id!==s.sceneId&&s.flags[`${room.id}:resolved`]||living(s,id));
 const mira=here('mira'),oren=here('oren');
 if(mira&&oren)return room;
 const [a,b]=room.choice,[first,last]=room.outcomes;
 switch(room.id){
 case 'archive-5':return {...room,description:mira?room.description:'A wall of masks repeats the last testimony of missing travellers. Tavin’s mask speaks in his voice, then asks to be broken.',
  outcomes:[mira?first:'The masks crack and their voices cease. The last echo dies away.',oren?last:'You seal the testimony in the ledger for the families. Each copy bears the name of the traveller whose voice it holds.']};
 case 'archive-6':return {...room,choice:[mira?a:'Lead the crossing over the glass',oren?b:'Secure a line for everyone'],
  outcomes:[mira?first:'You pick a path over the glass. The extra shadow stops at the far edge.',oren?last:'You anchor a line and bring everyone across slowly. The rope frays against the glass.']};
 case 'market-3':return oren?room:{...room,outcomes:['The skeleton lays down its weapon. You wrap the shield in cloth.','You secure proof of the trade. The auctioneer closes his book.']};
 case 'roots-2':return {...room,description:'Small clay figures rehearse the voices of the prisoners. One calls out a childhood nickname. Another asks to be taken home.',outcomes:['The nursery becomes still. You can hear your own thoughts again.',last]};
 case 'roots-4':{
  const soldier=lead==='oren'&&oren;
  if(lead==='mira'&&mira)return room;
  const desk='A lamp burns beside a half-finished map. Tavin sits at the desk, alive and exhausted. ';
  const news=s.tactical?.actors.mira?.dead?'You tell him how Mira died. He sets his pencil down. ':!mira?'Tavin kneels beside his sister. He keeps two fingers on her wrist until he finds a steady pulse. ':'Mira takes the seat beside her brother. ';
  return {...room,description:desk+news+(soldier?'Oren pulls up a chair. ':'')+'Tavin says leaving now will doom the other prisoners.',
   choice:soldier?room.choice:['Open the release channel with Tavin','Have Tavin lead the evacuation'],
   outcomes:soldier?['Oren and Tavin argue over the map like old colleagues until the release channel has a schedule.','Oren sorts the prisoners into watches and Tavin leads the first group to the lift.']:
    ['You trace the release channel together. Tavin picks up his pen. For the first time, he accepts help.',lead==='mira'?'Tavin gives you the map and starts leading prisoners to the lift.':'You sort the prisoners into watches. Tavin leads the first group to the lift.']};
 }
 case 'roots-8':return {...room,choice:[mira?a:'Stay for a meal with the captives',b],
  outcomes:[(mira?'Mira and Tavin share an awkward, ordinary meal.':s.tactical?.actors.mira?.dead?'Tavin sets a place for Mira. You sit beside him as the bread goes round.':'Tavin sits beside his sleeping sister while you pass the bread.')+(oren?' Oren makes sure nobody has to thank you before eating.':''),mira?last:'The lift rises with every captive accounted for. You keep Tavin’s map safe.']};
 case 'choir-5':return oren?room:{...room,description:'A stair turns around a shaft of blue light. Halfway down, a sealed memorial bears the mark of Oren’s old company.',outcomes:['You read each name aloud. The last one echoes up the stair.','You secure the record for the families. The seal stays whole.']};
 case 'depth-3':return {...room,description:'The dark beyond the seal presses against glass. It shows you a world in which your hardest choice was never necessary.',choice:['Name the contradictions',b],outcomes:['The images lose their hold as you point out each detail the glass got wrong.',last]};
 case 'depth-5':return oren?room:{...room,outcomes:[first,'You brace the broken span until everyone is across.']};
 case 'depth-8':{
  const home=(id:Companion,name:string,action:string)=>here(id)?action:s.tactical?.actors[id]?.dead?`You bring ${name}’s name home.`:`The healers make a bed for ${name}.`;
  return {...room,choice:['Return to Briarwatch',b],outcomes:[home('mira','Mira','Mira visits her brother.')+' '+home('oren','Oren','Oren returns the names of the dead.')+' The morning bell calls the town to breakfast.',last]};
 }
 default:return room;
 }
}
