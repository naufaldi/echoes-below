import type {Save,publicSave} from '../../server/game.js';

/** #64 / ROADMAP §6: engine text the player reads (action labels and descriptions, the room, log lines, journal facts) never uses system words. */
const BANNED=/\b(engine|presentation|saved|server|AI charge|authored|recorded)\b/i;
const TICK=/\bticks?\b/i;
/** "A Insight check", or a lowercase skill after the article ("A agility check"). */
const ARTICLE=/\b[Aa] [AEIOUaeiou]\w* (check|save)\b|\b[Aa]n? (insight|agility|might|presence|arcana|athletics|perception|stealth|investigation) (check|save)\b/;
/** Story uses of the same words, allowed verbatim: a chapter name and three in-world sentences. */
const FICTION=['Engine of Hunger','saved his boat','had saved for another rescue','recorded in a hurried hand'];

function scan(where:string,text:string,found:string[]){
 const story=FICTION.reduce((t,phrase)=>t.split(phrase).join(''),text);
 for(const [name,pattern] of [['system word',BANNED],['tick',TICK],['article',ARTICLE]] as const)if(pattern.test(story))found.push(`${where} (${name}): ${text}`);
}
export function copyAudit(){
 const found:string[]=[],seen=new Set<string>();let levelUps=0;
 const look=(s:Save,view:ReturnType<typeof publicSave>)=>{
  for(const a of view.actions){scan(`${s.sceneId} label ${a.id}`,a.label,found);scan(`${s.sceneId} description ${a.id}`,a.description,found);}
  for(const [field,text] of [['title',view.scene.title],['description',view.scene.description],['objective',view.scene.objective]] as const)if(text)scan(`${s.sceneId} ${field}`,text,found);
  for(const l of s.logs)if(!seen.has(l.id)){seen.add(l.id);scan(`${s.sceneId} log`,l.text,found);if(l.prose)scan(`${s.sceneId} prose`,l.prose,found);if(l.levelUp)levelUps++;}
  for(const f of s.facts){scan(`fact ${f.id}`,f.text,found);if(/\bthe hero\b/i.test(f.text))found.push(`fact ${f.id} (hero name): ${f.text}`);}
  for(const r of view.chapterRecaps??[])for(const text of [r.title,...r.changes,...r.choices.flatMap(c=>[c.title,c.choice])]){scan(`chapter ${r.chapter} recap`,text,found);if(/\bthe hero\b/i.test(text))found.push(`chapter ${r.chapter} recap (hero name): ${text}`);}
 };
 return {look,result:()=>({found:[...new Set(found)],levelUps})};
}
