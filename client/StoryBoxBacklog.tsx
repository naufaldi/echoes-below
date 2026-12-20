import {useMemo} from 'react';
import type {GameLog,JournalPages,PublicSave} from '../shared/types';
import {MechTag} from './NarrativePassage';
import {NamePlate} from './StoryBox';
import {storyLines,type StoryLine} from './story-pages';

type Line=StoryLine&{battle?:true};
/** NAU-517: pages that left the save's live window read in the same voices; a fight kept in brief is its room and exchange count, never retold. */
function earlierLines(pages:JournalPages['pages'],save:PublicSave):Line[]{
 const lines:Line[]=[];let run:GameLog[]=[];
 const flush=()=>{lines.push(...storyLines(run,save,{rollTags:true}));run=[];};
 pages.forEach((p,i)=>{const key='earlier-'+i;
  if('battle' in p){flush();lines.push({key,voice:'narrator',speakerId:null,name:null,text:'',tag:[{text:'Battle'},{text:p.battle.title},{text:`${p.battle.exchanges} ${p.battle.exchanges===1?'exchange':'exchanges'}`}],battle:true});}
  else run.push({...p,id:key,revision:0,rolls:p.rolls??[]});});
 flush();return lines;
}

/** The journal as the full backlog (#60): every line so far, newest first, in the same three voices as the story box. `earlier` holds the pages older than the save's live window (NAU-517). */
export default function StoryBoxBacklog({save,earlier}:{save:PublicSave;earlier?:JournalPages|'failed'|null}){
 const pages=earlier&&earlier!=='failed'?earlier.pages:null;
 // A tag-only line (XP the engine reports on its own) joins the line before it rather than standing alone; a battle in brief always stands alone.
 const lines=useMemo(()=>([...(pages?earlierLines(pages,save):[]),...storyLines(save.logs,save,{rollTags:true})] as Line[]).reduce<Line[]>((all,l)=>{const prev=all.at(-1);if(!l.text&&!l.battle&&prev&&!prev.battle){all[all.length-1]={...prev,tag:[...(prev.tag??[]),...(l.tag??[])]};return all;}all.push(l);return all;},[]).reverse(),[save,pages]);
 return <><h3 id="journal-backlog">The story so far</h3><div className="journal-logs" aria-label="Backlog">{lines.length?lines.map(l=><div key={l.key} className={'backlog-line '+l.voice}>{l.voice==='character'&&l.speakerId&&<NamePlate speakerId={l.speakerId} name={l.name??l.speakerId} cast={save}/>}{l.text&&<p className={l.voice==='narrator'?'voice-narrator':'voice-character'}>{l.text}</p>}{l.tag&&<MechTag parts={l.tag}/>}</div>):<p className="muted">Your story begins with your first step.</p>}{earlier==='failed'?<p className="muted backlog-gap">Earlier pages are unavailable. Reopen your journal to try again.</p>:earlier?.missing&&<p className="muted backlog-gap">Earlier pages of this journal were not kept.</p>}</div></>;
}
