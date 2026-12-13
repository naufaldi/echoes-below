import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BufferAttribute,BufferGeometry,Group,Mesh,SkinnedMesh,Vector3} from 'three';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {brakeAngle,drumAngle,officeBeat,restAngle,windSorter} from '../client/rooms/briarwatch/sorter.js';

test('The desk stalls once per revolution and settles on the same notch after reload',()=>{
 const save=createSave({campaign:'seventh-chime',name:'Ash',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moss'});
 const step=(s:typeof save,id:string,n=20)=>applyAction(structuredClone(s),'chime:'+id,()=>n);
 const site=step(save,'go:post'),miss=step(site,'roll',1);
 const cue=(s:typeof save)=>officeBeat(publicSave(s).journey!);
 assert.equal(cue(site),'caught');assert.equal(cue(miss),'miss');
 for(const id of ['lost','people','proof'])assert.equal(cue(step(miss,id)),id);
 assert.equal(cue(step(site,'roll')),'both');
 assert.ok(drumAngle(1.46)<drumAngle(1.44));
 assert.ok(drumAngle(1.77)-drumAngle(1.68)>.15);
 for(const t of [0,1.43,1.74,5,9.4])for(const jam of [true,false]){
  const angle=drumAngle(t);assert.ok(Math.abs(drumAngle(t+9)-angle-2*Math.PI)<1e-6);
  assert.equal(brakeAngle(angle,jam,0),angle);
  assert.ok(Math.abs(1-Math.cos(brakeAngle(angle,jam,2)-brakeAngle(restAngle,jam,2)))<1e-6);
 }
});

test('The approved wheel turns on the desk without stretching or modifying the cached asset',()=>{
 const file=readFileSync(new URL('../public/assets/cast-v1/letter-wheel.glb',import.meta.url));
 const len=file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,20+len).toString());
 const attr=(i:number)=>doc.accessors[i];
 const start=(i:number)=>file.byteOffset+len+28+(doc.bufferViews[attr(i).bufferView].byteOffset??0)+(attr(i).byteOffset??0);
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new BufferAttribute(new Float32Array(file.buffer,start(0),attr(0).count*3),3));
 geometry.setIndex(new BufferAttribute(new Uint32Array(file.buffer,start(3),attr(3).count),1));
 const mount=new Group(),source=new Mesh(geometry);mount.add(source);
 const rig=windSorter(mount);assert.ok(rig);assert.equal(source.visible,false);
 const wheel=mount.children.find(c=>c instanceof SkinnedMesh)!;
 const {skinIndex,position}=wheel.geometry.attributes,idx=wheel.geometry.index!;
 assert.equal(geometry.attributes.skinIndex,undefined);
 const joints=new Set<number>();
 rig.turn(.43);mount.updateMatrixWorld(true);
 for(let t=0;t<idx.count;t+=3){
  const i=idx.getX(t),bone=skinIndex.getX(i);
  assert.equal(skinIndex.getX(idx.getX(t+1)),bone);assert.equal(skinIndex.getX(idx.getX(t+2)),bone);
  const delta=wheel.getVertexPosition(i,new Vector3()).distanceTo(new Vector3().fromBufferAttribute(position,i));
  if(!bone)assert.ok(delta<1e-6);
  if(!bone||delta>.01)joints.add(bone);
 }
 assert.deepEqual(joints,new Set([0,1,2,3]));
 rig.release();assert.equal(mount.children.length,1);assert.equal(source.visible,true);
});
