import {useEffect,useRef,type MouseEvent,type ReactNode} from 'react';
import {panelRows,bestChoice,waitsForPage,type ActionRow} from './action-focus';
import {healthWord,oddsCell,rowChoices,rowDescription,rowNote,targetRow} from './ledger-rows';
import {PortraitImage} from './Portrait';
import {pendingLevelUps} from './level-up';
import TacticalControls from './TacticalControls';
import MoreBelow from './MoreBelow';
import {actorDisplayName} from '../shared/visual-identity';
import {checkBreakdown,type Odds} from '../shared/odds';
import {feetFromMetres} from '../shared/movement';
import type {ActionOption,PublicCheck,PublicSave} from '../shared/types';

/** How a choice was made: a number key or a keyboard press opens its confirmation without motion. */
export type Choose=(a:ActionOption,from?:HTMLElement,keyboard?:boolean)=>void;
const checkName=(c:PublicCheck)=>c.attribute==='attack'?`Defense ${c.dc}`:`${c.attribute} · DC ${c.dc}`;
const edge=(c:PublicCheck)=>c.advantage&&!c.disadvantage?' · advantage':c.disadvantage&&!c.advantage?' · disadvantage':'';
/** Band word with the exact figure revealed on hover or focus; the figure stays in the accessible text. */
export function OddsBand({odds,always=false}:{odds:Odds;always?:boolean}){
 return <span className={'odds'+(always?' always':'')} data-band={odds.band==='Long shot'?'long':odds.band.toLowerCase()}>{odds.band}<b className="odds-pct"> {odds.percent}%</b></span>;
}
const Warn=()=><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.6 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M8 6v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="8" cy="12" r="1" fill="currentColor"/></svg>;
const Star=()=><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1.8 1.9 4 4.3.5-3.2 3 .9 4.3L8 11.4l-3.9 2.2.9-4.3-3.2-3 4.3-.5z" fill="currentColor"/></svg>;
const Fork=()=><svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v5c0 2 1.5 3 4 3h4M9.5 7.5 12 10l-2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
/** NAU-1214 Ledger: the right-hand odds column, the exact public chance or "No roll". */
function Odds({check,who,kind}:{check?:PublicCheck;who?:string;kind?:string}){
 const cell=oddsCell(check,who,kind);
 if(!cell)return null;
 if(!cell.roll)return <span className="ledger-odds none">No roll</span>;
 return <span className="ledger-odds" title={check?checkBreakdown(check).join(' · '):undefined}>{cell.percent!==null&&<b>{cell.percent}%</b>}{cell.lines.map(l=><small key={l}>{l}</small>)}</span>;
}
export function Note({action}:{action:ActionOption}){
 const note=rowNote(action);if(!note)return null;
 return note.risky?<span className="ledger-note risky"><Warn/><span>Risky{note.text?': '+note.text:''}</span></span>:<span className="ledger-note"><Fork/><span>{note.text}</span></span>;
}
const noteText=(a:ActionOption)=>{const n=rowNote(a);return n?(n.risky?'. Risky'+(n.text?': '+n.text:''):'. '+n.text):'';};
export const BestBadge=()=><span className="ledger-best"><Star/>Best</span>;
/** The action panel (#62): story choices grouped under Look, Talk, Act and Move. Combat keeps one ordered list. Number keys 1–9 pick rows in the order shown. */
/** `reading`: the story box has not reached its last page, so replies to it stay visible but disabled. `arrival`: a guarded first page (NAU-477) holds every choice the same way. */
/** `onReveal`: the panel is a closed drawer (narrow windows, #97); a number key that needs to focus a choice opens it first. */
export default function ActionPanel({save,selected,onSelect,busy,pendingId,keysEnabled,reading=false,arrival=false,onChoose,onReveal,onLevelUp,pin,onClose,children}:{save:PublicSave;selected:string;onSelect:(id:string)=>void;busy:boolean;pendingId?:string;keysEnabled:boolean;reading?:boolean;arrival?:boolean;onChoose:Choose;onReveal?:()=>void;onLevelUp?:()=>void;pin?:ReactNode;onClose?:()=>void;children?:ReactNode}){
 const {focus:focusResult,many:manyActions,groups,ordered}=panelRows(save,selected);
 const list=useRef<HTMLDivElement>(null),keyed=useRef<ActionRow[]>([]),reveal=useRef(onReveal);keyed.current=ordered;reveal.current=onReveal;
 useEffect(()=>{if(!keysEnabled)return;
  const press=(e:KeyboardEvent)=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||!/^[1-9]$/.test(e.key))return;
   const target=e.target as HTMLElement|null;if(target?.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"]'))return;
   const n=Number(e.key),row=keyed.current[n-1],el=list.current?.querySelector<HTMLElement>(`[data-key="${n}"]`);if(!row||!el)return;e.preventDefault();
   if(row.kind==='single'){if(!(el as HTMLButtonElement).disabled)onChoose(row.action,el,true);return;}
   // A row with several members or targets moves focus to its best choice; Enter then picks it.
   const best=bestChoice(row,save.party),choice=el.querySelector<HTMLElement>(`[data-option="${best?.action.id??row.options[0]!.action.id}"]`)??el;if(!choice.getClientRects().length&&reveal.current){reveal.current();requestAnimationFrame(()=>choice.focus());}else choice.focus();
  };
  addEventListener('keydown',press);return()=>removeEventListener('keydown',press);},[keysEnabled,onChoose,save.party]);
 const grow=pendingLevelUps(save.actions,save.party);
 let n=0;
 const choose=(a:ActionOption)=>(e:MouseEvent<HTMLElement>)=>onChoose(a,e.currentTarget,e.detail===0);
 const render=(r:ActionRow)=>{const key=++n,shortcut=key<=9?String(key):undefined;
  if(r.kind==='single'){const a=r.action,held=waitsForPage(a,{reply:reading,arrival}),note=rowNote(a),desc=rowDescription(a),who=a.actorId&&a.actorId!=='hero'?save.party.find(m=>m.id===a.actorId)?.name:undefined;
   return <button key={a.id} data-key={key} data-letter={a.id==='chime:mail:open'||undefined} data-guest={a.id==='chime:meet:open'||undefined} aria-keyshortcuts={shortcut} className={'action ledger-row'+(note?.risky?' dangerous':note?' branch':'')+(pendingId===a.id?' chosen':'')+(held?' waiting':'')} disabled={busy||held} onClick={choose(a)}><span className="action-main"><strong>{a.label}</strong>{held?<small className="read-on">{arrival?'Read on to choose':'Read on to answer'}</small>:<>{desc&&<span className="ledger-desc">{desc}</span>}<Note action={a}/></>}</span><Odds check={a.check} who={who} kind={a.kind}/></button>;}
  const choices=rowChoices(r),focusId=bestChoice(r,save.party)?.action.id??r.options[0]!.action.id;
  if(targetRow(r)){const check=r.check;
   return <section key={r.key} data-key={key} className="ledger-targets" role="group" aria-label={r.label}><h3 className="verb-label">{[r.label,...(check?checkBreakdown(check):[])].join(' · ')}</h3>{choices.map(c=>{const foe=save.enemies.find(e=>e.id===c.action.targetId),dc=c.action.check?.dc;
    return <button key={c.id} data-option={c.action.id} aria-keyshortcuts={c.action.id===focusId?shortcut:undefined} className={'action ledger-target'+(c.best?' best':'')+(pendingId===c.action.id?' chosen':'')+(c.action.dangerous?' dangerous':'')} disabled={busy||arrival} onClick={choose(c.action)}>
     <span className="ledger-face" aria-hidden="true">{foe?<PortraitImage subject={foe} fallback={c.name.charAt(0)}/>:c.name.charAt(0)}</span>
     <span className="action-main"><strong>{c.name}{c.best&&<BestBadge/>}</strong><small>{[dc!==undefined?'Defense '+dc:'',foe?healthWord(foe):''].filter(Boolean).join(' · ')}</small><Note action={c.action}/></span>
     {c.percent!==null?<span className="ledger-odds"><b>{c.percent}%</b></span>:<Odds check={c.action.check} kind={c.action.kind}/>}</button>;})}</section>;}
  const check=r.check;
  return <div key={r.key} data-key={key} className={'action member-action ledger-row'+(arrival?' waiting':'')} role="group" aria-label={r.label}><span className="action-main"><strong>{r.label}</strong>{check&&<small className="ledger-check">{checkName(check)}{edge(check)}{r.options.every(o=>save.party.some(m=>m.id===o.id))?' · one try each':''}</small>}<span className="member-choices">{choices.map(c=><button key={c.id} data-option={c.action.id} aria-keyshortcuts={c.action.id===focusId?shortcut:undefined} className={(c.action.dangerous?'dangerous':'')+(pendingId===c.action.id?' chosen':'')+(c.best?' best':'')} disabled={busy||arrival} onClick={choose(c.action)} aria-label={c.action.label+(c.percent!==null?`, ${c.percent}% chance`:'')+(c.best?', best odds':'')+noteText(c.action)}>{c.action.dangerous&&<Warn/>}{c.name}{c.percent!==null&&<b className="chip-odds">{c.percent}%</b>}{c.best&&<BestBadge/>}</button>)}</span></span></div>;};
 const combat=save.mode==='combat',actor=[...save.party,...save.enemies].find(a=>a.id===save.turn?.actorId);
 const head=combat?{title:`Round ${save.turn?.round??1} · ${save.activeReaction?'Reaction':save.turn?.actorId==='hero'?'Your turn':'Active turn'}`,text:actor?`${actorDisplayName(actor,save.enemies)} is ${save.activeReaction?'reacting':'acting'} now.`:''}:{title:'Your move',text:save.scene.objective};
 return <aside className="actions-panel" id="actions-panel">{onClose&&<button type="button" className="ledger-close" aria-label="Close choices" onClick={onClose}>×</button>}{(head.text||combat)&&<header className="ledger-head"><h2>{head.title}</h2>{head.text&&<p>{head.text}</p>}</header>}{pin}<div className="ledger-body">{combat&&!save.tactical&&<div className="turn-state"><span className={'turn-chip '+(save.turn?.actionRemaining?'ready':'spent')}><i aria-hidden="true">{save.turn?.actionRemaining?'●':'○'}</i>Action {save.turn?.actionRemaining?'ready':'spent'}</span><span className="turn-chip"><i aria-hidden="true">⇢</i>{feetFromMetres(save.turn?.movementM??0)} ft move</span></div>}{save.tactical&&<TacticalControls save={save} onChoose={onChoose} disabled={busy}/>}{manyActions&&<label className="target-select"><select aria-label="Choose target" value={selected} onChange={e=>onSelect(e.target.value)}><option value="">All available actions</option>{save.mode!=='combat'&&save.scene.entities.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}{save.enemies.map(e=><option key={e.id} value={e.id}>{actorDisplayName(e,save.enemies)} · {e.hp} HP</option>)}{save.party.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}{selected&&!focusResult.hasTargetActions&&!busy&&<p className="focus-empty" role="status">No action is currently available for this focus. {save.mode==='combat'?(save.actions.some(a=>a.id==='tactical:auto')?'Advance the active creature’s turn with its Let act button below.':'Check range, line of sight and remaining actions.'):'Choose another focus or show all actions.'}<button onClick={()=>onSelect('')}>Show all actions</button></p>}{onLevelUp&&grow.length>0&&<button className="action level-up" aria-haspopup="dialog" disabled={busy} onClick={onLevelUp}><span className="action-main"><strong>Grow stronger</strong><small>Ability improvement · {grow.map(m=>m.name).join(', ')}</small></span></button>}<div className="action-list" ref={list}>{groups.map(g=>g.verb?<section key={g.verb} className="verb-group" aria-label={g.verb}><h3 className="verb-label">{g.verb}</h3>{g.rows.map(render)}</section>:g.rows.map(render))}</div>{children}</div><MoreBelow/></aside>;
}
