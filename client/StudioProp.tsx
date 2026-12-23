import {useEffect,useMemo,type ReactNode,type RefCallback} from 'react';
import {useGLTF} from '@react-three/drei';
import {Box3,Vector3,type Group,type Mesh} from 'three';
import IsolatedAsset from './IsolatedAsset';
import {modelUrl} from './character-preview';
import {Instances,SceneInstances,type Vec3,type Part} from './rooms/kit';

type Props={slot:string;position:Vec3;height:number;rotation?:number;onModel?:(url:string)=>void;fit?:RefCallback<Group>;children?:ReactNode};
/** Clamp the origin to the footprint, not the pivot of a particular export. */
function footprint(object:Group){
 const box=new Box3().setFromObject(object),center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
 if(!(size.y>.001)||size.length()/size.y>12)throw Error('Invalid prop dimensions');
 return {nativeHeight:size.y,offset:new Vector3(-center.x,-box.min.y,-center.z)};
}
function ImportedProp({url,height,position,rotation=0,onModel,fit}:Omit<Props,'slot'>&{url:string}){
 const {scene}=useGLTF(url);
 const {object,scale,offset}=useMemo(()=>{
  const object=scene.clone(true);
  object.traverse(o=>{if((o as Mesh).isMesh)o.castShadow=o.receiveShadow=true;});
  const {nativeHeight,offset}=footprint(object);
  return {object,scale:height/nativeHeight,offset};
 },[scene,height]);
 useEffect(()=>onModel?.(url),[url,onModel]);
 return <group ref={fit} position={position} rotation-y={rotation} scale={scale} userData={{blocksLabels:true}}><group position={offset}><primitive object={object}/></group></group>;
}

/** Children are the permanent bundled scene. A missing model leaves them intact. */
export default function StudioProp({slot,children,...placement}:Props){
 const url=modelUrl(slot);if(!url)return <>{children}</>;
 const fallback=<>{children}</>;
 return <IsolatedAsset id={slot} url={url} name="Scenery" position={placement.position} fallback={fallback} loading={fallback}><ImportedProp url={url} {...placement}/></IsolatedAsset>;
}
type Placement=[x:number,y:number,z:number,height:number,yaw:number];
function FittedInstances({url,placements}:{url:string;placements:Placement[]}){
 const {scene}=useGLTF(url);
 const parts=useMemo(()=>{
  const {nativeHeight,offset}=footprint(scene),up=new Vector3(0,1,0);
  return placements.map<Part>(([x,y,z,height,yaw])=>{
   // Fold the inner footprint translation into the outer scale and yaw.
   const scale=height/nativeHeight,p=offset.clone().multiplyScalar(scale).applyAxisAngle(up,yaw);
   return [x+p.x,y+p.y,z+p.z,scale,scale,scale,yaw];
  });
 },[scene,placements]);
 return <SceneInstances scene={scene} parts={parts}/>;
}
export function StudioProps({slot,placements,children}:{slot:string;placements:Placement[];children?:ReactNode}){
 const url=modelUrl(slot),fallback=<>{children}</>;
 if(!url||!placements.length)return fallback;
 const [x,y,z]=placements[0];
 return <IsolatedAsset id={slot} url={url} name="Scenery" position={[x,y,z]} fallback={fallback} loading={fallback}><group userData={{blocksLabels:true}}><FittedInstances url={url} placements={placements}/></group></IsolatedAsset>;
}
function Planted({url,parts}:{url:string;parts:Part[]}){
 const {scene}=useGLTF(url);
 const mesh=scene.children[0] as Mesh;
 // A single mesh with a metre-high, bottom-centred pivot. Reject a mismatched import.
 if(scene.children.length!==1||!mesh?.isMesh||Array.isArray(mesh.material))throw Error('Expected a planted mesh');
 return <Instances parts={parts} geometry={mesh.geometry} material={mesh.material} color="#ffffff"/>;
}
export function StudioGrove({parts,children}:{parts:Part[];children:ReactNode}){
 const slot='briarwatch-pine';
 const url=modelUrl(slot);if(!url)return <>{children}</>;
 return <IsolatedAsset id={slot} url={url} name="Pines" position={[0,0,0]} fallback={children} loading={children}><Planted url={url} parts={parts}/></IsolatedAsset>;
}
