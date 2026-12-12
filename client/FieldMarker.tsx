import {Sparkles} from '@react-three/drei';
import type {Entity} from '../shared/types';
import StudioProp from './StudioProp';
import {WorldLabel} from './WorldLabels';
import {Model,Prop,Flame,Instances,geo,type Part} from './rooms/kit';

const fireStones:Part[]=Array.from({length:9},(_,i)=>{
 const a=Math.PI*2*i/9;
 return [Math.cos(a)*.375,.073,Math.sin(a)*.375,.149,.11,.133,a,.14,i*.4];
});
// The evidence is anchored at the same interaction point for movement, the
// camera and the label. Reuse props from that chapter, even with the studio off.
const finds:Record<string,[string,number,number]>={
 'archive-2':['archive-lantern',.81,.47],
 'archive-3':['archive-cabinet',1.04,-1.2],
 'archive-6':['archive-lantern',.81,.42],
 'market-2':['glassblower-cracked-lamp',.8,.57],
 'market-7':['market-auction-lectern',1.04,-1.33],
 'roots-1':['rootbound-living-lock',.92,-1.32],
 'roots-5':['rootbound-valve-wheel',.85,-1.3],
 'choir-1':['choir-stone-breath-pipe',1.18,.48],
 'choir-2':['choir-hanging-manuscript',.98,-1.44],
 'choir-8':['choir-six-socket-plinth',.54,.13],
 'depth-7':['resonance-seal',.99,-1.22]
};
function Evidence({room}:{room:string}){
 const lamp=<Model url="/assets/env/kenney-graveyard-kit/lantern-candle.glb" height={.84} position={[0,0,0]}/>;
 const find=finds[room];
 if(find)return <StudioProp slot={find[0]} height={find[1]} rotation={find[2]} position={[0,0,0]}>{lamp}</StudioProp>;
 if(['archive-1','market-4'].includes(room))return <Prop file="Bucket_83obI9bNun.glb" position={[0,0,0]} height={.55} rotation={-.35}/>;
 if(['archive-5','market-3'].includes(room))return <><Prop file="Pedestal_VE1kTjVgJf.glb" position={[0,0,0]} height={.64}/><Prop file="Skull_EAsVEJwsv7.glb" position={[0,.64,0]} height={.38} rotation={.4}/></>;
 if(['depth-2','market-1'].includes(room))return <><Prop file="Crate_SfJtdV8GDr.glb" position={[0,0,0]} height={.65}/><Prop file="Coin_Bag_iUpWtNWXI7.glb" position={[0,.65,0]} height={.37}/></>;
 if(['depth-1','choir-5'].includes(room))return <Model url="/assets/env/kenney-graveyard-kit/gravestone-decorative.glb" height={.95} position={[0,0,0]} rotation={.28}/>;
 if(['roots-6','choir-3'].includes(room))return <><Prop file="Small_Table_rAEBvfb1FT.glb" position={[0,0,0]} height={.65}/><Model url="/assets/env/kenney-graveyard-kit/detail-chalice.glb" position={[.14,.65,.03]} height={.32}/></>;
 if(['depth-5','depth-6','roots-7'].includes(room))return <Prop file="Chain_Coil.gltf" position={[0,0,0]} height={.28}/>;
 if(['archive-4','archive-7','archive-8','market-5','roots-4','roots-8','depth-8'].includes(room))return <><Prop file="Small_Table_rAEBvfb1FT.glb" position={[0,0,0]} height={.67}/><Model url="/assets/env/kaykit-archive/candle_triple.glb" height={.42} position={[-.26,.67,0]}/></>;
 return lamp;
}
function Landmark({entity,reduced,room}:{entity:Entity;reduced:boolean;room:string}){
 const {kind,id}=entity;
 if(kind==='npc'||id==='chain'||id==='index-console'||id.startsWith('infirmary-')||id.startsWith('ink-'))return null;
 if(kind==='camp')return <>
  <Instances parts={fireStones} geometry={geo.rock} color="#594d47" jitter={.43} shadow={false}/>
  <Flame size={1.14} position={[0,.34,0]} reduced={reduced}/>
  <Flame size={.63} position={[-.12,.22,.13]} reduced={reduced}/>
  <Flame size={.54} position={[.16,.22,0]} reduced={reduced}/>
  {!reduced&&<Sparkles count={21} color="#ffac4e" scale={[.8,1.38,.8]} position={[0,.83,0]} size={2.5} speed={.62}/>}
  <pointLight position={[0,1.2,0]} color="#ffac58" intensity={12} distance={7}/>
 </>;
 if(kind==='trap')return <Prop file="Trap_Door_PALqVBff9b.glb" position={[0,0,0]} height={.13}/>;
 if(kind==='seal')return <mesh position={[0,.65,0]} rotation={[Math.PI/4,0,Math.PI/4]}><octahedronGeometry args={[.35]}/><meshStandardMaterial color="#87ead3" emissive="#3db499" emissiveIntensity={1.5}/></mesh>;
 if(id==='supplies')return <Prop file="Chest_O72u4Drp8k.glb" position={[0,0,0]} height={.7} rotation={.3}/>;
 if(id==='maintenance')return <Prop file="Chain_Coil.gltf" position={[0,0,0]} height={.24}/>;
 if(id==='ledger')return <Prop file="Small_Table_rAEBvfb1FT.glb" position={[0,0,0]} height={.73}/>;
 if(id==='evidence')return <Evidence room={room}/>;
 return null;
}
export default function FieldMarker({entity,selected,onSelect,reduced,room}:{room:string;entity:Entity;selected:boolean;onSelect:()=>void;reduced:boolean}){
 const {kind,id,position}=entity,route=kind==='door'||kind==='exit',height=kind==='npc'?2.2:kind==='camp'?1.4:id==='tracks'?.58:id==='evidence'?1.44:1.1;
 const hue=selected?'#ffdfa0':route?'#ffe297':'#ffe5ac';
 return <group position={[position[0],entity.elevation??0,-position[1]]} onClick={e=>{e.stopPropagation();onSelect();}}>
  <Landmark room={room} entity={entity} reduced={reduced}/>
  {/* The whole footprint is clickable even when a clue is painted on the ground. */}
  <mesh rotation-x={-Math.PI/2} position={[0,.03,0]}><circleGeometry args={[.71,32]}/><meshBasicMaterial color={hue} transparent opacity={selected?.17:.045} depthWrite={false}/></mesh>
  <mesh rotation-x={-Math.PI/2} position={[0,.04,0]}><ringGeometry args={[selected?.645:.68,.7,40]}/><meshBasicMaterial color={hue} transparent opacity={selected?1:.47} depthWrite={false}/></mesh>
  {!reduced&&(selected||route||id==='tracks')&&<Sparkles count={17} color={hue} scale={[1.2,1.1,1.2]} position={[0,.59,0]} size={3} speed={.42}/>}
  <WorldLabel id={'entity:'+id} text={entity.name} priority={selected?100:20} position={[0,height,0]} onSelect={onSelect}/>
 </group>;
}
