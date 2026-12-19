import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {buildApp} from '../server/app.js';
import {createSave,applyAction,publicSave} from '../server/game.js';

// NAU-482: Vark's refusal is a decision at the table, not a die to reroll by stepping out of the room.
async function table(){
 let roll=(sides:number)=>sides;
 const app=await buildApp({database:':memory:',dice:sides=>roll(sides),ai:false});
 const token=(await app.inject({url:'/api/session'})).json().csrfToken;
 const post=(url:string,payload:Record<string,unknown>={})=>app.inject({method:'POST',url,headers:{'x-csrf-token':token},payload});
 let s=(await post('/api/saves',{name:'Ash',classId:'guardian',backgroundId:'delver',appearanceId:'ember'})).json();
 const send=(actionId:string)=>post(`/api/saves/${s.id}/actions`,{commandId:randomUUID(),expectedRevision:s.revision,actionId});
 const act=async(actionId:string)=>{const r=await send(actionId);assert.equal(r.statusCode,200,r.body);s=r.json();return s;};
 const reload=async()=>{s=(await app.inject({url:`/api/saves/${s.id}`})).json();return s;};
 const restore=async(label:string)=>{const c=s.checkpoints.filter((c:{label:string})=>c.label===label).at(-1);assert.ok(c,label);const r=await post(`/api/saves/${s.id}/checkpoints/${c.id}/restore`);assert.equal(r.statusCode,200,r.body);s=r.json();return s;};
 const offered=(id:string)=>s.actions.some((a:{id:string})=>a.id===id);
 for(const id of ['enter','ledge','offer','prison','unlock','bell'])await act(id);
 return {get s(){return s;},act,send,reload,restore,offered,dice:(fn:(sides:number)=>number)=>{roll=fn;}};
}

test('a refused bargain stays refused after the party retreats, returns, reloads or resumes at the return',async()=>{
 const t=await table();
 assert.ok(t.offered('negotiate'),'the first attempt is offered');
 t.dice(()=>1);await t.act('negotiate');
 assert.equal(t.s.mode,'combat');
 assert.match(JSON.stringify(t.s.logs),/Vark refuses the bargain/);
 await t.act('retreat');assert.equal(t.s.scene.id,'prison');
 await t.act('bell');assert.equal(t.s.scene.id,'bell');assert.equal(t.s.mode,'explore');
 assert.ok(!t.offered('negotiate'),'no second hearing on the same testimony');
 assert.ok(t.offered('fight'),'the fight still leads on');
 const replay=await t.send('negotiate');assert.equal(replay.statusCode,422);assert.equal(replay.json().error,'ILLEGAL_ACTION');
 await t.reload();assert.ok(!t.offered('negotiate'),'reloading does not reopen the talks');
 await t.restore('Arrival: Bell Chamber');assert.equal(t.s.scene.id,'bell');
 assert.ok(!t.offered('negotiate'),'the checkpoint made on the return keeps the refusal');
 t.dice(n=>n);await t.act('fight');
 for(let i=0;i<40&&t.s.mode==='combat';i++){const strike=t.s.actions.find((a:{id:string})=>a.id.startsWith('attack:'));await t.act(strike?strike.id:t.s.actions.some((a:{id:string})=>a.id==='end_turn')?'end_turn':'continue');}
 assert.equal(t.s.scene.id,'aftermath','the chapter can still be won');
});

test('choosing to fight Vark ends the talks it warned about',async()=>{
 const t=await table();
 const fight=t.s.actions.find((a:{id:string})=>a.id==='fight');
 assert.match(fight.description,/negotiated seal transfer/);
 t.dice(()=>1);await t.act('fight');await t.act('retreat');await t.act('bell');
 assert.ok(!t.offered('negotiate'));
});

test('a deliberate rewind to before the attempt still allows the first hearing',async()=>{
 const t=await table();
 t.dice(()=>1);await t.act('negotiate');await t.act('retreat');await t.act('bell');
 const first=t.s.checkpoints.find((c:{label:string})=>c.label==='Arrival: Bell Chamber');
 t.s.checkpoints=[first];await t.restore('Arrival: Bell Chamber');
 assert.ok(t.offered('negotiate'));
 t.dice(n=>n);await t.act('negotiate');assert.equal(t.s.scene.id,'aftermath');
});

test('the warning on Negotiate names what a failure costs',async()=>{
 const t=await table();
 assert.match(t.s.actions.find((a:{id:string})=>a.id==='negotiate').description,/failure begins combat and ends the talks/i);
});

test('the chapter recap tells a refusal apart from an agreement',()=>{
 const play=(negotiate:number)=>{let s=createSave({name:'Ash',classId:'guardian',backgroundId:'delver',appearanceId:'ember'});
  for(const id of ['enter','ledge','offer','prison','unlock','bell'])s=applyAction(s,id,n=>n);
  s=applyAction(s,'negotiate',()=>negotiate);
  for(let i=0;i<60&&s.mode==='combat';i++){const v=publicSave(s).actions,strike=v.find(a=>a.id.startsWith('attack:'));s=applyAction(s,strike?strike.id:v.some(a=>a.id==='end_turn')?'end_turn':'continue',n=>n);}
  s=applyAction(s,'secure',n=>n);return publicSave(s).chapterRecaps!.find(r=>r.chapter===1)!.changes;};
 const agreed=play(20),refused=play(1);
 assert.ok(agreed.includes('Vark gives up the seal without a fight.'));
 assert.ok(!agreed.some(c=>/refuse/i.test(c)));
 assert.ok(refused.includes('Vark refuses your terms.'));
 assert.ok(!refused.includes('Vark gives up the seal without a fight.'));
});

test('leaving the courier behind closes the bargain it warned about, even if the party frees them after retreating',()=>{
 let s=createSave({name:'Ash',classId:'guardian',backgroundId:'delver',appearanceId:'ember'});
 for(const id of ['enter','ledge','offer','prison'])s=applyAction(s,id,n=>n);
 const enter=publicSave(s).actions.find(a=>a.id==='bell')!;assert.match(enter.description,/negotiated seal transfer/);
 for(const id of ['bell','fight','retreat','unlock','bell'])s=applyAction(s,id,()=>1);
 assert.equal(s.flags.rescued,true);
 assert.ok(!publicSave(s).actions.some(a=>a.id==='negotiate'));
 assert.ok(publicSave(s).actions.some(a=>a.id==='fight'));
});
