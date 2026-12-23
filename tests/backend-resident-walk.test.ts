import {test,before as setup,after} from 'node:test';
import assert from 'node:assert/strict';
import {rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {createElement as h,act as flush,type ComponentType} from 'react';
import {createRoot,extend} from '@react-three/fiber';
import * as THREE from 'three';
import {applyAction,publicSave,type Save} from '../server/game.js';
import {crossingCompany} from '../client/crossing-company.js';
import {channel,landing,underSail} from '../client/crossing-memories.js';
import {residentAt,siteResident,witnessAt} from '../client/crossing-residents.js';
import {residentWalk,walker} from '../client/resident-walk.js';
import type {ChimeSite,Journey} from '../shared/journey.js';
import {travel} from './support/chime-route.js';

const hero={name:'Asha',classId:'adept',raceId:'elf',appearanceId:'moss',backgroundId:'delver'} as const;
const act=(s:Save,id:string,roll=20)=>applyAction(structuredClone(s),id,()=>roll);
const view=(s:Save)=>publicSave(JSON.parse(JSON.stringify(s)) as Save);
const sites:Partial<Record<ChimeSite,Save>>={};
for(const side of [0,1] as const)travel(hero,{side,plan:'people'},s=>{sites[view(s).journey!.location!]=structuredClone(s);});
const names=Object.keys(sites) as ChimeSite[];
type End='people'|'both'|'proof'|'lost';
/** Every settled choice, after a companion has stepped forward. */
function outcomes(place:ChimeSite):Record<End,Save>{
 const asked=act(sites[place]!,'chime:ask:mira'),miss=act(asked,'chime:roll',1);
 return {people:act(asked,'chime:people'),both:act(asked,'chime:roll'),proof:act(asked,'chime:proof'),lost:act(miss,'chime:lost')};
}
const ends:End[]=['people','both','proof','lost'];
const journeyAt=(place:ChimeSite,end:End)=>view(outcomes(place)[end]).journey!;
/** Sample a walk at 60 frames a second. */
function frames(j:Journey){
 const walk=residentWalk(j)!,frame=new THREE.Group(),move=walker(walk),out:{at:THREE.Vector3;yaw:number}[]=[];
 for(let i=0;i<1200;i++){const done=move(frame,1/60);out.push({at:frame.position.clone(),yaw:frame.rotation.y});if(done)return {walk,out};}
 throw Error(walk.key+' never arrives');
}

test('A miss leaves the resident exactly where they were at all twelve locations',()=>{
 assert.equal(names.length,12);
 for(const place of names){
  const before=view(sites[place]!).journey!,miss=view(act(sites[place]!,'chime:roll',1)).journey!;
  assert.equal(miss.stage,'setback');assert.deepEqual(residentAt(miss),residentAt(before));
  assert.equal(residentWalk(before),null);assert.equal(residentWalk(miss),null);
 }
});
test('Each new mark is walked to, and only named story cuts still change the picture at once',()=>{
 const cuts:string[]=[],exits:string[]=[];
 for(const place of names)for(const end of ends){
  const j=journeyAt(place,end),walk=residentWalk(j),to=residentAt(j),from=siteResident(j)!;
  if(walk){
   const {out}=frames(j),last=out.at(-1)!,goal=underSail(j)?[0,0,0]:to?.at??walk.path.at(-1)!;
   assert.deepEqual(last.at.toArray(),[...goal],walk.key);if(!walk.leaves)assert.equal(last.yaw,walk.to);
   if(!underSail(j))assert.deepEqual(walk.path[0],from.at);
   if(to&&!underSail(j))assert.equal(walk.to,to.yaw);
   assert.ok(out.length/60<(walk.leaves?6:3.2),walk.key+' takes '+out.length/60);
   let prior=new THREE.Vector3(...walk.path[0]),yaw=walk.from;
   for(const f of out){
    assert.ok(f.at.distanceTo(prior)<.075,walk.key+' jumps');
    assert.ok(Math.abs(Math.atan2(Math.sin(f.yaw-yaw),Math.cos(f.yaw-yaw)))<.6,walk.key+' snaps round');
    prior=f.at;yaw=f.yaw;
   }
   if(walk.leaves)exits.push(walk.key);
  }else if(!to||Math.hypot(...to.at.map((v,i)=>v-from.at[i]))>.15)cuts.push(place+':'+end);
 }
 assert.deepEqual(exits.sort(),['post:proof','press:lost']);
 assert.deepEqual(cuts.sort(),['balcony:lost','balcony:proof','barge:lost','barge:proof','belfry:both','belfry:lost','belfry:people','belfry:proof','hearth:lost','kiln:lost','orchard:lost','post:lost']);
});
test('Nobody is walked through, and the way round each machine stays clear of it',()=>{
 // Footprints on the floor: x, z, radius.
 const machines:Partial<Record<ChimeSite,[number,number,number]>>={press:[.344,-2.19,.402],mint:[-1.31,-2.55,1.24]};
 for(const place of names)for(const end of ends){
  const j=journeyAt(place,end);if(!residentWalk(j)||underSail(j))continue;
  const {walk,out}=frames(j),save=view(outcomes(place)[end]);
  const scene=crossingCompany(save.party,j,witnessAt(j)?.at??null,false,save);
  for(const p of [scene.hero.position,scene.host,...scene.company.map(a=>a.position)])for(const {at} of out)
   assert.ok(Math.hypot(at.x-p[0],at.z+p[1])>.6,walk.key);
  const machine=machines[place];
  // Bess finishes on the press itself.
  if(machine)for(const {at} of out)if(Math.hypot(at.x-walk.path.at(-1)![0],at.z-walk.path.at(-1)![2])>.6)
   assert.ok(Math.hypot(at.x-machine[0],at.z-machine[1])>machine[2]+.2,walk.key+' '+at.toArray());
 }
});
test('Corin and Vela are behind the shelves before they leave the scene',()=>{
 // Right-hand end and back of each room's shelving, seen from the table view.
 for(const [place,end,right,back] of [['post','proof',3.16,-5.02],['press','lost',3.69,-5.14]] as const){
  const {out}=frames(journeyAt(place,end)),{x,z}=out.at(-1)!.at,eye=new THREE.Vector3(Math.sin(.562),0,Math.cos(.562));
  assert.ok(z<back);
  // Follow the ray toward the lens until it meets the back of the shelves.
  assert.ok(x+eye.x/eye.z*(back-z)+.25<right,place);
 }
});
test('Anja leaves from the hatch in world space, and ends at the tiller',()=>{
 const j=journeyAt('barge','people'),walk=residentWalk(j)!,from=siteResident(j)!;
 const pose=(x:number,y:number,z:number,yaw:number,s=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0)),new THREE.Vector3(s,s,s));
 const deck=pose(landing.x,0,landing.z,.12).multiply(pose(0,-.563,0,0)).multiply(pose(0,0,0,.1)).multiply(pose(.2,.33,0,.22,.95));
 assert.ok(new THREE.Vector3(...walk.path[0]).applyMatrix4(deck).distanceTo(new THREE.Vector3(...from.at))<1e-6);
 assert.ok(Math.abs(walk.from+.44-from.yaw)<1e-9);assert.ok(channel.x<landing.x);
});

// Mount the real component on a renderer that draws nothing, and step its clock.
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
extend(THREE as never);
// The component's imports include styles, which only a bundler can read.
const bundle=fileURLToPath(new URL(`../node_modules/.cache/resident-walk-${process.pid}.mjs`,import.meta.url));
let StreetWitness:ComponentType<{journey:Journey;reduced:boolean;Character:ComponentType<never>}>;
setup(async()=>{
 await build({entryPoints:[fileURLToPath(new URL('../client/StreetWitness.tsx',import.meta.url))],outfile:bundle,bundle:true,format:'esm',packages:'external',jsx:'automatic',loader:{'.css':'empty'},define:{'import.meta.env':'{}'},logLevel:'error'});
 ({StreetWitness}=await import(pathToFileURL(bundle).href));
});
type Shown={pose?:string;x:number;z:number};
const roots:(()=>Promise<void>)[]=[];
after(async()=>{for(const close of roots)await close();await rm(bundle,{force:true});});
async function stage(){
 let mounts=0,pose:string|undefined;
 const ref=(g:unknown)=>{if(g)mounts++;};
 const Character:ComponentType<never>=(p:{pose?:string})=>{pose=p.pose;return h('group',{name:'resident',ref});};
 const canvas={width:800,height:600,style:{},addEventListener(){},removeEventListener(){}} as unknown as HTMLCanvasElement;
 const gl={domElement:canvas,shadowMap:{},xr:{addEventListener(){},removeEventListener(){}},setPixelRatio(){},setSize(){},render(){},dispose(){},forceContextLoss(){},renderLists:{dispose(){}}} as unknown as THREE.WebGLRenderer;
 const root=createRoot(canvas);
 await root.configure({gl,frameloop:'never',size:{width:800,height:600,top:0,left:0}});
 let store:ReturnType<typeof root.render>,clock=0;
 roots.push(async()=>{await flush(async()=>{root.unmount();});});
 return {
  async show(j:Journey,reduced=false){await flush(async()=>{store=root.render(h(StreetWitness,{journey:j,reduced,Character}));});},
  async run(seconds:number){for(let i=0;i<seconds*60;i++)await flush(async()=>{store.getState().advance(clock+=1/60);});},
  at():Shown|null{
   const g=store.getState().scene.getObjectByName('resident');if(!g)return null;
   const p=g.getWorldPosition(new THREE.Vector3());return {pose,x:+p.x.toFixed(3),z:+p.z.toFixed(3)};
  },
  loops:()=>store.getState().internal.subscribers.length,mounts:()=>mounts
 };
}
test('Vela walks to safety once, keeps her body, and leaves no work running',async()=>{
 const s=await stage();
 await s.show(view(sites.press!).journey!);const start=s.at()!,idle=s.loops();
 assert.deepEqual(start,{pose:'struggle',x:.89,z:-2.84});
 await s.show(journeyAt('press','people'));
 assert.deepEqual(s.at(),{...start,pose:'walk'});assert.equal(s.loops(),idle+1);
 await s.run(.5);const midway=s.at()!;assert.notEqual(midway.z,start.z);
 // The same result arrives again as a new object when the turn closes.
 await s.show(journeyAt('press','people'));assert.deepEqual(s.at(),midway);
 await s.run(3);
 assert.deepEqual(s.at(),{pose:undefined,x:-1.56,z:-1.38});assert.equal(s.loops(),idle);assert.equal(s.mounts(),1);
 await s.show(journeyAt('press','people'));await s.run(.2);
 assert.deepEqual(s.at(),{pose:undefined,x:-1.56,z:-1.38});
});
test('A reload, reduced motion or switching it on midway goes straight to the final mark',async()=>{
 const end=journeyAt('press','people'),safe={pose:undefined,x:-1.56,z:-1.38};
 const reload=await stage();await reload.show(end);assert.deepEqual(reload.at(),safe);assert.equal(reload.loops(),0);
 const still=await stage();await still.show(view(sites.press!).journey!,true);await still.show(end,true);assert.deepEqual(still.at(),safe);
 await still.show(end,false);assert.deepEqual(still.at(),safe);assert.equal(still.loops(),0);
 const toggled=await stage();await toggled.show(view(sites.press!).journey!);await toggled.show(end);await toggled.run(.3);
 await toggled.show(end,true);assert.deepEqual(toggled.at(),safe);
 await toggled.show(end,false);assert.deepEqual(toggled.at(),safe);assert.equal(toggled.loops(),0);
});
test('Corin walks away with the order saved, and a reload finds him already gone',async()=>{
 const s=await stage(),end=journeyAt('post','proof');
 await s.show(view(sites.post!).journey!);await s.show(end);
 assert.deepEqual(s.at(),{pose:'walk',x:-2.521,z:-1.814});
 await s.run(2);assert.ok(s.at());await s.run(4);assert.equal(s.at(),null);assert.equal(s.loops(),0);
 const reload=await stage();await reload.show(end);assert.equal(reload.at(),null);
});
