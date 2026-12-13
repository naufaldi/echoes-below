import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Euler,Quaternion,SkinnedMesh,Vector3,type Group,type Object3D} from 'three';
import {reach} from '../../story-rig';
import {smooth,type Vec3} from '../kit';
import {arrange,SetPieces} from '../SetPieces';

type Props={beat:'caught'|'miss'|'both'|'people';anchor:Vec3;reduced:boolean;resumed:boolean};

// The gathered end overlaps the cuff. The other end is pinched at the cog.
const fold=arrange(l=>{
 l.box('#cb9c66',0,.022,0,.148,.164,.094);
 for(let i=-1;i<=1;i++){
  l.rod(i?'#dca96b':'#f5dbab',[i*.045,.026,0],[i*.019,1,0],.027);
  l.rod('#ffe1af',[i*.041,.041,.024],[i*.017,.986,.022],.009);
 }
});

const order=arrange(l=>{
 l.box('#ead6a6',0,-.16,0,.67,.32,.016);
 for(const x of [-.175,.175]){
  for(let i=0;i<4;i++)l.box('#714333',x,-.067-i*.042,.01,i===3?.131:.187,.01,.005);
 }
 l.box('#ac7046',0,-.261,.01,.535,.007,.005);
 // Two tooth marks break the raised lip of the mayor's seal.
 l.stem('#811b23',0,-.055,.013,.078,.024,Math.PI/2);
 l.stem('#d33223',0,-.055,.026,.063,.009,Math.PI/2);
 for(const x of [-.024,.024]){
  l.stem('#ff9f60',x,-.029,.032,.019,.006,Math.PI/2);
  l.stem('#321623',x,-.024,.036,.018,.006,Math.PI/2);
 }
});

const badge=arrange(l=>{
 for(const s of [-1,1]){
  l.box('#8e2439',s*.051,-.124,-.024,.077,.173,.014,0,0,s*.32);
  l.box('#ffcb58',s*.069,-.178,-.014,.077,.013,.005,0,0,s*.32);
 }
 l.stem('#a55921',0,0,0,.136,.041,Math.PI/2);
 l.stem('#ffcf59',0,0,.024,.132,.011,Math.PI/2);
 l.stem('#683620',0,0,.032,.107,.008,Math.PI/2);
 l.box('#ffdb76',0,0,.04,.153,.1,.012);
 for(const s of [-1,1])l.box('#884621',s*.037,.022,.048,.096,.014,.007,0,0,s*.625);
});

// The bind pose in night-clerk.glb has one continuous coat and shirt.
// Narrow the left sleeve to a bare arm and sample the neck's skin swatch.
// Keep seams sharp by giving each side of the torn edge its own UVs.
function tearSleeve(marker:Group){
 const mesh=marker.parent?.getObjectByName('Larkspur_clerk')?.getObjectByName('Body');
 if(!(mesh instanceof SkinnedMesh)||!mesh.geometry.index)return;
 const original=mesh.geometry,shirt=original.toNonIndexed();
 const {position:p,uv}=shirt.attributes;
 const shoulder=new Vector3(.127,.688,-.037),elbow=new Vector3(.216,.571,-.014),wrist=new Vector3(.288,.478,.036);
 const upper=elbow.clone().sub(shoulder).normalize(),lower=wrist.clone().sub(elbow).normalize();
 const v=new Vector3(),centre=new Vector3();
 for(let i=0;i<p.count;i+=3){
  let exposed=0;
  for(let j=i;j<i+3;j++){
   v.fromBufferAttribute(p,j);
   if(v.x<.136||v.y<.434)continue;
   v.sub(elbow);
   const axis=v.dot(lower)>0?lower:upper;
   const distance=v.dot(axis);
   if(distance<-.083||distance>.115)continue;
   centre.copy(axis).multiplyScalar(distance);
   const taper=smooth(distance,-.083,-.032)*(1-smooth(distance,.07,.115));
   v.lerp(centre,.34*taper).add(elbow);
   p.setXYZ(j,v.x,v.y,v.z);
   if(distance>-.064&&distance<.098)exposed++;
  }
  if(exposed>=2)for(let j=i;j<i+3;j++)uv.setXY(j,.51,.625);
 }
 mesh.geometry=shirt;
 return ()=>{mesh.geometry=original;shirt.dispose();};
}

function perform(body:Object3D,beat:Props['beat']){
 const wrist=body.getObjectByName('LeftHand'),elbow=body.getObjectByName('LeftForeArm'),head=body.getObjectByName('Head');
 const left=reach(body,'Left'),right=reach(body,'Right');
 if(!left||!right||!wrist||!elbow||!head)return;
 const facing=new Quaternion(),hand=new Quaternion(),rotation=new Quaternion(),turn=new Euler();
 const target=new Vector3(),pole=new Vector3(),end=new Vector3(),up=new Vector3(0,1,0);
 const move=(arm:NonNullable<ReturnType<typeof reach>>,x:number,y:number,z:number,rx:number,ry:number,rz:number,frame=body)=>{
  const palm=frame.getWorldQuaternion(hand).multiply(rotation.setFromEuler(turn.set(rx,ry,rz)));
  arm(frame.localToWorld(target.set(x,y,z)),pole.set(arm===left?.51:-.51,-1,-.08).applyQuaternion(facing),palm);
 };
 return (prop:Group,t:number,reduced:boolean,resumed:boolean,anchor:Vec3)=>{
  body.getWorldQuaternion(facing);
  const breath=reduced?0:.011*Math.sin(2.36*t);
  const offer=reduced||resumed?1:smooth(t,.53,1.21);
  if(beat==='both'){
   // Bite at the seal first, then lower the order into both hands.
   body.worldToLocal(head.localToWorld(prop.position.set(.088,.022,-.018)));
   prop.position.lerp(end.set(0,1.268+breath,.375),offer);
   prop.rotation.set(-.42+.22*offer,0,.085*(1-offer)+breath);
   move(right,-.39,-.15,-.095,Math.PI,Math.PI/2-.225,-Math.PI/2,prop);
   move(left,.39,-.15,-.095,Math.PI,-Math.PI/2+.225,Math.PI/2,prop);
  }else if(beat==='people'){
   prop.position.set(-.12-.03*offer,1.104+.085*offer+breath,.264+.175*offer);
   prop.rotation.set(-.23,.065,-.09+.14*offer+breath);
   move(right,-.068,-.11,-.095,.15,.21,-.24,prop);
   move(left,.42,.938+breath,.235,-.79,.31,Math.PI-.28);
  }else{
   const miss=beat==='miss',pull=reduced?0:.035*Math.sin(t*4.3);
   move(left,miss?.655:.574+pull,(miss?1.49:1.335)+breath,.14,1.23,.24,-.14);
   if(miss)move(right,-.37,1.297+breath,.22,.12,-.05,.42);
   // The wrist can run out of reach as the shoulders recoil. Stretch
   // the cloth from the actual cuff, never from the requested target.
   wrist.getWorldPosition(target).lerp(elbow.getWorldPosition(end),.22);
   body.worldToLocal(prop.position.copy(target));
   body.worldToLocal(end.fromArray(anchor)).sub(prop.position);
   prop.scale.y=end.length();
   prop.quaternion.setFromUnitVectors(up,end.normalize());
  }
 };
}

export default function ClerkGesture({beat,anchor,reduced,resumed}:Props){
 const marker=useRef<Group>(null),action=useMemo(()=>({time:0,play:undefined as ReturnType<typeof perform>}),[beat]);
 useLayoutEffect(()=>{
  const prop=marker.current;
  if(!prop?.parent)return;
  action.play=perform(prop.parent,beat);
  prop.visible=!!action.play;
  if(beat==='people'&&action.play)return tearSleeve(prop);
 },[action,beat]);
 useFrame((_,dt)=>{
  if(marker.current)action.play?.(marker.current,action.time+=Math.min(.075,dt),reduced,resumed,anchor);
 });
 return <group ref={marker}><SetPieces layout={beat==='both'?order:beat==='people'?badge:fold}/></group>;
}
