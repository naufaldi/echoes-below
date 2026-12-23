import {randomUUID} from 'node:crypto';
import {applyAction,createSave,publicSave,type Save} from '../../server/game.js';
import {CROSSINGS,SITES} from '../../server/chime-story.js';
import {EXPEDITION} from '../../shared/campaign.js';
import {CHAPTER_ONE} from '../../client/descent-map.js';
import {travel} from '../../tests/support/chime-route.js';

export type Helper='mira'|'oren';
/** `scene` opens a place. `choose` picks a helper and then an outcome. `reload` opens a save where that helper was already chosen. */
export interface AuditCase {id:string;kind:'scene'|'choose'|'reload';saveId:string;title:string;reduced:boolean;cast:string[];helper?:Helper}
export const HELPERS:Helper[]=['mira','oren'];
/** What the campaign says exists. A new room, crossing or stop joins the audit without an edit here. */
export const registry={rooms:[...CHAPTER_ONE,...EXPEDITION].map(r=>r.id as string),forks:CROSSINGS.map(c=>'fork-'+c.at),sites:Object.keys(SITES)};

const input={name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon',rulesVersion:'echo-v1'} as const;
const act=(s:Save,id:string,die=(n:number)=>n)=>applyAction(structuredClone(s),id,die);
/** Every place in the registry, reached with legal actions and fixed dice. */
export function sceneSaves(){
 const at=new Map<string,Save>();
 let s:Save=createSave(input);at.set(s.sceneId,s);
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure']){s=act(s,id);if(!at.has(s.sceneId))at.set(s.sceneId,s);}
 for(const {at:room,roads} of CROSSINGS){
  const fork=room==='approach'?createSave({...input,campaign:'seventh-chime'}):travel(input,{side:0,plan:'pass',until:room});
  at.set('fork-'+room,fork);
  for(const road of roads)at.set(road,act(fork,'chime:go:'+road));
 }
 travel(input,{side:0,plan:'pass',beforeRoom:room=>{at.set(room.sceneId,structuredClone(room));}});
 const missing=[...registry.rooms,...registry.forks,...registry.sites].filter(id=>!at.has(id));
 if(missing.length)throw Error('No route reaches '+missing.join(', '));
 return at;
}
export function auditCases(){
 const places=sceneSaves(),saves:Save[]=[],cases:AuditCase[]=[];
 const add=(id:string,kind:AuditCase['kind'],from:Save,extra:Partial<AuditCase>={})=>{
  // Each case owns its save, so lanes can run side by side.
  const save={...structuredClone(from),id:randomUUID()},view=publicSave(save),stage=view.journey?.stage;
  const everyone=!stage||stage==='road'||stage==='site'||stage==='setback';
  saves.push(save);cases.push({id,kind,saveId:save.id,title:view.scene.title,reduced:false,cast:everyone?view.party.filter(a=>a.hp>0).map(a=>a.id):['hero'],...extra});
 };
 for(const id of [...registry.rooms,...registry.forks,...registry.sites])add(id,'scene',places.get(id)!);
 for(const site of registry.sites){
  const open=places.get(site)!;
  for(const helper of HELPERS){
   for(const reduced of [false,true])add(`${site}:${helper}:${reduced?'reduced':'full'}`,'choose',open,{helper,reduced});
   const asked=act(open,'chime:ask:'+helper);
   // One helper proves the answered question, the other the setback after a miss.
   add(`${site}:${helper}:${helper==='mira'?'reload':'setback'}`,'reload',helper==='mira'?asked:act(asked,'chime:roll',()=>1),{helper});
  }
 }
 return {saves,cases};
}
