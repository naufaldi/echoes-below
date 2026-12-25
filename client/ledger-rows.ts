import type {ActionOption,Actor,PublicCheck} from '../shared/types.js';
import {oddsFor,signed} from '../shared/odds.js';
import {decisionNote,splitCloses} from './confirmation.js';
import type {ActionRow} from './action-focus.js';

/** The ledger's right-hand column (NAU-1214): the exact public chance and what it is made of, or "No roll". Public numbers only: the modifier and the DC. */
export type OddsCell={roll:false}|{roll:true;percent:number|null;lines:string[]}|null;
/** Kinds the engine resolves with dice even when the option carries no check: Sacred Flame (the foe saves), healing, spells and the death save. Their cell stays empty rather than claiming "No roll". */
const DICE_KINDS=new Set(['attack','heal','spell','check']);
const capital=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
export function oddsCell(check:PublicCheck|undefined,who?:string,kind?:string):OddsCell{
 if(!check)return kind!==undefined&&DICE_KINDS.has(kind)?null:{roll:false};
 const odds=oddsFor(check),attack=check.attribute==='attack';
 const skill=attack?(check.modifier===undefined?'':'Attack '+signed(check.modifier)):capital(check.attribute)+(check.modifier===undefined?'':' '+signed(check.modifier));
 const edge=check.advantage&&!check.disadvantage?'Advantage':check.disadvantage&&!check.advantage?'Disadvantage':'';
 return {roll:true,percent:odds?.percent??null,lines:[[who,skill].filter(Boolean).join(' · '),(attack?'Defense ':'DC ')+check.dc,edge].filter(Boolean)};
}
/** Risk the engine has already disclosed: a flagged choice reads "Risky" with its consequence; a quiet branch closer names only what it closes. */
export type RowNote={risky:boolean;text:string}|null;
export function rowNote(a:Pick<ActionOption,'id'|'kind'|'description'|'dangerous'|'check'|'label'|'targetId'|'actorId'>):RowNote{
 const note=decisionNote(a as ActionOption),consequence=note?.lines.join(' ')??'';
 if(a.dangerous)return {risky:true,text:consequence};
 return consequence&&a.kind!=='attack'&&a.id!=='maintenance'?{risky:false,text:consequence}:null;
}
/** The description without its "Closes:" clause, which the note above restates in plain words. */
export const rowDescription=(a:Pick<ActionOption,'description'>)=>splitCloses(a.description).text;
/** How hurt a target looks, from the public health the save already shows. */
export function healthWord(a:Pick<Actor,'hp'|'maxHp'>){return a.hp<=0?'Downed':a.hp>=a.maxHp?'Unhurt':a.hp*2>a.maxHp?'Wounded':'Badly wounded';}
export interface Choice {id:string;name:string;action:ActionOption;percent:number|null;best:boolean}
/** Every option of a multi-target row with its own public chance; the single highest, ties keeping the listed order, is Best. Nothing is Best when only one option rolls or none do. */
export function rowChoices(row:Extract<ActionRow,{kind:'choices'}>):Choice[]{
 const list=row.options.map(o=>({id:o.id,name:o.name,action:o.action,percent:oddsFor(o.action.check)?.percent??null,best:false}));
 const rolled=list.filter(c=>c.percent!==null);
 if(rolled.length>1){const top=rolled.reduce((b,c)=>c.percent!>b.percent!?c:b);top.best=true;}
 return list;
}
/** An attack row lists targets, one per line, instead of chips. */
export const targetRow=(row:ActionRow)=>row.kind==='choices'&&row.key==='kind:attack';
