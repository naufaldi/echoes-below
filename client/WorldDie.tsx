import {diePocket} from './die-pocket';
import {makeTableDie} from './die-enamel';
import {witnessAt} from './StreetWitness';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import TextSprite from './TextSprite';
import {BufferGeometry,CanvasTexture,DoubleSide,Euler,Float32BufferAttribute,MeshBasicMaterial,Quaternion,SRGBColorSpace,Vector3,type Group,type Mesh,type PerspectiveCamera} from 'three';
import {actorHeight} from '../shared/visual-identity';
import type {PublicSave} from '../shared/types';
import type {NaturalEvent} from './audio-cues';

/** Already rolled on the server. Faces drive the physical dice. Kept is
 * withheld from the readout until the frame's normal reveal point. */
export interface WorldRoll {key:string;actorId:string;sides:number;faces:number[];rolling:boolean;kept:number|null;event?:NaturalEvent|null;}
const forward=new Vector3(0,0,1);
const noRaycast=()=>null;

// Thin compass engraving and a soft pool of shadow behind the solid.
function makeSetting(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
 const c=canvas.getContext('2d')!;c.translate(192,192);
 const glow=c.createRadialGradient(0,2,0,0,2,192);
 for(const [t,alpha] of [[0,.98],[.64,.87],[.75,.69],[.81,.32],[1,0]])glow.addColorStop(t,'rgba(3,12,26,'+alpha+')');
 c.fillStyle=glow;c.fillRect(-192,-192,384,384);
 c.strokeStyle='#f7d291be';c.fillStyle='#ffda95';c.lineWidth=1.6;
 for(let i=0;i<4;i++){
  c.beginPath();c.arc(0,0,148,.08,Math.PI/2-.08);c.stroke();
  c.beginPath();c.moveTo(0,155);c.lineTo(4.5,148);c.lineTo(0,141);c.lineTo(-4.5,148);c.fill();
  for(let j=1;j<12;j++){
   c.rotate(Math.PI/24);c.beginPath();c.moveTo(0,152);c.lineTo(0,j%3?155:161);c.stroke();
  }
  c.rotate(Math.PI/24);
 }
 const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;return map;
}
/** A sunburst for a twenty, fractured enamel for a one. The rays start
 * outside the die so even the first frame leaves the number unobscured. */
function Omen({win,still}:{win:boolean;still:boolean}){
 const mesh=useRef<Mesh<BufferGeometry,MeshBasicMaterial>>(null),age=useRef(0);
 const marks=useMemo(()=>{
  const triangles:number[]=[],n=win?24:11;
  for(let i=0;i<n;i++){
   const angle=2*Math.PI*(i+.375)/n;
   if(Math.sin(angle)>.8)continue; // keep the name clear
   const dot=(r:number,x:number)=>[r*Math.cos(angle)-x*Math.sin(angle),r*Math.sin(angle)+x*Math.cos(angle),0];
   const length=win?(i%3?.29:.52):.38+Math.sin(i*17)*.14;
   if(win){
    const a=dot(1.04,0),b=dot(1.14,.036),c=dot(1.04+length,0),d=dot(1.14,-.036);
    triangles.push(...a,...b,...c,...a,...c,...d);
   }else{
    const a=dot(1.025,-.034),b=dot(1.025,.029),c=dot(1.13,.086),d=dot(1.145,.04),e=dot(1.22,-.052),f=dot(1.23,-.016);
    triangles.push(...a,...b,...c,...a,...c,...d,...d,...c,...f,...d,...f,...e,...e,...f,...dot(1.04+length,.07),...c,...d,...dot(1.28,.17));
   }
  }
  const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(triangles,3));return geometry;
 },[win]);
 useFrame((_,delta)=>{
  if(!mesh.current)return;
  age.current+=delta;const t=still?1:Math.min(1,age.current/.65);
  mesh.current.scale.setScalar(1+(win?.093:.039)*Math.sin(t*Math.PI));
  mesh.current.material.opacity=.66+.34*(1-t);
 });
 return <mesh ref={mesh} raycast={noRaycast} geometry={marks}><meshBasicMaterial transparent toneMapped={false} depthWrite={false} fog={false} side={DoubleSide} color={win?'#ffda80':'#ff845e'}/></mesh>;
}
function Die({die,face,index,count,rolling,still}:{die:ReturnType<typeof makeTableDie>;face:number;index:number;count:number;rolling:boolean;still:boolean}){
 const mesh=useRef<Mesh>(null),age=useRef(0);
 const {target,axis,rollAxis}=useMemo(()=>{
  const sides=die.faces.length,tilt=sides===6?.285:sides===12?.135:.045;
  const target=new Quaternion().setFromEuler(new Euler(-tilt,tilt*.88,0)).multiply(die.landings[face-1]);
  return {target,axis:new Vector3(.73,index%2?-.59:.62,.21).normalize(),rollAxis:new Quaternion()};
 },[die,face,index]);
 const columns=Math.min(3,count),row=Math.floor(index/columns);
 const x=(index%columns-(Math.min(columns,count-row*columns)-1)/2)*2.12;
 const y=((Math.ceil(count/columns)-1)/2-row)*2.12;
 useFrame((_,dt)=>{
  const object=mesh.current;if(!object)return;
  age.current+=dt;
  if(still){object.visible=!rolling;object.quaternion.copy(target);object.position.set(x,y,0);return;}
  object.visible=true;
  if(rolling){
   const t=Math.min(1,age.current/1.25),drop=1-t;
   // A throw followed by two diminishing bounces. The final pose is a
   // rotation of the actual numbered polygon, never a label swap.
   const arc=(start:number,end:number,h:number)=>{const p=(t-start)/(end-start);return p<=0||p>=1?0:4*h*p*(1-p);};
   const bounce=arc(0,.57,.47)+arc(.57,.84,.154)+arc(.84,1,.04);
   object.position.set(x-(count>1?.09:.33)*drop*drop,y+bounce,.42*drop+.23*bounce);
   object.quaternion.copy(target).premultiply(rollAxis.setFromAxisAngle(axis,(14.76+index*.81)*drop**1.39));
   object.rotateZ(-1.12*drop*drop);
  }else{
   // Enter or a tap can bring the die down early.
   const finish=1-Math.exp(-dt*35);
   object.quaternion.slerp(target,finish);
   object.position.x+=(x-object.position.x)*finish;
   object.position.y+=(y-object.position.y)*finish;
   object.position.z*=1-finish;
  }
 });
 return <mesh ref={mesh} position={[x,y,0]} geometry={die.geometry} material={die.materials} dispose={null} raycast={noRaycast}/>;
}
type Props={roll:WorldRoll;save:PublicSave;reduced:boolean};
export default function WorldDie(props:Props){
 // Unsupported historical dice retain their exact text result in playback.
 if(!props.roll.faces.length)return null;
 return <TableRoll key={props.roll.key} {...props}/>;
}
function TableRoll({roll,save,reduced}:Props){
 const crossing=!!save.journey&&save.journey.stage!=='road',count=roll.faces.length;
 const tray=useRef<Group>(null),place=useRef<ReturnType<typeof diePocket>&{width:number;height:number}|null>(null);
 const actor=[...save.party,...save.enemies].find(a=>a.id===roll.actorId);
 const die=useMemo(()=>makeTableDie(roll.sides),[roll.sides]),shadow=useMemo(makeSetting,[]);
 useEffect(()=>()=>die.dispose(),[die]);useEffect(()=>()=>shadow.dispose(),[shadow]);
 const eye=useMemo(()=>new Vector3(),[]),turn=useMemo(()=>new Quaternion(),[]);
 const age=useRef(0),event=!roll.rolling?roll.event:null;
 useFrame(({size,camera},delta)=>{
  const root=tray.current;if(!root)return;
  const {width,height}=size,cam=camera as PerspectiveCamera;
  if(width<1||height<1)return;
  if(!place.current||place.current.width!==width||place.current.height!==height){
   const bounds=(x:number,y:number,z:number,h:number)=>{
    const p=new Vector3(x,y+h,z).project(camera),q=new Vector3(x,y,z).project(camera);
    return {x:width*(p.x+1)/2,top:height*(1-p.y)/2,bottom:height*(1-q.y)/2};
   };
   const bodies=[...save.party,...save.enemies].map(a=>bounds(a.position[0],0,-a.position[1],actorHeight(a)+.23));
   const witness=crossing&&save.journey?witnessAt(save.journey):null;
   if(witness)bodies.push(bounds(...witness.person.at,1.9));
   if(!crossing)for(const e of save.scene.entities){
    if(e.kind==='npc'||e.id==='chain')bodies.push(bounds(e.position[0],e.elevation??0,-e.position[1],e.id==='chain'?3.6:1.95));
   }
   const acting=actor?new Vector3(actor.position[0],actorHeight(actor),-actor.position[1]).project(camera):null;
   place.current={width,height,...diePocket(width,height,bodies,width*(1+(acting?.x??0))*.5,crossing,count)};
  }
  // Invert the camera's real projection, including HUD view offsets and zoom.
  const {x,y,unit}=place.current,m=cam.projectionMatrix.elements,distance=2.4;
  const local=eye.set((2*x/width-1+m[8])*distance/m[0],(1-2*y/height+m[9])*distance/m[5],-distance);
  root.position.copy(local).applyMatrix4(cam.matrixWorld);
  root.quaternion.copy(cam.quaternion).multiply(turn.setFromUnitVectors(forward,local.negate().normalize()));
  root.scale.setScalar(2*unit*distance/(height*m[5]));
  if(!roll.rolling)age.current+=delta;
  const u=die.uniforms;
  u.settle.value=roll.rolling?0:1;
  u.tint.value.set(1,event==='natural-1'?.135:.62,event==='natural-1'?.05:.14);
  u.flash.value=(event?.17:0)+(reduced||roll.rolling?0:(event?1:.42)*Math.exp(-age.current*6.3));
 });
 return <group ref={tray}>
  {roll.faces.map((face,i)=><Die key={i} die={die} face={face} index={i} count={count} rolling={roll.rolling} still={reduced}/>)}
  {count===1&&<mesh raycast={noRaycast} position={[0,0,-1.02]} visible={!reduced||!roll.rolling}><planeGeometry args={[3.16,3.16]}/><meshBasicMaterial map={shadow} transparent depthWrite={false} fog={false} toneMapped={false} color={event==='natural-1'?'#ff7a62':'#ffffff'}/></mesh>}
  {event&&<Omen win={event==='natural-20'} still={reduced}/>}
  {event&&<TextSprite text={event==='natural-20'?'Natural 20':'Natural 1'} color={event==='natural-20'?'#ffdc87':'#ffa27b'} position={[0,1.37,0]} height={.4}/>}
 </group>;
}
