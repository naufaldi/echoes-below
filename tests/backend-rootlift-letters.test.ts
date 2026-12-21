import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {backlogLines,storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-492: the refugees’ letters from the Rootlift reach an answer when the last captives leave A Place Without Locks, whether the party carried them or left them with a courier above, for both Tavin and both departure choices (STORY_BIBLE §6, §11). */
type Campaign='classic'|'seventh-chime';
const high=(sides:number)=>sides,low=()=>1;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,picks:Record<string,0|1>,dara?:'lift'|'late'|'stretcher'){
 let s=createSave({name:'Letter bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:dara?'curated-srd-5.2.1-v1':'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 let bridge:Save|undefined;
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice:(sides:number)=>number=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 while(s.sceneId!=='roots-8'){
  pass();advance();
  if(dara){
   if(s.sceneId==='roots-5')take('side:evacuation-list:accept');
   if(s.sceneId==='roots-6')take('side:evacuation-list:investigate');
   if(s.sceneId==='roots-7'){
    if(dara==='late')take('exp_choice:1');
    const meals=()=>publicSave(s).party.reduce((n,p)=>n+p.rations,0),before=meals();
    take(`side:evacuation-list:choose-${dara==='stretcher'?0:1}`);
    assert.equal(meals()-before,2+(dara==='stretcher'?-1:3),'quest rations plus the chosen trade');
    bridge=s;
   }
  }
  if(!s.flags[s.sceneId+':resolved']){const pick=picks[s.sceneId]??1;take(ids().includes(`exp_choice:${pick}`)?`exp_choice:${pick}`:'exp_choice:1');}
  take('exp_next');
 }
 pass();advance();
 return {s:()=>s,take,bridge};
}
const pages=(s:Save)=>storyPages(publicSave(s),{}).map(p=>p.text);
const OUTCOME=['Mira and Tavin share an awkward, ordinary meal.','The lift rises with every captive accounted for.'] as const;

for(const [letters,departure,dara,other] of [[0,0,'lift',0],[0,1,'lift',0],[1,0,'lift',0],[1,1,'lift',0],[0,0,'late',1],[1,1,'stretcher',0]] as const)
test(`Curated: Dara’s ${dara}, letters ${letters}, departure ${departure}, other early exits ${other}`,async()=>{
 const run=reach('classic',{'market-8':letters,'roots-3':other,'roots-4':other},dara);
 const bridge=storyPages(publicSave(run.bridge!)),reply=bridge.at(-1)!;
 assert.ok((await passageTakes({text:reply.text,role:reply.name!})).length,'Dara keeps her recording');
 run.take(`exp_choice:${departure}`);
 const view=publicSave(run.s()),journal=backlogLines(view).map(l=>l.text).join(' ');
 for(const text of [pages(run.s()).join(' '),journal]){
  assert.ok(text.includes(OUTCOME[departure]));
  assert.match(text,letters?/courier keeping the letters above/:/refugees’ bundle/);
  assert.equal(text.match(/already went up/g)?.length??0,dara==='stretcher'?0:1,'earlier passengers get their mail once');
  if(dara!=='stretcher')assert.match(text,letters?/claim theirs first/:/ride the lift after them/);
 }
 if(dara==='stretcher')assert.match(reply.text,/carry the stretcher/);
 else{
  assert.match(bridge[0].text,/cage.*bridge/i);
  if(dara==='late')assert.doesNotMatch(bridge[0].text,/still need|shut|blocked/);
  assert.ok(journal.includes(bridge[0].text));
 }
});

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
