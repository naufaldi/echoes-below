import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal,useFrame,useThree} from '@react-three/fiber';
import {Color,Scene,Texture,type DirectionalLight,type Mesh,type Material} from 'three';
import IsolatedAsset,{prepareModel} from './IsolatedAsset';
import {arrivalModels,type Connection} from './room-arrival';
import ChapterOneRoom from './ChapterOneRooms';
import {chapterMood,type Mood} from './ChapterAtmosphere';

const rim=new Color('#9bcaff'),warm=new Color('#ffe4cb');
export function RoomLighting({mood,conversation=false,reduced=false}:{mood:Mood;conversation?:boolean;reduced?:boolean}){
 // Swing the existing rim light around to the speaker. No extra light or
 // change to the shader count when a conversation opens.
 const fill=useRef<DirectionalLight>(null),blend=useRef(0);
 useFrame((_,dt)=>{
  const target=conversation?1:0;
  if(!fill.current||blend.current===target)return;
  const next=target+(blend.current-target)*Math.exp(-dt*5.6);
  const amount=blend.current=reduced||Math.abs(target-next)<.002?target:next;
  fill.current.position.set(-2-amount*3,3,-6+amount*10);
  fill.current.color.lerpColors(rim,warm,amount);
 });
 return <><color attach="background" args={[mood.background]}/><fog attach="fog" args={[mood.background,...mood.fog]}/><ambientLight intensity={.5} color={mood.ambient}/>
 <hemisphereLight args={['#bbd2ff','#624849',1.22]}/>
 <directionalLight ref={fill} position={[-2,3,-6]} color="#9bcaff" intensity={1.58}/>
 <directionalLight position={[5,9,3]} intensity={2.85} color={mood.sun} castShadow shadow-normalBias={.019} shadow-mapSize={[1024,1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10}/></>;
}

/** Queue the stage's materials together. Waiting for individual shader links on
 * the first draw serialises the entire room on a cold WebGL context. */
export function PrepareScene({stage,exploring=false}:{stage:string;exploring?:boolean}){
 const {gl,camera,scene}=useThree();
 useLayoutEffect(()=>{gl.compile(scene,camera);},[gl,camera,scene,stage]);
 useEffect(()=>{
  if(!exploring)return;
  // Let the active scene and its first line go first. No object is mounted
  // and the player can move on immediately, even during a slow download.
  const timers=arrivalModels(stage,(navigator as Navigator&{connection?:Connection}).connection)
   .map((url,i)=>setTimeout(()=>{if(!document.hidden)prepareModel(url);},440+i*85));
  return()=>timers.forEach(clearTimeout);
 },[stage,exploring]);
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
