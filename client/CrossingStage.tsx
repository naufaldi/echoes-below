import {Suspense,useLayoutEffect,type ReactNode} from 'react';
import {useThree} from '@react-three/fiber';
import {ContactShadows,Sparkles} from '@react-three/drei';
import {roomFor} from './rooms/registry';
import {ConversationFloor} from './rooms/CrossingFloor';
import {WatchCrossing} from './ChapterOneRooms';
import type {Journey} from '../shared/journey';
import type {PublicSave} from '../shared/types';

const hues=['#ffb56c','#68e9e1','#ff9442','#b7ff85','#f4b8ff','#88cfff','#ffce88'];
/** A conversation uses the same renderer and the same party as the dungeon. Their true
 * positions remain on the server. The camera is returned to the orbit rig on dismissal. */
export default function CrossingStage({journey,save,reduced,children}:{journey:Journey;save:PublicSave;reduced:boolean;children:ReactNode}){
 const {size,camera}=useThree(),scene=save.scene.id,{Room}=roomFor(scene);
 const {location,chapter,stage}=journey,hue=hues[stage==='vow'?6:chapter-1];
 useLayoutEffect(()=>{
  const original=camera.position.clone(),rotation=camera.quaternion.clone();
  const distance=Math.max(location?5.65:5.12,5.48*size.height/Math.max(1,size.width));
  camera.position.set(location==='barge'?.26:0,2.02,distance);
  camera.lookAt(0,1.37,0);
  return()=>{camera.position.copy(original);camera.quaternion.copy(rotation);};
 },[camera,size.width,size.height,location]);
 return <>
  <hemisphereLight args={['#e2f0ff','#6e5050',1.42]}/>
  <directionalLight color="#ffe3be" position={[3,6,5]} intensity={2.9} castShadow shadow-mapSize={[1024,1024]} shadow-camera-near={.1} shadow-camera-far={21} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={7} shadow-camera-bottom={-5} shadow-normalBias={.018}/>
  <directionalLight color="#bfdaff" position={[-4,2,4]} intensity={1.25}/>
  <directionalLight color={hue} position={[-2,3,-4]} intensity={4.2}/>
  <Suspense fallback={null}>
   {journey.guest?<ConversationFloor chapter={chapter} reduced={reduced}/>:chapter===1?<WatchCrossing journey={journey} reduced={reduced}/>:<Room scene={scene} save={save} reduced={reduced}/>}
  </Suspense>
  {children}
  {!reduced&&<Sparkles color={hue} count={44} scale={[6,3,4]} position={[0,1.5,-1.4]} size={2.2} opacity={.7} speed={.37}/>}
  <ContactShadows position={[0,.006,0]} opacity={.68} scale={8} blur={2.2} far={3} resolution={256} color="#070e1b"/>
 </>;
}
