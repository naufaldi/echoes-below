import {type ReactNode,useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {Sparkles} from '@react-three/drei';
import {actorHeight} from '../shared/visual-identity';
import StudioProp from './StudioProp';
import PaperWren from './PaperWren';
import type {Exhibit,Page} from './CastBook';

export interface Display {view:Exhibit;page:Page;onModel:(url:string)=>void}
/** Keep the light fixed and turn the actual rig. The camera goes back to its previous
 * transform on exit, including when a narrow browser was resized in the book. */
export default function CastStage({display,reduced,children}:{display:Display;reduced:boolean;children:ReactNode}){
 const {view,page,onModel}=display,{camera,size}=useThree(),close=view.closeUp;
 const actor=page.actor,height=actor?2.16:page.height??2,ratio=size.width/Math.max(1,size.height);
 const wide=page.prop&&height<1.6,radius=wide?1.59:1.03;
 useLayoutEffect(()=>{
  const original=camera.position.clone(),rotation=camera.quaternion.clone();
  const distance=Math.max(4.12,(wide?5.22:3.76)/ratio),y=height*(close?.73:.47);
  camera.position.set(0,y+(close?.18:wide?1.27:.7),distance*(close?.62:1));camera.lookAt(0,y,0);
  return()=>{camera.position.copy(original);camera.quaternion.copy(rotation);};
 },[camera,ratio,height,close,wide]);
 return <>
  <hemisphereLight args={['#e6f3ff','#ad836f',1.48]}/>
  <directionalLight position={[2.5,6,3.3]} color="#ffe3be" intensity={3.2} castShadow shadow-mapSize={[1024,1024]} shadow-camera-near={.1} shadow-camera-far={15} shadow-camera-left={-2.3} shadow-camera-right={2.3} shadow-camera-top={2.8} shadow-camera-bottom={-2.3} shadow-normalBias={.012}/>
  <directionalLight position={[-5,2,2]} color="#b4d4ff" intensity={1.55}/>
  <directionalLight position={[3,3,-4]} color="#ffbf65" intensity={4.4}/>
  {!reduced&&<Sparkles count={38} position={[0,1,.1]} scale={[5,2.6,2.4]} color="#ffe3ab" size={2} opacity={.62} speed={.12}/>}
  <group rotation-y={view.angle*Math.PI/180} scale={actor?height/actorHeight(actor):1}>
   {children}
   {page.prop==='paper-wren'?<PaperWren at={[0,1.034,0]} turn={-.554} size={2.36} reduced={reduced} mark="map"/>:page.prop&&<StudioProp slot={page.prop} rotation={page.prop==='broken-supply-cart'?.83:page.prop==='wayfarer-shelter'?-.52:0} height={height} onModel={onModel} position={[0,0,0]}/>}
  </group>
  <group position={[0,-.08,0]}>
   <mesh receiveShadow><cylinderGeometry args={[radius,radius+.045,.15,80]}/><meshStandardMaterial color="#25344a" metalness={.26} roughness={.72}/></mesh>
   <mesh position-y={-.036}><cylinderGeometry args={[radius+.044,radius+.055,.025,80]}/><meshStandardMaterial color="#a97836" metalness={.52} roughness={.43}/></mesh>
   <mesh position-y={.076} rotation-x={-Math.PI/2}><ringGeometry args={[radius-.055,radius-.04,80]}/><meshStandardMaterial color="#be9252" metalness={.38} roughness={.58}/></mesh>
  </group>
 </>;
}
