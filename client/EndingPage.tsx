import {useState} from 'react';
import type {PublicSave} from '../shared/types';
import {ReadControl,useReadingVoice} from './ReadingVoice';
import type {CampaignRecap} from '../shared/endings';
import Credits from './Credits';
import {Dialog,Overlay} from './Modal';
import GameButton from './GameButton';
import {endingParagraphs,pathTaken,recapRows} from './ending-recap';
import {endingSlots,recordFound,type FoundEnding} from './endings-found';

// #69 The ending as a full page (ROADMAP D2, NVL): its title and prose, the run's recap, the endings this browser has found, and the credits.
function EndingCollection({found,current}:{found:FoundEnding[];current:string}){
 const slots=endingSlots(found);
 return <section className="ending-shelf">
  <h3>Endings found <small>{found.length} of {slots.length}</small></h3>
  <ul className="endings-found">{slots.map((s,i)=><li key={i} className={!s.found?'locked':s.id===current?'current':'past'} title={s.found?s.title:'An ending not yet found'}>
   <svg viewBox="0 0 34 40" fill="none" aria-hidden="true">
    <path d="M17 1 32 10V30L17 39 2 30V10Z" stroke="currentColor"/>
    {s.found?<><path d="M17 5 28 12V28L17 35 6 28V12Z" fill="currentColor" fillOpacity=".16"/><path d="M17 7 20 17 27 20 20 23 17 33 14 23 7 20 14 17Z" fill="currentColor"/></>:<path d="m17 15 4 5-4 5-4-5Z" stroke="currentColor"/>}
   </svg>
   <span className="sr-only">{s.found?s.title:'An ending not yet found'}</span>
  </li>)}</ul>
  <p className="unlocked-titles" aria-hidden="true">{found.map(s=><span key={s.id} data-current={s.id===current}>{s.title}</span>)}</p>
 </section>;
}
/** Storage itself can be unreachable (blocked cookies); the page still shows this ending. */
function remember(recap:CampaignRecap){const ending={id:recap.endingId,title:recap.title};try{return recordFound(localStorage,ending);}catch{return [ending];}}
export default function EndingPage({save,recap,busy,active,onRead,onRestart,onRestore}:{save:PublicSave;onRestore:(checkpoint:string)=>void;active:boolean;recap:CampaignRecap;busy:boolean;onRead:()=>void;onRestart:()=>void}){
 // Recording is idempotent, so a repeated initialiser (Strict Mode) writes the same list.
 const[found]=useState(()=>remember(recap)),{depths}=pathTaken(save);
 const [letter,setLetter]=useState<number|null>(null),[credits,setCredits]=useState(false);
 const [room,setRoom]=useState('');
 const paragraphs=endingParagraphs(save,recap.title,recap.row,recap.vark,recap.morning),player=useReadingVoice(paragraphs.map(text=>({text})),active&&!busy&&!credits&&!room&&letter===null);
 const note=letter===null?undefined:recap.epilogues?.[letter];
 const post=useReadingVoice(note?[{text:note.text}]:[],active&&!busy&&!credits&&!room&&!!note);
 return <><Overlay className="ending ending-page epilogue-page" labelledBy="ending-title">
  <header className="ending-cover">
    <div className="eyebrow">THE DESCENT IS OVER</div>
    <h2 id="ending-title" tabIndex={-1}>{recap.title}</h2>
  </header>
  <article className="ending-story">
   {player.state!=='none'&&<div className="ending-listen" inert={!!note}><ReadControl player={player}/></div>}
   {paragraphs.map((p,i)=><p key={i}>{p}</p>)}
   {recap.epilogues?.length&&<section className="final-letters"><h3>Letters after the last bell</h3>
    {recap.epilogues.map((entry,i)=><details name="letters" key={i} onToggle={e=>{
     if(e.currentTarget.open)setLetter(i);else setLetter(prev=>prev===i?null:prev);
    }}>
     <summary>{i===0?'You · ':''}{entry.who}</summary>
     {letter===i&&<ReadControl player={post} small/>}<p>{entry.text}</p>
    </details>)}
   </section>}
   <div className="ending-actions"><button className="primary" onClick={onRead}>Read your story →</button>
     {!!save.checkpoints.length&&<GameButton className="try-path" disabled={busy} onClick={()=>setRoom(save.checkpoints.at(-1)!.id)}>Try another path</GameButton>}
     <Credits className="ending-quiet" onOpenChange={setCredits}/><button className="ending-quiet" disabled={busy} onClick={onRestart}>Begin another journey</button></div>
  </article>
  <aside className="ending-recap" aria-label="Your descent">
   <h3>Your descent</h3>
   <dl>{recapRows(save,recap).map(r=><div key={r.key} className={'recap-row recap-'+r.key}><dt>{r.tag}</dt><dd>{r.line}</dd></div>)}</dl>
   <ol className="ending-path" aria-label="The path you took">{depths.map(d=><li key={d.chapter} aria-label={`${d.label}, ${d.rooms.length} rooms`}><span className="ending-path-numeral">{d.numeral}</span><span className="ending-path-name">{d.name}</span><span className="ending-path-rooms" aria-hidden="true">{d.rooms.map(r=><i key={r.id} className={r.fork?'fork':undefined}/>)}</span></li>)}</ol>
   <EndingCollection found={found} current={recap.endingId}/>
  </aside>
 </Overlay>
 {room&&<Dialog className="confirm revisit" labelledBy="revisit-title" initial="#return-room" onClose={()=>setRoom('')}>
  <div className="eyebrow">Another path</div>
  <h2 id="revisit-title">Where will you return?</h2>
  <p id="revisit-note">Your party starts a separate adventure as they were when they reached this room. You can find “{recap.title}” and its letters under All adventures.</p>
  <label className="field-label" htmlFor="return-room">Start from</label>
  <select id="return-room" aria-describedby="revisit-note" value={room} onChange={e=>setRoom(e.target.value)}>
   {save.checkpoints.map((c,i)=><option key={c.id} value={c.id}>{i+1} · {c.label.replace(/^Arrival: /,'')}</option>).reverse()}
  </select>
  <div className="modal-actions">
   <GameButton onClick={()=>setRoom('')}>Keep reading</GameButton>
   <GameButton className="primary" disabled={busy} onClick={()=>{setRoom('');onRestore(room);}}>Start this path</GameButton>
  </div>
 </Dialog>}</>;
}
