import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Storage} from '../server/storage.js';
import {applyAction,createSave,journalPages,legalActions,log,publicSave,type Save} from '../server/game.js';
import {backlogLines} from '../client/story-pages.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {MIRA,OREN,same,tempDb,type Page,type Written} from './support/journal.js';
import type {GameLog,PublicSave} from '../shared/types.js';
test('a restored checkpoint rereads only the story up to that moment, and a save from before pages were kept says so',async t=>{
 const {database,reopen}=tempDb(t);
 let stop:Save|undefined;
 const {save}=runProfile('diplomatic','echo-v1','guardian',s=>{if(!stop&&s.sceneId==='choir-1')stop=structuredClone(s);});
 const store=new Storage(database);const mark=structuredClone(stop!);store.checkpoint(mark,'The Hollow Choir');save.checkpointIds=[...mark.checkpointIds];store.put(save);
 const legacy=structuredClone(save);legacy.id=crypto.randomUUID();delete (legacy as Partial<Save>&{journal?:unknown}).journal;store.put(legacy);
 store.db.close();
 const {get,post,story}=await reopen();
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
 const {database,reopen}=tempDb(t),s=createSave({name:'Wren',classId:'scout',backgroundId:'delver',appearanceId:'moss'});
 for(let i=0;i<2000;i++)log(s,`Page ${i}.`,'dm',[],'authored');
 const store=new Storage(database);store.put(s);store.db.close();
 const {get,story}=await reopen();
 const journal=await get('/api/saves/'+s.id+'/journal');
 assert.equal(journal.data.pages.length,1500);assert.equal(journal.data.missing,true);
 const {pages}=await story(s.id);
 assert.equal(pages[0]!.text,'Page 250.');assert.equal(pages.at(-1)!.text,'Page 1999.');
 assert.ok(pages.every((p,i)=>p.text===`Page ${i+250}.`),'what is kept stays in order with no gap inside it');
});

for(const style of ['peaceful','combat-heavy'] as const)test(`a ${style} Echo descent played through the API keeps its whole journal across a restart`,async t=>{
 const {reopen}=tempDb(t);let opened=await reopen();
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
  if(rooms===20){opened=await reopen();}
  if(has('exp_next'))await act('exp_next');
 }
 assert.ok(written.length>250);
 opened=await reopen();
 const {pages,missing}=await opened.story(s!.id);
 assert.equal(missing,false);
 assert.deepEqual(pages.slice(0,2).map(p=>[p.speaker,p.text]),[['mira',MIRA],['oren',OREN]]);
 let at=0;for(const line of written.filter(l=>!l.inFight)){const found=pages.findIndex((p,i)=>i>=at&&same(p,line));assert.ok(found>=0,`lost or reordered "${line.text}"`);at=found+1;}
 const battles=pages.flatMap(p=>'battle' in p&&p.battle?[p.battle]:[]);
 assert.equal(pages.length-battles.length+battles.reduce((n,b)=>n+b.exchanges,0),written.length);
 if(style==='combat-heavy')assert.ok(battles.length>0);else assert.equal(battles.length,0);
});

/** How often each passage was written. A line repeating the prose of the check just before it is that check's event, not a second passage (NAU-478). */
function passages(written:GameLog[]){const n=new Map<string,number>();written.forEach((l,i)=>{const prev=written[i-1];if(prev?.check&&prev.prose===l.text)return;const t=l.prose??l.text;n.set(t,(n.get(t)??0)+1);});return n;}
const shownMoreThanWritten=(shown:string[],written:GameLog[])=>{const n=passages(written),seen=new Map<string,number>();for(const p of shown.filter(Boolean))seen.set(p,(seen.get(p)??0)+1);return [...seen].filter(([p,c])=>{const w=[...n].filter(([t])=>t===p||t.endsWith(p)).reduce((a,[,k])=>a+k,0);return w>0&&c>w;}).map(([p])=>p);};

test('the journal shows each passage once where its earlier pages meet the live window, at every turn of a long run',()=>{
 const written:GameLog[]=[],seen=new Set<string>();let id='',checked=0;
 runProfile('diplomatic','echo-v1','guardian',s=>{
  if(s.id!==id){id=s.id;written.length=0;seen.clear();}
  for(const l of s.logs)if(!seen.has(l.id)){seen.add(l.id);written.push(structuredClone(l));}
  if(!s.journal?.pages.length)return;
  const shown=backlogLines(publicSave(s),journalPages(s));
  assert.deepEqual(shownMoreThanWritten(shown.map(l=>l.text),written),[],`revision ${s.revision} in ${s.sceneId}`);
  const xp=shown.flatMap(l=>l.tag??[]).reduce((n,t)=>n+(/^\+(\d+) XP$/.exec(t.text)?Number(/^\+(\d+)/.exec(t.text)![1]):0),0);
  assert.equal(xp,written.reduce((n,l)=>n+(l.xp??Number(/^The party gains (\d+) XP\.$/.exec(l.text)?.[1]??0)),0),`revision ${s.revision}: XP shown once per award`);checked++;
 });
 assert.ok(checked>50);
});

test('a journal left open in an older window never doubles the lines another window moved into its earlier pages',()=>{
 const written:GameLog[]=[],seen=new Set<string>();let stale:Save|undefined,later:Save|undefined;
 runProfile('diplomatic','echo-v1','guardian',s=>{for(const l of s.logs)if(!seen.has(l.id)){seen.add(l.id);written.push(structuredClone(l));}if(s.logs.length>=250&&!stale)stale=structuredClone(s);else if(stale&&!later&&s.revision>=stale.revision+5)later=structuredClone(s);});
 const shown=backlogLines(publicSave(stale!),journalPages(later!));
 assert.ok(journalPages(later!).pages.length>0);
 assert.deepEqual(shownMoreThanWritten(shown.map(l=>l.text),written),[]);
 assert.deepEqual(shown.map(l=>l.text),backlogLines(publicSave(stale!),null).map(l=>l.text),"only this window's own lines are shown");
});

test('one fight with companions told to guard stays one battle record once it leaves the window',async t=>{
 let s=createSave({name:'Ash',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});
 const act=(id:string)=>{s=applyAction(s,id,n=>n);};
 for(const id of ['enter','ledge','fight'])act(id);
 s.plans={mira:'guard',oren:'guard'};act('end_turn');
 for(let i=0;i<60&&s.mode==='combat';i++){const o=legalActions(s);act((o.find(a=>a.kind==='attack')??o.find(a=>a.id==='end_turn')??o.find(a=>a.id==='continue'))!.id);}
 assert.notEqual(s.mode,'combat');
 assert.ok(s.logs.some(l=>/chooses to guard/.test(l.text)),'the companions took their guard orders');
 for(let i=0;i<260;i++)log(s,`Page ${i}.`,'dm',[],'authored');
 const {database,reopen}=tempDb(t),store=new Storage(database);store.put(s);store.db.close();
 const {get}=await reopen();
 const pages=(await get('/api/saves/'+s.id+'/journal')).data.pages as Page[];
 assert.deepEqual(pages.filter(p=>p.battle).map(p=>p.battle!.title),['Goblin Cookfire']);
});
