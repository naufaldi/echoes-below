import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,publicSave} from '../server/game.js';
import {ownDialogue,setOwnKey,ownStructured} from '../client/own-ai.js';
import {getAIMode,setAIMode} from '../client/ai-mode.js';
const save=()=>publicSave(createSave({name:'QA',classId:'adept',raceId:'human',backgroundId:'delver',appearanceId:'moon'}));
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
