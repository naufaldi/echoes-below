import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Fit} from './costume-kit.js';

type V=THREE.Vector3Tuple;
export const zero:V=[0,0,0],flat:V=[Math.PI/2,0,0];

// Measurements are thousandths of the bind model's height. Each little assembly
// has a single tilt, so trim, buckles and inlays stay flush on the same joint.
export function fitting(add:Fit,bone:Parameters<Fit>[0],at:V=zero,tilt:V=zero){
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)),origin=new THREE.Vector3(...at);
 function put(colour:string,geometry:THREE.BufferGeometry,p:V,turn:V=zero,size:V=[1,1,1]){
  const pos=new THREE.Vector3(...p).applyQuaternion(q).add(origin).multiplyScalar(.001);
  const angle=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).premultiply(q));
  add(bone,colour,geometry,pos.toArray(),[angle.x,angle.y,angle.z],[size[0]*.001,size[1]*.001,size[2]*.001]);
 }
 const box=(c:string,p:V,w:number,h:number,d:number,r=0,rot:V=zero)=>put(c,r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d),p,rot);
 const oval=(c:string,p:V,size:V,rot:V=zero)=>put(c,new THREE.SphereGeometry(1,10,6),p,rot,size);
 const hoop=(c:string,p:V,r:number,w:number,rot:V=zero)=>put(c,new THREE.TorusGeometry(r,w,5,16),p,rot);
 const disc=(c:string,p:V,r:number,d:number)=>put(c,new THREE.CylinderGeometry(r,r,d,14),p,flat);
 const piping=(c:string,r:number,...points:V[])=>put(c,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),points.length*2,r,6),zero);
 return {put,box,oval,hoop,disc,piping};
}
