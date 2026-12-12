import {sideSpeakerId} from './character-preview.js';
import type {Actor,Entity,PublicSave} from '../shared/types.js';
import {actorHeight} from '../shared/visual-identity.js';
import type {Shot} from './exploration-shot.js';
import {narrationEntries} from './session.js';
type Speaker='mira'|'oren';
type Point=Actor['position'];
export type Conversation=Speaker|Entity;

/** A final line can arrive in the revision that removes the NPC. Keep only
 * the speaker from that one public transition, never an action or target. */
export function questSpeaker(save:PublicSave|null,before?:PublicSave):Entity|undefined{
 if(!save||save.mode!=='explore'||save.enemies.length||save.journey&&save.journey.stage!=='road')return;
 const line=narrationEntries(save).find(l=>l.source==='authored');
 const id=line&&sideSpeakerId(line.speaker);
 if(!id)return;
 const here=save.scene.entities.find(e=>e.id===id);
 const last=before&&before.id===save.id&&before.scene.id===save.scene.id&&before.revision+1===save.revision?before:undefined;
 const person=here??last?.scene.entities.find(e=>e.id===id);
 return person?.kind==='npc'&&person.name===line.speaker?person:undefined;
}

/** Put the listener beside the speaker on the open strip between the centre
 * aisle and the supply chest. The camera clears the party at the entrance. */
function requestScene(save:PublicSave,guest:Entity,width:number,height:number){
 const hero=save.party.find(a=>a.id==='hero'&&a.hp>0);
 if(!hero)return;
 // They step into the aisle to hand over the result. The old position is
 // still where the approach starts, but it is no longer a selectable space.
 const leaving=!save.scene.entities.some(e=>e.id===guest.id);
 const [x,z]:Point=leaving?[.47,1.12]:guest.position;
 const mark:Point=[x-1.6,z-(leaving?1.03:.88)];
 const party=save.party.map(a=>a===hero?{...a,position:mark}:a);
 const face=new Map<string,Point>([['npc:'+guest.id,[mark[0],mark[1]-(leaving?.92:.67)]],['hero',[x,z-.26]]]);
 const cx=x-(leaving?.74:.7),cz=-z+(leaving?.47:.36),y=Math.max(actorHeight(hero),actorHeight({classId:guest.modelClassId??'cleric'}))*(leaving?.61:.57);
 const d=conversationDistance(width,height)*(leaving?.935:1);
 const shot:Shot={target:[cx,y,cz],eye:leaving?[cx+d*.116,y+d*.245,cz+d*.963]:[cx-d*.3,y+d*.287,cz+d*.909]};
 return {party,face,shot,who:guest.id,farewell:leaving?{...guest,position:[x,z] as Point}:undefined};
}

const conversationDistance=(width:number,height:number)=>Math.max(5.05,4.72/Math.max(.4,width/Math.max(1,height)),width>=1000?4.1*height/Math.max(330,width-540):0);


/** The answer belongs in the same shot as the question. Use only this
 * revision's visible conversation, never a private list of possible answers. */
export function companionSpeaker(save:PublicSave|null):Speaker|undefined{
 if(!save||save.mode!=='explore'||save.enemies.length||save.journey&&save.journey.stage!=='road')return;
 const author=save.companionStoryId?.split('-')[0];
 if(author==='mira'||author==='oren')return author;
 const [line,answer]=narrationEntries(save);
 if(line?.speaker==='hero'&&line.source==='authored'&&answer?.source==='authored'&&(answer.speaker==='mira'||answer.speaker==='oren'))return answer.speaker;
}

/** Visual marks on the floor only. The companion crosses to the player
 * using the ordinary walk cycle. Everyone's saved position stays put. */
export function companionScene(save:PublicSave,who:Conversation,width:number,height:number){
 if(typeof who==='object')return requestScene(save,who,width,height);
 const hero=save.party.find(a=>a.id==='hero'),partner=save.party.find(a=>a.id===who);
 if(!hero||!partner||hero.hp<=0||partner.hp<=0)return;
 const camp=save.scene.id==='approach',side=who==='mira'?-1:1;
 // Stay clear of the cookfire and of the third adventurer in the marching line.
 const [x,z]=hero.position;
 const first:Point=camp&&side>0?[-.53,-2.04]:[x,z];
 const second:Point=[first[0]+side*(camp&&side>0?1.43:1.67),first[1]+.44];
 const party=save.party.map(a=>a===partner?{...a,position:second}:a===hero?{...a,position:first}:a);
 const face=new Map<string,Point>();
 // Quarter turns keep both faces visible over the hero's shoulder.
 face.set(who,[first[0],first[1]-.75]);
 face.set('hero',[second[0],second[1]-.58]);
 const cx=(first[0]+second[0])*.5,cz=-(first[1]+second[1])*.5;
 const y=Math.max(actorHeight(hero),actorHeight(partner))*.56;
 const distance=conversationDistance(width,height);
 const shot:Shot={target:[cx,y,cz],eye:[cx-side*distance*.205,y+distance*.252,cz+distance*.944]};
 return {party,face,shot,who,farewell:undefined};
}
