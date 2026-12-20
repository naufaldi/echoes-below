import {useLayoutEffect,type ComponentType} from 'react';
import {useThree} from '@react-three/fiber';
import {Float,Sparkles} from '@react-three/drei';
import type {PerspectiveCamera} from 'three';
import type {Actor} from '../shared/types';
import type {EndingId} from '../shared/endings';
import {demoActor} from './CastBook';
import {Overlook,Daybreak,House,Belfry,Roofline} from './rooms/Briarwatch';
import {CrossingFloor,Arcade,Balustrade} from './rooms/CrossingFloor';
import {arrange,SetPieces,PostBird,Halo,Sky,Water,Flywheel,lamp,letter,volume,woodTable,archway,brass,timber,oak} from './rooms/SetPieces';
import {Instances,chain,geo,mat,Flame,Light,rand} from './rooms/kit';
import StudioProp from './StudioProp';
import PaperWren from './PaperWren';
import type {Journey} from '../shared/journey';

type Cast={actor:Actor;selected:boolean;face:[number,number];onSelect:()=>void;labelMode:'none';reduced:boolean;talking?:boolean};
const mail=arrange(l=>{
 woodTable(l,0,0,2.61,1.19);
 for(let i=0;i<13;i++)letter(l,.267+rand(i)*.45,.835+i*.035,-.358+rand(16+i)*.445,rand(i)-.5,.92);
 for(let i=0;i<5;i++)letter(l,-.79+i*.316,.839+i*.016,.213,rand(15+i)*.706,.916);
 for(const s of [-1,1])lamp(l,s*1.092,.836,-.296,.963);
});
const lamps=arrange(l=>{
 for(let i=-7;i<7;i++){
  const y=2.68+i*i*.027;
  l.rod(timber,[i*.704,y,-2],[i*.704+.71,2.68+(i+1)**2*.027,-2],.019);
  lamp(l,i*.704,y-.581,-2,.966);
 }
});
const doorway=arrange(l=>{
 const blue='#215783';
 for(let j=-3;j<4;j++)l.box(blue,j*.251,1.394,0,.246,2.806,.171);
 for(const s of [-1,1]){
  l.box(timber,s*.923,1.486,-.103,.126,2.967,.247);
  l.box(brass,-.67,1.42+s*.986,.112,.383,.099,.081);
  l.box(oak,s*.527,3.134,-.118,1.313,.217,.456,0,0,-s*.523);
 }
 l.glass('#ffbe54',0,2.073,.104,.616,.584,.041);
 l.box(brass,0,2.073,.128,.067,.67,.048);l.box(brass,0,2.073,.128,.693,.063,.051);
 l.box(timber,0,2.837,-.194,2.021,.149,.416);
 l.box(brass,.45,1.32,.13,.207,.448,.06);
 l.ring(brass,.462,1.36,.221,.118);
 l.stem(brass,.462,1.456,.203,.065,.1,Math.PI/2);
 lamp(l,-1.03,0,.389,1.2);
});
const arch=arrange(l=>{
 archway(l,0,0,0,3.48,4.287,'#867a6e',.617);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/6;
  l.put('stone','#bb8345',[2.087*Math.cos(a),2.56+2.087*Math.sin(a),.382,.213,.221,.116]);
  l.glass('#ffd899',2.087*Math.cos(a),2.56+2.087*Math.sin(a),.47,.111,.111,.066);
 }
 for(const x of [-1.8,1.8])lamp(l,x,.1,.744,1.367);
});
const watch=arrange(l=>{
 woodTable(l,-.047,-.619,2.882,1.108);
 volume(l,-.97,.843,-.626,'#294147',.36,1.07);
 for(const s of [-1,1])l.box('#e6c888',s*.277,.89,-.526,.554,.051,.671,0,0,s*.11);
 for(let i=0;i<6;i++)for(const s of [-1,1])l.box('#634c3d',s*.279,.926,-.776+i*.093,.372,.008,.024,0,0,s*.11);
 lamp(l,1.001,.836,-.67,1.08);
});
const cook=arrange(l=>{
 for(let j=0;j<12;j++){
  const a=j*Math.PI/6;
  l.put('stone','#665253',[Math.sin(a)*.745,.096,Math.cos(a)*.745,.237,.147,.174,a]);
 }
 for(const s of [-1,1]){
  l.rod(oak,[s*.769,.06,.02],[s*.59,1.533,.031],.059);
  l.rod(oak,[s*.5,.073,-.433],[s*.59,1.533,.031],.06);
  l.rod(timber,[-.42,.1,.36*s],[.35,.314,-.437*s],.129);
 }
 l.rod(timber,[-.891,1.31,.01],[.891,1.31,.01],.045);
});
const ink=arrange(l=>{
 for(let i=-8;i<=8;i++)letter(l,i*.236,.02+rand(i+2)*.054,-.17+rand(i+19)*.54,i*.57);
});
function FinishSet({id,reduced,boatLost}:{id:EndingId;reduced:boolean;boatLost?:boolean}){
 switch(id){
 case 'street-of-lamps':
  return <><Daybreak reduced={reduced} lanterns={7}/><SetPieces layout={lamps}/></>;
 case 'night-post':
  return <><Roofline reduced={reduced}/><CrossingFloor boards/><Balustrade/>
   <Belfry at={[-2.919,-1.268,-8.467]} h={7.92}/>
   <House at={[1.447,-.686,-6.92]} yaw={-.176} h={5.356}/>
   <group position={[-.518,0,-.291]} rotation-y={.278}><SetPieces layout={mail}/><PostBird at={[-.57,.924,-.174]} reduced={reduced}/></group>
   <Light position={[.317,1.828,.961]} color="#ffca7d" intensity={4.97}/>
  </>;
 case 'brass-verdict':
  return <><Roofline reduced={reduced}/><CrossingFloor boards/><Balustrade/>
   <StudioProp slot="briarwatch-bell" height={2.497} position={[-.955,.742,-1.341]} rotation={.42}>
    <mesh position={[-.955,1.813,-1.341]} geometry={geo.bell} scale={1.491} material={mat('#d9a35c',.44,.52)}/>
   </StudioProp>
   <Instances geometry={geo.link} parts={chain(-.955,-1.341,3.13,5.87)} color={brass}/>
   <SetPieces layout={ink}/><Halo at={[-.954,.641,-1.37]} size={2.27}/>
   <Light position={[-.95,.673,-.941]} color="#ff9244" intensity={6.56}/>
  </>;
 case 'wandering-house':
  return <><Sky reduced={reduced}/><CrossingFloor chapter={4} boards/>
   <StudioProp slot="rootbound-key-tree" position={[-2.04,0,-3.883]} height={6.16} rotation={-.39}/>
   <group position={[-.646,0,-.847]} rotation-y={.436}><SetPieces layout={doorway}/></group>
   <Light position={[.17,1.779,.114]} intensity={4.63} color="#ffc462"/>
   <Halo at={[-.583,2.04,-.46]} size={2.14}/>
  </>;
 case 'seventh-door':
  return <><Daybreak reduced={reduced} lanterns={0}/><group position={[0,0,-1.712]} rotation-y={.224}><SetPieces layout={arch}/></group>
   <House at={[-.419,0,-3.77]} h={3.46} yaw={.36}/>
   <Light position={[.048,2.072,-2.23]} intensity={8} color="#ffd583"/>
  </>;
 case 'open-relay':
  return <><Overlook reduced={reduced} dawn/>
   <StudioProp slot="wayfarer-shelter" position={[-.886,0,-3.32]} height={3.122} rotation={.28}/>
   <group position={[0,0,.237]}><SetPieces layout={cook}/>
    <StudioProp slot="goblin-cookpot" position={[0,.637,0]} height={.64} rotation={.43}>
     <mesh position={[0,.876,0]} geometry={geo.rock} scale={[.473,.316,.473]} material={mat('#303743')}/>
    </StudioProp>
    <Flame position={[0,.266,.046]} size={1.32} reduced={reduced}/>
    <Light position={[.041,.53,.44]} color="#ffa239" intensity={6.38}/>
   </group></>;
 case 'long-way-home':
  return <><Sky reduced={reduced} dawn/><Water y={-.03} reduced={reduced} gold/>
   <group position={[0,0,4.389]}><CrossingFloor chapter={2} boards/></group>
   {!boatLost&&<StudioProp slot="archive-ferry" position={[.38,-.287,-2.583]} rotation={.233} height={1.63}/>}
   <StudioProp slot="archive-lantern" position={[-2.27,.009,-.05]} rotation={.176} height={1.074}/>
   <Light position={[-2.11,1.23,.175]} color="#ffcd8e" intensity={3.83}/>
   <House at={[-6.159,0,-10.133]} h={6.116} yaw={.823}/>
   <House at={[.813,0,-10.826]} h={5.331} yaw={.278}/>
   <Belfry at={[-2.328,0,-11.9]} h={7.027}/>
  </>;
 case 'iron-watch':
  return <><CrossingFloor chapter={6}/><Arcade chapter={6}/>
   <StudioProp slot="prison-gate-surround" height={3.91} position={[-.597,0,-3.41]} rotation={-1.23}/>
   <SetPieces layout={watch}/><Light position={[.282,1.751,.309]} intensity={3.871} color="#ffba6a"/>
  </>;
 case 'broken-chain':
  return <><CrossingFloor chapter={6}/><Arcade chapter={6} windows={false}/>
   <Instances geometry={geo.link} parts={[...chain(-1.899,-.642,1.722,6.3),...chain(-1.888,-.62,0,.753)]} color={brass}/>
   <Flywheel reduced={reduced} radius={1.505} position={[-.45,1.673,-2.126]} rate={-.057}/>
   <Float speed={reduced?0:1.216} floatIntensity={.24}><StudioProp slot="resonance-seal" height={2.02} position={[-.43,.69,-1.717]} rotation={-1.32}/></Float>
   <Halo at={[-.443,1.676,-1.654]} size={3.668} color="#96e5ff"/>
   <Light position={[0,1.611,-.776]} color="#7acefe" intensity={8.2}/>
  </>;
 }
}

// The finale receives only the recap already revealed by the server. Use the saved
// party for named roles so their class, height and colours follow the player's run.
function lastCompany(id:EndingId,party:Actor[]):Actor[]{
 const nell={...demoActor('chime-nell','scout',[0,0]),name:'Nell Vale',appearanceId:'saffron'};
 const guest=(who:string,name:string,role:Actor['classId'],appearanceId:string):Actor=>({...demoActor(who,role,[0,0]),name,side:'enemy',appearanceId});
 const harl=guest('local-hearth','Harl Vale','cleric','cedar');
 const mira=party.find(a=>a.id==='mira'&&a.hp>0),oren=party.find(a=>a.id==='oren'&&a.hp>0);
 const on=(a:Actor,x:number,z:number):Actor=>({...a,motion:undefined,position:[x,-z]});
 switch(id){
 case 'open-relay':return [on(guest('scrit','Scrit','goblin','moss'),-1.263,.531),on(party[0],1.214,.05)];
 case 'long-way-home':return [on(guest('side:ferry-return','The Ferryman','guardian','harbour'),-1.21,.046),...(mira?[on(mira,.967,.17)]:[])];
 case 'broken-chain':return [on(guest('neris','Keeper Neris','adept','lilac'),.945,-.243)];
 case 'iron-watch':return [...(oren?[on(oren,-1.428,-1.246)]:[]),...(mira?[on(mira,.49,-1.407)]:[])];
 case 'brass-verdict':return [on(nell,.657,-.424)];
 case 'night-post':return [on(nell,1.162,-.489)];
 case 'wandering-house':return [on(harl,.937,-.289)];
 case 'street-of-lamps':return [on(harl,-.852,-.269),on(nell,.826,-.173)];
 case 'seventh-door':return [on(party[0],-1.17,-.04),on(nell,1.158,-.253)];
 }
}
export default function EndingStage({id,party,reduced,paperWing,boatLost,Character}:{id:EndingId;party:Actor[];reduced:boolean;paperWing?:Journey['paperWing'];boatLost?:boolean;Character:ComponentType<Cast>}){
 const {size,camera}=useThree(),actors=lastCompany(id,party);
 const warm=!['broken-chain','iron-watch','night-post','long-way-home'].includes(id);
 useLayoutEffect(()=>{
  const c=camera as PerspectiveCamera,position=c.position.clone(),rotation=c.quaternion.clone(),fov=c.fov;
  const ratio=size.width/Math.max(1,size.height);
  const distance=Math.max(8.416,10.29/ratio),offset=ratio>2?Math.min(5.11,ratio*.753):0;
  const x=-offset*.976,z=offset*.218;
  c.fov=26;c.updateProjectionMatrix();
  c.position.set(x+.211*distance,1.31+distance*.187,z+.959*distance);
  c.lookAt(x,1.31,z);
  return()=>{c.position.copy(position);c.quaternion.copy(rotation);c.fov=fov;c.updateProjectionMatrix();};
 },[camera,size.height,size.width]);
 return <>
  <color attach="background" args={[warm?'#49516c':'#172740']}/><fog attach="fog" args={[warm?'#8c6777':'#1d314b',10.8,37]}/>
  <hemisphereLight args={['#c5dcff','#c68d75',1.12]}/>
  <directionalLight position={[4,5.61,4.84]} color={warm?'#ffe5bb':'#b8cfff'} intensity={2.37} castShadow
   shadow-mapSize={[1024,1024]} shadow-normalBias={.019} shadow-camera-far={26}/>
  <directionalLight position={[-3.33,3.91,-4]} color={warm?'#ffba6e':'#76caff'} intensity={3.147}/>
  <directionalLight position={[.27,1.49,5.22]} color="#fff0de" intensity={warm?.68:1.56}/>
  <FinishSet id={id} reduced={reduced} boatLost={boatLost}/>
  {paperWing&&<PaperWren at={[-.02,2.18,.25]} size={.76} mark={paperWing} reduced={reduced} turn={-.39}/>}
  {actors.map((actor,i)=><Character key={actor.id} actor={actor} onSelect={()=>{}} selected={false} labelMode="none" reduced={reduced} face={[i||actors.length===1?-.65:1.16,-2.353]} talking={i===0}/>)}
  {!reduced&&<Sparkles count={46} scale={[8.1,3.56,4.1]} position={[0,1.66,-.4]} color={warm?'#ffd696':'#91dcff'} size={3.5} speed={.239}/>}
 </>;
}
