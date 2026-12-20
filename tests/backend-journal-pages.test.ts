import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildApp} from '../server/app.js';
import {Storage} from '../server/storage.js';
import {createSave,log,type Save} from '../server/game.js';
import {runProfile,type Profile,type Rules} from '../scripts/playstyle-profiles.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import type {GameLog,PublicSave} from '../shared/types.js';

// NAU-517: "The story so far" must still hold the opening, every decision, setback and roll after a long run, across a reload.
const MIRA='“My brother travelled with these caravans,” Mira says. “His name is Tavin. I would like to find more than his footprints.”';
const OREN='“We bring back everyone we can,” Oren answers. “That is the promise I can keep.”';
type Written=GameLog&{inFight:boolean};
type Page={battle?:{title:string;exchanges:number};speaker?:string;text?:string;source?:string;check?:unknown};
/** Plays a full audit run and records every line it ever wrote, in order, marking lines written by an action that began or ended in combat. A seed the audit abandons starts a new save, and its lines are dropped. */
function play(profile:Profile,rules:Rules,until?:(s:Save)=>boolean){
 let written:Written[]=[],seen=new Set<string>(),mode='explore',stop:Save|undefined,id='';
 const run=runProfile(profile,rules,'guardian',s=>{if(s.id!==id){id=s.id;written=[];seen=new Set();mode='explore';stop=undefined;}for(const l of s.logs)if(!seen.has(l.id)){seen.add(l.id);written.push({...structuredClone(l),inFight:mode==='combat'||s.mode==='combat'});}mode=s.mode;if(!stop&&until?.(s))stop=structuredClone(s);});
 return {save:run.save,written,stop};
}
const same=(page:Page|GameLog,line:GameLog)=>page.speaker===line.speaker&&page.text===line.text&&page.source===line.source&&JSON.stringify(page.check??null)===JSON.stringify(line.check??null);
async function reopen(database:string){
 const app=await buildApp({database,ai:false,dice:n=>n});
 const csrf=(await app.inject({url:'/api/session'})).json().csrfToken as string;
 const get=async(url:string)=>{const r=await app.inject({url});return {status:r.statusCode,data:r.json()};};
 const post=async(url:string,payload:object)=>{const r=await app.inject({url,method:'POST',headers:{'x-csrf-token':csrf},payload});return {status:r.statusCode,data:r.json()};};
 /** The journal as the player rereads it: the earlier pages, then the lines still on the save, oldest first. */
 const story=async(id:string)=>{const save=await get('/api/saves/'+id),journal=await get('/api/saves/'+id+'/journal');assert.equal(save.status,200);assert.equal(journal.status,200,JSON.stringify(journal.data));return {save:save.data as PublicSave,missing:journal.data.missing as boolean,pages:[...journal.data.pages as Page[],...(save.data as PublicSave).logs]};};
 return {app,get,post,story};
}
function tempDb(t:{after(fn:()=>void):void}){const dir=mkdtempSync(join(tmpdir(),'journal-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,'echoes.sqlite');}

for(const rules of ['echo-v1',CURATED_RULES_VERSION] as const)test(`${rules}: after a long peaceful and a combat-heavy run, the reopened journal still holds the whole story in order`,async t=>{
 const database=tempDb(t),runs=(['diplomatic','aggressive'] as const).map(p=>({profile:p,...play(p,rules)}));
 const store=new Storage(database);for(const r of runs)store.put(r.save);store.db.close();
 const {app,story}=await reopen(database);t.after(()=>app.close());
 for(const {profile,save,written} of runs){
  assert.ok(written.length>250,`${profile} writes more than the live window holds`);
  const {save:view,missing,pages}=await story(save.id);
  assert.ok(!('journal' in view),'the per-turn save does not carry the earlier pages');
  assert.equal(missing,false,'a save that kept its pages never says some are missing');
  // The opening exchange is the first thing the journal holds, in each speaker's own voice.
  assert.deepEqual(pages.slice(0,2).map(p=>[p.speaker,p.source,p.text]),[['mira','authored',MIRA],['oren','authored',OREN]]);
  // Every line outside a fight comes back verbatim and in the order it was written: narration, dialogue, checks, decisions, setbacks, XP.
  let at=0;for(const line of written.filter(l=>!l.inFight)){const found=pages.findIndex((p,i)=>i>=at&&same(p,line));assert.ok(found>=0,`${profile}: lost or reordered "${line.text}"`);at=found+1;}
  const checks=pages.filter(p=>!('battle' in p)&&(p as GameLog).check?.kind==='check');
  assert.ok(checks.some(p=>!(p as GameLog).check!.success)===written.some(l=>l.check?.kind==='check'&&!l.check.success),'failed checks keep their verdict');
  // A fight that left the live window is told as one battle record: its room and how many exchanges, never invented prose. Nothing vanishes silently.
  const battles=pages.flatMap(p=>'battle' in p&&p.battle?[p.battle]:[]);
  assert.equal(pages.length-battles.length+battles.reduce((n,b)=>n+b.exchanges,0),written.length,`${profile}: every written line is either kept or counted`);
  if(profile==='diplomatic')assert.equal(battles.length,0);
  else{assert.ok(battles.length>0);for(const b of battles){assert.ok(b.exchanges>0);assert.ok(b.title.length>0);}}
  // Two adventures in one library never share pages.
  const other=runs.find(r=>r.profile!==profile)!;
  assert.ok(!pages.some(p=>p.text?.includes(other.save.party[0]!.name)),`${profile} journal holds only its own hero`);
 }
});

test('a restored checkpoint rereads only the story up to that moment, and a save from before pages were kept says so',async t=>{
 const database=tempDb(t),{save,stop}=play('diplomatic','echo-v1',s=>s.sceneId==='choir-1');
 const store=new Storage(database);const mark=structuredClone(stop!);store.checkpoint(mark,'The Hollow Choir');save.checkpointIds=[...mark.checkpointIds];store.put(save);
 const legacy=structuredClone(save);legacy.id=crypto.randomUUID();delete (legacy as Partial<Save>&{journal?:unknown}).journal;store.put(legacy);
 store.db.close();
 const {app,get,post,story}=await reopen(database);t.after(()=>app.close());
 const full=await story(save.id);
 const branch=await post('/api/saves/'+save.id+'/checkpoints/'+(await get('/api/saves/'+save.id)).data.checkpoints[0].id+'/restore',{});
 assert.equal(branch.status,200);
 const restored=await story(branch.data.id);
 assert.ok(restored.pages.length>restored.save.logs.length,'the branch reopens with its own earlier pages');assert.equal(restored.pages[0]!.text,MIRA);
 const kept=restored.pages.filter(p=>!/return to an earlier moment/.test(p.text??'')),earlier=full.pages.slice(0,kept.length);
 assert.deepEqual(kept.map(p=>[p.speaker,p.text]),earlier.map(p=>[p.speaker,p.text]),'the branch keeps the story up to its checkpoint');
 const later=full.pages.slice(kept.length).filter(p=>p.text&&!earlier.some(e=>e.text===p.text));
 assert.ok(later.length>0);assert.ok(!later.some(p=>restored.pages.some(r=>r.text===p.text)),'no line written after the checkpoint reaches the branch');
 assert.deepEqual((await story(save.id)).pages,full.pages,'restoring does not change the original journal');
 const old=await story(legacy.id);
 assert.equal(old.missing,true,'a save whose window already overflowed admits its earlier pages are gone');
 assert.deepEqual(old.pages.map(p=>p.text),legacy.logs.map(l=>l.text),'nothing is reconstructed for a legacy save');
 const fresh=await post('/api/saves',{name:'Wren',classId:'scout',backgroundId:'delver',appearanceId:'moss'});
 const short=await story(fresh.data.id);assert.equal(short.missing,false);assert.deepEqual(short.pages.map(p=>p.text),[MIRA,OREN]);
 assert.equal((await get('/api/saves/'+crypto.randomUUID()+'/journal')).status,404);
});

test('a very long journal keeps its newest earlier pages within the limit and says the oldest are gone',async t=>{
 const database=tempDb(t),s=createSave({name:'Wren',classId:'scout',backgroundId:'delver',appearanceId:'moss'});
 for(let i=0;i<2000;i++)log(s,`Page ${i}.`,'dm',[],'authored');
 const store=new Storage(database);store.put(s);store.db.close();
 const {app,get,story}=await reopen(database);t.after(()=>app.close());
 const journal=await get('/api/saves/'+s.id+'/journal');
 assert.equal(journal.data.pages.length,1500);assert.equal(journal.data.missing,true);
 const {pages}=await story(s.id);
 assert.equal(pages[0]!.text,'Page 250.');assert.equal(pages.at(-1)!.text,'Page 1999.');
 assert.ok(pages.every((p,i)=>p.text===`Page ${i+250}.`),'what is kept stays in order with no gap inside it');
});

for(const style of ['peaceful','combat-heavy'] as const)test(`a ${style} Echo descent played through the API keeps its whole journal across a restart`,async t=>{
 const database=tempDb(t);let opened=await reopen(database);
 const written:Written[]=[],seen=new Set<string>();let s!:PublicSave,mode='explore';
 const note=(next:PublicSave)=>{for(const l of next.logs)if(!seen.has(l.id)){seen.add(l.id);written.push({...l,inFight:mode==='combat'||next.mode==='combat'});}mode=next.mode;s=next;};
 const created=await opened.post('/api/saves',{name:'Ash',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});assert.equal(created.status,200);note(created.data);
 const has=(id:string)=>s.actions.some(a=>a.id===id);
 const act=async(id:string)=>{const r=await opened.post('/api/saves/'+s.id+'/actions',{commandId:crypto.randomUUID(),expectedRevision:s.revision,actionId:id});assert.equal(r.status,200,`${id} in ${s.scene.id}: ${JSON.stringify(r.data)}`);note(r.data);};
 const advance=async()=>{for(let i=0;i<12;i++){const a=s.actions.find(x=>x.id.startsWith('advance:'));if(!a)return;await act(a.id);}};
 const fight=async()=>{for(let step=0;step<400&&s.mode==='combat';step++){const o=s.actions;const pick=o.filter(a=>a.kind==='heal'&&a.targetId).find(a=>{const m=s.party.find(p=>p.id===a.targetId);return !!m&&m.hp<m.maxHp/3;})??o.filter(a=>a.kind==='attack').sort((a,b)=>(s.enemies.find(e=>e.id===a.targetId)?.hp??0)-(s.enemies.find(e=>e.id===b.targetId)?.hp??0))[0]??o.find(a=>a.id==='move:center')??o.find(a=>a.id==='end_turn')??o.find(a=>a.id==='continue');assert.ok(pick,`no way forward in ${s.scene.id}`);await act(pick.id);}assert.notEqual(s.mode,'combat');};
 if(style==='peaceful')for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])await act(id);
 else{for(const id of ['enter','ledge','fight'])await act(id);await fight();for(const id of ['prison','force','ledger','bell','fight'])await act(id);await fight();for(const id of ['secure','continue_campaign'])await act(id);}
 let rooms=0;
 while(s.mode!=='complete'){
  assert.ok(rooms++<40,'the descent ends');
  await advance();
  for(const id of ['exp_evidence','exp_talk','exp_supplies'])if(has(id))await act(id);
  if(style==='combat-heavy'){if(has('exp_fight')){await act('exp_fight');await fight();}await act(has('exp_choice:1')?'exp_choice:1':'exp_choice:0');}
  else{if(has('exp_choice:0'))await act('exp_choice:0');if(has('exp_choice:1'))await act('exp_choice:1');}
  if(has('exp_rest'))await act('exp_rest');await advance();
  if(rooms===20){await opened.app.close();opened=await reopen(database);}
  if(has('exp_next'))await act('exp_next');
 }
 assert.ok(written.length>250);
 await opened.app.close();opened=await reopen(database);t.after(()=>opened.app.close());
 const {pages,missing}=await opened.story(s!.id);
 assert.equal(missing,false);
 assert.deepEqual(pages.slice(0,2).map(p=>[p.speaker,p.text]),[['mira',MIRA],['oren',OREN]]);
 let at=0;for(const line of written.filter(l=>!l.inFight)){const found=pages.findIndex((p,i)=>i>=at&&same(p,line));assert.ok(found>=0,`lost or reordered "${line.text}"`);at=found+1;}
 const battles=pages.flatMap(p=>'battle' in p&&p.battle?[p.battle]:[]);
 assert.equal(pages.length-battles.length+battles.reduce((n,b)=>n+b.exchanges,0),written.length);
 if(style==='combat-heavy')assert.ok(battles.length>0);else assert.equal(battles.length,0);
});
