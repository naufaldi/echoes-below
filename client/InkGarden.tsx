import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Sparkles} from '@react-three/drei';
import type {Group} from 'three';
import type {Scene} from '../shared/types';
import StudioProp from './StudioProp';
import {Halo,SetPieces,arrange,brass,iron,lamp} from './rooms/SetPieces';
import {geo,rand} from './rooms/kit';

const plinth=arrange(l=>{
 for(const x of [-.231,.231])for(const z of [-.22,.22])l.box('#623d34',x,.203,z,.063,.406,.063);
 l.box('#a16543',0,.418,0,.681,.074,.623);
 l.ring(brass,0,.477,0,.267,true);
});
const wick=arrange(l=>lamp(l,0,0,0,1.451));
function Wisp({reduced}:{reduced:boolean}){
 const mist=useRef<Group>(null);
 useFrame(({clock})=>{
  if(mist.current&&!reduced)mist.current.children.forEach((o,i)=>{
   const t=(clock.elapsedTime*.467+i*.2)%1;
   o.position.set(Math.sin(3.31*t+i)*t*.183,.948+t*.828,0);
   o.scale.setScalar((.104+t*.149)*Math.sin(t*Math.PI));
  });
 });
 return <group ref={mist}>
  {Array.from({length:5},(_,i)=><mesh key={i} position={[Math.sin(i)*.097,1.053+i*.127,0]} geometry={geo.rock} scale={.119+.012*i}>
   <meshBasicMaterial color="#554841" opacity={.198} transparent depthWrite={false}/>
  </mesh>)}
 </group>;
}
export default function InkGarden({state,reduced}:{state:NonNullable<Scene['inkGarden']>;reduced:boolean}){
 const garden=useMemo(()=>arrange(l=>{
  for(let i=0;i<9;i++){
   const x=(i%3-1)*.483,z=Math.floor(i/3)*.418-.421;
   const h=.791+rand(i+67)*.583;
   l.stem('#643e33',x,.138,z,.221,.256);l.stem('#301d24',x,.269,z,.201,.029);
   for(const y of [.039,.221])l.stem('#af6746',x,y,z,.226,.041);
   if(state.sleeved)l.stem('#bf873c',x,.446,z,.126,.391);
   for(let j=0;j<4;j++){
    const top=state.lanternTaken&&j%3?.45:Math.max(.475,h-rand(i+j)*.345);
    const a=i*1.82+j*1.571,tx=x+Math.cos(a)*.151,tz=z+Math.sin(a)*.173;
    l.rod(iron,[x,.263,z],[tx,top,tz],.016);
    if(top<.55)continue;
    const page=j%3===0;
    l.box(page?'#cabe8f':j===2?'#528773':'#22534d',tx,top+.078,tz,page?.155:.059,.347,.016,.277,0,j*.164-.221);
    if(page){
     for(let n=0;n<5;n++)l.box('#3c5144',tx+.005,top+.019+n*.038,tz+.013,n===4?.069:.101,.012,.006,.277);
    }
   }
  }
 }),[state.sleeved,state.lanternTaken]);
 return <>
  <group userData={{blocksLabels:true}} position={[-3,0,-1.5]}><SetPieces layout={garden}/></group>
  <group position={[-1,0,-2]}>
   <SetPieces layout={plinth}/>
   {!state.lanternTaken&&<>
    <StudioProp slot="archive-lantern" position={[0,.463,0]} height={.954} rotation={.61}><group position-y={.468}><SetPieces layout={wick}/></group></StudioProp>
    {!state.ready&&<Wisp reduced={reduced}/>}
    <Halo at={[0,.923,.049]} color="#ffb456" size={state.ready?3.67:2.416}/>
    <pointLight position={[0,1.173,.281]} color="#ffb469" intensity={state.ready?8.5:4.2} distance={4.814}/>
   </>}
  </group>
  {!reduced&&<Sparkles position={[-2.5,1.323,-2.477]} scale={[4.729,2.017,3.918]} count={32} size={2.667} opacity={.744} color="#ffec94" speed={.211}/>}
 </>;
}
