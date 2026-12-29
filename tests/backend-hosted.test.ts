import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {planningOnce} from '../hosted/planning-once.js';
import worker from '../hosted/worker.js';
import {Store,type Database,type Statement} from '../hosted/db.js';
import {createSave,applyAction} from '../server/game.js';
import {reserve} from '../hosted/ai.js';
import {buildApp} from '../server/app.js';
import {narrationEntries} from '../client/session.js';
import type {PublicSave} from '../shared/types.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
class DB implements Database{
 sql=new DatabaseSync(':memory:');constructor(){for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())this.sql.exec(readFileSync('drizzle/'+file,'utf8'));}
 prepare(query:string):Statement{let values:unknown[]=[];const {sql}=this;return {bind(...args){values=args;return this;},async first<T>(){return (sql.prepare(query).get(...values as never[])??null) as T|null;},async all<T>(){return{results:sql.prepare(query).all(...values as never[]) as T[]};},async run(){const result=sql.prepare(query).run(...values as never[]);return{meta:{changes:Number(result.changes)}};}};}
 async batch(statements:Statement[]){this.sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push({success:true,...await s.run()});this.sql.exec('COMMIT');return r;}catch(e){this.sql.exec('ROLLBACK');throw e;}}
}
async function client(db:DB,key?:string){const env={DB:db,OPENAI_API_KEY:key,ASSETS:{async fetch(){return new Response('game');}}};let cookie='',csrf='';return {async request(path:string,body?:unknown){const response=await worker.fetch(new Request('https://game.test'+path,{method:body===undefined?'GET':'POST',headers:{cookie,'Content-Type':'application/json','x-csrf-token':csrf,Origin:'https://game.test'},body:body===undefined?undefined:JSON.stringify(body)}),env);if(path==='/api/session'){cookie=response.headers.get('set-cookie')!.split(';')[0];const d=await response.clone().json() as {csrfToken:string};csrf=d.csrfToken;}return{status:response.status,data:await response.json() as any};}};}
const input={name:'Aria',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon'};

class CommitDB extends DB{
 reads=0;
 afterRead?:()=>Promise<void>;
 override prepare(query:string){
  const statement=super.prepare(query),first=statement.first;
  statement.first=async <T>()=>{this.reads++;const row=await first<T>();await this.afterRead?.();return row;};
  return statement;
 }
}
test('a hosted retry landing just after the first read replays the winner instead of going stale',async t=>{
 const db=new CommitDB(),{request}=await client(db);t.after(()=>db.sql.close());
 await request('/api/session');
 const save=(await request('/api/saves',input)).data,path=`/api/saves/${save.id}/actions`;
 const command={commandId:crypto.randomUUID(),expectedRevision:0,actionId:'tracks:hero'};
 let winner;
 db.afterRead=async()=>{delete db.afterRead;winner=await request(path,command);};
 const original=await request(path,command);
 assert.equal(original.status,200);assert.deepEqual(original,winner);
 assert.equal(db.sql.prepare('SELECT revision FROM saves WHERE id=?').get(save.id)!.revision,1);
});
test('hosted actions read one snapshot and scope both command and save to the session',async t=>{
 const db=new CommitDB(),a=await client(db),b=await client(db);t.after(()=>db.sql.close());
 await a.request('/api/session');await b.request('/api/session');
 const save=(await a.request('/api/saves',input)).data,other=(await a.request('/api/saves',input)).data;
 const path=`/api/saves/${save.id}/actions`,command={commandId:crypto.randomUUID(),expectedRevision:0,actionId:'enter'};
 const winner=await a.request(path,command);
 assert.equal(winner.status,200);assert.equal(db.reads,1);
 assert.equal((await b.request(path,command)).status,404);
 assert.equal((await a.request(`/api/saves/${other.id}/actions`,command)).data.error,'COMMAND_REUSED');
 db.sql.prepare("UPDATE saves SET body='invalid' WHERE id=?").run(save.id);
 assert.deepEqual(await a.request(path,command),winner);
 assert.equal((await a.request(path,{...command,commandId:crypto.randomUUID()})).status,503);
});
test('hosted action and checkpoint winners return the stored public result without another read',async t=>{
 const db=new CommitDB(),store=new Store(db,'owner');t.after(()=>db.sql.close());
 let before=createSave(input as never);await store.create(before);
 for(const id of ['tracks:hero','enter']){
  const after=applyAction(before,id,n=>n),result=await store.commit(before,after,id,id);
  const row=db.sql.prepare('SELECT result FROM commands WHERE id=?').get(id)!;
  assert.deepEqual(result,JSON.parse(row.result as string));assert.ok(!('flags' in result)&&!('checkpointIds' in result));
  assert.equal(db.reads,0,id);
  before=after;
 }
});
test('competing hosted rolls return only the committed roll, even on later replay',async t=>{
 const db=new DB(),a=new Store(db,'owner'),b=new Store(db,'owner');t.after(()=>db.sql.close());
 const before=createSave(input as never);await a.create(before);
 const high=applyAction(before,'tracks:hero',n=>n),low=applyAction(before,'tracks:hero',()=>1);
 assert.notDeepEqual(high.logs,low.logs);
 const batch=db.batch.bind(db);
 let queue:Promise<unknown>=Promise.resolve();
 db.batch=statements=>{const next=queue.then(()=>batch(statements));queue=next;return next;};
 const [winner,replay]=await Promise.all([a.commit(before,high,'cmd','hash'),b.commit(before,low,'cmd','hash')]);
 assert.deepEqual(replay,winner);assert.deepEqual((await a.read(before.id)).logs,high.logs);
 await assert.rejects(b.commit(before,low,'cmd','other'),{code:'COMMAND_REUSED'});
 await assert.rejects(b.commit(before,low,'other','hash'),{code:'STALE_REVISION'});
 await assert.rejects(new Store(db,'other').commit(before,low,'cmd','hash'),{code:'STALE_REVISION'});
 await a.commit(high,applyAction(high,'enter',n=>n),'next','next');
 assert.deepEqual(await b.duplicate('cmd','hash'),winner);
});
test('uncertain hosted batch results always reread the authoritative checkpoint winner',async t=>{
 const db=new DB(),store=new Store(db,'owner');t.after(()=>db.sql.close());
 const before=createSave(input as never);await store.create(before);
 const commit=()=>store.commit(before,applyAction(before,'enter',n=>n),'cmd','hash');
 const winner=await commit(),batch=db.batch.bind(db),ok={success:true,meta:{changes:1}};
 const partial=[ok,ok,ok];delete partial[1];
 for(const rows of [[ok,ok],partial,[ok,ok,ok,ok],[{success:true},ok,ok],[{meta:{changes:1}},ok,ok],[ok,{...ok,error:'aborted'},ok],[ok,{...ok,success:false},ok],[ok,ok,{success:true,meta:{changes:'1'}}]]){
  db.batch=async statements=>{await batch(statements);return rows as typeof ok[];};
  assert.deepEqual(await commit(),winner);
 }
 assert.equal(db.sql.prepare('SELECT count(*) n FROM checkpoints').get()!.n,2);
});
test('a checkpoint abort rolls back the hosted action and command',async t=>{
 const db=new DB(),store=new Store(db,'owner');t.after(()=>db.sql.close());
 const before=createSave(input as never);await store.create(before);
 db.sql.exec("CREATE TRIGGER abort_checkpoint BEFORE INSERT ON checkpoints BEGIN SELECT RAISE(ABORT,'checkpoint failed'); END");
 await assert.rejects(store.commit(before,applyAction(before,'enter',n=>n),'cmd','hash'),/checkpoint failed/);
 assert.equal(await store.duplicate('cmd','hash'),null);assert.equal((await store.read(before.id)).revision,0);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM checkpoints').get()!.n,1);
});

async function localClient(t:TestContext){
 const app=await buildApp({database:':memory:',ai:false,dice:n=>n});
 t.after(()=>app.close());
 const csrf=(await app.inject({url:'/api/session'})).json().csrfToken;
 return {async request(url:string,body?:object){
  const response=await app.inject({url,method:body===undefined?'GET':'POST',headers:{'x-csrf-token':csrf},payload:body});
  return {status:response.statusCode,data:response.json()};
 }};
}

test('hosted creation and replay share the last slot without hiding another adventure',async t=>{
 // D1 serializes write batches. Let both requests race up to that boundary.
 class Serial extends DB {
  queue:Promise<unknown>=Promise.resolve();
  override batch(statements:Statement[]){
   const next=this.queue.then(()=>super.batch(statements));
   this.queue=next.catch(()=>undefined);
   return next;
  }
 }
 const db=new Serial();t.after(()=>db.sql.close());
 const {request}=await client(db);
 await request('/api/session');
 const original=(await request('/api/saves',input)).data as PublicSave;
 const branch='/api/saves/'+original.id+'/checkpoints/'+original.checkpoints[0]!.id+'/restore';
 for(let i=1;i<29;i++)assert.equal((await request('/api/saves',input)).status,200);
 const race=await Promise.all([request(branch,{}),request('/api/saves',input)]);
 assert.deepEqual(race.map(r=>r.status).sort(),[200,429]);
 assert.equal((await request(branch,{})).status,429);
 assert.equal((await request('/api/saves',input)).status,429);
 const library=(await request('/api/saves')).data.saves as {id:string}[];
 assert.equal(library.length,30);assert(library.some(s=>s.id===original.id));
 assert.equal(db.sql.prepare('SELECT count(*) AS n FROM checkpoints').get()!.n,30);
 assert.deepEqual((await request('/api/saves/'+original.id)).data,original);
 const other=await client(db);await other.request('/api/session');
 assert.equal((await other.request('/api/saves',input)).status,200);
 assert.equal((await other.request(branch,{})).status,404);
});
for(const hosted of [false,true])test(`${hosted?'Hosted':'Local'} checkpoint restores keep the journal without replaying its rolls`,async t=>{
 const db=hosted?new DB():undefined;
 if(db)t.after(()=>db.sql.close());
 const {request}=db?await client(db):await localClient(t);
 if(db)await request('/api/session');
 async function save(url:string,body?:object):Promise<PublicSave>{
  const r=await request(url,body);assert.equal(r.status,200,url);return r.data;
 }
 const act=(s:PublicSave,actionId:string)=>save('/api/saves/'+s.id+'/actions',{commandId:crypto.randomUUID(),expectedRevision:s.revision,actionId});
 const restore=(s:PublicSave,id=s.checkpoints.at(-1)!.id)=>'/api/saves/'+s.id+'/checkpoints/'+id+'/restore';
 let source=await save('/api/saves',input);
 for(const id of ['tracks:hero','enter','quick'])source=await act(source,id);
 assert.ok(source.presentation?.some(f=>f.log.rolls.length));
 const current=await act(source,'offer');
 assert.equal((await request(restore(source),{campaignId:crypto.randomUUID()})).status,400);
 assert.equal((await request('/api/saves')).data.saves.length,1);
 const since=Date.now(),branch=await save(restore(source),{});
 assert.notEqual(branch.id,source.id);assert.equal(branch.revision,0);
 assert.deepEqual(branch.presentation,[]);
 assert.ok(Date.parse(branch.createdAt)>=since);assert.equal(branch.createdAt,branch.updatedAt);
 assert.equal(branch.name,'Restored · Aria');assert.deepEqual(branch.party,source.party);
 assert.equal(branch.checkpoints.length,1);assert.equal(branch.checkpoints[0].label,source.scene.title);
 assert.ok(!source.checkpoints.some(c=>c.id===branch.checkpoints[0].id));
 assert.deepEqual(branch.logs.slice(0,-1),source.logs.map(l=>({...l,revision:0})));
 assert.match(branch.logs.at(-1)!.text,/return to an earlier moment/);
 assert.ok(!('campaignId' in branch));assert.deepEqual(await save('/api/saves/'+branch.id),branch);
 assert.equal((await request(restore(branch,source.checkpoints.at(-1)!.id),{})).status,404);
 const next=await act(branch,'offer');assert.equal(next.revision,1);
 const entries=narrationEntries(next);assert.ok(entries.length);
 assert.ok(entries.every(l=>!source.logs.some(old=>old.id===l.id)&&!l.rolls.length));
 const nested=await save(restore(next),{});assert.equal(nested.name,branch.name);
 assert.deepEqual(await save('/api/saves/'+source.id),current);
 if(db){
  const other=await client(db);await other.request('/api/session');
  assert.equal((await other.request(restore(next),{})).status,404);
  assert.equal((await other.request('/api/saves/'+nested.id)).status,404);
  const stored=db.sql.prepare('SELECT body FROM saves WHERE id=?').get(nested.id)!;
  assert.equal(JSON.parse(stored.body as string).campaignId,source.id);
  assert.equal(db.sql.prepare('SELECT COUNT(*) AS n FROM budgets').get()!.n,0);
 }
});
test('hosted save ownership, duplicate requests, stale updates and checkpoint branches are isolated',async()=>{const db=new DB(),a=await client(db),b=await client(db);await a.request('/api/session');await b.request('/api/session');const created=await a.request('/api/saves',input);assert.equal(created.status,200);const save=created.data;assert.equal((await b.request('/api/saves/'+save.id)).status,404);assert.equal((await b.request('/api/saves')).data.saves.length,0);const cmd={commandId:crypto.randomUUID(),expectedRevision:0,actionId:'enter'};const first=await a.request(`/api/saves/${save.id}/actions`,cmd),duplicate=await a.request(`/api/saves/${save.id}/actions`,cmd);assert.equal(first.status,200);assert.deepEqual(first.data,duplicate.data);assert.equal((await a.request(`/api/saves/${save.id}/actions`,{...cmd,commandId:crypto.randomUUID()})).status,409);const checkpoint=first.data.checkpoints.at(-1);const restored=await a.request(`/api/saves/${save.id}/checkpoints/${checkpoint.id}/restore`,{});assert.equal(restored.status,200);assert.notEqual(restored.data.id,save.id);assert.equal((await b.request(`/api/saves/${save.id}/checkpoints/${checkpoint.id}/restore`,{})).status,404);db.sql.close();});
test('sponsored budget reservations reject over-cap requests without partially charging other buckets',async()=>{const db=new DB(),store=new Store(db,'visitor');await reserve(store,.12);await reserve(store,.12);await assert.rejects(reserve(store,.12));const rows=db.sql.prepare('SELECT * FROM budgets').all();assert.equal(rows.length,3);for(const row of rows)assert.equal(row.reserved,.24);const other=new Store(db,'other');await reserve(other,.12);assert.equal(db.sql.prepare("SELECT reserved FROM budgets WHERE id='lifetime'").get()!.reserved,.36);db.sql.close();});
test('hosted local-provider dialogue is stored only under its owner and never changes rules state',async()=>{const db=new DB(),a=await client(db),b=await client(db);await a.request('/api/session');await b.request('/api/session');const save=(await a.request('/api/saves',input)).data;const d=await a.request(`/api/saves/${save.id}/dialogue/local`,{speaker:'mira',text:'Hello',reply:'Keep your lantern close.'});assert.equal(d.status,200);assert.equal((await a.request(`/api/saves/${save.id}/dialogues`)).data.history.length,1);assert.equal((await b.request(`/api/saves/${save.id}/dialogues`)).status,404);assert.equal((await a.request('/api/saves/'+save.id)).data.revision,0);db.sql.close();});
test('hosted API rejects cross-origin requests and oversized streaming JSON',async()=>{const db=new DB(),env={DB:db,ASSETS:{async fetch(){return new Response('game');}}};const cross=await worker.fetch(new Request('https://game.test/api/session',{headers:{origin:'https://other.test'}}),env);assert.equal(cross.status,403);const session=await worker.fetch(new Request('https://game.test/api/session'),env),cookie=session.headers.get('set-cookie')!.split(';')[0],{csrfToken}=await session.json() as {csrfToken:string};const large=await worker.fetch(new Request('https://game.test/api/saves',{method:'POST',headers:{cookie,'content-type':'application/json','x-csrf-token':csrfToken},body:JSON.stringify({text:'a'.repeat(1450001)})}),env);assert.equal(large.status,413);assert.equal(db.sql.prepare('SELECT count(*) AS n FROM saves').get()!.n,0);db.sql.close();});
test('a duplicate concurrent resolution cannot create a checkpoint with an uncommitted outcome',async()=>{const db=new DB(),store=new Store(db,'owner');const {createSave,applyAction}=await import('../server/game.js');const s=createSave(input as never);await store.create(s);const a=applyAction(s,'enter',n=>n),b=applyAction(s,'enter',()=>1);await store.commit(s,a,'same-command','same-hash');await store.commit(s,b,'same-command','same-hash');assert.equal(db.sql.prepare('SELECT count(*) AS n FROM checkpoints').get()!.n,2);assert.deepEqual((await store.read(s.id)).logs,a.logs);db.sql.close();});

test('hosted free mode cannot reserve owner budget even when a key is configured',async()=>{const db=new DB(),a=await client(db,'test-key-never-sent');await a.request('/api/session');const save=(await a.request('/api/saves',input)).data;const result=await a.request(`/api/saves/${save.id}/dialogue`,{speaker:'mira',text:'Hello'});assert.equal(result.status,503);assert.equal(db.sql.prepare('SELECT count(*) AS n FROM budgets').get()!.n,0);db.sql.close();});

test('personal dialogue history stays scoped to the addressed companion',async()=>{const db=new DB(),a=await client(db);try{await a.request('/api/session');const save=(await a.request('/api/saves',input)).data;for(const speaker of ['mira','oren'])await a.request(`/api/saves/${save.id}/dialogue/local`,{speaker,text:'Hello',reply:`I am ${speaker}.`});const result=await a.request(`/api/saves/${save.id}/dialogue?speaker=mira`);assert.equal(result.status,200);assert.equal(result.data.history.length,1);assert.equal(result.data.history[0].speaker,'mira');assert.equal((await a.request(`/api/saves/${save.id}/dialogues`)).data.history.length,2);}finally{db.sql.close();}});


test('durable planning claim shares results and prevents cross-Worker duplicate provider calls',async()=>{
 const db=new DB(),a=new Store(db,'owner'),b=new Store(db,'owner');let calls=0,release!:()=>void;
 const gate=new Promise<void>(r=>{release=r;});
 const produce=async()=>{calls++;await gate;return {oren:'tactical:dodge'};};
 try{
  const first=planningOnce(a,'decision','digest',produce);
  await assert.rejects(planningOnce(b,'decision','digest',produce),/still being prepared/);
  release();assert.deepEqual(await first,{oren:'tactical:dodge'});
  assert.deepEqual(await planningOnce(b,'decision','digest',produce),{oren:'tactical:dodge'});assert.equal(calls,1);
  await assert.rejects(planningOnce(b,'decision','changed',produce),/another request/);
 }finally{release();db.sql.close();}
});
test('failed and abandoned planning claims never buy a second provider attempt',async()=>{
 const db=new DB(),store=new Store(db,'owner');let calls=0;
 try{
  const fail=async()=>{calls++;throw Error('Provider timeout');};
  await assert.rejects(planningOnce(store,'failure','digest',fail),/Provider timeout/);
  assert.deepEqual(await planningOnce(store,'failure','digest',fail),{});assert.equal(calls,1);
  db.sql.prepare('INSERT INTO planning_requests(owner,id,hash,started_at) VALUES(?,?,?,?)').run('owner','abandoned','digest',Date.now()-91000);
  assert.deepEqual(await planningOnce(store,'abandoned','digest',fail),{});assert.equal(calls,1);
 }finally{db.sql.close();}
});
test('hosted Worker does not expose the local scene preview',async()=>{
 const db=new DB(),a=await client(db);
 try{await a.request('/api/session');for(const body of [{},undefined]){const r=await a.request('/api/dev/preview/archive-1?rules=curated',body);assert.equal(r.status,404);assert.equal(r.data.error,'NOT_FOUND');}assert.equal(db.sql.prepare('SELECT count(*) AS n FROM saves').get()!.n,0);}finally{db.sql.close();}
});

test('dialogue routes read the requesting owner once before reading or writing history',async()=>{
 const db=new DB(),a=await client(db),b=await client(db);let reads=0;const prepare=db.prepare.bind(db);
 db.prepare=(sql:string)=>{if(sql==='SELECT body FROM saves WHERE id=? AND owner=?')reads++;return prepare(sql);};
 try{await a.request('/api/session');await b.request('/api/session');const save=(await a.request('/api/saves',input)).data;
 for(const [path,body] of [[`/api/saves/${save.id}/dialogue/local`,{speaker:'mira',text:'Hello',reply:'Stay close.'}],[`/api/saves/${save.id}/dialogues`,undefined],[`/api/saves/${save.id}/dialogue?speaker=mira`,undefined]] as const){reads=0;assert.equal((await a.request(path,body)).status,200);assert.equal(reads,1);reads=0;const denied=await b.request(path,body);assert.equal(denied.status,404);assert.equal(denied.data.error,'NOT_FOUND');assert.equal(reads,1);}
 reads=0;assert.equal((await b.request(`/api/saves/${save.id}/dialogue`,{speaker:'mira',text:'Hello'})).status,404);assert.equal(reads,1);assert.equal(db.sql.prepare('SELECT count(*) AS n FROM dialogues').get()!.n,1);
 }finally{db.sql.close();}
});
test('hosted journal pages belong to their save and owner only (NAU-517)',async t=>{
 const db=new DB();t.after(()=>db.sql.close());
 const a=await client(db),b=await client(db);await a.request('/api/session');await b.request('/api/session');
 const mine=(await a.request('/api/saves',input)).data as PublicSave,theirs=(await b.request('/api/saves',{...input,name:'Bryn'})).data as PublicSave;
 const long=runProfile('diplomatic','echo-v1').save;long.id=mine.id;
 db.sql.prepare('UPDATE saves SET body=?,revision=? WHERE id=?').run(JSON.stringify(long),long.revision,mine.id);
 const journal=await a.request('/api/saves/'+mine.id+'/journal');
 assert.equal(journal.status,200);assert.equal(journal.data.missing,false);
 assert.equal(journal.data.pages[0].speaker,'mira');assert.match(journal.data.pages[0].text,/His name is Tavin/);
 assert.ok(!('journal' in (await a.request('/api/saves/'+mine.id)).data),'the save itself still travels without its earlier pages');
 assert.equal((await b.request('/api/saves/'+mine.id+'/journal')).status,404,'another owner cannot read these pages');
 const other=await b.request('/api/saves/'+theirs.id+'/journal');
 assert.equal(other.status,200);assert.deepEqual(other.data,{pages:[],missing:false,revision:theirs.revision},'a short adventure has no earlier pages of anyone else');
});
