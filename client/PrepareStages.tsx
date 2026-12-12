import {useEffect,useLayoutEffect,useState} from 'react';
import {createPortal,useThree} from '@react-three/fiber';
import {Scene,Texture,type Mesh,type Material} from 'three';
import IsolatedAsset from './IsolatedAsset';
import ChapterOneRoom from './ChapterOneRooms';
import {chapterMood,type Mood} from './ChapterAtmosphere';

export function RoomLighting({mood}:{mood:Mood}){
 return <><color attach="background" args={[mood.background]}/><fog attach="fog" args={[mood.background,...mood.fog]}/><ambientLight intensity={.5} color={mood.ambient}/>
 <hemisphereLight args={['#bbd2ff','#624849',1.22]}/>
 <directionalLight position={[-2,3,-6]} color="#9bcaff" intensity={1.58}/>
 <directionalLight position={[5,9,3]} intensity={2.85} color={mood.sun} castShadow shadow-normalBias={.019} shadow-mapSize={[1024,1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10}/></>;
}

/** Queue the stage's materials together. Waiting for individual shader links on
 * the first draw serialises the entire room on a cold WebGL context. */
export function PrepareScene({stage}:{stage:string}){
 const {gl,camera,scene}=useThree();
 useLayoutEffect(()=>{gl.compile(scene,camera);},[gl,camera,scene,stage]);
 return null;
}

/** Compile the hillside in the existing renderer while the party is on the
 * cover. The separate scene is never drawn, picked or added to the main scene. */
export function PrepareArrival(){
 const {gl,camera}=useThree();
 const [landing,setLanding]=useState<Scene>();
 useEffect(()=>{
  const start=setTimeout(()=>setLanding(new Scene()),850);
  return()=>clearTimeout(start);
 },[]);
 useEffect(()=>{
  if(!landing)return;
  let job=0;
  const prepare=()=>{
   gl.compile(landing,camera);
   const maps=new Set<Texture>();
   landing.traverseVisible(o=>{
    const mesh=o as Mesh;if(!mesh.isMesh)return;
    const list:Material[]=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    for(const material of list)for(const entry of Object.values(material))if(entry instanceof Texture&&!entry.isRenderTargetTexture)maps.add(entry);
   });
   // Queue one texture per frame. A single large upload can interrupt a class change.
   const tasks:(()=>void)[]=[...maps].map(map=>()=>gl.initTexture(map));
   const ctx=gl.getContext(),parallel=ctx.getExtension('KHR_parallel_shader_compile');
   if(parallel)for(const program of gl.info.programs??[])tasks.push(()=>{
    if(gl.info.programs?.includes(program)&&ctx.getProgramParameter(program.program,parallel.COMPLETION_STATUS_KHR))program.getUniforms();
   });
   const tick=()=>{
    if(ctx.isContextLost())return;
    tasks.shift()?.();
    if(tasks.length)job=requestAnimationFrame(tick);
   };
   job=requestAnimationFrame(tick);
  };
  // Allow optional local props to replace the bundled fallbacks before the second pass.
  const finish=setTimeout(prepare,710);
  return()=>{clearTimeout(finish);cancelAnimationFrame(job);};
 },[landing,gl,camera]);
 return landing?createPortal(<IsolatedAsset id="arrival" name="Approach" url="approach" position={[0,0,0]} fallback={<></>} loading={<></>}>
  <RoomLighting mood={chapterMood('approach')}/>
  <pointLight/>{/* The campfire is normally supplied by its interaction marker. */}
  <ChapterOneRoom scene="approach" reduced/>
  <PrepareScene stage="approach"/>
 </IsolatedAsset>,landing):null;
}
