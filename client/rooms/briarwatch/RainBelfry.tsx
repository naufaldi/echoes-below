import {useLayoutEffect,useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import {Euler,Quaternion,Vector3,type Group} from 'three';
import type {Journey} from '../../../shared/journey';
import {pointJoint,reach} from '../../story-rig';
import {arrange,brass,oak,SetPieces} from '../SetPieces';
import {belfryBeat,clamp,cue,pivot,shear,throwPlaque,wrap} from './rim';

type Props={journey:Journey;reduced:boolean};
const plates=['I','II','III','IV','V','VI','VII'].map(n=>arrange(l=>{
 function stamp(tone:string,x:number,y:number,z:number,w:number,h:number,d:number,roll=0){
  l.put('box',tone,[x,y,z,w,h,d,0,0,roll],'distant');
 }
 stamp('#71391e',0,0,0,.232,.131,.095);
 for(const side of [-1,1])stamp('#e79e3b',0,.061*side,.031,.23,.018,.046);
 stamp('#ffcc6b',-.095,0,.05,.019,.019,.017,.785);
 for(let j=0;j<n.length;j++){
  const x=(j-(n.length-1)/2)*.046;
  if(n[j]==='V')for(const side of [-1,1])stamp('#ffe198',x+.014*side,0,.052,.014,.079,.012,-.38*side);
  else stamp('#ffe198',x,0,.052,.016,.073,.012);
 }
}));
const grip=arrange(l=>{
 l.rod('#b69368',[.72,3.13,-2.84],[.761,2.797,-2.37],.031);
 l.box(oak,.747,2.797,-2.403,1.207,.087,.097,.47);
 l.box(brass,.722,2.801,-2.39,.086,.108,.113,.47);
 l.rod('#b69368',[.226,2.796,-2.138],[.127,2.892,-2.373],.018);
 for(let i=0;i<4;i++)l.box(i%2?oak:'#d69253',1.293,2.821+i*.011,-2.681,.12+i*.023,.022,.027,.47,0,.37*i);
});
const brace=arrange(l=>l.rod(oak,[1.27,2.799,-2.68],[1.53,3.573,-2.97],.082));
const parcel=arrange(l=>{
 l.box('#204962',0,-.069,0,1.08,.118,.39);
 for(const side of [-1,1]){
  l.box('#366883',0,-.014,side*.149,1.082,.116,.127,0,-.34*side);
  l.box('#edb65d',0,.041,side*.106,1.08,.013,.017);
  l.box('#843521',.348*side,-.017,0,.042,.193,.404);
 }
});
const cord=arrange(l=>{
 for(const s of [-1,1])l.rod('#ffc260',[.229*s,-.08,.035],[.107*s,.008,-.108],.017);
});

// Only a new public beat starts a transition. A mounted result is settled,
// including when a model comes back from Suspense or motion is re-enabled.
function useBeat({journey,reduced}:Props){
 const to=belfryBeat(journey),previous=useRef(to);
 const scene=useMemo(()=>{
  const from=previous.current;
  return {from,to,time:from===to?2:0,settled:false,plates:plates.map((_,i)=>throwPlaque(i,from,to))};
 },[to]);
 useLayoutEffect(()=>{previous.current=to;},[to]);
 useFrame((_,dt)=>{scene.time=reduced?2:Math.min(2,scene.time+Math.min(dt,.08));},-1);
 return scene;
}
function Band({scene}:{scene:ReturnType<typeof useBeat>}){
 const row=useRef<Group>(null);
 useFrame(()=>{
  const pieces=row.current?.children;if(!pieces||scene.settled)return;
  scene.settled=scene.time===2;
  for(let i=0;i<7;i++)scene.plates[i](pieces[i],scene.time);
 });
 return <group ref={row}>{plates.map((layout,i)=><group key={i}><SetPieces layout={layout}/></group>)}</group>;
}
export function RainBelfry(props:Props){
 const scene=useBeat(props),bar=useRef<Group>(null),bundle=useRef<Group>(null);
 useFrame(()=>{
  const {split,release}=cue(scene.from,scene.to,scene.time);
  if(bar.current){
   shear(bar.current.quaternion,split);
   bar.current.rotateZ(release*(.83+.31*Math.sin(scene.time*8)*(1-clamp(scene.time/2))));
  }
  if(bundle.current)bundle.current.scale.setScalar(clamp((scene.time-.38)*2.5));
 });
 return <>
  {scene.to==='hanging'&&<SetPieces layout={brace}/>}
  <group position={pivot} ref={bar}><group position={[-pivot.x,-pivot.y,-pivot.z]}><SetPieces layout={grip}/></group></group>
  {scene.to!=='both'&&<Band scene={scene}/>}
  {scene.to==='proof'&&<group position={wrap} rotation-y={.48} ref={bundle}><SetPieces layout={parcel}/></group>}
 </>;
}

function perform(body:Group){
 const neck=body.getObjectByName('Neck'),hand=reach(body,'Left');
 const legs=['Right','Left'].map((side,i)=>{
  const hip=body.getObjectByName(side+'UpLeg'),knee=body.getObjectByName(side+'Leg'),ankle=body.getObjectByName(side+'Foot');
  if(!hip||!knee||!ankle)return;
  const lift=pointJoint(hip,knee),hook=pointJoint(knee,ankle);
  const toe=ankle.getObjectByName(side+'ToeBase'),shoe=toe&&pointJoint(ankle,toe);
  const upper=new Vector3(-.26,-.07,.32),lower=new Vector3(-.002-i*.166,-.27-i*.156,-.32-i*.17),forward=new Vector3(.47,-.32,1);
  return (t:number)=>{lift(upper,t);hook(lower,t);shoe?.(forward,t);};
 });
 const start=new Vector3(.712,.98,-2.474),hang=new Quaternion().setFromEuler(new Euler(0,.47,0));
 const rest=new Quaternion(),turn=new Quaternion(),axis=new Quaternion(),target=new Vector3(),pole=new Vector3(),glove=new Quaternion().setFromEuler(new Euler(.12,Math.PI,-Math.PI/2));
 return (scene:ReturnType<typeof useBeat>,necklace:Group|null)=>{
  const mark=body.parent!;
  const {split,release}=cue(scene.from,scene.to,scene.time);
  const rescued=scene.to==='people'||scene.to==='both';
  // The loose timber and the two palms rotate around the same rope end.
  shear(turn,split);
  body.position.copy(start).sub(pivot).applyQuaternion(turn).add(pivot).sub(mark.position);
  body.position.multiplyScalar(1-release);
  if(rescued){
   body.position.z+=4.27*release*(1-release);
   body.position.y+=.35*Math.sin(Math.PI*release);
  }
  axis.copy(mark.quaternion).invert();
  body.position.applyQuaternion(axis);
  body.quaternion.copy(axis).multiply(turn).multiply(hang).slerp(rest,release);
  if(split)for(const leg of legs)leg?.(clamp(split));
  if(!necklace)return;
  if(neck)body.worldToLocal(neck.getWorldPosition(necklace.position));
  else necklace.position.set(0,1.36,0);
  body.getWorldQuaternion(axis);
  hand?.(body.localToWorld(target.copy(necklace.position).add(pole.set(.194,-.165,.234))),pole.set(.55,-1,-.1).applyQuaternion(axis),axis.multiply(glove),release);
 };
}
export function KesBand({children,rig,resumed,...props}:Props&{children:ReactNode;rig:string;resumed:boolean}){
 const scene=useBeat({...props,reduced:props.reduced||resumed});
 const actor=useRef<Group>(null),necklace=useRef<Group>(null);
 const action=useRef<ReturnType<typeof perform>>(undefined);
 useLayoutEffect(()=>{if(actor.current)action.current=perform(actor.current);},[rig]);
 useFrame(()=>action.current?.(scene,necklace.current));
 return <group ref={actor}>{children}
  {scene.to==='both'&&<group ref={necklace}><SetPieces layout={cord}/><Band scene={scene}/></group>}
 </group>;
}
