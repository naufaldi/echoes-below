import {useCallback,useEffect,useState} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import {reviewModels} from './release-media.js';

// GLTFLoader owns these resources exclusively. Removing a primitive alone
// leaves GPU buffers and decoded bitmaps alive across the review queue.
function disposeModel(root:THREE.Object3D){
 const resources=new Set<THREE.BufferGeometry|THREE.Material|THREE.Texture|THREE.Skeleton>();
 root.traverse(node=>{
  if(node instanceof THREE.SkinnedMesh)resources.add(node.skeleton);
  if(!(node instanceof THREE.Mesh||node instanceof THREE.Line||node instanceof THREE.Points))return;
  resources.add(node.geometry);
  for(const material of [node.material].flat()){
   resources.add(material);
   for(const value of Object.values(material))if(value instanceof THREE.Texture)resources.add(value);
  }
 });
 for(const resource of resources){
  if(resource instanceof THREE.Texture)resource.image?.close?.();
  resource.dispose();
 }
}
function Audit({report}:{report:(line:string)=>void}){
 const {gl,camera,scene}=useThree();
 useEffect(()=>{
  let cancelled=false;
  async function run(){
   const response=await fetch('/assets/audit-index.json');
   if(!response.ok)throw Error('Audit index HTTP '+response.status);
   for(const file of reviewModels(await response.json())){
    if(cancelled)return;
    const group=new THREE.Group(),manager=new THREE.LoadingManager();
    let dependencyFailed=false,shaderFailed=false;
    manager.onError=()=>{dependencyFailed=true;};
    const previous=gl.debug.onShaderError;
    try{
     const asset=await new GLTFLoader(manager).loadAsync(file);
     group.add(asset.scene);
     if(cancelled)return;
     if(dependencyFailed)throw Error('Model dependency failed to load');
     const bounds=new THREE.Box3().setFromObject(asset.scene),size=bounds.getSize(new THREE.Vector3());
     if(!size.toArray().every(Number.isFinite)||size.y<=0)throw Error('Invalid model bounds');
     asset.scene.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-1);
     group.scale.setScalar(3/Math.max(size.x,size.y,size.z));
     const mixer=new THREE.AnimationMixer(asset.scene);
     for(const clip of asset.animations){
      mixer.clipAction(clip).play();mixer.update(.25);asset.scene.updateMatrixWorld(true);
      asset.scene.traverse(node=>{if(!node.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid animation transform');});
      mixer.stopAllAction();
     }
     gl.debug.onShaderError=(...args)=>{shaderFailed=true;previous?.(...args);};
     await gl.compileAsync(group,camera,scene);
     if(cancelled)return;
     scene.add(group);
     gl.render(scene,camera);
     if(shaderFailed||gl.getContext().isContextLost())throw Error('Shader compilation or WebGL context failed');
     report(`PASS ${file} · ${asset.animations.length} clips · textures loaded, shaders compiled`);
     await new Promise(resolve=>setTimeout(resolve,150));
    }catch(e){
     if(!cancelled)report(`FAIL ${file} · ${e instanceof Error?e.message:'Unknown failure'}`);
    }finally{
     gl.debug.onShaderError=previous;
     group.removeFromParent();
     disposeModel(group);
    }
   }
   if(!cancelled)report('AUDIT COMPLETE');
  }
  void run().catch(e=>{if(!cancelled)report('FAIL '+String(e));});
  return()=>{cancelled=true;};
 },[gl,camera,scene,report]);
 return <><ambientLight intensity={2}/><directionalLight position={[3,5,4]} intensity={3}/><OrbitControls/></>;
}
export default function AssetReview(){
 const [results,setResults]=useState<string[]>([]);
 const report=useCallback((line:string)=>setResults(lines=>[...lines,line]),[]);
 return <main style={{height:'100vh',display:'grid',gridTemplateColumns:'1fr 1fr',background:'var(--surface-0)',color:'var(--text-primary)'}}><section style={{overflow:'auto',padding:24}}><h1>Asset runtime audit</h1><p>Every shipped model: texture loading, finite bounds, shader compilation and animation sampling. Visual quality still requires inspection.</p><a href="/">Return to adventure</a><div role="status">{results.at(-1)}</div>{results.map((r,i)=><p key={i}>{r}</p>)}</section><Canvas camera={{position:[4,3,5]}}><Audit report={report}/></Canvas></main>;}
