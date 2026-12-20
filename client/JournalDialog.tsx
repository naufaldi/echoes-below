import {useEffect,useState} from 'react';
import {Dialog} from './Modal';
import {ChimeJournal} from './ChimeEncounter';
import QuestJournal from './QuestJournal';
import StoryBoxBacklog from './StoryBoxBacklog';
import {api} from './api';
import type {PublicSave,Dialogue,ActionOption,JournalPages} from '../shared/types';

type Playback={aiReady:boolean;speak:(dialogue:Dialogue)=>void};
type Entry=Pick<Dialogue,'id'|'speaker'|'createdAt'>&{playerText:string;replyText:string};

/** Only the open journal owns its conversations. A new revision or reply starts with no old text or replay controls. */
function Conversations({saveId,aiReady,speak}:Playback&{saveId:string}){
 const[history,setHistory]=useState<Entry[]|'failed'|null>(null);
 useEffect(()=>{
  let current=true;
  api<{history:Entry[]}>('/api/saves/'+saveId+'/dialogues').then(d=>{if(current)setHistory(d.history);}).catch(()=>{if(current)setHistory('failed');});
  return()=>{current=false;};
 },[saveId]);
 if(history===null)return <p className="muted">Loading conversations…</p>;
 if(history==='failed')return <p className="muted">Conversations are unavailable. Reopen your journal to try again.</p>;
 return history.length?history.map(h=><div key={h.id} className="conversation-entry">{h.playerText&&<p><b>You:</b> {h.playerText}</p>}<p><b>{h.speaker.toUpperCase()}:</b> {h.replyText}</p><button disabled={!aiReady} title={!aiReady?'Enable an AI mode in settings to play voice':undefined} onClick={()=>speak({id:h.id,speaker:h.speaker,text:h.replyText,source:'ai',createdAt:h.createdAt})}>▷ Listen again</button></div>):<p className="muted">Your conversations appear here after you talk to the party.</p>;
}

/** The pages older than the save's live window, read for this save and revision only (NAU-517). */
function Backlog({save}:{save:PublicSave}){
 const[earlier,setEarlier]=useState<JournalPages|'failed'|null>(null);
 useEffect(()=>{
  let current=true;
  api<JournalPages>('/api/saves/'+save.id+'/journal').then(d=>{if(current)setEarlier(d);}).catch(()=>{if(current)setEarlier('failed');});
  return()=>{current=false;};
 },[save.id]);
 return <StoryBoxBacklog save={save} earlier={earlier}/>;
}

export default function JournalDialog({open,quest,save,dialogue,aiReady,onClose,onChoose,speak}:Playback&{open:boolean;quest?:string;save:PublicSave|null;dialogue:Dialogue|null;onClose:()=>void;onChoose:(action:ActionOption)=>void}){
 if(!open)return null;
 return <Dialog className="journal" initial={quest?'[data-current-quest] summary':undefined} label="Adventure journal" onClose={onClose}><button data-autofocus aria-label="Close journal" className="close" onClick={onClose}>×</button><h2>Your journal</h2>{save?<>{save.journey&&<ChimeJournal journey={save.journey}/>}<QuestJournal save={save} focus={quest} onChoose={onChoose}/><h3>Discoveries</h3>{save.facts.some(f=>!f.id.startsWith('chime:'))?save.facts.filter(f=>!f.id.startsWith('chime:')).map(f=><p key={f.id} className="fact">◇ {f.text}</p>):<p className="muted">Your discoveries will be written here.</p>}<h3>Conversations</h3><Conversations key={save.id+':'+save.revision+':'+(dialogue?.id??'')} saveId={save.id} aiReady={aiReady} speak={speak}/><Backlog key={save.id+':'+save.revision} save={save}/></>:<p>Begin your descent to write the first page.</p>}</Dialog>;
}
