import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-490: the ferry clue, or its absence, explains how the party finds the glassblower, and both stall routes put Tavin's lamp and map in the party's hands before the Rootlift lamp shows his handprint (STORY_BIBLE §3.2, §11). */
type Campaign='classic'|'seventh-chime';type Clue='read'|'partial'|'skipped';
const high=(sides:number)=>sides,low=()=>1;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,clue:Clue,room:string){
 let s=createSave({name:'Lamp bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice:(sides:number)=>number=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 const to=(room:string)=>{
  while(s.sceneId!==room){
   pass();advance();
   if(s.sceneId==='archive-8'&&clue!=='skipped')take('exp_evidence',clue==='read'?high:low);
   if(!s.flags[s.sceneId+':resolved'])take(ids().includes('exp_choice:1')?'exp_choice:1':'exp_choice:0');
   take('exp_next');
  }
  pass();advance();
 };
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 to(room);
 return {s:()=>s,take,to};
}
const ROOTLIFT='A freight lift descends through roots wider than houses. The glassblower’s lamp reveals a handprint on the cage: Tavin’s survey mark.';
const text=(s:Save,readAloud=false)=>storyPages(publicSave(s),{readAloud});

for(const campaign of ['classic','seventh-chime'] as const)for(const clue of ['read','partial','skipped'] as const)
test(`${campaign}, ferry clue ${clue}: arriving at the stall says what led the party to the glassblower`,async()=>{
 const run=reach(campaign,clue,'market-2'),pages=text(run.s(),true);
 const room=pages.filter(p=>p.readAloud).map(p=>p.text).join(' '),after=pages.filter(p=>!p.readAloud).map(p=>p.text).join(' ');
 assert.equal(room,'A glassblower shapes lanterns from cooled tears of the furnace. Tavin’s token is embedded in a cracked lamp on her bench.');
 assert.ok(await voiced(room),'the stall keeps its recorded narration');
 if(clue==='skipped'){
  assert.doesNotMatch(after,/split sun|ferry/i);
  assert.match(after,/calls her over/);
  assert.match(after,/token in the cracked lamp was his/);
 }else assert.match(after,/split sun/);
 for(const p of pages.filter(p=>!p.readAloud))assert.ok(!(await voiced(p.text)),`no recording claims "${p.text}"`);
});

const ROUTES=[[0,'repair'],[1,'hurry']] as const;
for(const campaign of ['classic','seventh-chime'] as const)for(const [choice,route] of ROUTES)
test(`${campaign}, ${route} route: the party leaves the stall with Tavin’s lamp and map and the Rootlift lamp is the one they carry`,async()=>{
 const run=reach(campaign,'skipped','market-2');
 run.take(`exp_choice:${choice}`);
 assert.ok(run.s().flags[`market-2:choice:${choice}`]);
 const pages=text(run.s()).map(p=>p.text),i=pages.findIndex(p=>p.includes(choice?'route sooner':'stalls glow again'));
 assert.ok(i>=0,'the recorded outcome is shown');
 assert.ok(await voiced(pages[i]!),'the recorded outcome keeps its narration');
 const handoff=pages.slice(i+1).join(' ');
 assert.match(handoff,/Tavin’s (cracked )?lamp/);
 assert.match(handoff,/hands it over with his map/);
 assert.match(handoff,/token and all/);
 assert.match(handoff,/map ends at the lift down to the prison/);
 assert.match(handoff,/shows roots behind stone/);
 for(const p of pages.slice(i+1))assert.ok(!(await voiced(p)),`no recording claims "${p}"`);
 if(choice)assert.match(pages.join(' '),/broken lamps remain on her bench/);
 run.to('market-8');
 const lift=text(run.s(),true).filter(p=>p.readAloud).map(p=>p.text).join(' ');
 assert.equal(lift,ROOTLIFT);
 assert.ok(await voiced(lift),'the Rootlift keeps its recorded narration');
});

test('a failed repair hands nothing over until the lanterns are actually mended',()=>{
 const run=reach('classic','skipped','market-2');
 run.take('exp_choice:0',low);
 assert.ok(!run.s().flags['market-2:resolved']);
 assert.doesNotMatch(text(run.s()).map(p=>p.text).join(' '),/hands it over/);
});
