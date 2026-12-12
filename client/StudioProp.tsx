import {useEffect,useMemo,type ReactNode} from 'react';
import {useGLTF} from '@react-three/drei';
import {Box3,Vector3,type Mesh} from 'three';
import IsolatedAsset from './IsolatedAsset';
import {localCast} from './character-preview';
import {Instances,type Vec3,type Part} from './rooms/kit';

type Props={slot:string;position:Vec3;height:number;rotation?:number;onModel?:(url:string)=>void;children?:ReactNode};
/** Clamp the origin to the footprint, not the pivot of a particular export. */
function ImportedProp({url,height,position,rotation=0,onModel}:Omit<Props,'slot'>&{url:string}){
 const {scene}=useGLTF(url);
 const {object,scale,offset}=useMemo(()=>{
  const object=scene.clone(true);
  object.traverse(o=>{if((o as Mesh).isMesh)o.castShadow=o.receiveShadow=true;});
  const box=new Box3().setFromObject(object),center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
  if(!(size.y>.001)||size.length()/size.y>12)throw Error('Invalid prop dimensions');
  return {object,scale:height/size.y,offset:[-center.x,-box.min.y,-center.z] as Vec3};
 },[scene,height]);
 useEffect(()=>onModel?.(url),[url,onModel]);
 return <group position={position} rotation-y={rotation} scale={scale} userData={{blocksLabels:true}}><group position={offset}><primitive object={object}/></group></group>;
}

/** Children are the permanent bundled scene. A missing local model leaves them intact. */
export default function StudioProp({slot,children,...placement}:Props){
 if(!import.meta.env.DEV||!localCast().includes(slot))return <>{children}</>;
 const url='/__echoes_character_review/'+slot+'.glb',fallback=<>{children}</>;
 return <IsolatedAsset id={slot} url={url} name="Scenery" position={placement.position} fallback={fallback} loading={fallback}><ImportedProp url={url} {...placement}/></IsolatedAsset>;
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
 if(!import.meta.env.DEV||!localCast().includes(slot))return <>{children}</>;
 const url='/__echoes_character_review/'+slot+'.glb';
 return <IsolatedAsset id={slot} url={url} name="Pines" position={[0,0,0]} fallback={children} loading={children}><Planted url={url} parts={parts}/></IsolatedAsset>;
}
