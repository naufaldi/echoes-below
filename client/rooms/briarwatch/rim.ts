import {Euler,Quaternion,Vector3,type Object3D} from 'three';
import type {ChimeResult,Journey} from '../../../shared/journey.js';

type Beat='hanging'|'sheared'|ChimeResult;
export function belfryBeat(j:Journey):Beat{
 const last=j.history.at(-1);
 if(j.stage==='result'&&last?.chapter===j.chapter&&last.result!=='passed')return last.result;
 return j.stage==='setback'?'sheared':'hanging';
}
export const pivot=new Vector3(.72,3.13,-2.84);
export const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const angle=new Euler();
export function shear(q:Quaternion,t:number){
 return q.setFromEuler(angle.set(.02*t,-.18*t,-.28*t));
}
export function cue(from:Beat,to:Beat,time:number){
 const t=clamp(time/.82),ease=t*t*(3-2*t);
 const split=to==='sheared'?1-(1-t)**3+Math.sin(t*6.28)*.18*(1-t):from==='sheared'?1-ease:0;
 const release=to==='hanging'||to==='sheared'?0:ease;
 return {split,release};
}

const tilt=new Quaternion().setFromEuler(new Euler(0,.59,.29,'YXZ'));
const origin=new Vector3(-.77,1.14,-2.91);
const scatter=[[-1.21,-.77,.35],[-.89,-.46,-.39],[-.43,-.57,1.1],[-.66,-.03,-.75],[-.21,.22,.61],[.17,-.23,-1.3],[.43,.54,-.2]];
export const wrap=new Vector3(-.654,.133,.419);
const fold=new Quaternion().setFromEuler(new Euler(-1.07,.48,0,'YXZ'));

// Every destination uses the original seven plaques, indexed from left to right.
// The necklace is local to Kes's chest. The remaining targets are in stage metres.
export function plaque(i:number,beat:Beat){
 const n=i-3,a=.286*n-.13;
 const p=new Vector3(.031+.813*Math.sin(a),.27-(n===0?.027:0),.813*Math.cos(a));
 const q=new Quaternion().setFromEuler(new Euler(0,a,n===0?-.13:0,'YXZ'));
 if(beat==='sheared'){
  p.y-=.175-.038*Math.abs(n);p.z+=.072;
  q.multiply(new Quaternion().setFromEuler(new Euler(-.53,0,n*.145)));
 }else if(beat==='both'){
  const angle=n*.46;
  p.set(.242*Math.sin(angle),-.247+.019*n*n,.231*Math.cos(angle));
  q.setFromEuler(new Euler(-.29,angle,.29*n,'YXZ'));
  return {p,q,scale:.52};
 }else if(beat==='proof'){
  p.set(n*.14,0,0).applyQuaternion(fold).add(wrap);
  return {p,q:fold,scale:.605};
 }else if(beat==='people'){
  const [x,z,yaw]=scatter[i];
  p.set(x,.048,z);q.setFromEuler(new Euler(-Math.PI/2,yaw,0,'YXZ'));
 }else if(beat==='lost'){
  p.set(-7-.25*i,-1.5,-1.63+.28*n);
 }
 if(beat==='hanging'||beat==='sheared'){p.applyQuaternion(tilt).add(origin);q.premultiply(tilt);}
 return {p,q,scale:1};
}

export function throwPlaque(i:number,from:Beat,to:Beat){
 const start=plaque(i,from),end=plaque(i,to),lost=to==='lost',spins=lost||to==='people';
 const pos=new Vector3(),turn=new Quaternion();
 return (piece:Object3D,time:number)=>{
  const t=clamp((time-(spins?.057*i:0))/(lost?1.07:.78));
  const u=spins?t:t*t*(3-2*t);
  pos.copy(start.p);turn.copy(start.q);
  if(to==='both'&&piece.parent&&t<1){
   piece.parent.worldToLocal(pos);
   turn.premultiply(piece.parent.getWorldQuaternion(piece.quaternion).invert());
  }
  piece.position.lerpVectors(pos,end.p,u);
  piece.position.y+=(lost?6.2:spins?1.64:to==='sheared'?-.19:1.31)*u*(1-u);
  piece.quaternion.slerpQuaternions(turn,end.q,u);
  if(spins)piece.rotateX((lost?6:2)*Math.PI*u*(i%2?1:-1));
  piece.scale.setScalar(start.scale+(end.scale-start.scale)*u);
  piece.visible=!lost||t<1;
 };
}
