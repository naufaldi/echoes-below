import {QuestBookmark} from './QuestJournal';
import {PortraitImage} from './Portrait';
import {CLASS_BY_ID} from './classes';
import type {ReactNode} from 'react';
import type {PublicSave,Speaker} from '../shared/types';

export function PartyExtras({save,busy,holding=false,aiReady,setSpeaker,talk,setPackOpen,previous,openQuest}:{save:PublicSave;previous?:PublicSave;openQuest:(id:string)=>void;busy:string;holding?:boolean;aiReady:boolean;setSpeaker:(who:Speaker)=>void;talk:(who:Speaker)=>void;setPackOpen:(open:boolean)=>void}){
 const potions=save.party.reduce((n,a)=>n+a.potions,0),rations=save.party.reduce((n,a)=>n+a.rations,0);
 /** Live AI conversations only; authored check-ins sit in the ledger's Talk group (NAU-1214). */
 const talkers=aiReady?(['mira','oren'] as const).filter(who=>save.party.some(a=>a.id===who&&a.hp>0)):[];
 const partyExtras=<>{talkers.length>0&&<div className="companion-chat">{talkers.map(who=><button key={who} disabled={!!busy||holding} onClick={()=>{setSpeaker(who);void talk(who);}}>Talk to {who==='mira'?'Mira':'Oren'}</button>)}</div>}{(()=>{const counts=<span className="pack-counts"><b>PACK</b> {potions} {potions===1?'potion':'potions'} · {rations} {rations===1?'ration':'rations'}</span>;return save.logistics?<button className="pack-row" disabled={!!busy} onClick={()=>setPackOpen(true)}>{counts}<span className="pack-open-label">{save.actions.some(a=>a.id.startsWith('advance:'))?'Level up available · Inventory':'Inventory & camp'}</span></button>:<div className="pack-row">{counts}</div>;})()}<QuestBookmark save={save} previous={previous} open={openQuest}/></>;
 return partyExtras;
}
export default function PartyPanel({save,selected,setSelected,narrow,order,children}:{save:PublicSave;selected:string;setSelected:(id:string)=>void;narrow:boolean;order?:ReactNode;children:ReactNode}){
 return <aside className="party-panel" aria-label="Party"><div className="panel-label"><span title="Shared party experience from quests and discoveries">Level {save.level??1} · {(save.xp??0).toLocaleString('en-US')} XP</span></div>{save.party.map(a=><button key={a.id} className={'party-card '+(selected===a.id?'active':'')+(a.hp<=0?' downed':'')+(save.turn?.actorId===a.id?' taking-turn':'')} aria-pressed={selected===a.id} onClick={()=>setSelected(selected===a.id?'':a.id)}><div className={'portrait '+a.classId}><PortraitImage subject={a} fallback={CLASS_BY_ID.get(a.classId)?.icon??'♜'}/></div><div className="party-info"><div><strong>{a.name}</strong><small>{a.id==='hero'?'You':CLASS_BY_ID.get(a.classId)?.name}</small></div><div className="party-hp"><div className="health-track" data-low={a.hp*2<a.maxHp||undefined}><i style={{transform:`scaleX(${Math.max(0,Math.min(1,a.hp/(a.maxHp||1)))})`}}/></div><span className="party-stats"><span>{a.hp}/{a.maxHp}<span className="sr-only"> HP</span>{a.hp<=0?' downed':a.hp*2<a.maxHp?' hurt':''}</span>{!narrow&&<span title={save.tactical?'Defense':'Focus'}>{save.tactical?`AC ${a.defense}`:`◆ ${a.focus}/${a.maxFocus}`}</span>}</span></div></div></button>)}{!narrow&&order}{!narrow&&children}</aside>;
}
