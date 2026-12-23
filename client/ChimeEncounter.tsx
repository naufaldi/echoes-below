import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import type {PublicSave} from '../shared/types';
import type {Journey} from '../shared/journey';
import {signed} from '../shared/odds';
import type {Choose} from './ActionPanel';
import {BellMark,Flourish} from './BookArt';
import ChimeChoices from './ChimeChoices';
import MoreBelow from './MoreBelow';
import {choiceSlots,helperJustChosen,keyedChoice} from './chime-choices';
import {ReadControl,useReadingVoice} from './ReadingVoice';

const numeral=['I','II','III','IV','V','VI'];
const label={question:'A word in private',reply:'On the record',mail:'A letter for the Row',mislaid:'A wrong turn',sent:'Postmarked',fork:'Crossing',site:'At the crossroads',result:'After the chime',setback:'A second choice',vow:'The seventh chime',road:'The road'};
export const resultText={both:'Lantern lit · Testimony kept',people:'Lantern lit',proof:'Testimony kept',lost:'Empty-handed',passed:'Main road'};
export function Ledger({journey:j}:{journey:Journey}){
 return <span className="chime-ledger">
  <span><svg viewBox="0 0 22 24" aria-hidden="true"><path d="M9 5V3a2 2 0 1 1 4 0v2M4 9l7-4 7 4H4Zm1 0 1 10h10l1-10M4 22h14M11 17c-3-1-2-3 0-5 0 2 3 3 0 5Z"/></svg>{j.lanterns} {j.lanterns===1?'lantern':'lanterns'}</span>
  <span><svg viewBox="0 0 22 24" aria-hidden="true"><path d="M2 6h18v13H2zM2 6l9 8 9-8M2 19l6-7m12 7-6-7"/></svg>{j.proof} {j.proof===1?'testimony':'testimonies'}</span>
 </span>;
}
export function ChimeJournal({journey:j}:{journey:Journey}){
 return <section className="chime-journal"><h3>The Seventh Chime</h3><Ledger journey={j}/>
  <p>Each lantern brings a household closer to home. Each testimony gives them a voice at the hearing. Three of either will give you a new choice at the last bell.{j.lanterns>=3&&j.proof>=3?' With three of both, the last bell can open one more doorway, but only once the circuit below is closed, with no one left to keep it.':''}</p>
  {(j.nextPost||j.letters)&&<section className="post-notes"><h4>Nell’s post</h4>
   {j.nextPost&&<p>{j.nextPost}</p>}
   {j.letters&&<ol>{j.letters.map(note=><li key={note.chapter}><small>{numeral[note.chapter-1]} · {note.choice}</small><strong>{note.title}</strong>{note.text}</li>)}</ol>}
  </section>}
  {j.meetings&&<section className="road-promises"><h4>People along the way</h4>
   <ol>{j.meetings.map(note=><li key={note.title}><small>{numeral[note.chapter-1]} · {note.choice}</small><strong>{note.title}</strong>{note.text}</li>)}</ol>
  </section>}
  {j.history.length>0&&<ol>{j.history.map(v=><li key={v.chapter}><small>{numeral[v.chapter-1]} · {resultText[v.result]}</small><strong>{v.title}</strong>{v.summary}</li>)}</ol>}
 </section>;
}

/** One page per decision. Only actions in the current server response get shortcuts or odds. */
export default function ChimeEncounter({save,journey:j,waitingForGuide,enabled,busy,speaking,onChoose,onJournal}:{save:PublicSave;journey:Journey;waitingForGuide?:PublicSave;enabled:boolean;busy:boolean;speaking:boolean;onChoose:Choose;onJournal:()=>void}){
 const page=useRef<HTMLElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const {scene,party}=save,slots=useMemo(()=>choiceSlots(save,j),[save,j]),stage=j.stage,last=save.logs.at(-1),check=(stage==='result'||stage==='setback')?last?.check:undefined;
 const outcome=stage==='result'?j.history.at(-1)?.result:undefined;
 const player=useReadingVoice([
  ...(!j.guide||!j.voice?[{text:scene.description}]:[]),
  ...(j.reckoning?[...j.reckoning.seen.map(i=>({text:i.text})),{text:j.reckoning.inferred},...(j.reckoning.watch?[{text:j.reckoning.watch}]:[])]:[]),
  ...(j.voice?[{text:j.voice.text,role:j.voice.who}]:[]),
 ],enabled&&!busy&&!speaking&&!waitingForGuide);
 const line=waitingForGuide?waitingForGuide.journey?.voice:j.voice;
 const rations=party.reduce((n,a)=>n+(!save.tactical?.actors[a.id]?.dead?a.rations:0),0);
 // The page empties while a turn plays, so its place is noted as the choice is made (narrow windows scroll the whole app).
 const read=useRef<PublicSave>(undefined),place=useRef({page:0,app:0}),stay=useRef(false);
 const pick:Choose=(a,from,keyboard)=>{const el=page.current;place.current={page:el?.scrollTop??0,app:el?.closest('.app')?.scrollTop??0};onChoose(a,from,keyboard);};
 const picked=useRef(pick);picked.current=pick;
 useLayoutEffect(()=>{
  stay.current=helperJustChosen(read.current,save);read.current=save;
  const el=page.current,at=stay.current?place.current:{page:0,app:0};
  el?.scrollTo(0,at.page);el?.closest('.app')?.scrollTo(0,at.app);
 },[save.id,save.revision]);
 // Focus waits for the closing confirmation to release the page. The chosen helper takes it from the button they replaced.
 useEffect(()=>{((stay.current?page.current?.querySelector<HTMLElement>('.helper[data-chosen]'):null)??heading.current)?.focus({preventScroll:true});},[save.id,save.revision]);
 useEffect(()=>{
  if(!enabled)return;
  const key=(e:KeyboardEvent)=>{
   if(e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!/^\d$/.test(e.key)||(e.target as HTMLElement)?.closest?.('input,select,textarea,[contenteditable]'))return;
   const action=keyedChoice(slots,e.key),button=action&&page.current?.querySelector<HTMLButtonElement>(`[data-choice="${action.id}"]`);
   if(!action||!button||button.closest('[inert]'))return;
   e.preventDefault();button.focus();picked.current(action,button,true);
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[slots,enabled]);
 return <section ref={page} className="chime-page" aria-labelledby="chime-title" data-stage={stage} data-location={j.location} aria-busy={busy}>
  <article>
   <div className="chime-kicker"><BellMark/>{j.guest?.name??label[stage]}{stage==='fork'?' '+numeral[j.chapter-1]:''}<Flourish/>{!waitingForGuide&&<ReadControl player={player}/>}</div>
   <h1 ref={heading} id="chime-title" tabIndex={-1}>{scene.title}</h1>
   {check&&<p className="chime-roll" data-passed={check.success}>{check.success?'Success':'Miss'} · {check.natural} {signed(check.modifier)} = {check.total} vs DC {check.dc}</p>}
   <p className="chime-scene">{(waitingForGuide??save).scene.description}</p>
   {j.reckoning&&<section className="chime-reckoning" aria-label="Larkspur Row">
    <h2>What you saw</h2>
    <ul>{j.reckoning.seen.map(i=><li key={i.text}>{i.text}{i.kept&&<small>Testimony kept</small>}</li>)}</ul>
    <h2>What it points to</h2>
    <p>{j.reckoning.inferred}</p>
    {j.reckoning.watch&&<><h2>Ione’s watch</h2><p className="chime-watch">{j.reckoning.watch}</p></>}
   </section>}
   {line&&<blockquote aria-live={j.location==='belfry'?'polite':undefined}>{line.text}<cite>{line.who}</cite></blockquote>}
   {outcome&&<p className="chime-earned">{resultText[outcome]}{j.guide?' · '+(j.guide==='mira'?'Mira':'Oren')+' trusts you more':''}</p>}
   {stage!=='result'&&<p className="chime-call">{scene.objective}</p>}
   <ChimeChoices slots={slots} party={party} busy={busy} onChoose={pick}/>
   {j.stop==='junction'&&stage==='mail'&&<button className="post-clue" type="button" onClick={onJournal}>Read the copy in your journal <kbd>J</kbd></button>}
   <button className="chime-status" onClick={onJournal} aria-label="Open Larkspur Row in your journal"><Ledger journey={j}/><span>{rations} {rations===1?'ration':'rations'}</span></button>
   {stage==='fork'&&j.chapter===1&&<p className="chime-hint">Three lanterns or three testimonies open a new choice at the last bell.</p>}
  </article>
  <MoreBelow/>
 </section>;
}
