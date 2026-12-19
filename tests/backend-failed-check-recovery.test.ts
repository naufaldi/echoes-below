import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {buildApp} from '../server/app.js';
import {storyPages} from '../client/story-pages.js';
import {decisionNote} from '../client/confirmation.js';
import type {ActionOption,PublicSave} from '../shared/types.js';

// NAU-497: after a missed room check the player reads its cost once, then only the ways forward the room really offers.
async function room(sceneId:string,rules:'echo'|'curated'){
 let roll=(sides:number)=>sides;
 const app=await buildApp({database:':memory:',dice:sides=>roll(sides),ai:false});
 const token=(await app.inject({url:'/api/session'})).json().csrfToken;
 const post=(url:string,payload:Record<string,unknown>={})=>app.inject({method:'POST',url,headers:{'x-csrf-token':token},payload,remoteAddress:'127.0.0.1'});
 const preview=await post(`/api/dev/preview/${sceneId}?rules=${rules}`);assert.equal(preview.statusCode,200,preview.body);
 let s:PublicSave=preview.json();
 const act=async(actionId:string)=>{const r=await post(`/api/saves/${s.id}/actions`,{commandId:randomUUID(),expectedRevision:s.revision,actionId});assert.equal(r.statusCode,200,r.body);s=r.json();return s;};
 const reload=async()=>{s=(await app.inject({url:`/api/saves/${s.id}`})).json();return s;};
 return {get s(){return s;},act,reload,miss:()=>{roll=()=>1;},offered:(id:string)=>s.actions.some(a=>a.id===id),action:(id:string)=>s.actions.find(a=>a.id===id) as ActionOption};
}
const page=(s:PublicSave)=>storyPages(s).map(p=>p.text).join(' ');
const times=(text:string,pattern:RegExp)=>text.match(new RegExp(pattern.source,'gi'))?.length??0;
const stakes=(a:ActionOption)=>decisionNote(a)!.lines.join(' ');

test('a missed rescue in the Curated Ink Garden never promises a fight and points to the lantern once',async()=>{
 const t=await room('archive-2','curated');
 assert.ok(!t.offered('exp_fight'),'Curated has no Ink Garden encounter');
 assert.doesNotMatch(stakes(t.action('exp_choice:0')),/can’t try this option again|defenders/i);
 assert.match(stakes(t.action('exp_choice:0')),/prepar/i);
 t.miss();await t.act('exp_choice:0');
 for(const s of [t.s,await t.reload()]){
  const text=page(s);
  assert.doesNotMatch(text,/defenders/i);
  assert.equal(times(text,/lantern/),1,text);
  assert.equal(times(text,/alternative/),1,text);
  assert.equal(times(text,/1 health/),1,text);
 }
 assert.ok(!t.offered('exp_choice:0'),'the missed roll is not offered again');
 assert.ok(t.offered('exp_choice:1')&&t.offered('ink:inspect'));
});
test('a missed rescue in the Curated infirmary points to draining the pocket, not a fight',async()=>{
 const t=await room('archive-4','curated');
 assert.ok(!t.offered('exp_fight'));
 t.miss();await t.act('exp_choice:0');
 const text=page(t.s);
 assert.doesNotMatch(text,/defenders/i);
 assert.equal(times(text,/draining the pocket/),1,text);
 assert.equal(times(text,/alternative/),1,text);
 assert.ok(t.offered('exp_choice:1')&&t.offered('infirmary:inspect'));
});
test('a Curated room without an encounter or preparation offers only the alternative',async()=>{
 const t=await room('archive-5','curated');
 assert.ok(!t.offered('exp_fight'));
 assert.match(stakes(t.action('exp_choice:0')),/can’t try this option again/);
 t.miss();await t.act('exp_choice:0');
 const text=page(t.s);
 assert.doesNotMatch(text,/defenders/i);
 assert.equal(times(text,/alternative/),1,text);
 assert.ok(t.offered('exp_choice:1')&&!t.offered('exp_choice:0'));
});
for(const [sceneId,rules] of [['archive-1','curated'],['archive-2','echo']] as const)test(`a miss in a room with defenders (${rules} ${sceneId}) keeps the fight and the alternative, said once`,async()=>{
 const t=await room(sceneId,rules);
 assert.match(stakes(t.action('exp_choice:0')),/defeating the defenders/);
 t.miss();await t.act('exp_choice:0');
 const text=page(t.s);
 assert.equal(times(text,/confront the defenders/),1,text);
 assert.equal(times(text,/alternative/),1,text);
 assert.equal(times(text,/1 health/),1,text);
 assert.ok(t.offered('exp_fight')&&t.offered('exp_choice:1')&&!t.offered('exp_choice:0'));
});
test('the Curated index names the catalogue as well as the defenders after a miss',async()=>{
 const t=await room('archive-3','curated');
 t.miss();await t.act('exp_choice:0');
 const text=page(t.s);
 assert.equal(times(text,/catalogue/),1,text);
 assert.equal(times(text,/confront the defenders/),1,text);
 assert.equal(times(text,/alternative/),1,text);
 assert.ok(t.offered('exp_fight')&&t.offered('exp_choice:1')&&t.offered('index:read'));
});
const engine=async(sceneId:string)=>{const {previewSave}=await import('../server/dev-preview.js');return previewSave(sceneId,'curated');};
const settle=async(s:import('../server/game.js').Save,dice:(n:number)=>number)=>{const {applyAction,publicSave}=await import('../server/game.js');const next=applyAction(s,'exp_choice:0',dice);return {next,view:publicSave(next)};};
test('with the hero down, a companion’s miss promises no preparation the party cannot start',async()=>{
 const {legalActions}=await import('../server/game.js');
 for(const sceneId of ['archive-2','archive-4']){
  const s=await engine(sceneId);s.party[0].hp=0;s.tactical!.actors.hero.hp=0;s.tactical!.actors.hero.dead=true;
  const rescue=legalActions(s).find(a=>a.id==='exp_choice:0')!;
  assert.match(stakes(rescue),/can’t try this option again/);
  const {view}=await settle(s,()=>1),text=page(view);
  assert.doesNotMatch(text,/lantern|pocket|defenders/i,text);
  assert.equal(times(text,/You can choose the alternative\./),1,text);
  assert.ok(!view.actions.some(a=>/^(ink|infirmary):/.test(a.id)));
 }
});
test('the setback names the health actually lost, never more than the roller had to spare',async()=>{
 const s=await engine('archive-1');s.party[0].hp=2;
 const {next,view}=await settle(s,n=>n===6?6:1);
 assert.equal(next.party[0].hp,1);
 assert.equal(times(page(view),/costs 1 health/),1,page(view));
 assert.doesNotMatch(page(view),/costs 6 health/);
});
