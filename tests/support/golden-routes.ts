import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../../server/game.js';
import {previewSave} from '../../server/dev-preview.js';
import {EXPEDITION} from '../../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../../shared/curated-rules.js';
export type Snapshot={step:string;json:string;hash:string};
export type GoldenCase={name:string;title:string;replay:(onSnapshot?:(snapshot:Snapshot,index:number)=>void)=>Snapshot[]};
const high=(n:number)=>n,low=()=>1;
export function normalized(s:Save){const ids=new Map<string,string>();return JSON.stringify({save:publicSave(s),actions:legalActions(s)}).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,id=>{if(!ids.has(id))ids.set(id,`uuid-${ids.size}`);return ids.get(id)!;}).replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g,'<time>');}
export const hashJson=(json:string)=>createHash('sha256').update(json).digest('hex');
function route(name:string,s:Save,run:(act:(id:string,dice?:typeof high)=>void,state:()=>Save)=>void,onSnapshot?:(snapshot:Snapshot,index:number)=>void){const snapshots:Snapshot[]=[];const snapshot=(step:string)=>{const json=normalized(s),item={step,json,hash:hashJson(json)};onSnapshot?.(item,snapshots.length);snapshots.push(item);};snapshot('initial');run((id,dice=high)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${name}: ${s.sceneId}/${s.turn?.actorId}: ${id}`);s=applyAction(s,id,dice);snapshot(id);},()=>s);return snapshots;}
const opening=['enter','ledge','offer','prison','unlock','ledger','bell'];
const scripts:Record<string,(string|[string,typeof high])[]>={
 tracksFail:[['tracks:hero',low]],
 disarmPass:['enter','inspect:hero','disarm:mira','quick'],disarmFail:['enter','inspect:hero',['disarm:mira',low],'quick'],
 cautious:['enter','cautious','cautious'],cautiousFail:['enter',['cautious',low]],quick:['enter','quick'],
 persuade:['tracks:hero','enter','ledge','persuade','prison'],persuadeFail:['tracks:hero','enter','ledge',['persuade',low]],
 distractFail:['enter','ledge',['distract',low]],guards:['enter','ledge','fight'],
 pick:['enter','ledge','distract','prison','pick','ledger'],pickFail:['enter','ledge','distract','prison',['pick',low],'force','ledger'],force:['enter','ledge','offer','prison','force','ledger'],
 secure:[...opening,'negotiate','secure'],entrust:[...opening,'negotiate','entrust'],negotiateFail:[...opening,['negotiate',low]],vark:[...opening,'fight'],maintenance:['enter','chain:hero','ledge','offer','prison','unlock','bell','maintenance'],
};
export const goldenCases:GoldenCase[]=[];
for(const rules of ['echo','curated'] as const){
 const make=()=>createSave({name:'Golden',classId:'adept',backgroundId:'envoy',appearanceId:'moon',rulesVersion:rules==='curated'?CURATED_RULES_VERSION:'echo-v1'});
 for(const [name,steps] of Object.entries(scripts))goldenCases.push({name:`${rules}/${name}`,title:`golden ${rules} ${name}`,replay:on=>route(`${rules}/${name}`,make(),act=>{for(const step of steps)if(typeof step==='string')act(step);else act(...step);},on)});
 for(const room of EXPEDITION)for(const choice of [0,1] as const)goldenCases.push({name:`${rules}/${room.id}/${choice}`,title:`golden ${rules} ${room.id} choice ${choice}`,replay:on=>{
  const s=previewSave(room.id,rules,choice);
  if(choice===1){
   assert.equal(s.sceneId,room.id);assert.equal(s.mode,'explore',room.id);
   assert.equal(s.rulesVersion,rules==='curated'?CURATED_RULES_VERSION:'echo-v1');assert.equal(!!s.tactical,rules==='curated');
   assert.equal(publicSave(s).scene.id,room.id);assert.ok(!s.flags[`${room.id}:resolved`],room.id);
  }
  return route(`${rules}/${room.id}/${choice}`,s,act=>{act(`exp_choice:${choice}`);},on);
 }});
}
goldenCases.push({name:'tactical/fight',title:'golden tactical fight: hero movement, Help, spell and companion auto',replay:on=>{
 let s=createSave({name:'Golden',classId:'adept',backgroundId:'envoy',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION});for(const id of ['enter','ledge','fight'])s=applyAction(s,id,high);
 s.turn!.actorId='hero';s.turnIndex=s.turn!.order.indexOf('hero');s.tactical!.cells.hero=[3,5];for(const c of Object.values(s.tactical!.actors))c.hp=c.maxHp=100;
 return route('tactical/fight',s,(act,state)=>{act('tactical:move:4,5');act('tactical:help:guard-1');act('tactical:end');let spells=0,autos=0;
  for(let i=0;i<240&&state().mode==='combat';i++){const current=state(),options=legalActions(current);if(current.turn!.actorId!=='hero'){act('tactical:auto',current.party.some(a=>a.id===current.turn!.actorId)?high:low);autos++;continue;}const spell=options.find(a=>a.id.startsWith('tactical:missile:'));const next=spell??options.find(a=>a.kind==='attack')??options.find(a=>a.id==='tactical:end');assert.ok(next);act(next.id);if(spell)spells++;}
  assert.equal(state().mode,'explore');assert.ok(spells>0);assert.ok(autos>0);
 },on);
}});
