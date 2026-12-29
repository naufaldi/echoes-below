import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {ownDialogue,setOwnKey,ownStructured} from '../client/own-ai.js';
import {getAIMode,setAIMode} from '../client/ai-mode.js';
const save=()=>publicSave(createSave({name:'QA',classId:'adept',raceId:'human',backgroundId:'delver',appearanceId:'moon'}));
test('a personal enemy step posts the offered command directly, but uncertain turns still check for plans',async t=>{
 const {api}=await import(new URL('../client/api.ts?enemy',import.meta.url).href);
 let game=createSave({name:'QA',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'curated-srd-5.2.1-v1'});
 for(const action of ['enter','ledge','fight']){let i=0;game=applyAction(game,action,n=>action==='fight'&&++i<=3?1:n);}
 const s=publicSave(game),mode=getAIMode(),path='/api/saves/'+s.id,requests:string[]=[];
 const body={actionId:'tactical:auto',expectedRevision:s.revision,commandId:crypto.randomUUID()};
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 let rejected=false;
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  requests.push(init.method!);
  if(url===path)return rejected?Response.json({error:'NOT_FOUND'},{status:404}):Response.json(s);
  assert.equal(url,path+'/actions');assert.deepEqual(JSON.parse(String(init.body)),body);
  assert.equal(new Headers(init.headers).get('x-echoes-ai-mode'),'personal');
  return rejected?Response.json({error:'CSRF'},{status:403}):Response.json(s);
 });
 const send=(state:typeof s,retry=false)=>api(path+'/actions',body,{save:state,retry});
 await send(s);assert.deepEqual(requests.splice(0),['POST']);
 for(const state of [{...s,id:'other'},{...s,revision:s.revision+1},{...s,activeReaction:'hero'},{...s,tactical:{...s.tactical!,takeover:'mira'}},{...s,actions:[]},{...s,enemies:[]}]){
  await send(state);assert.deepEqual(requests.splice(0),['GET','POST']);
 }
 await send(s,true);assert.deepEqual(requests.splice(0),['GET','POST']);
 rejected=true;await assert.rejects(send(s),{code:'NOT_FOUND'});assert.deepEqual(requests,['POST','GET']);
});
test('personal Curated auto replays an unconscious turn without buying a later companion’s plan',async t=>{
 const {api}=await import(new URL('../client/api.ts?unconscious',import.meta.url).href);
 let game=createSave({name:'Aria',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'curated-srd-5.2.1-v1'});
 for(const action of ['enter','ledge','fight']){let i=0;game=applyAction(game,action,n=>action==='fight'&&++i<=3?1:n);}
 for(let i=0;i<5;i++)game=applyAction(game,'tactical:auto',n=>n);
 const s=publicSave(game),mode=getAIMode(),path='/api/saves/'+s.id,requests:string[]=[];
 assert.equal(s.turn?.actorId,'mira');assert.equal(s.tactical!.actors.mira.hp,0);
 const body={actionId:'tactical:auto',expectedRevision:s.revision,commandId:crypto.randomUUID()};
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 let current=s,posted='',lost=true;
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  if(url===path){requests.push('GET');return Response.json(current);}
  if(url===path+'/actions'){requests.push('POST');posted=String(init.body);if(lost)throw new Error('lost response');return Response.json(current);}
  requests.push('plan');
  const actionId=current.tacticalProposal!.actions[0].id;
  return Response.json({output:[{content:[{text:JSON.stringify({actionId})}]}]});
 });
 const send=(command:object,retry:boolean,save=s)=>api(path+'/actions',command,{save,retry});
 await assert.rejects(send(body,false),{code:'OFFLINE'});
 const first=requests.splice(0);
 assert.deepEqual(JSON.parse(posted),body);
 lost=false;
 current=publicSave(applyAction(applyAction(game,'tactical:auto',n=>n),'tactical:death',n=>n));
 assert.equal(current.tacticalProposal?.actorId,'oren');
 await send(body,true);assert.deepEqual(requests.splice(0),['GET','POST']);assert.deepEqual(JSON.parse(posted),body);
 assert.deepEqual(first,['POST']);
 await send({...body},true);assert.deepEqual(requests.splice(0),['GET','plan','POST']);assert.ok(JSON.parse(posted).companionPlans.oren);
 await send({...body,commandId:crypto.randomUUID(),expectedRevision:current.revision},false,current);
 assert.deepEqual(requests.splice(0),['GET','plan','POST']);
 current=s;
 for(const command of [{...body},{...body,commandId:crypto.randomUUID(),companionPlans:{}}]){
  await send(command,false);assert.deepEqual(requests.splice(0),['GET','POST']);
 }
 const tactical=s.tactical!,mira=tactical.actors.mira;
 const withMira=(actor:typeof mira)=>({...s,tactical:{...tactical,actors:{...tactical.actors,mira:actor}}});
 for(const save of [
  {...s,party:[...s.party,s.party[1]]},{...s,enemies:[...s.enemies,s.party[1]]},{...s,actions:[]},
  {...s,turn:{...s.turn!,actorId:'hero'},actions:s.actions.map(a=>({...a,actorId:'hero'}))},
  {...s,activeReaction:'hero'},{...s,tactical:{...tactical,takeover:'mira'}},withMira({...mira,hp:1}),withMira({...mira,dead:true})
 ]){
  await send({...body,commandId:crypto.randomUUID()},false,save);assert.deepEqual(requests.splice(0),['GET','POST']);
 }
});
test('personal regroup skips planning and replays the same bare command after another tab cancels',async t=>{
 const {api}=await import(new URL('../client/api.ts?regroup',import.meta.url).href);
 let game=createSave({name:'QA',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon'});
 for(const action of ['enter','ledge','fight','move:center','regroup'])game=applyAction(game,action,()=>1);
 const mode=getAIMode(),path='/api/saves/'+game.id,requests:string[]=[];
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 let current=publicSave(game),lost=false,posted='';
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  if(url===path){requests.push('GET');return Response.json(current);}
  if(url===path+'/actions'){requests.push('POST');posted=String(init.body);if(lost)throw new Error('lost response');return Response.json(current);}
  requests.push('plan');
  const options=JSON.parse(String(init.body)).text.format.schema.properties;
  const plan=Object.fromEntries(Object.keys(options).map(k=>[k,options[k].enum[0]]));
  return Response.json({output:[{content:[{text:JSON.stringify(plan)}]}]});
 });
 for(const actionId of ['end_turn','continue']){
  if(actionId==='continue')game.party[0].hp=0;
  const s=current=publicSave(game),body={actionId,expectedRevision:s.revision,commandId:crypto.randomUUID()};
  const send=(command:object,retry:boolean)=>api(path+'/actions',command,{save:s,retry});
  lost=true;await assert.rejects(send(body,false),{code:'OFFLINE'});
  assert.deepEqual(requests.splice(0),['POST']);assert.deepEqual(JSON.parse(posted),body);
  current=publicSave(applyAction(game,'cancel_regroup',()=>1));
  lost=false;await send(body,true);
  assert.deepEqual(requests.splice(0),['GET','POST']);assert.deepEqual(JSON.parse(posted),body);
  const legacy={...body,commandId:crypto.randomUUID()};
  await send(legacy,true);assert.deepEqual(requests.splice(0),['GET','plan','POST']);
  const planned=posted;assert.ok(JSON.parse(planned).companionPlans);
  current=s;await send(legacy,false);assert.deepEqual(requests.splice(0),['GET','POST']);assert.equal(posted,planned);
 }
});
test('personal Echo end turn with both companions down stays bare after another tab heals Mira',async t=>{
 const {api}=await import(new URL('../client/api.ts?down',import.meta.url).href);
 let game=createSave({name:'Aria',classId:'guardian',raceId:'elf',backgroundId:'envoy',appearanceId:'moon',companions:{mira:{classId:'scout',raceId:'elf',appearanceId:'moss'},oren:{classId:'scout',raceId:'dwarf',appearanceId:'ember'}}});
 for(const action of ['enter','ledge','fight','end_turn','end_turn']){
  let i=0;
  game=applyAction(game,action,n=>action==='fight'?[15,1,1,20,20][i++]??n:i++===0?1:n);
 }
 const s=publicSave(game),mode=getAIMode(),path='/api/saves/'+s.id,requests:string[]=[];
 assert.deepEqual(s.party.map(a=>a.hp),[24,0,0]);
 assert.ok(!s.actions.some(a=>a.id==='cancel_regroup'));
 const body={actionId:'end_turn',expectedRevision:s.revision,commandId:crypto.randomUUID()};
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 let current=s,posted='',lost=true;
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  if(url===path){requests.push('GET');return Response.json(current);}
  if(url===path+'/actions'){requests.push('POST');posted=String(init.body);if(lost)throw new Error('lost response');return Response.json(current);}
  requests.push('plan');
  return Response.json({output:[{content:[{text:'{"mira":"guard"}'}]}]});
 });
 const send=(command:object,retry:boolean,save=s)=>api(path+'/actions',command,{save,retry});
 await assert.rejects(send(body,false),{code:'OFFLINE'});
 const first=requests.splice(0);
 assert.deepEqual(JSON.parse(posted),body);
 lost=false;
 current=publicSave(applyAction(applyAction(game,'end_turn',()=>1),'heal:mira',()=>1));
 await send(body,true);
 assert.deepEqual(requests.splice(0),['GET','POST']);assert.deepEqual(JSON.parse(posted),body);
 assert.deepEqual(first,['POST']);
 await send({...body},true);assert.deepEqual(requests.splice(0),['GET','plan','POST']);
 const standing={...body,commandId:crypto.randomUUID(),expectedRevision:current.revision};
 await send(standing,false,current);assert.deepEqual(requests.splice(0),['GET','plan','POST']);
 current=s;
 for(const party of [s.party.slice(0,2),[...s.party,s.party[1]!],s.party.map(a=>a.id==='oren'?{...a,id:'mira'}:a)]){
  await send({...body,commandId:crypto.randomUUID()},false,{...s,party});assert.deepEqual(requests.splice(0),['GET','POST']);
 }
 for(const command of [{...body},{...body,commandId:crypto.randomUUID(),companionPlans:{}},{...body,commandId:crypto.randomUUID(),actionId:'continue'}]){
  await send(command,false);assert.deepEqual(requests.splice(0),['GET','POST']);
 }
});
test('only a new personal command confirmed behind its own save skips buying a plan and still posts',async t=>{
 const {api}=await import(new URL('../client/api.ts?stale',import.meta.url).href);
 let game=createSave({name:'QA',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'curated-srd-5.2.1-v1'});
 for(const action of ['enter','ledge','fight']){let i=0;game=applyAction(game,action,n=>action==='fight'&&++i<=3?1:n);}
 for(let i=0;i<9&&!publicSave(game).tacticalProposal;i++)game=applyAction(game,'tactical:auto',()=>1);
 const s=publicSave(game),mode=getAIMode(),path='/api/saves/'+s.id,requests:string[]=[];
 assert.ok(s.tacticalProposal);
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 let current={...s,revision:s.revision+1},posted:Record<string,unknown>={};
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  if(url===path){requests.push('GET');return Response.json(current);}
  if(url===path+'/actions'){requests.push('POST');posted=JSON.parse(String(init.body));return Response.json({error:'STALE'},{status:409});}
  requests.push('plan');
  const options=JSON.parse(String(init.body)).text.format.schema.properties;
  const plan=Object.fromEntries(Object.keys(options).map(k=>[k,options[k].enum[0]]));
  return Response.json({output:[{content:[{text:JSON.stringify(plan)}]}]});
 });
 const fresh={save:s,retry:false},send=async(body:object,turn?:typeof fresh)=>{
  await assert.rejects(api(path+'/actions',body,turn),{code:'STALE'});
  return requests.splice(0);
 };
 for(const actionId of ['tactical:auto','end_turn','continue']){
  const command=()=>({actionId,expectedRevision:s.revision,commandId:crypto.randomUUID()}),body=command();
  assert.deepEqual(await send(body,fresh),['GET','POST']);assert.deepEqual(posted,body);
  assert.deepEqual(await send(body,{save:s,retry:true}),['GET','plan','POST']);
  const planned:Record<string,unknown>=posted;assert.ok(planned.companionPlans);
  assert.deepEqual(await send(body,fresh),['GET','POST']);assert.deepEqual(posted,planned);
  assert.deepEqual(await send(command()),['GET','plan','POST']);
  for(current of [s,{...s,revision:s.revision-1},{...s,id:'other',revision:s.revision+1}])assert.deepEqual(await send(command(),fresh),['GET','plan','POST']);
  current={...s,revision:s.revision+1};
 }
});
test('a personal text preview already behind the save recovers without spending a model call or posting a preview',async t=>{
 const {api,movedOn,MOVED_ON_COPY}=await import(new URL('../client/api.ts?personal-preview',import.meta.url).href);
 const current=save(),mode=getAIMode(),path='/api/saves/'+current.id,requests:string[]=[];
 t.after(()=>{setOwnKey('');setAIMode(mode);});
 setOwnKey('test-only');setAIMode('personal');
 t.mock.method(globalThis,'fetch',async(url:string)=>{
  if(url==='/api/session')return Response.json({csrfToken:'test'});
  requests.push(url);
  if(url===path)return Response.json({...current,revision:current.revision+1});
  return Response.json({status:'completed',output:[{content:[{text:'{"actionId":null}'}]}]});
 });
 await assert.rejects(api('/api/actions/preview',{saveId:current.id,expectedRevision:current.revision,text:'Inspect the path'}),(e:unknown)=>movedOn(e)&&e instanceof Error&&e.message===MOVED_ON_COPY);
 assert.deepEqual(requests,[path]);
});
test('opening narration explicitly permits zero discovery references and constrains generated IDs',async()=>{
 const original=globalThis.fetch;setOwnKey('test-only');
 globalThis.fetch=async(_url,init)=>{const body=JSON.parse(init!.body as string);assert.equal(body.text.format.schema.properties.factIds.maxItems,0);assert.match(body.instructions,/factIds/);return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({text:'Rain gathers beside the cart.',factIds:[]})}]}]});};
 try{assert.equal(await ownDialogue(save(),'dm','Describe the approach',[]),'Rain gathers beside the cart.');}finally{globalThis.fetch=original;setOwnKey('');}
});
test('incomplete provider output has an actionable error, not a JSON parser error',async()=>{const original=globalThis.fetch;setOwnKey('test-only');globalThis.fetch=async()=>Response.json({status:'incomplete',output:[]});try{await assert.rejects(()=>ownStructured('test',{},{}),/incomplete/i);}finally{globalThis.fetch=original;setOwnKey('');}});
test('unknown world references remain rejected',async()=>{const original=globalThis.fetch;setOwnKey('test-only');globalThis.fetch=async()=>Response.json({status:'completed',output:[{content:[{text:JSON.stringify({text:'Secret invented.',factIds:['invented']})}]}]});try{await assert.rejects(()=>ownDialogue(save(),'dm','Hello',[]),/ground/);}finally{globalThis.fetch=original;setOwnKey('');}});

test('personal key check does not retain candidates and reports invalid or exhausted keys',async()=>{const {verifyOwnKey,ownKeyConfigured}=await import('../client/own-ai.js');const original=globalThis.fetch;setOwnKey('');try{for(const [status,message] of [[401,/rejected this key/],[429,/usage limit/],[403,/permission/]] as const){globalThis.fetch=async()=>new Response('',{status});await assert.rejects(()=>verifyOwnKey('test-only'),message);assert.equal(ownKeyConfigured(),false);}globalThis.fetch=async()=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:'OK'}]}]});await verifyOwnKey('test-only');assert.equal(ownKeyConfigured(),false);}finally{globalThis.fetch=original;setOwnKey('');}});

test('personal key check rejects unsuccessful HTTP-200 provider results and unreadable data',async()=>{
 const {verifyOwnKey,ownKeyConfigured}=await import('../client/own-ai.js');const original=globalThis.fetch;setOwnKey('');
 try{
  for(const payload of [{status:'failed'},{status:'incomplete'},{status:'completed',output:[]},{status:'completed',output:[{content:[{type:'refusal',refusal:'No'}]}]}]){
   globalThis.fetch=async()=>Response.json(payload);await assert.rejects(()=>verifyOwnKey('test-only'));assert.equal(ownKeyConfigured(),false);
  }
  globalThis.fetch=async()=>new Response('not JSON');await assert.rejects(()=>verifyOwnKey('test-only'),/unreadable/i);
 }finally{globalThis.fetch=original;setOwnKey('');}
});
test('personal request failures explain timeout and offline recovery without exposing credentials',async()=>{
 const {verifyOwnKey}=await import('../client/own-ai.js');const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>{throw new DOMException('test-only','TimeoutError');};await assert.rejects(()=>verifyOwnKey('test-only'),/timed out/i);
  globalThis.fetch=async()=>{throw new TypeError('test-only');};await assert.rejects(()=>verifyOwnKey('test-only'),/connection/i);
 }finally{globalThis.fetch=original;setOwnKey('');}
});
