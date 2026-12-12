import {Sparkles} from '@react-three/drei';
import type {Entity} from '../shared/types';
import SpeakingMask from './SpeakingMask';
import StudioProp from './StudioProp';
import CampHearth from './CampHearth';
import {arrange,SetPieces,woodTable,letter,brass,volume} from './rooms/SetPieces';
import {WorldLabel} from './WorldLabels';
import {Model,Prop,Flame,Instances,geo,type Part} from './rooms/kit';

const fireStones:Part[]=Array.from({length:9},(_,i)=>{
 const a=Math.PI*2*i/9;
 return [Math.cos(a)*.375,.073,Math.sin(a)*.375,.149,.11,.133,a,.14,i*.4];
});
// The evidence is anchored at the same interaction point for movement, the
// camera and the label. Reuse props from that chapter, even with the studio off.
const finds:Record<string,[string,number,number]>={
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
const cutPages=arrange(l=>{
 l.stem('#764430',0,.137,0,.332,.263);l.stem('#2b382c',0,.259,0,.315,.046);
 for(let j=0;j<17;j++){
  const x=.204*Math.cos(j*2.52),z=.223*Math.sin(j*2.52);
  l.stem('#355044',x,.377,z,.023,.176+.096*Math.sin(j));
 }
 for(let i=0;i<4;i++){
  const x=i*.114-.117,a=i*.157,z=.419-i*.035;
  l.box('#ccb584',x,.017+i*.016,z,.224,.014,.343,a);
  for(let j=0;j<5;j++)l.box('#4d493c',x-j*.027*Math.sin(a),.028+i*.016,z-j*.027*Math.cos(a),.151,.011,.009,a);
 }
});
const tallies=arrange(l=>{
 for(const y of [.079,.281,.948,1.21])l.stem(brass,0,y,0,.237,.064);
 l.stem('#4e4141',0,.618,0,.222,1.211);
 for(let i=0;i<13;i++){
  l.box('#efcf81',-.117,i*.074+.174,.214,i%4?.078:.134,.016,.023);
  if(i%4===0)l.box('#414c53',.057,i*.074+.174,.222,.126,.134,.044);
 }
 l.ring(brass,0,1.397,0,.251);
});
const triage=arrange(l=>{
 for(const x of [-.461,.461])l.box('#654230',x,.512,0,.093,1.023,.081);
 l.box('#6a493a',0,.868,0,1.136,.824,.078);
 l.box('#2b3938',0,.868,.05,1.033,.74,.04);
 for(let j=0;j<5;j++){
  const y=.641+j*.115;
  l.box('#f3deb0',-.23,y,.072,.296+.106*Math.cos(j*7),.02,.01);
  for(let i=0;i<j%3+2;i++)l.box('#c3b698',.098+.077*i,y,.073,.017,.052,.01,0,0,-.13);
 }
 l.stem('#a3a69f',.407,.52,.07,.065,.132);
 l.box('#8b2616',.426,.937,.085,.059,.294,.021);
 l.box('#8b2616',.426,.937,.084,.156,.05,.022);
});
function Evidence({room,broken,reduced}:{room:string;broken:boolean;reduced:boolean}){
 if(room==='archive-1')return <SetPieces layout={tallies}/>;
 if(room==='archive-2')return <SetPieces layout={cutPages}/>;
 if(room==='archive-4')return <SetPieces layout={triage}/>;
 if(room==='archive-5')return <SpeakingMask broken={broken} reduced={reduced}/>;
 if(room==='archive-7'||room==='archive-8')return <group scale={.756} rotation-y={.319}><SetPieces layout={ledger}/></group>;
 const lamp=<Model url="/assets/env/kenney-graveyard-kit/lantern-candle.glb" height={.84} position={[0,0,0]}/>;
 const find=finds[room];
 if(find)return <StudioProp slot={find[0]} height={find[1]} rotation={find[2]} position={[0,0,0]}>{lamp}</StudioProp>;
 if(room==='market-4')return <Prop file="Bucket_83obI9bNun.glb" position={[0,0,0]} height={.55} rotation={-.35}/>;
 if(room==='market-3')return <><Prop file="Pedestal_VE1kTjVgJf.glb" position={[0,0,0]} height={.64}/><Prop file="Skull_EAsVEJwsv7.glb" position={[0,.64,0]} height={.38} rotation={.4}/></>;
 if(['depth-2','market-1'].includes(room))return <><Prop file="Crate_SfJtdV8GDr.glb" position={[0,0,0]} height={.65}/><Prop file="Coin_Bag_iUpWtNWXI7.glb" position={[0,.65,0]} height={.37}/></>;
 if(['depth-1','choir-5'].includes(room))return <Model url="/assets/env/kenney-graveyard-kit/gravestone-decorative.glb" height={.95} position={[0,0,0]} rotation={.28}/>;
 if(['roots-6','choir-3'].includes(room))return <><Prop file="Small_Table_rAEBvfb1FT.glb" position={[0,0,0]} height={.65}/><Model url="/assets/env/kenney-graveyard-kit/detail-chalice.glb" position={[.14,.65,.03]} height={.32}/></>;
 if(['depth-5','depth-6','roots-7'].includes(room))return <Prop file="Chain_Coil.gltf" position={[0,0,0]} height={.28}/>;
 if(['market-5','roots-4','roots-8','depth-8'].includes(room))return <><Prop file="Small_Table_rAEBvfb1FT.glb" position={[0,0,0]} height={.67}/><Model url="/assets/env/kaykit-archive/candle_triple.glb" height={.42} position={[-.26,.67,0]}/></>;
 return lamp;
}
const ledger=arrange(l=>{
 woodTable(l,0,0,1.826,1.02,.744);
 for(let i=0;i<6;i++)letter(l,.467,.752+.028*i,-.152,i*.317,1.157);
 volume(l,-.587,.744,-.228,'#732821',-.24,1.24);
 l.stem(brass,-.461,.796,.074,.091,.115);l.stem('#fff2be',-.461,.956,.074,.051,.225);
 l.box('#682922',.072,.778,.14,.762,.054,.517);
 for(const side of [-1,1]){
  l.box('#f1cf93',.07+side*.179,.833,.14,.346,.073,.481,0,0,side*.066);
  for(let i=0;i<7;i++)l.box('#3d2b23',.07+side*.179,.875,.31-i*.054,.254,.009,.01,0,0,side*.066);
 }
 l.stem('#9e2d24',.318,.892,.288,.056,.024);
});
function Landmark({entity,reduced,room,broken}:{broken:boolean;entity:Entity;reduced:boolean;room:string}){
 const {kind,id}=entity;
 if(kind==='npc'||id==='chain'||id==='index-console'||id.startsWith('infirmary-')||id.startsWith('ink-'))return null;
 if(kind==='camp'&&room==='approach')return <CampHearth reduced={reduced}/>;
 if(kind==='camp')return <>
  <Instances parts={fireStones} geometry={geo.rock} color="#594d47" jitter={.43} shadow={false}/>
  <Flame size={1.14} position={[0,.34,0]} reduced={reduced}/>
  <Flame size={.63} position={[-.12,.22,.13]} reduced={reduced}/>
  <Flame size={.54} position={[.16,.22,0]} reduced={reduced}/>
  {!reduced&&<Sparkles count={21} color="#ffac4e" scale={[.8,1.38,.8]} position={[0,.83,0]} size={2.5} speed={.62}/>}
  <pointLight position={[0,1.2,0]} color="#ffac58" intensity={12} distance={7}/>
 </>;
 if(kind==='trap')return <Prop file="Trap_Door_PALqVBff9b.glb" position={[0,0,0]} height={.13}/>;
 if(kind==='seal'){
  const y=room==='bell'?1.055:.092;
  return <StudioProp slot="resonance-seal" height={1.2} position={[0,y,0]} rotation={-1.318}>
   <group position={[0,y+.6,0]} rotation-y={.26}>
    <mesh castShadow><torusGeometry args={[.513,.088,8,32]}/><meshStandardMaterial color="#d3974e" metalness={.61} roughness={.38}/></mesh>
    <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.477,.477,.182,24]}/><meshStandardMaterial color="#294853" metalness={.48} roughness={.41}/></mesh>
    {Array.from({length:6},(_,i)=><mesh key={i} position={[Math.cos(i*Math.PI/3)*.442,Math.sin(i*Math.PI/3)*.442,.109]} rotation-z={i*Math.PI/3}><octahedronGeometry args={[.061]}/><meshBasicMaterial color="#fff1a4"/></mesh>)}
    <mesh position={[0,0,.127]} rotation={[0,0,Math.PI/4]}><octahedronGeometry args={[.289]}/><meshStandardMaterial color="#87ead3" emissive="#3db499" emissiveIntensity={1.5}/></mesh>
   </group>
  </StudioProp>;
 }
 if(id==='supplies'||id==='cache')return <StudioProp slot="forgotten-chest" position={[0,0,0]} height={.758} rotation={-.27}><Prop file="Chest_O72u4Drp8k.glb" position={[0,0,0]} height={.7} rotation={.3}/></StudioProp>;
 if(id==='maintenance')return <Prop file="Chain_Coil.gltf" position={[0,0,0]} height={.24}/>;
 if(id==='ledger')return <SetPieces layout={ledger}/>;
 if(id==='evidence')return <Evidence room={room} broken={broken} reduced={reduced}/>;
 return null;
}
export default function FieldMarker({entity,selected,onSelect,reduced,room,broken=false}:{room:string;broken?:boolean;entity:Entity;selected:boolean;onSelect:()=>void;reduced:boolean}){
 const {kind,id,position}=entity,route=kind==='door'||kind==='exit',height=kind==='npc'?2.2:kind==='camp'?1.4:id==='chain'?3.86:id==='tracks'?.58:id==='evidence'?(room==='archive-5'?1.966:1.44):1.1;
 const hue=selected?'#ffdfa0':route?'#ffe297':'#ffe5ac';
 return <group position={[position[0],entity.elevation??0,-position[1]]} onClick={e=>{e.stopPropagation();if(e.delta<5)onSelect();}}>
  <Landmark broken={broken} room={room} entity={entity} reduced={reduced}/>
  {/* The whole footprint is clickable even when a clue is painted on the ground. */}
  <mesh rotation-x={-Math.PI/2} position={[0,.03,0]}><circleGeometry args={[.71,32]}/><meshBasicMaterial color={hue} transparent opacity={selected?.17:.045} depthWrite={false}/></mesh>
  <mesh rotation-x={-Math.PI/2} position={[0,.04,0]}><ringGeometry args={[selected?.645:.68,.7,40]}/><meshBasicMaterial color={hue} transparent opacity={selected?1:.47} depthWrite={false}/></mesh>
  {!reduced&&(selected||route||id==='tracks')&&<Sparkles count={17} color={hue} scale={[1.2,1.1,1.2]} position={[0,.59,0]} size={3} speed={.42}/>}
  <WorldLabel id={'entity:'+id} text={entity.name} priority={selected?100:20} position={[0,height,0]} onSelect={onSelect}/>
 </group>;
}
