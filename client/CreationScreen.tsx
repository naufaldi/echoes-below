import {useState} from 'react';
import {PortraitImage} from './Portrait';
import GameButton from './GameButton';
import {BellMark,Flourish} from './BookArt';
import {CLASSES,CLASS_BY_ID} from './classes';
import {makeCharacter,CURATED_CLASS_IDS} from '../shared/curated-rules';
import CompanionPicker from './CompanionPicker';
import RulesPicker from './RulesPicker';
import AIModePicker from './AIModePicker';
import type {AIMode} from './ai-mode';
import type {ClassId,RaceId,BackgroundId,PublicSave,CompanionSetup} from '../shared/types';

function lastSave(){try{return localStorage.getItem('echoes-save');}catch{return null;}}
export default function CreationScreen({openBook,chime,setChime,name,setName,classId,setClassId,race,setRace,appearance,setAppearance,background,setBackground,rulesVersion,setRulesVersion,companions,setCompanions,aiMode,changeAIMode,aiConfigured,ownConnected,ready,busy,start,resume,saves}:{openBook:()=>void;chime:boolean;setChime:(v:boolean)=>void;name:string;setName:(value:string)=>void;classId:ClassId;setClassId:(value:ClassId)=>void;race:RaceId;setRace:(value:RaceId)=>void;appearance:'ember'|'moss'|'moon';setAppearance:(value:'ember'|'moss'|'moon')=>void;background:BackgroundId;setBackground:(value:BackgroundId)=>void;rulesVersion:PublicSave['rulesVersion'];setRulesVersion:(value:PublicSave['rulesVersion'])=>void;companions:{mira:CompanionSetup;oren:CompanionSetup};setCompanions:(value:{mira:CompanionSetup;oren:CompanionSetup})=>void;aiMode:AIMode;changeAIMode:(mode:AIMode)=>void;aiConfigured:boolean;ownConnected:boolean;ready:boolean;busy:string;start:()=>void;resume:(id:string)=>void;saves:{id:string;name:string;sceneTitle:string;mode:string}[]}){
 const [party,showParty]=useState(false);
 const hero=CLASS_BY_ID.get(classId)!;
 const invalid=name.trim().length>0&&!/^[\p{L}\p{N} .'-]+$/u.test(name.trim());
 const recent=saves.find(s=>s.id===lastSave())??saves[0];
 const intro=chime?'A letter in your handwriting asks you to find a street the town has forgotten.':'The caravans have vanished. Follow their tracks into the ruined fortress of Briarwatch.';
 return <section className="creation" aria-label="Create your hero">
  <div className="creation-body" inert={!!busy}>
   <div className="title-seal"><Flourish/><BellMark/><Flourish/></div>
   <h1>Echoes Below</h1>
   <fieldset className="book-select" disabled={!!busy}><legend className="sr-only">Choose an adventure</legend>
    <label><input name="campaign" value="seventh-chime" type="radio" checked={chime} onChange={()=>setChime(true)}/><span>The Seventh Chime</span></label>
    <label><input name="campaign" value="classic" type="radio" checked={!chime} onChange={()=>setChime(false)}/><span>Classic</span></label>
   </fieldset>
   <p className="intro-line" aria-live="polite">{intro}</p>
   <div className="build-switch" role="group" aria-label="Character creation">
    <button type="button" onClick={()=>showParty(false)} aria-pressed={!party}>Your hero</button>
    <button type="button" onClick={()=>showParty(true)} aria-pressed={party}>Party &amp; rules</button>
    <GameButton className="cast-open" disabled={!!busy} onClick={openBook} aria-haspopup="dialog"><svg width="18" height="20" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true"><path d="M1 6l9-5 9 5v10l-9 5-9-5ZM1 6l9 5 9-5m-9 5v10M5 3.7l9 5"/></svg>Meet the cast</GameButton>
   </div>
   {!party?<div className="hero-build">
    <div className="hero-identity"><label htmlFor="hero-name">Name</label><input id="hero-name" value={name} maxLength={40} aria-invalid={invalid} aria-describedby={invalid?'name-error':undefined} placeholder="Alden" onChange={e=>setName(e.target.value)} autoComplete="off"/></div>
    {invalid&&<p id="name-error" role="alert">Use letters, numbers, spaces, hyphens, apostrophes or periods.</p>}
    <div className="class-grid" role="group" aria-label="Class">{CLASSES.map(c=><button type="button" key={c.id} className={'class-card '+(c.id===classId?'active':'')} aria-pressed={c.id===classId} onClick={()=>setClassId(c.id)}>
     <span className="class-symbol" aria-hidden="true"><PortraitImage subject={{id:'hero',side:'party',raceId:race,appearanceId:appearance,classId:c.id}} fallback={c.icon}/></span>
     <strong>{c.name}</strong><small>{rulesVersion==='echo-v1'?c.hp:makeCharacter(CURATED_CLASS_IDS[c.id]).hp} HP</small>
    </button>)}</div>
    <p className="class-detail" aria-live="polite">{hero.tag}<span>{rulesVersion==='echo-v1'?hero.trait:classId==='cleric'?'Radiance · Cure Wounds · Spell slots':classId==='adept'?'Arcane ranged attack · Spell slots':classId==='scout'?'Ranged attack · Grid movement':'Melee attack · Armor · Grid movement'}</span></p>
    <div className="creation-options">
     <label>Race<select value={race} onChange={e=>setRace(e.target.value as RaceId)}><option value="human">Human</option><option value="elf">Elf</option><option value="dwarf">Dwarf</option><option value="halfling">Halfling</option></select></label>
     <label>Colors<select value={appearance} onChange={e=>setAppearance(e.target.value as typeof appearance)}><option value="ember">Ember</option><option value="moss">Moss</option><option value="moon">Moon</option></select></label>
     <label className="origin-select">Background<select value={background} onChange={e=>setBackground(e.target.value as BackgroundId)}><option value="delver">Delver · Inspect +2</option><option value="envoy">Envoy · Persuade +2</option><option value="survivor">Survivor · Disarm +2</option></select></label>
    </div>
    {chime&&<p className="origin-text">{background==='delver'?'The way out you marked in chalk still haunts your dreams.':background==='envoy'?'You signed the census that left a whole street blank.':'You still carry the key you woke up holding beneath the hill.'}</p>}
   </div>:<div className="party-build">
    <CompanionPicker value={companions} onChange={setCompanions}/>
    <RulesPicker value={rulesVersion} onChange={setRulesVersion}/>
    <AIModePicker value={aiMode} onChange={changeAIMode} sponsored={aiConfigured} connected={ownConnected}/>
    <p className="rules-disclosure ai-mode-hint">The story, rules and dice are the same in every option. Live AI only adds extras; Settings shows what.</p>
   </div>}
  </div>
  <div className="creation-footer" aria-live="polite" aria-busy={!!busy}>
   <GameButton className="primary start" disabled={!ready||!!busy||invalid} onClick={start}><span>{busy?<><span className="spinner"/> {busy}…</>:(!ready?'Gathering the party…':'Begin your descent')}</span>{!busy&&<span aria-hidden="true">→</span>}</GameButton>
   {recent&&<div className="resume-line">
    <button className="resume" disabled={!!busy} onClick={()=>resume(recent.id)}>Continue <span><span className="resume-name">{recent.name}</span> · {recent.sceneTitle}</span></button>
    {saves.length>1&&<details className="saved-adventures" onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}}><summary>All adventures</summary><div>{saves.map(s=><button key={s.id} disabled={!!busy} onClick={()=>resume(s.id)}>{s.name}<small>{s.sceneTitle}{s.mode==='complete'?' · Complete':''}</small></button>)}</div></details>}
   </div>}
   <p className="rules-note">{rulesVersion==='echo-v1'?'Echo rules':'Curated tactics'}<span>◆</span>{aiMode==='personal'&&ownConnected?'Live AI · your key':aiMode==='sponsored'&&aiConfigured?'Live AI · host’s allowance':'Live AI off'}</p>
  </div>
 </section>;
}
