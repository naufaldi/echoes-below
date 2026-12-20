import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-492: the refugees’ letters from the Rootlift reach an answer when the last captives leave A Place Without Locks, whether the party carried them or left them with a courier above, for both Tavin and both departure choices (STORY_BIBLE §6, §11). */
type Campaign='classic'|'seventh-chime';
const high=(sides:number)=>sides,low=()=>1;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,picks:Record<string,0|1>){
 let s=createSave({name:'Letter bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice:(sides:number)=>number=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 while(s.sceneId!=='roots-8'){
  pass();advance();
  if(!s.flags[s.sceneId+':resolved']){const pick=picks[s.sceneId]??1;take(ids().includes(`exp_choice:${pick}`)?`exp_choice:${pick}`:'exp_choice:1');}
  take('exp_next');
 }
 pass();advance();
 return {s:()=>s,take};
}
const pages=(s:Save)=>storyPages(publicSave(s),{}).map(p=>p.text);
const OUTCOME=['Mira and Tavin share an awkward, ordinary meal.','The lift rises with every captive accounted for.'] as const;

const CASES=[
 ['classic','carried',0,0],['classic','carried',1,1],['classic','above',0,1],['classic','above',1,0],
 ['seventh-chime','carried',1,0],['seventh-chime','carried',0,1],['seventh-chime','above',1,1],['seventh-chime','above',0,0],
] as const;
for(const [campaign,letters,tavin,departure] of CASES)
test(`${campaign}, letters ${letters}, Tavin choice ${tavin}, departure ${departure}: leaving the prison says what became of the refugees’ letters`,async()=>{
 const run=reach(campaign,{'market-8':letters==='carried'?0:1,'roots-3':0,'roots-4':tavin});
 assert.ok(run.s().flags[`market-8:choice:${letters==='carried'?0:1}`]&&run.s().flags[`roots-4:choice:${tavin}`]);
 run.take(`exp_choice:${departure}`);
 assert.ok(run.s().flags[`roots-8:choice:${departure}`]);
 const all=pages(run.s()),i=all.findIndex(p=>p.includes(OUTCOME[departure]));
 assert.ok(i>=0,'the recorded departure is shown');
 assert.ok(await voiced(all[i]!),'the departure keeps its recorded narration');
 const after=all.slice(i+1).join(' ');
 assert.match(after,/letters|envelope/,'a page after the departure speaks of the letters');
 if(letters==='carried'){
  assert.match(after,/refugees’ bundle/);
  assert.match(after,/envelope/);
  assert.match(after,/find no one/,'it is honest about letters with nobody to receive them');
  assert.doesNotMatch(after,/each envelope|every envelope/,'it never claims every letter was handed over while some find no one');
  assert.match(after,/back up unopened|ride up unopened/);
 }else{
  assert.doesNotMatch(after,/bundle|untie/,'the party holds no bundle of letters');
  assert.match(after,/courier keeping the letters above/);
  assert.match(after,/every captive’s name/);
  assert.match(after,/go back to their writers/);
 }
 if(tavin===1)assert.match(after,/already went up/,'prisoners Tavin led out earlier are accounted for');
 else assert.doesNotMatch(after,/already went up/);
 assert.doesNotMatch(after,/pigeon|Nell|post bird/,'it never depends on the Chime post');
 for(const p of all.slice(i+1))assert.ok(!(await voiced(p)),`no recording claims "${p}"`);
});

test('when the healer took the worst injured up first, their letters are accounted for even though Tavin stayed at the channel',()=>{
 const run=reach('classic',{'market-8':0,'roots-3':1,'roots-4':0});
 run.take('exp_choice:1');
 assert.match(pages(run.s()).join(' '),/already went up/);
});

test('a failed reunion meal says nothing about the letters until the party actually leaves',()=>{
 const run=reach('classic',{'market-8':0});
 run.take('exp_choice:0',low);
 assert.ok(!run.s().flags['roots-8:resolved']);
 assert.doesNotMatch(pages(run.s()).join(' '),/refugees’ bundle/);
});
