import {useMemo} from 'react';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import IsolatedAsset from './IsolatedAsset';
import {KitProp} from './SceneOnePrivatePreview';
import {noRaycast,rand} from './rooms/kit';

const url='/assets/expansion/Chest_O72u4Drp8k.glb';
const cacheAt: [number,number,number] = [4.6,0,.7];

function woodTexture() {
  const size=128, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const grain=228+15*Math.sin(y*.67+1.9*Math.sin(x*.058)+Math.sin(x*.15))+
      7*Math.sin(y*2.07+x*.052)+8*(rand(i+770)-.5);
    data.set([grain,grain,grain,255],i);
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

const grain=woodTexture();
const cacheFinish: Record<string,THREE.MeshStandardMaterial> = {
  Wood: new THREE.MeshStandardMaterial({name:'Weathered chest oak',color:'#6d4b2e',map:grain,bumpMap:grain,bumpScale:.012,roughness:.85}),
  DarkWood: new THREE.MeshStandardMaterial({name:'Dark chest edges',color:'#44321f',map:grain,bumpMap:grain,bumpScale:.009,roughness:.9}),
  Metal: new THREE.MeshStandardMaterial({name:'Aged chest straps',color:'#424139',metalness:.38,roughness:.77}),
};

function CacheModel() {
  const {scene}=useGLTF(url);
  const {object,scale,offset}=useMemo(()=>{
    const object=scene.clone(true);
    object.traverse(node=>{
      const mesh=node as THREE.Mesh;
      if(!mesh.isMesh)return;
      if(!Array.isArray(mesh.material))mesh.material=cacheFinish[mesh.material.name]??mesh.material;
      mesh.raycast=noRaycast;
      mesh.castShadow=true;
      mesh.receiveShadow=true;
    });
    const bounds=new THREE.Box3().setFromObject(object,true), center=bounds.getCenter(new THREE.Vector3());
    const scale=.8/Math.max(bounds.max.y-bounds.min.y,.001);
    const offset:[number,number,number]=[-center.x*scale,-bounds.min.y*scale,-center.z*scale];
    return {object,scale,offset};
  },[scene]);
  return <group position={cacheAt}>
    <group position={offset} scale={scale}><primitive object={object}/></group>
  </group>;
}

export function SceneOneCache() {
  const fallback = <IsolatedAsset url={url} name="Forgotten chest" id="approach-cache" position={[4.6,.8,.7]}>
    <CacheModel/>
  </IsolatedAsset>;
  return <group name="approach-weathered-cache">
    <KitProp name="forgotten-chest" position={cacheAt} extent={[1.28,.8,.82]} yaw={.14} fallback={fallback}/>
  </group>;
}
