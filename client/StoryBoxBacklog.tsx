import {useMemo} from 'react';
import type {JournalPages,PublicSave} from '../shared/types';
import {MechTag} from './NarrativePassage';
import {NamePlate} from './StoryBox';
import {backlogLines} from './story-pages';

/** The journal as the full backlog (#60): every line so far, newest first, in the same three voices as the story box. `earlier` holds the pages older than the save's live window (NAU-517). */
export default function StoryBoxBacklog({save,earlier}:{save:PublicSave;earlier?:JournalPages|'failed'|null}){
 const pages=earlier&&earlier!=='failed'?earlier:null,moved=!!pages&&pages.revision!==save.revision;
 const lines=useMemo(()=>backlogLines(save,pages).reverse(),[save,pages]);
 return <><h3 id="journal-backlog">The story so far</h3><div className="journal-logs" aria-label="Backlog">{lines.length?lines.map(l=><div key={l.key} className={'backlog-line '+l.voice}>{l.voice==='character'&&l.speakerId&&<NamePlate speakerId={l.speakerId} name={l.name??l.speakerId} cast={save}/>}{l.text&&<p className={l.voice==='narrator'?'voice-narrator':'voice-character'}>{l.text}</p>}{l.tag&&<MechTag parts={l.tag}/>}</div>):<p className="muted">Your story begins with your first step.</p>}{earlier==='failed'?<p className="muted backlog-gap">Earlier pages are unavailable. Reopen your journal to try again.</p>:moved?<p className="muted backlog-gap">Your adventure moved on in another window. Reload it to read the earlier pages.</p>:pages?.missing&&<p className="muted backlog-gap">Earlier pages of this journal were not kept.</p>}</div></>;
}
