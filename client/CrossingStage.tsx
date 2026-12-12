import {Suspense,type ReactNode} from 'react';
import {Sparkles} from '@react-three/drei';
import {roomFor} from './rooms/registry';
import {WatchCrossing} from './ChapterOneRooms';
import {closeMark} from './StreetWitness';
import StageLens from './StageLens';
import type {Journey} from '../shared/journey';
import type {PublicSave} from '../shared/types';

const hues=['#ffb56c','#68e9e1','#ff9442','#b7ff85','#e2acff','#88cfff','#ffce88'];
const mist=['#627088','#193d4c','#56291e','#233634','#312d58','#1a2d47','#99725b'];
/** The conversation and the dungeon share their canvas, cast, light rig and shadow map.
 * The view orbits the current place even as a letter or skill check changes its state. */
export default function CrossingStage({journey,save,reduced,children,closer,chapterView}:{journey:Journey;save:PublicSave;reduced:boolean;children:ReactNode;closer:boolean;chapterView?:boolean}){
 const scene=save.scene.id,{Room}=roomFor(scene),{location,chapter,stage,stop,guest}=journey;
 const index=stage==='vow'?6:chapter-1,hue=hues[index],sky=chapter===1||stage==='vow';
 const subject=scene+'-'+(location??stop??guest?.name??stage);
 return <>
  <StageLens mark={closer?closeMark(journey):undefined} view={chapterView?'chapter':closer?'closer':'table'} subject={subject} reduced={reduced}/>
  <color attach="background" args={[mist[index]]}/>
  <fog attach="fog" args={[mist[index],sky?14:13,sky?45:29]}/>
  <hemisphereLight args={['#bdd5ff','#846b54',.83]}/>
  <directionalLight color={chapter===1&&!location?'#cddffe':'#ffe4bf'} position={[3,6,5]} intensity={2.19} castShadow shadow-mapSize={[1024,1024]} shadow-camera-near={.1} shadow-camera-far={23} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={7} shadow-camera-bottom={-5} shadow-normalBias={.018}/>
  <directionalLight color="#b8dbff" position={[-4,2,4]} intensity={.78}/>
  <directionalLight color={hue} position={[-2,3,-4]} intensity={2.68}/>
  <directionalLight color="#ffe6ce" position={[1.5,1.5,6.34]} intensity={.78}/>
  <Suspense fallback={null}>
   {chapter===1?<WatchCrossing journey={journey} reduced={reduced}/>:<Room scene={scene} save={save} reduced={reduced}/>}
  </Suspense>
  {children}
  {!reduced&&<Sparkles color={hue} count={46} scale={[7,3.7,5.8]} position={[0,1.79,-1.4]} size={2.4} opacity={.68} speed={.33}/>}
 </>;
}
