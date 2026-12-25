import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {dirname} from 'node:path';
import {createElement,Suspense} from 'react';
import {publicSave} from '../server/game.js';
import {auditCases,HELPERS,registry,sceneSaves} from '../scripts/scene-audit/fixtures.js';
import {continuity,layout,played,readResult,reopened,shades,type Frame,type Point} from '../scripts/scene-audit/checks.js';
import {readStage,type Fiber} from '../scripts/scene-audit/stage.js';

test('the scene audit reaches every registered room, crossing and stop',()=>{
 assert.deepEqual([registry.rooms.length,registry.forks.length,registry.sites.length],[46,6,12]);
 const saves=sceneSaves();
 assert.equal(saves.size,64);
 for(const id of registry.rooms){const v=publicSave(saves.get(id)!);assert.equal(v.scene.id,id);assert.ok(!v.journey||v.journey.stage==='road',id);}
 for(const id of registry.forks){const v=publicSave(saves.get(id)!);assert.equal('fork-'+v.scene.id,id);assert.equal(v.journey!.stage,'fork');}
 for(const id of registry.sites){const v=publicSave(saves.get(id)!);assert.equal(v.journey!.location,id);assert.equal(v.journey!.stage,'site');}
});
test('both helpers are audited at every stop, in both motion settings, after a reload and after a miss',()=>{
 const {cases,saves}=auditCases();
 assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);assert.equal(new Set(saves.map(s=>s.id)).size,cases.length);
 for(const site of registry.sites){
  for(const helper of HELPERS)assert.deepEqual(cases.filter(c=>c.kind==='choose'&&c.id.startsWith(site+':')&&c.helper===helper).map(c=>c.reduced),[false,true]);
  const [asked,missed]=['mira:reload','oren:setback'].map(k=>publicSave(saves[cases.findIndex(c=>c.id===site+':'+k)]).journey!);
  assert.deepEqual([asked.stage,asked.guide,missed.stage,missed.guide],['site','mira','setback','oren']);
 }
});
const walk=(marks:Point[]):Frame[]=>marks.map(at=>({dt:.016,cast:{hero:[[0,0]],mira:[at]},marks:{hero:[0,0],mira:marks.at(-1)!},heading:[80,120]}));
const cast=['hero','mira'],steps=walk([[2,0],[1.8,0],[1.6,0],[1.4,0],[1.2,0],[1,0]]);
test('the audit accepts a walk and names each break in continuity',()=>{
 const check=(frames:Frame[],reduced=false)=>continuity(frames,{cast,anchored:['hero'],walker:'mira',reduced});
 assert.deepEqual(check(steps),[]);
 assert.deepEqual(check(walk([[2,0],[1,0]])),['mira jumped across the stage','mira was not seen walking']);
 assert.deepEqual(check(walk([[2,0],[1,0]]),true),[]);
 assert.deepEqual(check(steps,true),['mira walked with reduced motion']);
 assert.deepEqual(check([{...steps[0],cast:{hero:[[0,0]]}},...steps]),['mira was not on stage at the start']);
 assert.deepEqual(check([steps[0],{...steps[1],cast:{mira:steps[1].cast.mira}},...steps.slice(2)]),['hero left the stage']);
 assert.deepEqual(check([...steps,{...steps[5],cast:{hero:[[.2,0]],mira:[[1,0],[1,0]]}}]),['hero moved','mira was drawn 2 times']);
 // A slow frame permits a longer stride, never a cut across the room.
 assert.deepEqual(check(steps.map(f=>({...f,dt:.1}))),[]);
});
test('a long frame is matched to the step it drew, and a real cut is still caught',()=>{
 // Oren at the kiln: frame lengths and places as recorded, game time worked out from his pace. The browser reports the quarter second one look before the step it caused.
 const root={},looks:[number,number,Point][]=[[.0347,0,[.375,1.919]],[.1042,.0786,[.318,1.736]],[.2499,.1379,[.276,1.604]],[.0209,.3673,[.118,1.095]],[.0417,.4044,[.091,1.009]]];
 const film=(time:(i:number)=>number,at=(p:Point)=>p):Frame[]=>looks.map(([,,p],i)=>({dt:time(i),cast:{oren:[at(p)]}}));
 const clocked=(i:number)=>played(i?{root,clock:looks[i-1][1]}:{},{root,clock:looks[i][1]},looks[i][0]),check=(f:Frame[])=>continuity(f,{cast:['oren']});
 assert.deepEqual(check(film(i=>looks[i][0])),['oren jumped across the stage']);
 assert.deepEqual(check(film(clocked)),[]);
 assert.deepEqual(check(film(clocked,p=>p[1]<1.5?[p[0],p[1]-1]:p)),['oren jumped across the stage']);
 // Another canvas, or one that restarted, has no shared time to compare.
 assert.equal(played({root:{},clock:1},{root,clock:9},.016),.016);assert.equal(played({root,clock:9},{root,clock:1},.016),.016);assert.equal(played({},{},.016),.016);
});
test('the audit refuses a malformed result and keeps a real one',()=>{
 const good={id:'post',problems:['hero moved'],shot:'data:image/jpeg;base64,AA=='};
 assert.deepEqual(readResult(JSON.stringify(good)),good);assert.deepEqual(readResult('{"id":"post","problems":[]}'),{id:'post',problems:[]});
 for(const bad of ['','{','null','[]','{"id":"post"}','{"id":1,"problems":[]}','{"id":"post","problems":[1]}','{"id":"post","problems":[],"shot":"x"}'])assert.equal(readResult(bad),undefined,bad);
});
test('a reopened exchange starts in place, whatever the title screen drew before it',()=>{
 const there=walk([[1,0],[1,0]]),title:Frame={dt:.016,cast:{hero:[[4,4]],mira:[[5,5]]},marks:{hero:[4,4],mira:[5,5]}};
 assert.deepEqual(reopened([title,...there],cast),[]);
 assert.deepEqual(reopened([title,...steps],cast),['mira moved']);
 assert.deepEqual(reopened([title,{dt:.016,cast:{hero:[[0,0]]},marks:{hero:[0,0]}}],cast),['mira was not on stage']);
});
test('the audit catches a drifting heading and a choice that changes number',()=>{
 const before={'chime:ask:mira':'2','chime:people':'4','chime:proof':'5'};
 assert.deepEqual(layout(steps,before,{'chime:people':'4','chime:proof':'5'}),[]);
 assert.deepEqual(layout([...steps,{...steps[0],heading:[80,183]},...steps],before,{'chime:people':'2','chime:proof':'3'}),['the heading moved 63px','chime:people changed from 4 to 2','chime:proof changed from 5 to 3']);
 assert.equal(shades(new Uint8Array(400)),0);assert.equal(shades([255,0,0,255,0,0,255,255]),2);
});
test('the stage reader finds drawn characters in a real scene tree, and notices one still loading',async()=>{
 const g=globalThis as any,roots=new Set<{current:Fiber}>();
 // The same hook boot.ts installs, before React Three Fiber loads.
 g.IS_REACT_ACT_ENVIRONMENT=true;g.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,isDisabled:false,inject:()=>1,onCommitFiberRoot:(_:number,root:{current:Fiber})=>{roots.add(root);}};
 const fiber=createRequire(import.meta.url),dist=dirname(fiber.resolve('@react-three/fiber'));
 for(const id of Object.keys(fiber.cache))if(id.startsWith(dist))delete fiber.cache[id];
 const {act,createRoot,extend}=fiber('@react-three/fiber') as typeof import('@react-three/fiber'),{Group}=await import('three');
 extend({Group});
 const canvas={style:{}},gl={domElement:canvas,shadowMap:{},xr:{addEventListener(){},removeEventListener(){}},render(){},setPixelRatio(){},setSize(){},dispose(){}};
 const root=createRoot(canvas as unknown as HTMLCanvasElement);
 await root.configure({gl:gl as any,frameloop:'never',size:{width:10,height:10,top:0,left:0}});
 const never=new Promise<void>(()=>{}),Model=({actor,late}:{actor:{id:string;position:Point};url:string;onSelect:()=>void;late?:boolean})=>{if(late)throw never;return createElement('group' as any,{position:[actor.position[0]+1,0,-actor.position[1]]});};
 const draw=async(late:boolean,visible=true)=>{
  const model=(id:string,position:Point,late=false)=>createElement(Suspense,{key:id,fallback:null},createElement(Model,{actor:{id,position},url:'/x.glb',onSelect(){},late}));
  await act(async()=>root.render(createElement('group' as any,{visible,position:[0,0,3]},model('hero',[0,0]),model('mira',[2,1],late))));
  return readStage(roots);
 };
 const loading=await draw(true);
 assert.equal(loading.waiting,true);assert.deepEqual(Object.keys(loading.cast),['hero']);
 const ready=await draw(false);
 assert.equal(ready.waiting,false);assert.deepEqual(ready.cast,{hero:[[1,3]],mira:[[3,2]]});assert.deepEqual(ready.marks.mira,[2,-1]);
 assert.equal(ready.root.getState().gl,gl);
 assert.deepEqual((await draw(false,false)).cast,{});
 await act(async()=>root.unmount());
});
