import {lazy,Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState,type ComponentType,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import type {Actor} from '../shared/types';
import type {Journey} from '../shared/journey';
import {demoActor} from './CastBook';
import type {Vec3} from './rooms/kit';
import type {StoryPose} from './character-performance';
import {aftermath,animalAt,pilotMark,shoal,underSail} from './crossing-memories';
import {freed,residentAt,siteResident} from './crossing-residents';
import {residentWalk,walker,type Walk} from './resident-walk';
import {familyMoment} from './family-moments';
import {KesBand} from './rooms/briarwatch/RainBelfry';
import {bite,officeBeat} from './rooms/briarwatch/sorter';

const ClerkGesture=lazy(()=>import('./rooms/briarwatch/ClerkGesture'));
const Farewell=lazy(()=>import('./rooms/DrownedArchive').then(room=>({default:room.Farewell})));
const Blackbird=lazy(()=>import('./OrchardPerch'));
const Spaniel=lazy(()=>import('./Whistle'));
const Recover=lazy(()=>import('./WitnessGesture'));
const FamilyGesture=lazy(()=>import('./FamilyGesture'));

export {residentAt,witnessAt} from './crossing-residents';
type Cast={actor:Actor;selected:boolean;face:[number,number];onSelect:()=>void;labelMode:'none';reduced:boolean;talking?:boolean;pose?:StoryPose|'walk';onModel?:(url:string)=>void};
/** Frame the person and the device they are touching together. */
export function closeMark(j:Journey){
 if(j.stop==='roost')return {at:[-1.056,.275,-2.54] as Vec3,turn:.33};
 if(j.stop==='junction'){
  // On release Nell receives the two spare sheets at the third threshold.
  if(j.delivery&&'mark' in j.delivery&&j.delivery.reply==='stranded')return {at:[.337,-.476,-2.133] as Vec3,turn:.075};
  const seal=j.delivery&&'mark' in j.delivery?j.delivery.mark:undefined;
  return {at:[-1.173+(seal==='wing'?-.79:seal==='key'?.79:0),-.212,-2.42] as Vec3,turn:.103};
 }
 if(j.stop==='observatory')return {at:[-.755,.145,-2.149] as Vec3,turn:.395};
 if(j.guest?.name==='The glassblower')return {at:[1,0,.1] as Vec3,turn:-.04};
 const family=familyMoment(j);
 if(family)return family.focus;
 if(j.location==='orchard'&&aftermath(j)==='gone')return {at:[.049,.016,-2.142] as Vec3,turn:.019};
 if(j.location==='post'&&aftermath(j)==='gone')return {at:[-1.626,.04,-2.247] as Vec3,turn:-.318};
 const witness=residentAt(j);
 if(!witness)return;
 const {person,place,free}=witness;
 const stays=aftermath(j);
 if(stays==='shore')return {at:[shoal[0],shoal[1]-.124,shoal[2]] as Vec3,turn:.308};
 if(typeof stays==='object')return {at:stays.at,turn:stays.yaw};
 if(underSail(j))return {at:[pilotMark[0]-.18,-.36,pilotMark[2]] as Vec3,turn:.42};
 if(animalAt(j)==='dog')return {at:[-.916,-.231,-1.212] as Vec3,turn:.51};
 if(place==='orchard'&&animalAt(j))return {at:[witness.at[0]+.247,-.031,witness.at[2]+.18] as Vec3,turn:.23};
 if(free)return {at:freed,turn:.87};
 const x=place==='post'?1.041:place==='belfry'?-.55:place==='press'?-.69:place==='mint'?-.59:0;
 const at:Vec3=[person.at[0]+x,person.at[1]+(place==='barge'?.336:place==='post'?.154:0),person.at[2]];
 const turn=place==='post'?.6:place==='belfry'?.357:place==='mint'?.18:place==='press'?.14:place==='switch'?.21:Math.max(.18,person.yaw);
 return {at,turn};
}
/** Mounted only while somebody is on their way. Run ahead of the gestures, so
 * hands and props are placed from this frame's mark. */
function Stride({walk,frame,onArrive}:{walk:Walk;frame:RefObject<Group|null>;onArrive:(key:string)=>void}){
 const step=useMemo(()=>walker(walk),[walk]),there=useRef(false);
 useFrame((_,dt)=>{
  if(there.current||!frame.current)return;
  there.current=step(frame.current,dt);
  if(there.current)onArrive(walk.key);
 },-1);
 // Turning on reduced motion midway puts them straight on the final mark.
 useLayoutEffect(()=>()=>{frame.current?.position.set(...walk.path[walk.path.length-1]);if(frame.current)frame.current.rotation.y=walk.to;},[walk,frame]);
 return null;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 77, limit 40); shrink it, never grow it
export function StreetWitness({journey:j,speaking,reduced,Character}:{speaking?:boolean;journey:Journey;reduced:boolean;Character:ComponentType<Cast>}){
 const [resumed]=useState(j.stage==='result');
 const [rig,loaded]=useState('');
 const animal=animalAt(j),family=familyMoment(j);
 // Walk only on a result that follows this site while we watch. A reload, another
 // save, reduced motion or a finished walk shows the final mark at once.
 const site=j.chapter+':'+j.location,frame=useRef<Group>(null);
 const [watched,watch]=useState(''),[arrived,arrive]=useState('');
 if(j.stage!=='result'&&watched!==site)watch(site);
 if(j.stage!=='result'&&arrived)arrive('');
 const next=watched===site?residentWalk(j):null;
 // The same result can be saved again while they are on their way.
 const route=useMemo(()=>next,[next?.key]);
 useEffect(()=>{if(reduced&&route)arrive(route.key);},[reduced,route]);
 const walk=!reduced&&route&&route.key!==arrived?route:null;
 const leaver=walk?.leaves?siteResident(j):undefined;
 const witness=residentAt(j)??(leaver&&j.location?{person:leaver,place:j.location,free:false,at:leaver.at,yaw:leaver.yaw}:null);
 if(j.stage==='fork'&&animal==='dog')return <Suspense fallback={null}><Spaniel desk reduced={reduced} resumed/></Suspense>;
 if(family?.beat==='coat')return <group position={family.at} rotation-y={family.yaw}>
  <Suspense fallback={null}><FamilyGesture key="coat" beat="coat" reduced={reduced} resumed={resumed}/></Suspense>
 </group>;
 if(!witness)return null;
 const {person,place,free}=witness;
 const {name,role,dye,height=1}=person;
 const actor={...demoActor(name==='Little Nell'?'little-nell':'local-'+place,role,[0,0]),side:'enemy' as const,name,appearanceId:dye};
 const atWrist=place==='orchard'&&animal==='blackbird';
 const stays=aftermath(j),response=typeof stays==='object'?stays:undefined;
 const pose=walk?.strides?'walk':response||stays==='shore'||family?.beat==='wait'||family?.beat==='cool'&&j.history.at(-1)?.result==='proof'?'worried':atWrist||family?'listen':free?undefined:name==='Little Nell'||place==='hearth'?'worried':'struggle';
 const office=place==='post'&&!walk?.leaves?officeBeat(j):undefined;
 const follow=office||place==='belfry'||place==='orchard'||family||response;
 const player=<Character actor={actor} selected={false} face={[0,-1]} onSelect={()=>{}} labelMode="none" reduced={reduced} talking={speaking??free} pose={pose} onModel={follow?loaded:undefined}/>;
 const stride=walk&&<Stride key={walk.key} walk={walk} frame={frame} onArrive={arrive}/>;
 if(underSail(j)||stays==='shore')return <Suspense fallback={null}><Farewell wreck={stays==='shore'} sail={j.history.at(-1)?.result==='both'} reduced={reduced} resumed={resumed}>
  <group ref={frame} position={walk?walk.path[0]:[0,0,0]} rotation-y={walk?.from??0}>{player}</group>{stride}
 </Farewell></Suspense>;
 const acted=<>{player}{response&&rig&&!(walk&&response.result==='lost')&&<Suspense fallback={null}><Recover key={rig+response.result} place={response.gesture} result={response.result} reduced={reduced} settled={resumed}/></Suspense>}</>;
 return <>
  <group ref={frame} position={walk?walk.path[0]:witness.at} rotation-y={walk?.from??witness.yaw} scale={height}>
   {place==='belfry'?<KesBand journey={j} reduced={reduced} resumed={resumed} rig={rig}>{acted}</KesBand>:acted}
   {office&&office!=='lost'&&office!=='proof'&&rig&&<Suspense fallback={null}><ClerkGesture key={rig+office} beat={office} anchor={bite} reduced={reduced} resumed={resumed}/></Suspense>}
   {family&&rig&&!walk&&<Suspense fallback={null}><FamilyGesture key={rig+family.beat} beat={family.beat} reduced={reduced} resumed={resumed}/></Suspense>}
   {atWrist&&rig&&!walk&&<Suspense fallback={null}><Blackbird key={rig} reduced={reduced} resumed={resumed}/></Suspense>}
  </group>
  {stride}
  {animal==='blackbird'&&!atWrist&&<Suspense fallback={null}><Blackbird loft reduced={reduced} resumed/></Suspense>}
  {animal==='dog'&&!walk&&<Suspense fallback={null}><Spaniel reduced={reduced} resumed={resumed}/></Suspense>}
 </>;
}
