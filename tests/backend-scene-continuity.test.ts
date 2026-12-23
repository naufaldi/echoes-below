import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,PerspectiveCamera,Vector3,type AnimationClip,type Group,type Object3D,type SkinnedMesh} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ENDING_IDS} from '../shared/endings.js';
import {actorHeight} from '../shared/visual-identity.js';
import {applyAction,legalActions} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {demoActor} from '../client/demo-actor.js';
import {endingSpeaker,lastCompany} from '../client/ending-cast.js';
import {dressCharacter,fitHead,modelDimensions,wardrobe} from '../client/character-dress.js';
import {easeLimits} from '../client/orbit-limits.js';

test('In all nine endings the company rests for the narrator and only the named speaker talks',()=>{
 const party=[{...demoActor('hero','scout',[0,0]),name:'Nell Vale'},demoActor('mira','scout',[0,0]),demoActor('oren','guardian',[0,0])];
 for(const id of ENDING_IDS){
  const cast=lastCompany(id,party);assert.ok(cast.length,id);
  for(const role of [undefined,'','Traveler','Vark'])assert.equal(endingSpeaker(cast,role),undefined,id);
  for(const a of cast)if(a.id!=='hero')assert.equal(endingSpeaker(cast,a.name)?.id,a.id,id);
 }
});

test('Rusk is two metres tall in conversation and in either ruleset, and his name never resizes a hero',()=>{
 const rusk={name:'Council Marshal Rusk',side:'enemy' as const};
 assert.equal(actorHeight({...rusk,classId:'guardian',appearanceId:'lilac'}),2);
 assert.equal(actorHeight({...rusk,classId:'goblin',appearanceId:'council-marshal-rusk'}),2);
 const room=previewSave('market-7','curated'),fight=legalActions(room).find(a=>a.id==='exp_fight')!;
 const foe=applyAction(room,fight.id,n=>n).enemies.find(a=>a.name===rusk.name)!;
 assert.equal(foe.classId,'vark');assert.equal(actorHeight(foe),2);
 assert.equal(actorHeight({...rusk,side:'party',classId:'guardian'}),1.8);
 assert.equal(actorHeight({classId:'scout',raceId:'elf'}),2.05);
});

/** Geometry, rig and clips of a shipped model. Textures need a browser and don't change its shape. */
async function shipped(slot:string){
 const file=readFileSync(new URL(`../public/assets/cast-v1/${slot}.glb`,import.meta.url)),len=file.readUInt32LE(12);
 const doc=JSON.parse(file.subarray(20,20+len).toString());
 for(const k of ['images','textures','samplers'])delete doc[k];
 doc.materials=doc.materials.map((m:{name:string})=>({name:m.name}));
 const text=JSON.stringify(doc),json=Buffer.from(text.padEnd(text.length+(4-Buffer.byteLength(text)%4)%4)),head=Buffer.from(file.subarray(0,20)),rest=file.subarray(20+len);
 head.writeUInt32LE(20+json.length+rest.length,8);head.writeUInt32LE(json.length,12);
 const glb=Buffer.concat([head,json,rest]);
 return new GLTFLoader().parseAsync(new Uint8Array(glb).buffer as ArrayBuffer,'');
}
/** Chin to crown and sole to crown, from the vertices that follow the head joint in the resting pose. */
function proportions(root:Object3D,clips:AnimationClip[]){
 const mixer=new AnimationMixer(root);mixer.clipAction(clips.find(c=>c.name==='Rest')!).play();mixer.update(0);
 wardrobe(root)('social');root.updateMatrixWorld(true);
 const joints=new Set<Object3D>();root.getObjectByName('Head')!.traverse(n=>joints.add(n));
 let chin=Infinity,crown=-Infinity,sole=Infinity;const v=new Vector3();
 root.traverseVisible(n=>{
  const m=n as SkinnedMesh;if(!m.isSkinnedMesh)return;
  const {skinIndex,skinWeight,position}=m.geometry.attributes;
  for(let i=0;i<position.count;i++){
   m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);sole=Math.min(sole,v.y);crown=Math.max(crown,v.y);
   let w=0;for(let j=0;j<4;j++)if(joints.has(m.skeleton.bones[skinIndex.getComponent(i,j)]))w+=skinWeight.getComponent(i,j);
   if(w>.6)chin=Math.min(chin,v.y);
  }
 });
 return {head:(crown-chin)/(crown-sole),height:crown-sole};
}
for(const slot of ['fighter','rogue','mira-pathfinder'])test(`${slot} stands with a head within a third of its height and leaves the shipped model and portrait alone`,async()=>{
 const url=`/assets/cast-v1/${slot}.glb`,{scene,animations}=await shipped(slot);
 const look={classId:'scout',appearanceId:'moss',raceId:'elf'} as const;
 const portrait=dressCharacter(scene,look,true),world=fitHead(dressCharacter(scene,look,true),url) as Group;
 const sculpted=proportions(portrait,animations),fitted=proportions(world,animations);
 assert.ok(sculpted.head>.37,`${sculpted.head}`);
 assert.ok(fitted.head>=.25&&fitted.head<=.35,`${fitted.head}`);
 // The world divides the race's height by this measurement, so it must see the same fit.
 assert.ok(Math.abs(modelDimensions(scene,animations,url).height-fitted.height)<.01);
 assert.ok(Math.abs(scene.getObjectByName('Head')!.scale.x-1)<1e-5);
 for(const other of ['/assets/cast-v1/human-fighter.glb','/assets/kaykit/Rogue_Hooded.glb'])assert.ok(Math.abs(fitHead(dressCharacter(scene,look,true),other).getObjectByName('Head')!.scale.x-1)<1e-5);
});

test('Leaving a close look eases out to the table instead of jumping to its orbit limits',()=>{
 const open=()=>{
  const camera=new PerspectiveCamera(),controls=new OrbitControls(camera);
  camera.position.set(1.5,2.4,4.3);controls.target.set(0,1.1,0);
  Object.assign(controls,{minDistance:3.32,maxDistance:25,maxPolarAngle:1.48,minAzimuthAngle:-Math.PI*.9,maxAzimuthAngle:Math.PI*.9});controls.update();
  Object.assign(controls,{minDistance:12,maxPolarAngle:1.15,minAzimuthAngle:-Math.PI*.6,maxAzimuthAngle:Math.PI*.6});
  return {camera,controls,from:camera.position.clone()};
 };
 const abrupt=open();abrupt.controls.update();assert.ok(abrupt.camera.position.distanceTo(abrupt.from)>6);
 const {camera,controls,from}=open(),step=easeLimits(controls),goal=new Vector3(6.8,10,14),aim=new Vector3(0,.4,-.5);
 controls.update();assert.ok(camera.position.distanceTo(from)<1e-6);
 let last=camera.position.clone(),done=false;
 for(let i=0;i<300;i++){
  controls.update();camera.position.lerp(goal,3/60);controls.target.lerp(aim,2.5/60);controls.update();done=step(1/60);
  assert.ok(camera.position.distanceTo(last)<1,`frame ${i}`);last=camera.position.clone();
 }
 assert.ok(done);assert.ok(last.distanceTo(goal)<.05);
 assert.deepEqual([controls.minDistance,controls.maxPolarAngle,controls.minAzimuthAngle,controls.maxAzimuthAngle],[12,1.15,-Math.PI*.6,Math.PI*.6]);
});
