import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {PublicSave} from '../shared/types';
import {raisedStage,type Shot} from './exploration-shot';
import {freeRegion} from './free-region';
import {easeLimits,type OrbitView} from './orbit-limits';

const rect=(selector:string)=>{const e=document.querySelector(selector);const r=e?.getBoundingClientRect();return r&&r.width>0&&r.height>0?r:null;};

/**
 * Centres the rendered scene in the space the HUD leaves open, and in combat eases the orbit target
 * toward the acting creature and its target. A player's own orbit drag always wins until the next turn.
 */
export default function SceneFraming({save,orbit,reduced,userMoved,shot}:{shot?:Shot;save:PublicSave|null;orbit:RefObject<(OrbitView&{update:()=>void})|null>;reduced:boolean;userMoved:RefObject<boolean>}){
 const {camera,size}=useThree();const shift=useRef({x:0,y:0});const goal=useRef<THREE.Vector3|null>(null);
 useEffect(()=>{
  // In drawer mode the party portraits form a top strip. Treating them as
  // a sidebar pushes the whole party and the far witness off the right edge.
  const apply=()=>{
   const narrow=!!document.querySelector('.app[data-drawer]'),party=rect('.party-panel');
   const free=rect('.creation')?{x:0,y:0}:freeRegion(size.width,size.height,{left:narrow?null:party,right:narrow?null:rect('.actions-panel'),top:narrow?party:rect('.scene-heading'),bottom:rect('.turn-playback')??rect('.story-box')});
   if(Math.abs(free.x-shift.current.x)<2&&Math.abs(free.y-shift.current.y)<2&&camera.view?.enabled)return;shift.current=free;
   const cam=camera as THREE.PerspectiveCamera;cam.setViewOffset(size.width,size.height,-free.x,-free.y,size.width,size.height);};
  apply();const t=setInterval(apply,400);return()=>{clearInterval(t);(camera as THREE.PerspectiveCamera).clearViewOffset();};
 },[camera,size.width,size.height]);
 // Before the next frame clamps the lens to the table's limits.
 const limits=useRef<ReturnType<typeof easeLimits>|null>(null),close=!!shot,wasClose=useRef(close);
 useLayoutEffect(()=>{
  const leaving=wasClose.current&&!close;wasClose.current=close;
  limits.current=leaving&&!reduced&&orbit.current?easeLimits(orbit.current):null;
 },[close]);// eslint-disable-line react-hooks/exhaustive-deps
 const turnActor=save?.mode==='combat'?save.turn?.actorId:undefined;
 useEffect(()=>{
  if(!save){goal.current=null;return;}
  if(!turnActor){
   userMoved.current=false;
   // Keep raised stages and the choir behind the adventurers in the open HUD area.
   const room=save.mode==='explore'?save.scene.id:'';
   const high=room==='bell',crowded=/^(market|roots|choir|depth)-/.test(room);
   goal.current=shot?new THREE.Vector3(...shot.target):high?new THREE.Vector3(0,1.567,-1.051):raisedStage(room)?new THREE.Vector3(0,1.951,-1.663):crowded?new THREE.Vector3(0,.922,-1.146):new THREE.Vector3(0,.4,-.5);
   return;
  }
  const all=[...save.party,...save.enemies],actor=all.find(a=>a.id===turnActor);if(!actor)return;
  const foes=all.filter(a=>a.side!==actor.side&&a.hp>0);const near=foes.sort((a,b)=>Math.hypot(a.position[0]-actor.position[0],a.position[1]-actor.position[1])-Math.hypot(b.position[0]-actor.position[0],b.position[1]-actor.position[1]))[0];
  const focus=near?[(actor.position[0]+near.position[0])/2,(actor.position[1]+near.position[1])/2]:actor.position;
  userMoved.current=false;goal.current=new THREE.Vector3(focus[0],.4,-focus[1]);
 },[turnActor,save?.mode,save?.scene.id,shot]);// eslint-disable-line react-hooks/exhaustive-deps
 useFrame((_,delta)=>{
  if(limits.current?.(reduced?Infinity:delta))limits.current=null;
  const controls=orbit.current;if(!controls||!goal.current||userMoved.current)return;
  if(reduced)controls.target.copy(goal.current);else controls.target.lerp(goal.current,Math.min(1,delta*2.5));
  controls.update();if(controls.target.distanceTo(goal.current)<.02)goal.current=null;
 });
 return null;
}
