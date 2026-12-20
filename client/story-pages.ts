import type {Actor,GameLog,JournalPages,OutcomeCheck,PublicSave,Roll} from '../shared/types.js';
import {speakerLabel} from '../shared/speaker-label.js';
import {narrationEntries} from './session.js';
import {readingPause,type ReadingPause} from './reading-settings.js';

/**
 * Issue #60: the story box's page model, kept pure so it can be tested. Three voices (ROADMAP D3): the narrator speaks
 * rules outcomes and DM lines without a plate; a character (an authored or AI line from anyone but the DM) gets a plate;
 * a check becomes narrator prose plus a mechanics tag. Older saves without `prose`/`check` fall back to `text`.
 */
/** Typewriter speed. Faster than reading speed (about 20–25 characters a second), so the reveal never holds a reader back. */
export const TYPEWRITER_CPS=40;
/** Characters per page: three lines of 18px Garamond in the narrowest box (1100px window). Longer passages page. */
export const PAGE_CHARS=200;
/** Auto-advance waits for a reading pause: about 22 characters a second, never under 1.8s, scaled by the player's chosen pause (#68). */
export const readingDelay=(text:string,pause:ReadingPause='normal')=>readingPause(text,pause);

export type Voice='narrator'|'character';
/** `xp` marks a tag that is only an XP amount, so two on one page sum (#64 U4). */
export interface TagPart {text:string;mark?:'high'|'low'|'pass'|'miss';xp?:number}
export interface StoryLine {key:string;voice:Voice;speakerId:string|null;name:string|null;text:string;tag:TagPart[]|null;lead?:true}
export interface StoryPage {key:string;voice:Voice;speakerId:string|null;name:string|null;text:string;tags:TagPart[][];readAloud?:true}
type Cast=Pick<PublicSave,'party'|'enemies'>;

const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
/**
 * XP lines carry their amount as `log.xp` (#66); this string match only reads saves from before it. A checked outcome's tag
 * uses `check.xp`, which the engine sums over the action's XP lines, so the amount here only absorbs those lines, and shows
 * where no check counts it (encounter XP).
 */
const XP_LINE=/^The party gains (\d+) XP\.$/;
const xpTag=(n:number):TagPart[]=>[{text:`+${n} XP`,xp:n}];
/** `LEVEL 2 · +6 MAX HP · +1 FOCUS`. Curated gains vary by class, so its level-up names the level only. */
export const levelTag=(up:NonNullable<GameLog['levelUp']>):TagPart[]=>[{text:`Level ${up.level}`},...(up.maxHp?[{text:`+${up.maxHp} max HP`}]:[]),...(up.focus?[{text:`+${up.focus} focus`}]:[])];
/** A character line opening with its own speaker's name ("Mira: My brother…") under a plate that already says "Mira" (#64 U1). */
const unprefixed=(text:string,name:string)=>{for(const p of [`${name}:`,`${name} :`])if(text.startsWith(p))return text.slice(p.length).trimStart();return null;};

/** `MIRA · INSIGHT · 22 vs DC 10 · NATURAL 20 · +35 XP` as parts, so the natural roll can be marked. Public numbers only. `named:false` drops the name when a plate already shows who rolled; `short` (combat, #98) writes damage as `5 dmg`. */
export function checkTag(check:OutcomeCheck,rolls:Roll[],cast:Cast,{named=true,short=false,detail=false}:{named?:boolean;short?:boolean;detail?:boolean}={}):TagPart[]{
 const parts:TagPart[]=[...(named?[{text:speakerLabel({speaker:check.actorId,source:'rules'},cast.party,cast.enemies)}]:[]),{text:check.kind==='attack'?'Attack':check.kind==='save'?`${cap(check.skill)} save`:cap(check.skill)}];
 // The outcome can contradict a simple total comparison (natural 1, natural 20).
 // Never decide it here. The shorter tag remains available in the combat feed.
 const target=check.kind==='attack'?'AC':'DC';
 if(detail){
  const word=check.kind==='attack'?check.success?'Hit':'Miss':check.success?'Success':'Failed';
  parts.push({text:word,mark:check.success?'pass':'miss'});
  const sum=check.modifier&&check.natural+check.modifier===check.total
   ?check.natural+(check.modifier<0?' − ':' + ')+Math.abs(check.modifier)+' = '+check.total:String(check.total);
  parts.push({text:sum+' vs '+target+' '+check.dc});
 }else parts.push({text:check.total+' vs '+target+' '+check.dc});
 if(check.sides===20&&check.natural===20)parts.push({text:check.critical?'Critical':'Natural 20',mark:'high'});
 else if(check.sides===20&&check.natural===1)parts.push({text:'Natural 1',mark:'low'});
 if(check.advantage||check.disadvantage){
  const mode=check.advantage?'Advantage':'Disadvantage';
  const roll=detail&&rolls.find(r=>r.sides===check.sides&&r.kept===check.natural&&r.values.length===2);
  parts.push({text:roll?mode+' ('+roll.values.join(', ')+')':mode});
 }
 // A save records the defender's success. Count the damage components the
 // server actually supplied, with critical dice and modifiers already included.
 if(check.kind==='save'||check.kind==='attack'&&check.success){
  const damage=rolls.filter(r=>/(?:^|\s)damage$|^(?:Sneak Attack|Fire Bolt scaling)$/i.test(r.purpose));
  if(damage.length)parts.push({text:`${damage.reduce((n,r)=>n+r.total,0)} ${short?'dmg':'damage'}`});
 }
 if(check.recovery==='guard-key')parts.push({text:'Guard key still works'});
 if(check.xp)parts.push({text:`+${check.xp} XP`});
 return parts;
}
export const tagText=(tag:TagPart[])=>tag.map(p=>p.text).join(' · ');

/**
 * Logs as story lines, in order. A check shows its prose with a tag; the entry right after it that repeats the prose
 * word for word (the clue or authored line, #56) is shown once. XP lines that `check.xp` already counts are absorbed;
 * any others become a `+N XP` tag. A level-up becomes a tag rather than prose (#64 U4). A character line drops a
 * leading `Name:` its plate already shows, and an unscripted DM line that opens with a party member's name is theirs (#64 U1).
 * `rollTags` (the backlog) keeps the level-up's sentence and also tags rolls that decided no check, such as damage.
 */
export function storyLines(logs:readonly GameLog[],cast:Cast,{rollTags=false,short=false}:{rollTags?:boolean;short?:boolean}={}):StoryLine[]{
 const lines:StoryLine[]=[];let xpBudget=0;
 for(let i=0;i<logs.length;i++){
  const l=logs[i]!;
  if(l.check){
   lines.push({key:l.id,voice:'narrator',speakerId:null,name:null,text:l.prose??l.text,tag:checkTag(l.check,l.rolls,cast,{short})});
   xpBudget=l.check.xp??0;
   if(l.prose&&logs[i+1]?.text===l.prose)i++;
   continue;
  }
  const n=l.speaker==='dm'&&l.source==='rules'?l.xp??Number(XP_LINE.exec(l.text)?.[1]??0):0;
  if(n){if(n<=xpBudget){xpBudget-=n;continue;}lines.push({key:l.id,voice:'narrator',speakerId:null,name:null,text:'',tag:xpTag(n)});continue;}
  if(l.questAward&&!rollTags){
   const {title,rations}=l.questAward;
   lines.push({key:l.id,voice:'narrator',speakerId:null,name:null,text:'',tag:[{text:'Complete',mark:'pass'},{text:title},...(rations?[{text:'+'+rations+' rations'}]:[])]});
   continue;
  }
  if(l.levelUp&&!rollTags){lines.push({key:l.id,voice:'narrator',speakerId:null,name:null,text:'',tag:levelTag(l.levelUp)});continue;}
  const text=l.prose??l.text,tag=rollTags&&l.rolls.length?l.rolls.map(r=>({text:`${cap(r.purpose)} · ${r.total}`})):null;
  const voiced=l.speaker==='dm'&&l.source!=='rules'?cast.party.map(a=>({a,name:speakerLabel({speaker:a.id,source:'rules'},cast.party,cast.enemies)})).find(p=>unprefixed(text,p.name)!==null):undefined;
  if(voiced){lines.push({key:l.id,voice:'character',speakerId:voiced.a.id,name:voiced.name,text:unprefixed(text,voiced.name)!,tag});continue;}
  const character=l.speaker!=='dm'&&l.source!=='rules',name=character?speakerLabel(l,cast.party,cast.enemies):null;
  lines.push({key:l.id,voice:character?'character':'narrator',speakerId:character?l.speaker:null,name,text:name?unprefixed(text,name)??text:text,tag,...(l.lead?{lead:true as const}:{})});
 }
 return lines;
}

export type BacklogLine=StoryLine&{battle?:true};
/**
 * The journal backlog (#60), oldest first: pages that left the save's live window (NAU-517), then its live lines, read as one story so a check
 * and its consequence on either side of the window still make one entry. A fight kept in brief is its room and exchange count, never retold,
 * and always stands alone; any other tag-only line (XP reported on its own) joins the line before it. Pages read for another revision of the
 * save (another window moved on) are left out rather than mixed with this window's lines.
 */
export function backlogLines(save:PublicSave,earlier?:JournalPages|null):BacklogLine[]{
 const pages=earlier&&earlier.revision===save.revision?earlier.pages:[];
 const lines:BacklogLine[]=[];let run:GameLog[]=[];
 const flush=()=>{lines.push(...storyLines(run,save,{rollTags:true}));run=[];};
 pages.forEach((p,i)=>{const key='earlier-'+i;
  if('battle' in p){flush();lines.push({key,voice:'narrator',speakerId:null,name:null,text:'',tag:[{text:'Battle'},{text:p.battle.title},{text:`${p.battle.exchanges} ${p.battle.exchanges===1?'exchange':'exchanges'}`}],battle:true});}
  else run.push({...p,id:key,revision:0,rolls:p.rolls??[]});});
 run.push(...save.logs);flush();
 return lines.reduce<BacklogLine[]>((all,l)=>{const prev=all.at(-1);if(!l.text&&!l.battle&&prev&&!prev.battle){all[all.length-1]={...prev,tag:[...(prev.tag??[]),...(l.tag??[])]};return all;}all.push(l);return all;},[]);
}

/** Sentences, each kept whole when it fits; a sentence longer than a page breaks between words. */
export function splitText(text:string,budget=PAGE_CHARS):string[]{
 const sentences=text.match(/[^.!?…]+(?:[.!?…]+["”’)\]]*|$)\s*/g)?.map(s=>s.trim()).filter(Boolean)??[];
 const pages:string[]=[];let page='';
 const put=(piece:string)=>{if(!page){page=piece;return;}if(page.length+1+piece.length<=budget)page+=' '+piece;else{pages.push(page);page=piece;}};
 for(const s of sentences){
  if(s.length<=budget){put(s);continue;}
  // A long line of speech reads more naturally across two clauses than across a dangling article.
  const pause=Math.max(s.lastIndexOf(', ',budget-1),s.lastIndexOf('; ',budget-1));
  if(pause>=budget*.4&&s.length-pause-2<=budget){put(s.slice(0,pause+1));put(s.slice(pause+2));continue;}
  for(const word of s.split(/\s+/))put(word);
 }
 if(page)pages.push(page);
 return pages;
}

/**
 * Lines as pages. Consecutive lines in the same voice and speaker share pages, except that a checked outcome ends its
 * passage, so the next line starts a page of its own. A tag sits on the page where its line ends, and a tag-only line joins the page before it.
 * Two XP-only tags on one page sum to one (`+125 XP`, #64 U4). `readAloud` keeps the first line (the room description) on its own
 * pages, marked for the boxed read-aloud treatment. A lead line (a walk back into the room) is a passage of its own, so the room's recorded pages stay whole.
 */
export function paginate(lines:readonly StoryLine[],{budget=PAGE_CHARS,readAloud=false}:{budget?:number;readAloud?:boolean}={}):StoryPage[]{
 type Passage={first:StoryLine;readAloud:boolean;closed:boolean;parts:{text:string;tag:TagPart[]|null}[]};
 const passages:Passage[]=[];
 lines.forEach((line,i)=>{
  const last=passages.at(-1);
  if(!line.text&&line.tag&&last){last.parts.push({text:'',tag:line.tag});return;}
  const boxed=readAloud&&(i===0||lines[i-1]?.lead===true);
  if(last&&!boxed&&!last.readAloud&&!last.closed&&!line.lead&&last.first.voice===line.voice&&last.first.speakerId===line.speakerId){last.parts.push({text:line.text,tag:line.tag});last.closed=!!line.tag;}
  else passages.push({first:line,readAloud:boxed,closed:!!line.tag||!!line.lead,parts:[{text:line.text,tag:line.tag}]});
 });
 const pages:StoryPage[]=[];
 for(const p of passages){
  const own:StoryPage[]=[];const page=()=>own.at(-1)!;
  const open=(text:string)=>own.push({key:`${p.first.key}:${own.length}`,voice:p.first.voice,speakerId:p.first.speakerId,name:p.first.name,text,tags:[],...(p.readAloud?{readAloud:true as const}:{})});
  for(const part of p.parts){
   for(const chunk of splitText(part.text,budget)){if(own.length&&page().text.length+1+chunk.length<=budget)page().text+=' '+chunk;else open(chunk);}
   if(part.tag){if(!own.length)open('');addTag(page().tags,part.tag);}
  }
  pages.push(...own);
 }
 return pages;
}

/** Adds a tag to a page; an XP-only tag folds into one already there, past any level tag between them. */
function addTag(tags:TagPart[][],tag:TagPart[]){
 const n=tag.length===1?tag[0]!.xp:undefined,i=n?tags.findIndex(t=>t.length===1&&t[0]!.xp):-1;
 if(n&&i>=0)tags[i]=xpTag(tags[i]![0]!.xp!+n);else tags.push(tag);
}
/** The current revision's pages, as the settled story box shows them. The first entry in a room is its description. */
export function storyPages(save:PublicSave,{readAloud=false,budget=PAGE_CHARS}:{readAloud?:boolean;budget?:number}={}):StoryPage[]{
 // With nothing to show (a new adventure, or a revision of absorbed lines only) the room's description stands in, so there is always a page.
 const lines=storyLines(narrationEntries(save),save);if(!lines.length)lines.push({key:`${save.scene.id}:description`,voice:'narrator',speakerId:null,name:null,text:save.scene.description,tag:null});
 if(save.revision===0&&save.logs.length===2&&save.logs.every(l=>l.revision===0&&l.source==='authored'&&(l.speaker==='mira'||l.speaker==='oren')))lines.push(...storyLines(save.logs,save));
 return paginate(lines,{budget,readAloud:readAloud&&opensWithDescription(save)});
}
/** True when this revision brought the party into the room: its entries open with the room description, or (a new adventure) the description is all there is. */
export function opensWithDescription(save:PublicSave){
 const entries=narrationEntries(save),first=save.scene.id==='bell'?entries.find(l=>!l.lead):entries[0];
 return !first||first.speaker==='dm'&&first.text===save.scene.description;
}

/**
 * Combat (#29): only the newest events, with the actor's name leading when the line opens with it. Lines wrap, never clip (#98),
 * so the tag is kept short: it drops the roller's name when the line already names them (or, for the hero, speaks to "you"), and damage reads `5 dmg`.
 */
export function combatLines(save:PublicSave,count=2){
 const label=(id:string)=>speakerLabel({speaker:id,source:'rules'},save.party,save.enemies);
 return storyLines(narrationEntries(save),save,{short:true}).filter(l=>l.text).slice(-count).map(l=>{
  const actor=[...save.party,...save.enemies].find(a=>l.text.startsWith(label(a.id)));
  const lead=actor?label(actor.id):null,roller=l.tag?.[0]?.text;
  const named=!!roller&&(roller===lead||/\byour?\b/i.test(l.text)&&save.party.some(a=>a.id==='hero'&&label(a.id)===roller));
  return {...l,tag:named?l.tag!.slice(1):l.tag,lead,enemy:!!actor&&actor.side!=='party'};
 });
}
/** Whose plate a speaker gets: a party member's palette, the enemy colour, or the chapter accent for anyone else. */
export function plateColour(speakerId:string,cast:Cast):{palette?:Actor['appearanceId'];enemy?:true}{
 const ally=cast.party.find(a=>a.id===speakerId);if(ally)return {palette:ally.appearanceId};
 return cast.enemies.some(a=>a.id===speakerId)?{enemy:true}:{};
}
