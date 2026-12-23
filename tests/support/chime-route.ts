import {applyAction,createSave,legalActions,type Save} from '../../server/game.js';
import {EXPEDITION} from '../../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../../shared/curated-rules.js';
import type {CreateSaveRequest} from '../../shared/types.js';

type Plan='people'|'proof'|'roll'|'lost'|'pass';
/** `stops` overrides `side` and `plan` per crossing (index 0 is Chapter I), so a route can visit one place and pass the rest. */
type Path={side:0|1;plan:Plan;stops?:({side:0|1;plan:Plan}|'pass')[];guide?:'mira'|'oren';morning?:1;campAnswer?:'bond'|'lesson';watch?:boolean;onCamp?:(save:Save)=>void;beforeRoom?:(save:Save,take:(id:string)=>void)=>void;afterRoom?:(save:Save,take:(id:string)=>void)=>void;until?:Save['sceneId']};
/** No flags or rolls are injected into a save. Every step comes from the live command handler. */
export function travel(input:CreateSaveRequest,path:Path,onVisit?:(save:Save)=>void){
 let s=createSave({...input,campaign:'seventh-chime'});
 const options=()=>legalActions(s);
 const take=(id:string,dice=(n:number)=>n)=>{
  if(!options().some(o=>o.id===id))throw Error(s.sceneId+' cannot take '+id+' from '+options().map(o=>o.id).join(', '));
  s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));
 };
 let index=0;
 function crossing(){
  const roads=options().filter(o=>o.id.startsWith('chime:go:'));
  if(!roads.length)return;
  const stop=path.stops?.[index++]??path;
  if(stop==='pass'||stop.plan==='pass'){take('chime:pass');return;}
  take(roads[stop.side].id);if(path.guide)take('chime:ask:'+path.guide);
  onVisit?.(s);
  if(stop.plan==='lost'){take('chime:roll',()=>1);take('chime:lost');}else take('chime:'+stop.plan);
  take('chime:return');
 }
 crossing();
 if(path.campAnswer){take('chime:meet:open');path.onCamp?.(s);take('chime:meet:'+path.campAnswer);take('chime:meet:return');}
 const start=input.rulesVersion===CURATED_RULES_VERSION?['enter','counterweight:read','counterweight:pawl','counterweight:weight','counterweight:pin','quick']:['enter','ledge'];
 for(const id of [...start,'offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
 for(const room of EXPEDITION){
  if(path.until===s.sceneId)return s;
  crossing();
  for(let n=0;n<12;n++){
   const advance=options().find(o=>o.id.startsWith('advance:'));if(!advance)break;
   take(advance.id);
  }
  path.beforeRoom?.(s,take);
  if(options().some(o=>o.id==='exp_evidence'))take('exp_evidence');
  take(room.id==='depth-7'&&path.watch||room.id==='depth-8'&&path.morning?'exp_choice:1':'exp_choice:0');
  if(!s.flags[room.id+':resolved'])take('exp_choice:1');
  path.afterRoom?.(s,take);
  if(room.id!=='depth-8'||path.plan==='pass')take('exp_next');
 }
 return s;
}
