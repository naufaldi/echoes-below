import {StoneSlabs} from './StoneSurface';
import {KitInstances,Flame,type Vec3,type Part} from './kit';

/** A transparent shadow receiver anchors the cast on the hand-painted landing. */
export function CrossingFloor(){
 return <mesh position={[0,-.008,0]} rotation-x={-Math.PI/2} receiveShadow>
  <planeGeometry args={[18,15]}/><shadowMaterial transparent opacity={.31} color="#081120" depthWrite={false}/>
 </mesh>;
}
export function Candlelight({at,reduced,color='#ffad58'}:{at:Vec3;reduced:boolean;color?:string}){
 const [x,y,z]=at;
 return <group position={[x,y,z]}>
  <KitInstances url="/assets/env/kaykit-archive/candle_triple.glb" parts={[[0,0,0,.54,.54,.54]]} shadow={false}/>
  <Flame position={[0,.38,0]} size={.32} reduced={reduced}/>
  <pointLight position={[0,.59,0]} color={color} distance={4.8} intensity={4.4}/>
 </group>;
}

const landing:Part[]=Array.from({length:6},(_,i)=>Array.from({length:10},(_,k)=>
 [(k-4.5+(i%2)*.5)*1.34,-.101,(i-2)*1.23,1.33,.2,1.22] as Part)).flat();
const ledge:Part[]=Array.from({length:10},(_,i)=>[(i-4.5)*1.34,0,-3.08,1.326,.24,.39]);
const tints=['#938366','#587e86','#9b6342','#93885f','#8484a8','#827073'];
export function ConversationFloor({reduced,chapter}:{reduced:boolean;chapter:number}){
 return <>
  <StoneSlabs parts={landing} color={tints[chapter-1]} roughness={.7} jitter={.13} shadow={false}/>
  <StoneSlabs parts={ledge} color="#827662" shadow={false}/>
  <Candlelight at={[-2.32,.12,-3.09]} reduced={reduced}/>
  <Candlelight at={[2.32,.12,-3.09]} reduced={reduced}/>
 </>;
}
