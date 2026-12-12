import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import type {Scene} from '../shared/types';
import StudioProp from './StudioProp';
import {chain,Instances,geo} from './rooms/kit';
import {arrange,SetPieces,brass,iron} from './rooms/SetPieces';

const plinth=arrange(l=>{
 l.box('#47403d',0,.103,-.17,2.58,.206,1.78);
 l.box('#887763',0,.217,-.17,2.67,.09,1.87);
 for(const side of [-1,1]){
  l.box(iron,side*1.08,.34,.421,.39,.21,.37);
  l.stem(brass,side*1.08,.457,.42,.082,.041);
  l.box('#776146',side*.859,.493,.387,.103,.271,.29);
  l.stem('#a87641',side*.91,.814,.518,.133,.23,Math.PI/2);
  l.stem(iron,side*.91,.814,.418,.204,.117,Math.PI/2);
 }
 l.box('#403a31',0,.448,.613,1.17,.51,.13,0,-.38);
 l.box('#b89257',0,.452,.696,1.14,.47,.042,0,-.38);
 for(let i=0;i<4;i++)l.box('#4f3829',-.04,.31+i*.089,.789-i*.036,i===3?.62:.82,.014,.021,0,-.38);
});
const links=chain(0,-.16,1.61,11.8);
const frame=arrange(l=>{
 for(const x of [-.925,.925])l.box(iron,x,1.72,-.16,.303,2.94,.37);
 for(const y of [.186,3.046])l.box(iron,0,y,-.16,2.17,.353,.62);
 for(const x of [-.925,.925])for(const y of [.186,3.046]){
  l.box('#846344',x,y,-.16,.395,.414,.65);
  l.stem(brass,x,y,.189,.077,.065,Math.PI/2);
 }
});
const block=arrange(l=>{
 l.box('#968369',0,.356,-.16,1.25,.712,.81);
 for(const x of [-.497,.497])for(const y of [.12,.601])l.box('#896442',x,y,-.159,.28,.23,.92);
 l.ring(iron,0,.852,-.16,.173);
 l.put('ring',iron,[0,1.149,-.16,.173,.173,.173,Math.PI/2]);
 l.ring(iron,0,1.412,-.16,.173);
});
const travel=(state:NonNullable<Scene['counterweight']>)=>({
 pawl:state.pawlReleased?.77:0, weight:state.weightSeated?.356:1.514, pin:state.locked?.938:1.39,
});

/** The fixed mount points also work with the bundled models. Keep the initial
 * transforms stable so React doesn't snap a moving part to its new target. */
export default function CounterweightMechanism({state,reduced,onSelect}:{state:NonNullable<Scene['counterweight']>;reduced:boolean;onSelect:()=>void}){
 const pawl=useRef<Group>(null),weight=useRef<Group>(null),pin=useRef<Group>(null);
 const target=travel(state),initial=useRef(target).current;
 useFrame((_,dt)=>{
  const blend=reduced?1:1-Math.exp(-dt*7.5);
  if(pawl.current)pawl.current.rotation.z+=(target.pawl-pawl.current.rotation.z)*blend;
  if(weight.current)weight.current.position.y+=(target.weight-weight.current.position.y)*blend;
  if(pin.current)pin.current.position.x+=(target.pin-pin.current.position.x)*blend;
 });
 return <group position={[2,0,-2]} rotation-y={.19} userData={{blocksLabels:true}} onClick={e=>{e.stopPropagation();onSelect();}}>
  <SetPieces layout={plinth}/>
  <group position={[0,.262,0]}>
   <StudioProp slot="counterweight-frame" position={[0,0,-.16]} height={3.24} rotation={-Math.PI/2}><SetPieces layout={frame}/></StudioProp>
   <group ref={weight} position={[0,initial.weight,0]}>
    <StudioProp slot="counterweight-block" position={[0,0,-.16]} height={1.58} rotation={-Math.PI/2}><SetPieces layout={block}/></StudioProp>
    <Instances parts={links} geometry={geo.link} color="#896346" roughness={.47} metalness={.58} shadow={false}/>
   </group>
   <group ref={pawl} position={[-.911,.548,.755]} rotation={[0,0,initial.pawl]}>
    <StudioProp slot="counterweight-pawl" position={[0,-.149,0]} height={1.34} rotation={-Math.PI/2}>
     <mesh position={[0,.52,0]} castShadow><boxGeometry args={[.128,1.078,.175]}/><meshStandardMaterial color={brass}/></mesh>
     <mesh position={[0,1.06,0]}><sphereGeometry args={[.147,12,8]}/><meshStandardMaterial color="#bc4240"/></mesh>
    </StudioProp>
    <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.067,.067,.436,8]}/><meshStandardMaterial color={brass}/></mesh>
   </group>
   <group ref={pin} position={[initial.pin,.548,.609]}>
    <StudioProp slot="counterweight-pin" position={[0,-.155,0]} height={.31} rotation={-2.03}>
     <mesh rotation-z={Math.PI/2}><cylinderGeometry args={[.063,.063,.68,8]}/><meshStandardMaterial color={brass} metalness={.6}/></mesh>
     <mesh position={[.34,0,0]}><sphereGeometry args={[.14,10,8]}/><meshStandardMaterial color={brass}/></mesh>
    </StudioProp>
   </group>
   {state.locked&&<mesh position={[.913,.553,.766]}><torusGeometry args={[.136,.028,6,20]}/><meshBasicMaterial color="#7efecb"/></mesh>}
  </group>
 </group>;
}
