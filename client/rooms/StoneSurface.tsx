import {useLoader} from '@react-three/fiber';
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import IsolatedAsset from '../IsolatedAsset';
import {Instances,type Part} from './kit';

type Paint='hillside'|'vaultfloor'|'cave';
type SlabProps={parts:Part[];color:string;jitter?:number;roughness?:number;metalness?:number;shadow?:boolean};
const url=(paint:Paint)=>'/assets/illustrations/'+paint+'.webp';

function usePaint(paint:Paint){
 const texture=useLoader(THREE.TextureLoader,url(paint));
 return useMemo(()=>{
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
  texture.anisotropy=4;
  return texture;
 },[texture]);
}

function PaintedGround({paint,color}:{paint:Paint;color:string}){
 const map=usePaint(paint);
 return <meshStandardMaterial map={map} vertexColors={paint==='hillside'} color={color} roughness={paint==='hillside'?.72:.94}/>;
}
export function GroundPaint({paint,color,fallback}:{paint:Paint;color:string;fallback:string}){
 const flat=<meshStandardMaterial color={fallback}/>;
 return <IsolatedAsset url={url(paint)} id={paint} name="Floor" position={[0,0,0]} fallback={flat} loading={flat}><PaintedGround paint={paint} color={color}/></IsolatedAsset>;
}

/** Project the same painting across an entire course of blocks. Independent tiles keep
 * their own transforms, seams, height variation and ordinary single instanced draw. */
function PaintedSlabs({color,jitter=.2,roughness=.92,metalness=0,...rest}:SlabProps){
 const map=usePaint('vaultfloor');
 const material=useMemo(()=>{
  const material=new THREE.MeshStandardMaterial({map,color,roughness,metalness});
  material.color.multiplyScalar(3.95);
  material.onBeforeCompile=shader=>{
   shader.uniforms.stoneVariation={value:jitter};
   shader.vertexShader='uniform float stoneVariation; varying float stoneValue;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec3 block=(instanceMatrix*vec4(position,1.)).xyz;
    vec2 projected=abs(normal.y)>.5 ? block.xz : abs(normal.x)>.5 ? block.zy : block.xy;
    vMapUv=.5+projected/16.;
    stoneValue=1.+stoneVariation*(fract(dot(instanceMatrix[3].xyz,vec3(12.27,5.718,6.93)))-.5);`);
   shader.fragmentShader='varying float stoneValue;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=stoneValue;');
  };
  return material;
 },[map,color,jitter,roughness,metalness]);
 useEffect(()=>()=>material.dispose(),[material]);
 return <Instances {...rest} color={color} material={material}/>;
}
export function StoneSlabs(props:SlabProps){
 const flat=<Instances {...props}/>;
 return <IsolatedAsset url={url('vaultfloor')} id="vaultfloor" name="Stone" position={[0,0,0]} fallback={flat} loading={flat}><PaintedSlabs {...props}/></IsolatedAsset>;
}
