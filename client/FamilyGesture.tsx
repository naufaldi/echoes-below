import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Euler,Quaternion,Vector3,type Group,type Object3D} from 'three';
import {familyMoment,glassAt} from './family-moments';
import {stageSound} from './audio';
import {foldedCoat,leaveCoat} from './postal-coat';
import {swingLegs,reach} from './story-rig';
import {arrange,SetPieces} from './rooms/SetPieces';

type Beat=NonNullable<ReturnType<typeof familyMoment>>['beat'];
const smooth=(v:number)=>{const k=Math.max(0,Math.min(v,1));return k*k*(3-2*k);};
const meal=arrange(l=>{
 l.stem('#f8e6c9',0,0,.405,.288,.044);
 l.ring('#568181',0,.023,.405,.249,true);
 for(const side of [-1,1]){
  l.put('stone','#bc7029',[side*.068,.069,.4,.102,.068,.153,side*.424]);
  l.put('stone','#f0c163',[side*.068,.103,.41,.087,.039,.11,side*.424]);
 }
});
function windowHand(rig:Object3D,near:boolean){
 const press=reach(rig,'Right'),k=near?-1:1;
 // Harl's glove is longer and thicker. Match the fingertips and leave
 // each palm flush against its own side of the 31 mm pane.
 const wrist=new Vector3(...glassAt(0,near?1.294:1.23,near?.082:-.131));
 const rotation=new Quaternion().setFromEuler(new Euler(0,.32+(near?Math.PI:0),0));
 const bend=new Vector3(-.45*k,-1,.15*k);
 return (t:number)=>press?.(wrist,bend,rotation,smooth((t-(near?1.1:.31))/.6));
}
function carry(body:Object3D,frame:Object3D,coat:boolean){
 const orientation=new Quaternion();
 const hands=(['Right','Left'] as const).map((side,i)=>{
  const s=i?1:-1,move=reach(body,side),target=new Vector3(),bend=new Vector3(),hand=new Quaternion();
  const grip=new Quaternion().setFromEuler(new Euler(Math.PI/2,0,s*.34));
  return (height:number)=>{
   bend.set(.38*s,-1,0).applyQuaternion(orientation);
   hand.copy(orientation).multiply(grip);
   move?.(frame.localToWorld(target.set((coat?.249:.293)*s,height-.036,.252)),bend,hand);
  };
 });
 return (y:number)=>{frame.getWorldQuaternion(orientation);for(const hand of hands)hand(y);};
}
const prepare=(resumed:boolean)=>({rotation:new Quaternion(),time:resumed?3:0,lookup:0,seated:resumed?1:0,
 father:undefined as ReturnType<typeof windowHand>|undefined,nell:undefined as ReturnType<typeof windowHand>|undefined,
 feet:undefined as ReturnType<typeof swingLegs>|undefined,hands:undefined as ReturnType<typeof carry>|undefined,
 model:undefined as Object3D|undefined,restore:undefined as ReturnType<typeof leaveCoat>});

export default function FamilyGesture({beat,reduced,resumed}:{beat:Beat;reduced:boolean;resumed:boolean}){
 const marker=useRef<Group>(null),prop=useRef<Group>(null);
 const action=useMemo(()=>prepare(resumed),[beat,resumed]);
 useLayoutEffect(()=>()=>{action.restore?.();action.restore=undefined;},[action]);
 const coat=beat==='wait'||beat==='coat',adult=beat==='coat'||beat==='supper';
 // oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 41, limit 40); shrink it, never grow it
 useFrame(({scene},dt)=>{
  const body=marker.current?.parent;
  if(!body||!marker.current)return;
  const prior=action.time,t=action.time=reduced?3:action.time+Math.min(.08,dt);
  // The adult is the only Nell in these shots. She streams separately
  // from Harl, so wait for her own model, even after a slow first load.
  if((adult||beat==='glass'||beat==='wait')&&!action.model&&(action.lookup-=dt)<=0){
   // QuietRoad is turned sideways inside the exported scene. Its parent
   // carries the character's actual forward direction.
   action.model=scene.getObjectByName('QuietRoad_nell')?.parent??undefined;
   action.lookup=.25;
  }
  if(beat==='glass'){
   action.father??=windowHand(body,false);
   action.father(t);
   if(action.model)action.nell??=windowHand(action.model,true);
   action.nell?.(t);
   if(action.nell&&!reduced&&prior<1.69&&t>=1.69)stageSound('pane');
  }else if(beat==='seat'||beat==='laugh'){
   action.feet??=swingLegs(body);
   action.feet(t,reduced);
  }else if(prop.current){
   if(beat==='wait'&&action.model)action.restore??=leaveCoat(action.model);
   const actor=adult?action.model:body,frame=adult?marker.current:body;
   if(adult){
    // Follow her hands in world space as she walks up to take the plate.
    // The rig itself is scaled. This frame stays in metres.
    marker.current.visible=!!actor;
    if(!actor)return;
    const m=marker.current;
    body.worldToLocal(actor.getWorldPosition(m.position));
    body.getWorldQuaternion(m.quaternion).invert().multiply(actor.getWorldQuaternion(action.rotation));
    if(beat==='coat'){
     // Walk to the seat first. The idle frame of a loaded game is settled.
     if(reduced)action.seated=1;
     else if(Math.hypot(m.position.x,m.position.z)<.18)action.seated=Math.min(1,action.seated+Math.min(dt,.08)/.32);
     action.feet??=swingLegs(actor);
     if(action.seated>0)action.feet(t,true,smooth(action.seated));
    }
   }
   if(!actor)return;
   action.hands??=carry(actor,frame,coat);
   const height=1.135-(beat==='coat'?.154*smooth(action.seated):0)+(reduced?0:.012*Math.sin(2*t));
   action.hands(height);prop.current.position.y=height;
  }
 });
 return <group ref={marker}>{(coat||beat==='plate'||beat==='supper')&&<group ref={prop}>
  <SetPieces layout={coat?foldedCoat:meal}/>
 </group>}</group>;
}
