import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {applyAction,createSave,publicSave,type Save} from '../server/game.js';
import {buildApp} from '../server/app.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';

/** NAU-511: "Use the maintenance entrance" promises advantage on party initiative. Reading the chain must pay off in both rulesets. */
const high=(n:number)=>n,mid=(n:number)=>Math.ceil(n/2);
/** Alternating d20 faces, so a one-die roll and a better-of-two roll are told apart: 4, 17, 4, 17… */
const alternating=()=>{let i=0;return (sides:number)=>sides===20?(i++%2?17:4):Math.ceil(sides/2);};
const make=(rules:'echo'|'curated')=>createSave({name:'Ash',classId:'adept',backgroundId:'envoy',appearanceId:'moon',rulesVersion:rules==='curated'?CURATED_RULES_VERSION:'echo-v1'});
function atBell(rules:'echo'|'curated',prep:(s:Save)=>void=()=>{}){
 let s=make(rules);for(const a of ['enter','chain:hero','ledge','offer','prison','unlock','bell'])s=applyAction(s,a,high);
 assert.equal(s.sceneId,'bell');assert.ok(s.flags.maintenance,'the party read the relay diagram');prep(s);return s;
}
const initiative=(s:Save)=>{const rows=s.logs.filter(l=>l.rolls[0]?.purpose==='Initiative'),party=new Set(s.party.map(a=>a.id));return {party:rows.filter(l=>party.has(l.speaker)).map(l=>l.rolls[0]!),enemies:rows.filter(l=>!party.has(l.speaker)).map(l=>({id:l.speaker,roll:l.rolls[0]!}))};};
const hp=(s:Save)=>s.party.map(a=>a.hp);

for(const rules of ['curated','echo'] as const){
 test(`${rules}: only the diagram reveals a way from the threshold to the sentry’s flank before initiative`,()=>{
  let unknown=make(rules);
  for(const id of ['enter','ledge','offer','prison','unlock','bell'])unknown=applyAction(unknown,id,high);
  const ordinary=publicSave(unknown);
  assert.ok(!ordinary.actions.some(a=>a.id==='maintenance'));
  assert.doesNotMatch(ordinary.scene.description,/diagram|maintenance entrance|flank/i);
  const bell=atBell(rules),route=publicSave(bell).actions.find(a=>a.id==='maintenance')!;
  assert.match(route.description,/threshold.*west/i);
  const [approach,initiative]=publicSave(applyAction(bell,route.id,alternating())).presentation!;
  assert.match(approach.log.text,/west.*flank/i);
  assert.equal(approach.mode,'explore');
  assert.ok(approach.party.every(a=>a.position[0]<0),'the whole party moves to the west wall');
  assert.equal(initiative.log.rolls[0].purpose,'Initiative');
  assert.equal(publicSave(applyAction(bell,'fight',alternating())).presentation![0].log.rolls[0].purpose,'Initiative');
 });
 test(`${rules}: the maintenance entrance gives every party member the better of two initiative dice; enemies roll one`,()=>{
  const bell=atBell(rules),s=applyAction(bell,'maintenance',alternating());
  assert.equal(s.mode,'combat');const {party,enemies}=initiative(s);
  assert.equal(party.length,bell.party.length,'each party member rolls initiative');
  for(const r of party){assert.equal(r.values.length,2,'two dice');assert.equal(r.kept,Math.max(...r.values),'the better die is kept');assert.equal(r.total,r.kept+r.modifier);}
  assert.ok(enemies.length>0);for(const e of enemies)assert.equal(e.roll.values.length,1,`${e.id} rolls one die`);
  assert.deepEqual(hp(s),hp(bell),'no surprise damage either way');
 });
 test(`${rules}: a direct fight with Vark rolls one initiative die each`,()=>{
  const s=applyAction(atBell(rules),'fight',alternating());
  for(const r of initiative(s).party)assert.equal(r.values.length,1);
 });
}
test('curated: a failed negotiation brings normal initiative',()=>{
 const s=applyAction(atBell('curated',s=>{s.flags.sealKnowledge=true;s.flags.rescued=true;}),'negotiate',()=>1);
 assert.equal(s.mode,'combat');for(const r of initiative(s).party)assert.equal(r.values.length,1);
});
test('curated: alarm reinforcements arriving through the maintenance entrance still roll one die',()=>{
 const s=applyAction(atBell('curated',s=>{s.flags.alarm=true;}),'maintenance',alternating()),{party,enemies}=initiative(s);
 assert.ok(enemies.some(e=>e.id==='sentry-2'),'the alarm brought a second sentry');
 for(const e of enemies)assert.equal(e.roll.values.length,1);for(const r of party)assert.equal(r.values.length,2);
});
test('curated: reloading after the maintenance entrance shows the same initiative and rolls nothing new',async()=>{
 let dice=alternating(),rolled=0;const app=await buildApp({database:':memory:',dice:sides=>{rolled++;return dice(sides);},ai:false});
 const token=(await app.inject({url:'/api/session'})).json().csrfToken,headers={'x-csrf-token':token};
 let s=(await app.inject({method:'POST',url:'/api/saves',headers,payload:{name:'Ash',classId:'adept',backgroundId:'envoy',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION}})).json();
 for(const actionId of ['enter','chain:hero','ledge','offer','prison','unlock','bell','maintenance']){dice=actionId==='maintenance'?alternating():(sides:number)=>sides;const res=await app.inject({method:'POST',url:`/api/saves/${s.id}/actions`,headers,payload:{commandId:randomUUID(),expectedRevision:s.revision,actionId}});assert.equal(res.statusCode,200,`${actionId}: ${res.body}`);s=res.json();}
 assert.equal(s.mode,'combat');const committed=s.logs.filter((l:any)=>l.rolls[0]?.purpose==='Initiative').map((l:any)=>[l.speaker,l.rolls[0]]);
 assert.ok(committed.some(([,r]:any)=>r.values.length===2),'the committed save holds the better-of-two rolls');
 const before=rolled;for(let i=0;i<2;i++){const again=(await app.inject({url:`/api/saves/${s.id}`})).json();assert.deepEqual(again.logs.filter((l:any)=>l.rolls[0]?.purpose==='Initiative').map((l:any)=>[l.speaker,l.rolls[0]]),committed);assert.deepEqual(again.turn,s.turn);}
 assert.equal(rolled,before,'reload rolls no dice');await app.close();
});
