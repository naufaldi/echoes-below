import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
import {endingParagraphs} from '../client/ending-recap.js';

const high=(n:number)=>n;
for(const [route,watch,chime] of [
 ['promise','wary',true],['agreement','ally',false],['refusal','wary',false],['refusal','ally',true],['fight','wary',false],['maintenance','ally',true]
] as const)test(`Vark: ${route} at the bell, ${watch} Watch, ${chime?'Chime':'Classic'} ending`,()=>{
 const evidence=route==='promise'||route==='refusal',peace=route==='promise'||route==='agreement';
 let s=createSave({name:'Ash',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:evidence?CURATED_RULES_VERSION:'echo-v1',...(chime?{campaign:'seventh-chime'}:{})});
 const options=()=>legalActions(s);
 const take=(id:string,dice=high)=>{assert.ok(options().some(a=>a.id===id),`${s.sceneId}: ${id}`);s=applyAction(s,id,dice);};
 const pass=()=>{if(options().some(a=>a.id==='chime:pass'))take('chime:pass');};
 pass();
 const cookfire=watch==='ally'?['offer']:evidence?['scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade']:['distract'];
 for(const id of ['tracks:hero','enter',...route==='maintenance'?['chain:hero']:[],'ledge',...cookfire,'prison',...evidence||peace?['unlock','ledger']:[],'bell'])take(id);
 if(evidence)for(const id of ['parley:prisoner','parley:ward','parley:evidence'])take(id);
 take(evidence||peace?'negotiate':route,route==='refusal'?()=>1:high);
 for(let turn=0;turn<100&&s.mode==='combat';turn++){
  const o=options(),act=o.find(a=>a.id==='tactical:auto')??o.find(a=>a.kind==='attack')??o.find(a=>['end_turn','continue','tactical:end'].includes(a.id));
  take(act!.id,s.enemies.some(e=>e.id===s.turn?.actorId)?()=>1:high);
 }
 take('secure');
 const recap=publicSave(s).chapterRecaps![0].changes.join(' ');
 take('continue_campaign');
 let testimony='';
 for(let room=0;room<50&&s.mode!=='complete';room++){
  pass();
  if(s.sceneId==='depth-2')testimony=storyPages(publicSave(s)).map(p=>p.text).join(' ');
  const advance=options().find(a=>a.id.startsWith('advance:'));if(advance)take(advance.id);
  if(options().some(a=>a.id==='exp_evidence'))take('exp_evidence');
  take('exp_choice:0');
  if(!options().some(a=>a.id==='exp_next'))take('exp_choice:1');
  take('exp_next');
 }
 if(!peace)assert.match(recap,/Vark.*breathing/);
 assert.match(testimony,watch==='ally'?/cookfire/:/shield wall/);
 assert.match(testimony,/Vark was alive when we left/);
 assert.match(testimony,peace?/helped us/:/fought/);
 assert.equal(testimony.includes('refused'),route==='refusal');
 assert.doesNotMatch(testimony,/Briarwatch|promise/);
 const end=publicSave(s),recapPage=end.recap!;
 const account=endingParagraphs(end,recapPage.title,recapPage.row,recapPage.vark).at(-1)!;
 assert.match(account,/Briarwatch.*Vark.*I ordered the gate locked.*courier/);
 assert.equal(account.includes('promise'),route==='promise');
 assert.doesNotMatch(account,/pardon|freed|rescued|Scrit/);
});
