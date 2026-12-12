import {useLayoutEffect,useMemo,useRef,type ElementRef} from 'react';
import {OrbitControls} from '@react-three/drei';
import {useThree} from '@react-three/fiber';
import type {PerspectiveCamera} from 'three';

/** Frame in metres at the actors' plane. Players can move from a three-quarter
 * tabletop view to a close conversation without changing a character's position. */
export default function StageLens({view,subject,reduced,mark}:{mark?:{at:[number,number,number];turn:number};view:'arrival'|'table'|'closer'|'chapter';subject:string;reduced:boolean}){
 const {size,camera}=useThree(),controls=useRef<ElementRef<typeof OrbitControls>>(null);
 const title=view==='arrival',book=view==='chapter',close=view==='closer';
 const mobile=size.width/size.height>1.19&&size.height<460;
 const witness=close?mark:undefined,[x,y,z]=witness?.at??[0,0,0],turn=witness?.turn;
 const target=useMemo<[number,number,number]>(()=>title?[0,1.77,-1.1]:turn!==undefined?[x,y+1.04,z]:close?[0,1.07,.42]:book?[-.68,1.32,-1.57]:[-.17,1.02,-.78],[title,book,close,x,y,z,turn]);
 const fov=title?38:close?35:book?28:26;
 const span=Math.max(title?5.36:witness?2.946:close?3.49:book?7.71:mobile?5.99:6.25,(title?6.69:witness?3.89:close?4.82:book?8.26:5.98)*size.height/Math.max(size.width,1));
 const distance=span/(2*Math.tan(fov*Math.PI/360));
 useLayoutEffect(()=>{
  const cam=camera as PerspectiveCamera,position=cam.position.clone(),angle=cam.quaternion.clone(),was=cam.fov;
  const pitch=title?.093:turn!==undefined?.219:close?.145:book?.34:.49;
  const yaw=turn??(title?.251:close?.349:book?.365:.562);
  const flat=distance*Math.cos(pitch);
  cam.fov=fov;cam.updateProjectionMatrix();
  cam.position.set(target[0]+flat*Math.sin(yaw),target[1]+distance*Math.sin(pitch),target[2]+flat*Math.cos(yaw));
  cam.lookAt(...target);
  if(controls.current){controls.current.target.set(...target);controls.current.update();}
  return()=>{cam.position.copy(position);cam.quaternion.copy(angle);cam.fov=was;cam.updateProjectionMatrix();};
 },[subject,target,size.width,size.height,distance,fov,title,close,book,camera,turn]);
 return <OrbitControls ref={controls} enablePan={false} target={target} enabled={!book}
  enableZoom={!title} enableDamping={!reduced} dampingFactor={.14} rotateSpeed={.58} zoomSpeed={.72}
  minDistance={distance*.74} maxDistance={distance*1.26}
  minPolarAngle={title?1.12:.62} maxPolarAngle={1.51}
  minAzimuthAngle={title?-.12:-.6} maxAzimuthAngle={title?.62:1.15}/>;
}
