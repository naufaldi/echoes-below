import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';
import {CHAPTER_PAGES} from '../shared/chapter-pages.js';

/** NAU-493: the Ash Market furnace shows no flame yet keeps working, from the Cinder Gate and the chapter page to the Furnace Heart, and whichever way the well was settled the engineer's discovery follows from it (STORY_BIBLE §6 Chapter III). */
type Campaign='classic'|'seventh-chime';
const high=(sides:number)=>sides;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,picks:Record<string,0|1>={}){
 let s=createSave({name:'Furnace walker',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice:(sides:number)=>number=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 const to=(room:string)=>{
  while(s.sceneId!==room){
   pass();advance();
   if(!s.flags[s.sceneId+':resolved']){const pick=picks[s.sceneId];take(pick!==undefined?`exp_choice:${pick}`:ids().includes('exp_choice:1')?'exp_choice:1':'exp_choice:0');}
   take('exp_next');
  }
 };
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 return {s:()=>s,take,to,pass,advance};
}
const GATE='The Ash Market occupies a cavern around a cold furnace. Its gatekeeper charges an entrance tax in drinking water. A queue of refugees has nothing to offer.';
const HEART='The third tuning stone powers a furnace that no longer needs fuel. A young engineer has discovered that it draws strength from prisoners far below.';
const pages=(s:Save)=>storyPages(publicSave(s),{readAloud:true});

for(const campaign of ['classic','seventh-chime'] as const)
test(`${campaign}: at the Cinder Gate the cold furnace is still working, and the chapter page says so too`,async()=>{
 const run=reach(campaign);run.to('market-1');run.pass();
 const all=pages(run.s()),room=all.filter(p=>p.readAloud).map(p=>p.text).join(' '),after=all.filter(p=>!p.readAloud).map(p=>p.text);
 assert.equal(room,GATE);
 assert.ok(await voiced(room),'the gate keeps its recorded narration');
 const told=after.join(' ');
 assert.match(told,/no flame/i,'the party sees no fire');
 assert.match(told,/heat/,'yet the furnace gives off heat');
 assert.match(told,/no one is feeding it/i);
 for(const p of after)assert.ok(!(await voiced(p)),`no recording claims "${p}"`);
 const chapter=CHAPTER_PAGES.find(p=>p.chapter===3)!.prologue;
 assert.ok(await voiced(chapter.join(' ')),'the chapter page keeps its recorded narration');
 assert.ok(chapter.some(line=>/cold furnace/.test(line)&&room.includes(line)),'its cold furnace is the one the gate page goes on to explain');
 assert.equal(run.s().logs.filter(l=>/no flame/i.test(l.text)).length,1,'the party reads it once, after the gate itself');
});

const PIPES=[[0,'closed the council’s pipe',/cooling pipe/],[1,'built the filter',/filter/]] as const;
for(const campaign of ['classic','seventh-chime'] as const)for(const [pipe,route,names] of PIPES)
test(`${campaign}, the party ${route}: the Furnace Heart says how the engineer found the furnace's draw, and coal and shutdown stay different`,async()=>{
 const run=reach(campaign,{'market-4':pipe});run.to('market-6');
 assert.ok(run.s().flags[`market-4:choice:${pipe}`]);
 run.pass();run.advance();
 const all=pages(run.s()),room=all.filter(p=>p.readAloud).map(p=>p.text).join(' '),after=all.filter(p=>!p.readAloud).map(p=>p.text);
 assert.equal(room,HEART);
 assert.ok(await voiced(room),'the Heart keeps its recorded narration');
 const told=after.join(' ');
 assert.match(told,names,'the page names what the party did at the well');
 assert.doesNotMatch(told,pipe?/cooling pipe/:/filter/,'and not the road the party did not take');
 assert.match(told,/(Its|the furnace’s) own young engineer/,'the furnace’s own engineer, not the sponsored crew');
 assert.match(told,/shows you where its draw goes down/,'she shows the party, in the present');
 assert.ok(after.some(p=>names.test(p)&&/shows you where/.test(p)),'the well and what she shows read together on one page');
 assert.doesNotMatch(told,/\b(was sent|followed)\b/,'no offscreen past-tense account');
 for(const p of after)assert.ok(!(await voiced(p)),`no recording claims "${p}"`);
 const outcomes:string[]=[];
 for(const choice of [0,1] as const){
  const fork=reach(campaign,{'market-4':pipe});fork.to('market-6');fork.pass();fork.advance();fork.take(`exp_choice:${choice}`);
  assert.ok(fork.s().flags[`market-6:choice:${choice}`]);
  const text=storyPages(publicSave(fork.s())).map(p=>p.text).join(' ');
  outcomes.push(choice?'The furnace cools.':'The market accepts a smaller flame.');
  assert.match(text,new RegExp(outcomes[choice]!.replace('.','\\.')),'the recorded outcome is shown');
 }
});
