import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {roomFork} from '../server/playstyle.js';
import {Storage} from '../server/storage.js';
import {buildApp} from '../server/app.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
// NAU-471: a companion's private conversations open on the trust the player's choices earned (STORY_BIBLE room tables, Option 0 / 1 columns), not on which option was listed first.
const dice=(n:number)=>n;
const newSave=()=>createSave({name:'Aria',classId:'cleric',backgroundId:'envoy',appearanceId:'moon',raceId:'elf'});
const at=(s:Save,id:string,flags:Record<string,boolean>={})=>{Object.assign(s.flags,flags);s.sceneId=id as Save['sceneId'];s.mode='explore';return s;};
const offered=(s:Save)=>legalActions(s).map(a=>a.id).filter(id=>id.startsWith('bond_begin:'));
const gained=(s:Save,choice:0|1)=>{const before=publicSave(s).relationships,after=publicSave(applyAction(s,'exp_choice:'+choice,dice)).relationships;return {mira:after.mira-before.mira,oren:after.oren-before.oren};};

test('a diplomatic Echo run that protects people and keeps duties opens Oren’s later conversations as well as Mira’s',()=>{
 const seen=new Set<string>();
 runProfile('diplomatic','echo-v1','guardian',s=>{for(const id of offered(s))seen.add(id);});
 for(const id of ['oren-promise','oren-shield','oren-watch','mira-distance','mira-witness','mira-home'])assert.ok(seen.has('bond_begin:'+id),id+' was never offered');
});

test('each room choice credits the companion it wins over, whatever its position',()=>{
 assert.deepEqual(gained(at(newSave(),'market-1'),0),{mira:0,oren:1},'sponsoring the refugees (first option) is Oren’s protection');
 assert.deepEqual(gained(at(newSave(),'market-1'),1),{mira:1,oren:0},'exposing the altered tally (second option) is Mira’s insight');
 assert.deepEqual(gained(at(newSave(),'archive-3'),1),{mira:0,oren:0},'taking the drawer wins over nobody');
 assert.deepEqual(gained(at(newSave(),'choir-5'),0),{mira:0,oren:1},'naming the dead renews Oren’s oath');
 assert.deepEqual(gained(at(newSave(),'choir-5'),1),{mira:0,oren:1},'carrying the record to the families is Oren’s too');
 assert.deepEqual(gained(at(newSave(),'archive-4'),0),{mira:0,oren:1},'rescuing the medic is Oren’s');
 const prepared=previewSave('archive-4','curated',0);prepared.flags['infirmary:drain']=true;
 assert.deepEqual(gained(prepared,0),{mira:0,oren:1},'rescuing the medic after draining the ward is still Oren’s');
});

test('early help and an early conversation keep counting after later Chapter I trust',()=>{
 let s=newSave();
 const act=(id:string)=>{s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 for(const id of ['enter','ledge','offer','prison','unlock']){act(id);if(offered(s).includes('bond_begin:oren-promise')){act('bond_begin:oren-promise');act('bond_reply:0');}}
 assert.ok(s.flags['bond:oren-promise'],'Oren’s first conversation was taken early');
 for(const id of ['ledger','bell','negotiate','entrust'])act(id);
 for(const key of ['rescue','scrit','vark'])assert.ok(s.flags['trust:'+key],key);
 assert.equal(publicSave(s).relationships.oren,4,'three Chapter I helps and one answered conversation');
});

test('the reunion is led by the companion the choices favoured, and a tie goes to Mira',()=>{
 const lead=(rooms:Record<string,0|1>)=>roomFork(at(newSave(),'roots-4',Object.fromEntries(Object.entries(rooms).flatMap(([id,c])=>[[id+':resolved',true],[id+':choice:'+c,true]]))),'roots-4')!.key;
 assert.equal(lead({'archive-1':0,'archive-4':0}),'mira','one choice each');
 assert.equal(lead({'archive-1':0,'market-1':0,'market-3':0}),'oren','first options that protect people');
 assert.equal(lead({'archive-1':0,'archive-2':0,'market-1':0}),'mira');
});

test('an older save keeps every conversation it had unlocked, gains the earned ones, and reading changes nothing',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'echoes-earned-'));const storage=new Storage(join(dir,'save.sqlite'));
 try{
  // Eight first options that each protect people or keep a duty: the old position count gave all eight to Mira.
  const rooms=['archive-4','market-1','market-3','market-7','roots-3','roots-6','choir-5','choir-8'];
  const old=at(newSave(),'choir-8',Object.fromEntries(rooms.flatMap(id=>[[id+':resolved',true],[id+':choice:0',true]])));
  old.relationships={mira:8,oren:0};old.facts.push({id:'decision:roots-8',text:'The prisoners reached the lift.'},{id:'decision:choir-5',text:'The dead were named.'});
  storage.put(old);
  const s=storage.read(old.id),before=JSON.stringify(s);
  assert.ok(offered(s).includes('bond_begin:mira-home'),'Mira’s conversation stays open');
  assert.ok(offered(s).includes('bond_begin:oren-watch'),'Oren’s earned conversation opens');
  assert.equal(JSON.stringify(s),before,'reading writes nothing');
 }finally{storage.close();await rm(dir,{recursive:true,force:true});}
});

test('through the local API, keeping faith at the Pilgrim’s Stair on a diplomatic route opens “When the watch is over” after a reload',async()=>{
 const app=await buildApp({database:':memory:',ai:false,dice:n=>n});
 try{
  const token=(await app.inject({url:'/api/session'})).json().csrfToken,post=(url:string,payload:object={})=>app.inject({url,method:'POST',headers:{'x-csrf-token':token},payload});
  const made=await post('/api/dev/preview/choir-5?choice=0');assert.equal(made.statusCode,200,made.body);let s=made.json();
  assert.ok(!s.actions.some((a:{id:string})=>a.id==='bond_begin:oren-watch'));
  const r=await post('/api/saves/'+s.id+'/actions',{commandId:randomUUID(),expectedRevision:s.revision,actionId:'exp_choice:0'});assert.equal(r.statusCode,200,r.body);
  s=(await app.inject({url:'/api/saves/'+s.id})).json();
  const story=s.actions.find((a:{id:string})=>a.id==='bond_begin:oren-watch');assert.ok(story,'offered after the reload');assert.equal(story.label,'When the watch is over');
 }finally{await app.close();}
});
