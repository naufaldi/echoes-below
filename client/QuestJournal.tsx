import type {ActionOption,PublicSave} from '../shared/types';
import GameButton from './GameButton';
import {questCue} from './quest-cue';
import './quests.css';

export function QuestBookmark({save,previous,open}:{save:PublicSave;previous?:PublicSave;open:(id:string)=>void}){
 const cue=questCue(save,previous);
 if(!cue)return null;
 return <GameButton className="quest-bookmark" title="Open this quest in your journal" onClick={()=>open(cue.id)}>
  <span className="quest-ribbon"><svg viewBox="0 0 16 20" width="12" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 1h12v17l-6-4-6 4Z"/><path fill="currentColor" d="M8 5l2 3-2 3-2-3z"/></svg>{cue.status}<span>{cue.done}/{cue.total}</span></span>
  <strong>{cue.title}</strong>{cue.detail&&<span>{cue.detail}</span>}
 </GameButton>;
}

export default function QuestJournal({save,onChoose,focus}:{save:PublicSave;onChoose:(a:ActionOption)=>void;focus?:string}){
 if(!save.quests)return null;
 return <section className="quest-journal" aria-label="Quest progress"><h3>Quests</h3><p>Choose which requests to follow. Each optional quest earns two camp rations.</p>{['active','completed','missed','declined'].map(status=>{
  const quests=save.quests!.filter(q=>q.status===status);if(!quests.length)return null;
  return <div key={status}><h4>{status==='active'?'In progress':status==='missed'?'Opportunities passed':status==='declined'?'Left aside':'Completed'}</h4>{quests.map(q=>{
   const decline=save.actions.find(a=>a.id===`quest:decline:${q.id}`),next=status==='active'?q.steps.findIndex(s=>!s.done):-1;
   return <details key={q.id} open={q.id===focus||status==='active'} data-current-quest={q.id===focus?'':undefined}>
    <summary>{q.title} <span>{q.kind==='main'?'Main story':'Optional'} · Chapter {q.chapter} · {q.steps.filter(s=>s.done).length}/{q.steps.length}</span></summary>
    <ol>{q.steps.map((task,i)=><li key={i} aria-current={i===next?'step':undefined} className={task.done?'done':''}>
     <span aria-hidden="true">{task.done?'✓':i===next?'◆':'◇'}</span><span className="sr-only">{task.done?'Done. ':i===next?'Next. ':'Unfinished. '}</span>{task.label}
    </li>)}</ol>
    <small>{status==='missed'?'This opportunity has passed.':status==='declined'?'You left this request aside.':status==='completed'&&q.kind==='side'?'Two camp rations earned.':q.reward}</small>
    {decline&&<GameButton onClick={()=>onChoose(decline)}>Leave this quest aside</GameButton>}
   </details>;
  })}</div>;
 })}</section>;
}