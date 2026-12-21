import type {CampaignRecap} from '../shared/endings.js';
import {descentMap,roomSettled,type MapDepth} from './descent-map.js';
// #69 The ending page's words, from the public save and its end-only recap. Mechanics read as tags without verbs; the lines are the narrator's (ROADMAP §6).
export interface RecapRow {key:string;tag:string;line:string;}
interface EndingSave {ending:string|null;mode:string;scene:{id:string};actions:{id:string}[];facts:{id:string;text:string}[];party?:{id:string;hp:number}[];chapterRecaps?:readonly {choices:readonly unknown[]}[];}

/** The ending itself, then what the Heart Below settled when the ending tells it (NAU-507), then how the final room closed it, each from its public `decision:` fact, then a silent chime's word on the Row (NAU-508). */
export function endingParagraphs(save:EndingSave,title:string,row?:string,vark?:string,morning?:string):string[]{
 let prose=(save.ending??'').replace(`${title}. `,'').trim();const closing:string[]=[];
 if(row&&prose.endsWith(' '+row)){closing.push(row);prose=prose.slice(0,-row.length).trim();}
 if(vark)closing.unshift(vark);
 if(morning)closing.unshift(morning);
 for(const room of [save.scene.id,'depth-7']){const text=save.facts.find(f=>f.id===`decision:${room}`)?.text;if(!text||!prose.endsWith(text)||prose.length<=text.length)break;closing.unshift(text);prose=prose.slice(0,-text.length).trim();}
 return [prose,...closing];
}
const SCRIT:Record<CampaignRecap['scrit'],string>={guardian:'The seal still answers from Briarwatch, but the circuit holds it now, so Scrit’s watch can end when he likes. His cookfire burns for whoever comes up the stairs.',friend:'Scrit shared his fire with you, and remembers who shared theirs.',scattered:'Scrit fled when the guards fell, and no one below has seen him since.',stranger:'Scrit never learned your names, and you never learned his side.'};
const name=(who:'mira'|'oren')=>who==='mira'?'Mira':'Oren';
/** The path the run took, from the descent map: every room behind the party, plus the final one once its choice is made. */
export function pathTaken(save:EndingSave):{depths:MapDepth[];cleared:number;total:number}{
 const depths=descentMap(save.scene.id,roomSettled(save)),rooms=depths.flatMap(d=>d.rooms);
 return {depths,cleared:rooms.filter(r=>r.state==='cleared'||r.settled).length,total:rooms.length};
}
/** NAU-519: the choices are the ones the story retells, chapter by chapter. A save that cannot retell all six chapters counts its journal's decisions instead. */
function choiceCount(save:EndingSave){
 const told=save.chapterRecaps?.length===6?save.chapterRecaps.reduce((n,r)=>n+r.choices.length,0):undefined;
 return told===undefined?{count:save.facts.filter(f=>f.id.startsWith('decision:')||f.id.startsWith('chime:')).length,line:'Each one is written in your journal.'}:{count:told,line:'Each one is retold in your story, chapter by chapter.'};
}
export function recapRows(save:EndingSave,recap:CampaignRecap):RecapRow[]{
 const choices=choiceCount(save),{cleared,total}=pathTaken(save),other=recap.companion==='mira'?'oren':'mira';
 return [
  {key:'choices',tag:`Choices · ${choices.count}`,line:choices.line},
  {key:'trust',tag:`Trust · Mira ${recap.mira} · Oren ${recap.oren}`,line:recap.mira===recap.oren?'Mira and Oren trusted you alike.':`${name(recap.companion)} trusted you most.`+(save.party?.some(a=>a.id===other&&a.hp<=0)?'':` ${name(other)} followed anyway.`)},
  {key:'stance',tag:`Mercy ${recap.spared} · Force ${recap.fought}`,line:recap.stance==='mercy'?'You chose talk over steel.':'You let steel decide.'},
  {key:'scrit',tag:'Scrit',line:recap.scrit==='stranger'&&recap.heardScrit?'You remember Scrit’s voice by the fire. “I just want my people to eat.”':SCRIT[recap.scrit]},
  {key:'rooms',tag:`Rooms cleared · ${cleared} of ${total}`,line:'Six depths, from the bell to the first morning.'},
 ];
}
