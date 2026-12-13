import {Bone,Float32BufferAttribute,MathUtils,Mesh,Skeleton,SkinnedMesh,Uint16BufferAttribute,type Group} from 'three';
import type {Journey} from '../../../shared/journey.js';

export const bite:[number,number,number]=[-1.531,1.615,-2.279];
export function officeBeat(j:Journey){
 const last=j.history.at(-1);
 if(j.stage==='result'&&last?.chapter===j.chapter&&last.result!=='passed')return last.result;
 return j.stage==='setback'?'miss':'caught';
}
export type OfficeBeat=ReturnType<typeof officeBeat>;
// The loose tooth sits above the left-hand feed. The wheel stalls and then
// catches up once, just as the red envelope passes the clerk's cuff.
export const restAngle=-.72;
export function drumAngle(seconds:number){
 const t=seconds%9,step=MathUtils.smoothstep;
 return restAngle+seconds*Math.PI*2/9-.18*step(t,1.29,1.62)+.206*step(t,1.66,1.81)-.026*step(t,1.81,1.99);
}

// A jam throws the clutch back. Once it settles, the marked notch is
// in the same place for an uninterrupted playthrough, a reload or a still.
export function brakeAngle(start:number,miss:boolean,elapsed:number){
 const stop=restAngle+(miss?.827:0);
 const delta=Math.atan2(Math.sin(stop-start),Math.cos(stop-start));
 const kick=Math.sin(16*elapsed)*(1-MathUtils.smoothstep(elapsed,0,.79));
 return start+delta*MathUtils.smoothstep(elapsed,0,.96)+(miss?.169:.038)*kick;
}

// The approved letter-wheel.glb has a single draw with the stand, crank,
// drum, feed gears, letters and individual rivets in it. Half-open index
// runs measured on its disconnected parts keep each triangle rigid.
const drum=[[6441,11118],[11292,11334],[11424,11610],[11718,12111],[16098,16728],[16875,18363],
 [18738,19395],[19677,19968],[21018,21330],[22902,24657],[24831,24915],[25023,25203]];
const axles=[
 {x:.035,y:.556,runs:drum},
 {x:-.395,y:.422,runs:[[3177,5067]]},
 {x:-.334,y:.292,runs:[[1761,2889]]},
];
/** Rigid skinning keeps the entire textured mechanism in one draw. Fit
 * only this instance, never the cached scene or shared material. */
export function windSorter(mount:Group){
 const mesh=mount.getObjectByProperty('isMesh',true);
 if(!(mesh instanceof Mesh)||!mesh.parent)return;
 const src=mesh.geometry;
 if(src.index?.count!==25203||src.attributes.position.count!==12902)return;
 const geometry=src.clone(),count=src.attributes.position.count;
 const joints=new Uint16Array(count*4),weights=new Float32Array(count*4);
 for(let i=0;i<count;i++)weights[4*i]=1;
 const drive=new SkinnedMesh(geometry,mesh.material);
 const fixed=new Bone();
 drive.add(fixed);
 const moving=axles.map(({x,y,runs},i)=>{
  const axle=new Bone();
  axle.position.set(x,y,0);fixed.add(axle);
  for(const [start,end] of runs)for(let t=start;t<end;t++)joints[src.index!.getX(t)*4]=i+1;
  return axle;
 });
 geometry.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
 geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
 drive.castShadow=mesh.castShadow;drive.receiveShadow=mesh.receiveShadow;
 drive.bind(new Skeleton([fixed,...moving]));
 const visible=mesh.visible;
 drive.position.copy(mesh.position);drive.quaternion.copy(mesh.quaternion);drive.scale.copy(mesh.scale);
 mesh.visible=false;mesh.parent.add(drive);
 return {
  turn(angle:number){
   moving[0].rotation.z=angle;
   moving[1].rotation.z=-angle*3.5;
   moving[2].rotation.z=angle*5;
  },
  release(){
   drive.removeFromParent();mesh.visible=visible;
   drive.skeleton.dispose();geometry.dispose();
  },
 };
}
