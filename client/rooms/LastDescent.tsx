import {Float,Sparkles} from '@react-three/drei';
import {Daybreak} from './Briarwatch';
import {Company,Player,Reflection,roomState} from './Company';
import StudioProp from '../StudioProp';
import {StoneSlabs} from './StoneSurface';
import {CrossingFloor,Arcade,Balustrade,WritingDesk,Candlelight} from './CrossingFloor';
import * as Set3D from './SetPieces';
import type {Journey} from '../../shared/journey';
import {fixed,thin,wallRow,wallColumn,slabs} from './parts';
import {useEffect,useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {Solid,SolidKit,type RoomCtx,TintedKit,Light,cached,mapTint,Instances,KitInstances,Flame,chain,mat,decal,geo,noRaycast,rand,type Part,type RoomProps,type Vec3} from './kit';

// Last Descent (depth-1 … depth-8): the deep core below Briarwatch. Raw cavern, the founders' machine, the bell's resonance and glowing seams.
// Every room shares one encounter footprint (±5.4 m) and the same markers, so solid dressing stands outside it:
// tall landmarks at −z and −x, low edges at +x/+z for the camera. Inside the footprint only floor slabs, seams and decals.
// Seams and crystals are static emissive materials. Gears, the blade ring and the morning motes move only when `reduced` is off.

// ── Kit files: full literals so the asset gate can follow them ──
const K={wall:'/assets/env/kaykit-dungeon/wall.glb',arched:'/assets/env/kaykit-dungeon/wall_arched.glb',door:'/assets/env/kaykit-dungeon/wall_doorway.glb',broken:'/assets/env/kaykit-dungeon/wall_broken.glb',tile:'/assets/env/kaykit-dungeon/floor_tile_large.glb',box:'/assets/env/kaykit-dungeon/box_large.glb',barrel:'/assets/env/kaykit-dungeon/barrel_large.glb',crates:'/assets/env/kaykit-dungeon/crates_stacked.glb',table:'/assets/env/kaykit-dungeon/table_medium.glb',candle:'/assets/env/kaykit-dungeon/candle_lit.glb'};
const A={bed:'/assets/env/kaykit-archive/bed_frame.glb',grate:'/assets/env/kaykit-archive/floor_tile_big_grate.glb'};
const G={obelisk:'/assets/env/kenney-graveyard-descent/pillar-obelisk.glb',plaque:'/assets/env/kenney-graveyard-descent/gravestone-wide.glb',broken:'/assets/env/kenney-graveyard-descent/gravestone-broken.glb',square:'/assets/env/kenney-graveyard-descent/pillar-square.glb',column:'/assets/env/kenney-graveyard-descent/column-large.glb',altar:'/assets/env/kenney-graveyard-descent/altar-stone.glb',brazier:'/assets/env/kenney-graveyard-descent/fire-basket.glb',lantern:'/assets/env/kenney-graveyard-descent/lantern-candle.glb',urn:'/assets/env/kenney-graveyard-descent/urn-round.glb',debris:'/assets/env/kenney-graveyard-descent/debris.glb'};

// ── Materials: shared per key, like kit mat() ──
/** Static emissive materials for seams, crystals and tuning stones. */
const glow=(color:string,emissive:string,intensity=1,opacity=1)=>cached(['glow',color,emissive,intensity,opacity].join(),()=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:intensity,roughness:.3,metalness:.1,transparent:opacity<1,opacity,depthWrite:opacity>=1}));
const lit=(color:string,opacity=1)=>cached(['lit',color,opacity].join(),()=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1}));
const beam=(color:string,opacity:number)=>cached(['beam',color,opacity].join(),()=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
const darkGlass=new THREE.MeshStandardMaterial({color:'#0c0505',emissive:'#3a0c0a',emissiveIntensity:.8,roughness:.06,metalness:.9});
const bronze=new THREE.MeshStandardMaterial({color:'#8a6a3c',roughness:.38,metalness:.75,side:THREE.DoubleSide});

// ── Shared geometry: built once, instanced or reused by every placement ──
const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),wallPlane=new THREE.PlaneGeometry(1,1),ground=new THREE.CircleGeometry(30,32).rotateX(-Math.PI/2);
const shard=new THREE.OctahedronGeometry(1,0),orb=new THREE.IcosahedronGeometry(1,1),ring=new THREE.TorusGeometry(1,.08,6,32);
/** A spur gear of radius 1 in the xy plane, centred on its axle. */
function gearGeo(teeth:number,depth=.22){
 const s=new THREE.Shape(),step=Math.PI*2/teeth;
 for(let i=0;i<teeth;i++){const a=i*step,pts:[number,number][]=[[.82,a],[1,a+step*.18],[1,a+step*.45],[.82,a+step*.63]];pts.forEach(([r,t],k)=>i===0&&k===0?s.moveTo(Math.cos(t)*r,Math.sin(t)*r):s.lineTo(Math.cos(t)*r,Math.sin(t)*r));}
 const hole=new THREE.Path();hole.absarc(0,0,.22,0,Math.PI*2,true);s.holes.push(hole);
 return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:4}).translate(0,0,-depth/2);
}
const GEAR=gearGeo(14),GEAR_SMALL=gearGeo(9);
/** Briarwatch's bell profile, 1.3 m tall at scale 1, lip at y=0. */
const BELL=new THREE.LatheGeometry([[0,1.32],[.24,1.3],[.36,1.22],[.42,1.02],[.45,.74],[.52,.42],[.66,.18],[.84,.04],[.9,0],[.86,-.03],[.8,0]].map(([x,y])=>new THREE.Vector2(x,y)),28);

// ── Layout helpers ──
/** 4 m kit floor tiles over ±8 m. */
const kitFloor=(y=-.05):Part[]=>[-6,-2,2,6].flatMap((x,i)=>[-6,-2,2,6].map((z,k)=>[x,y,z,1,1,1,((i+k)%4)*Math.PI/2] as Part));
/** Turns its children about one axis; holds still under reduced motion. */
function Spin({position,rotation,speed,axis='z',reduced,children}:{position:Vec3;rotation?:Vec3;speed:number;axis?:'y'|'z';reduced:boolean;children:ReactNode}){const ref=useRef<THREE.Group>(null);useFrame((_,dt)=>{if(ref.current&&!reduced)ref.current.rotation[axis]+=dt*speed;});return <group position={position} rotation={rotation}><group ref={ref}>{children}</group></group>;}

/** Floor: slabs over a static glowing seam plane (or plain dark ground) and the cavern floor beyond. */
function Floor({parts,color,seam,base='#0c0a10',jitter=.16,extent=8.4,roughness=.9,metalness=0}:{parts:Part[];color:string;seam?:string;base?:string;jitter?:number;extent?:number;roughness?:number;metalness?:number}){
 const w=extent*2+1.2;
 return <><mesh geometry={ground} material={mat(base,1)} position={[0,-.24,0]} receiveShadow raycast={noRaycast}/>
  {seam&&<mesh geometry={plane} material={lit(seam)} position={[0,-.15,0]} scale={[w,1,w]} raycast={noRaycast}/>}
  <StoneSlabs parts={parts} color={color} jitter={jitter} roughness={roughness} metalness={metalness} shadow={false}/></>;
}
/** Raw cavern rock: tall behind (−z) and west (−x), low east (+x) and south (+z). `gap` keeps the back clear for the room's landmark. */
function cavern(seed:number,{back=-7.6,gap=[0,0] as [number,number],tall=1,west=-7.4,east=6.6,south=6.6,low=1}={}):Part[]{
 const out:Part[]=[];
 for(let i=0;i<16;i++){const x=-14+i*1.85+rand(seed+i)*.7;if(x>gap[0]-1.2&&x<gap[1]+1.2)continue;const s=1.4+rand(seed+i+20)*1.1;out.push([x,s*.8*tall,back-s*1.05,s*1.25,s*2*tall,s,seed+i,rand(seed+i+3)*.4,0]);}
 for(let i=0;i<11;i++){const z=-9+i*1.65+rand(seed+i+40)*.5,s=1.2+rand(seed+i+50)*.9;out.push([west-s*1.05,s*.7*tall,z,s,s*1.7*tall,s*1.15,seed+i+7,0,rand(seed+i+60)*.3]);}
 for(let i=0;i<10;i++){const z=-8+i*1.5,s=(.35+rand(seed+i+70)*.4)*low;out.push([east+s*1.1,s*.22,z,s*1.3,s*.6,s,seed+i]);}
 for(let i=0;i<10;i++){const x=-7+i*1.5,s=(.35+rand(seed+i+80)*.4)*low;out.push([x,s*.22,south+s*1.1,s*1.3,s*.6,s,seed+i]);}
 return out;
}
function Cavern({room,parts,color,shadow=true}:{room:RoomCtx;parts:Part[];color:string;shadow?:boolean}){return <Solid ctx={room} parts={parts} geometry={geo.rock} color={color} flat jitter={.22} shadow={shadow} radius={thin}/>;}
/** A crystal cluster: tilted shards half-sunk at (x,z). */
const cluster=(x:number,z:number,n:number,seed:number,s=1,y=0):Part[]=>Array.from({length:n},(_,i)=>{const h=(.5+rand(seed+i)*.9)*s,a=rand(seed+i+5)*Math.PI*2,d=rand(seed+i+9)*.45*s;return [x+Math.cos(a)*d,y+h*.35,z+Math.sin(a)*d,h*.22,h,h*.22,rand(seed+i+2)*3,Math.cos(a)*.45,Math.sin(a)*.45] as Part;});
/** Thin bright lines on the floor (decals, free to cross the footprint): [x0,z0,x1,z1,width]. */
const lines=(segs:[number,number,number,number,number?][],y=.004):Part[]=>segs.map(([x0,z0,x1,z1,w=.06],i)=>[(x0+x1)/2,y+i*.0002,(z0+z1)/2,w,.002,Math.hypot(x1-x0,z1-z0),Math.atan2(x1-x0,z1-z0)]);
/** A jagged crack from (x,z) heading `a` for `len` metres in `n` kinks. */
function crack(x:number,z:number,a:number,len:number,n:number,seed:number,w=.05):[number,number,number,number,number][]{const out:[number,number,number,number,number][]=[];let px=x,pz=z;for(let i=0;i<n;i++){const t=a+(rand(seed+i)-.5)*1.1,l=len/n,nx=px+Math.sin(t)*l,nz=pz+Math.cos(t)*l;out.push([px,pz,nx,nz,w*(1-i/n*.6)]);px=nx;pz=nz;}return out;}

const iron=mat('#3b3640',.45,.7),brass=mat('#a07a3e',.35,.8),steel=mat('#c4c7cf',.25,.85);
const discZ=new THREE.CircleGeometry(1,40);

// ── depth-1 The Founders' Descent: a monolithic black stair, founders' names chiselled out and numbered, a marked side exit ──
const fdSteps:Part[]=Array.from({length:12},(_,i)=>{const h=(i+1)*.36;return [0,h/2,-6.1-i*.62,6.4,h,.62] as Part;}).concat([[0,2.16,-14.2,6.4,4.32,2]]);
const fdNosing:Part[]=Array.from({length:12},(_,i)=>[0,(i+1)*.36+.004,-5.82-i*.62,6.2,.012,.05]);
const fdCheeks:Part[]=[[-4.1,2.9,-9.7,1.6,5.8,7.8],[4.1,2.9,-9.7,1.6,5.8,7.8]],fdNameWalls:Part[]=[[-7.3,2.6,-7.7,4.8,5.2,1.4],[7.3,2.6,-7.7,4.8,5.2,1.4]];
const fdPlaques:Part[]=[-1,1].flatMap(s=>[5.7,6.9,8.1].flatMap(x=>[.6,1.6,2.6,3.6].map(y=>[s*x,y,-6.92,1.25,1.25,.6] as Part)));
const fdScars:Part[]=fdPlaques.map(([x,y,z],i)=>[x+(rand(i)-.5)*.1,y+.38,z+.1,.66+rand(i+3)*.12,.2,.01,0,0,(rand(i+7)-.5)*.08]);
const fdNumbers:Part[]=fdPlaques.flatMap(([x,y,z],i)=>Array.from({length:1+i%3},(_,k)=>[x-.12+k*.12,y+.38,z+.112,.035,.15,.01] as Part));
/** Obelisks crown the stair cheeks and flank the marked emergency exit in the west wall. */
const fdObelisks:Part[]=[[-4.1,5.8,-6.4,3,3.4,3],[4.1,5.8,-6.4,3,3.4,3],[-4.1,5.8,-12.8,2.4,2.6,2.4],[4.1,5.8,-12.8,2.4,2.6,2.4],[-7.4,0,-3.4,3.4,3.6,3.4],[-7.4,0,.8,3.4,3.6,3.4]];

const fdArrows:Part[]=[-3.6,-4.6,-5.6,-6.6].flatMap(x=>[[x+.18,.005,-1.45,.06,.002,.5,.75],[x+.18,.005,-1.15,.06,.002,.5,-.75]] as Part[]);
const fdSeams=lines([...crack(0,-5.5,0,3.4,5,11),...crack(-2,-5.5,-.45,2.8,4,21),...crack(2.1,-5.5,.4,2.6,4,31)],.006);
const fdRock=cavern(101,{back:-10.5,gap:[-5,5],tall:1.3,west:-8.6});
function FoundersDescent({room}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Floor parts={slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7})} color="#36383e" seam="#3c4858" base="#0b0c0f"/>
  <group>
   <Instances parts={fdSeams} color="#d8e2ee" material={lit('#c9d6e6',.7)} shadow={false}/><Instances parts={fdNosing} color="#c4d0de" material={lit('#b8c6d8',.85)} shadow={false}/>
   <Instances parts={fdArrows} color="#d6cfb6" material={decal('#cfc8b0',.5)} shadow={false}/>
   <Instances parts={fdScars} color="#83868d" material={decal('#80838a',.9)} shadow={false}/><Instances parts={fdNumbers} color="#e8e4d6" material={lit('#e8e4d6')} shadow={false}/>
   {/* The way back up: pale light at the head of the stair, and the dark mouth of the emergency passage. */}
   <mesh position={[0,6.4,-15.15]} geometry={wallPlane} scale={[3.2,4.2,1]} material={lit('#93a2b6')} raycast={noRaycast}/>
   <mesh position={[-8.62,1.6,-1.3]} rotation={[0,Math.PI/2,0]} geometry={wallPlane} scale={[2.4,3.2,1]} material={lit('#0a120e')} raycast={noRaycast}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={fdRock} color="#2d2f34"/>
   <Solid ctx={room} parts={fdSteps} color="#131417" jitter={.06} roughness={.25} metalness={.2} radius={thin}/>
   <Solid ctx={room} parts={[...fdCheeks,...fdNameWalls]} color="#191a1e" jitter={.05} roughness={.45} metalness={.1} radius={thin}/>
   <KitInstances url={G.plaque} parts={fdPlaques} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#5c5e64',.9)} shadow={false}/>
   <SolidKit ctx={room} url={G.obelisk} parts={fdObelisks} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#3e4046',.9)} radius={p=>.17*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={K.arched} parts={[[-8.9,0,-1.3,.8,.85,.8,Math.PI/2]]} tint="#56585f" radius={p=>.5*Math.min(p[3],p[5])}/>
  </group>
  <Light position={[0,5,-10]} color="#d2def2" intensity={20} distance={14}/><Light position={[-7,3,-5.4]} color="#d8dde6" intensity={6} distance={7}/><Light position={[7,3,-5.4]} color="#d8dde6" intensity={6} distance={7}/>
  <Light position={[-7.6,1.6,-1.3]} color="#8fe0b0" intensity={6} distance={6}/><Light position={[2,3.4,2]} color="#b6bec9" intensity={4} distance={10}/>
 </>;
}

// ── depth-2 The Abandoned Watch: a guard room in the rock, bunks and a room full of packed bags, spears racked by the way up ──
const awWalls:Part[]=[...wallRow(-7.2,[-8,-4,4,8]),...wallColumn(-7.8,[-4.7,-.7,3.3])],awLow=wallColumn(7.8,[-4.7,-.7,3.3],.3);
const awBeds:Part[]=[-4.4,-1.4].flatMap(z=>[[-6.6,0,z,.8,.8,.8],[-6.6,1.15,z,.8,.8,.8]] as Part[]),awPosts:Part[]=[-4.4,-1.4].flatMap(z=>[-1,1].flatMap(a=>[-1,1].map(b=>[-6.6+a*.55,1.1,z+b*1.15,.05,2.2,.05] as Part)));
const awRolls:Part[]=[[-6.6,.98,-5.2,.17,.9,.17,0,0,Math.PI/2],[-6.6,2.13,-2.2,.17,.9,.17,0,0,Math.PI/2]];
/** Packed bags: two rows along the back wall, a heap by the door and a few on the bunks. */
const awBags:Part[]=[...[-6.1,-5.5,-4.9,-4.3,-3.7,-3.1,-2.5,2.6].flatMap((x,i)=>[[x+(rand(i)-.5)*.15,.26,-6.15,.4,.34,.32,rand(i+1)*3] as Part,[x+.3,.24,-6.6,.36,.3,.3,rand(i+2)*3] as Part,...(i%3===0?[[x+.1,.6,-6.4,.32,.28,.28,rand(i+3)*3] as Part]:[])]),
 [-1.9,.3,-6.2,.42,.38,.34,.4],[-1.7,.72,-6.3,.34,.3,.3,1.2],[1.9,.3,-6.25,.42,.36,.34,2],[-6.4,1.42,-4.2,.3,.26,.26,.6],[-6.7,.32,-3,.34,.3,.3,1.8],[-6.3,.3,-.1,.36,.32,.3,.4],[-6.5,.66,-.3,.28,.24,.26,2.2]];
const awStraps:Part[]=awBags.filter((_,i)=>i%2===0).map(([x,y,z,sx,sy,sz,r])=>[x,y+sy*.55,z,sx*.18,.03,sz*1.05,r]);
const awRack:Part[]=[[4,1.7,-6.55,2.9,.08,.08],[4,.55,-6.55,2.9,.08,.08],[2.6,1.1,-6.55,.1,2.2,.1],[5.4,1.1,-6.55,.1,2.2,.1]];
const awSpearsUp:Part[]=Array.from({length:7},(_,i)=>[2.9+i*.37,1.3,-6.42,.03,2.6,.03]),awTipsUp:Part[]=awSpearsUp.map(([x])=>[x,2.72,-6.42,.06,.24,.06]);
const awSpearsDown:Part[]=Array.from({length:6},(_,i)=>[4,.05,-5.8-i*.11,.03,2.6,.03,0,0,Math.PI/2]),awTipsDown:Part[]=awSpearsDown.map(([,,z])=>[5.4,.05,z,.06,.24,.06,0,0,-Math.PI/2]);
const awShieldsWall:Part[]=[-5.4,-4.2,-3,4,5.2].map(x=>[x,2.5,-6.64,.42,.05,.42,0,Math.PI/2]),awShieldsWary:Part[]=[-5,-4.1,-3.2,-2.3,2.2,3.1].map((x,i)=>[x,.42,-5.98,.42,.05,.42,(rand(i)-.5)*.2,Math.PI/2-.25]);
const awTable:Part[]=[[6.5,0,-1.2,.55,.55,.55]],awMugs:Part[]=[[6.3,.6,-1.4,.06,.12,.06],[6.75,.6,-1,.06,.12,.06],[6.5,.6,-.9,.05,.1,.05]],awCrates:Part[]=[[-6.5,0,-6.3,.6,.6,.6,.3]],awBoxes:Part[]=[[6.4,0,-4.4,.45,.45,.45,.2],[6.5,.68,-4.4,.3,.3,.3,.8]],awBarrels:Part[]=[[6.9,0,-3.1,.35,.35,.35]];
const awBrazier:Part[]=[[6.3,1,-6.3,3.5,3.5,3.5]],awStand:Part[]=[[6.3,.5,-6.3,.12,1,.12]];
const awScrit:Part[]=[[0,3.15,-6.67,1.6,1,.02]];
function AbandonedWatch({room,reduced}:{room:RoomCtx;reduced:boolean}){
 // Track B Scrit fork: with Scrit's runner (ally) the spears are laid down, shields hung and Scrit's mark hangs in the doorway; wary guards keep spears racked and shields up in a line.
 const ally=!!room.save?.scene.description.includes('Scrit');
 return <>
  <mesh position={[0,-.45,0]} material={mat('#201b17',1)} receiveShadow raycast={noRaycast}><boxGeometry args={[30,.6,30]}/></mesh>
  <TintedKit url={K.tile} parts={kitFloor()} tint="#7d7466" shadow={false}/>
  <group>
   <mesh position={[0,1.7,-7.75]} geometry={wallPlane} scale={[2.6,3.4,1]} material={lit('#07090d')} raycast={noRaycast}/>
   <Instances parts={awStraps} color="#3a2a1c" shadow={false}/>
   {ally?<><Instances parts={awSpearsDown} geometry={geo.cyl} color="#6b5236" shadow={false}/><Instances parts={awTipsDown} geometry={geo.cone} color="#9a9ea0" roughness={.4} metalness={.7} shadow={false}/>
    <Instances parts={awScrit} color="#56703a" jitter={0} shadow={false}/><mesh position={[0,3.18,-6.655]} geometry={discZ} scale={.26} material={lit('#e3b04a')} raycast={noRaycast}/><mesh position={[0,3.18,-6.65]} geometry={wallPlane} scale={[.05,.62,1]} material={lit('#2a2014')} raycast={noRaycast}/></>
   :<><Instances parts={awSpearsUp} geometry={geo.cyl} color="#6b5236" shadow={false}/><Instances parts={awTipsUp} geometry={geo.cone} color="#9a9ea0" roughness={.4} metalness={.7} shadow={false}/></>}
   <Instances parts={ally?awShieldsWall:awShieldsWary} geometry={geo.cyl} color="#8a3b2a" jitter={.25} shadow={false}/>
   <Instances parts={awMugs} geometry={geo.cyl} color="#8d7a5a" shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={room} url={K.wall} parts={awWalls} tint="#9a9284" radius={p=>.5*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={K.door} parts={wallRow(-7.2,[0])} tint="#9a9284" radius={p=>.5*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={K.broken} parts={awLow} tint="#8a8274" radius={p=>.5*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={A.bed} parts={awBeds} radius={p=>.75*Math.min(p[3],p[5])}/><Solid ctx={room} parts={awPosts} geometry={geo.cyl} radius={fixed(.06)} color="#4a3624"/><Instances parts={awRolls} geometry={geo.cyl} color="#5a6470" shadow={false}/>
   <Solid ctx={room} parts={awBags} geometry={geo.rock} color="#7a6248" jitter={.35} flat radius={fixed(.22)}/>
   <Solid ctx={room} parts={awRack} radius={fixed(.06)} color="#4a3624"/>
   <SolidKit ctx={room} url={K.crates} parts={awCrates} radius={p=>1.1*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={K.box} parts={awBoxes} radius={p=>.75*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={K.barrel} parts={awBarrels} radius={p=>.9*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={K.table} parts={awTable} radius={p=>1*Math.min(p[3],p[5])}/>
   <Solid ctx={room} parts={awStand} geometry={geo.cyl} radius={fixed(.15)} color="#2e2a26" roughness={.5} metalness={.6}/><KitInstances url={G.brazier} parts={awBrazier} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#5a5048',.9)} shadow={false}/>
  </group>
  <Flame position={[6.3,1.42,-6.3]} size={1.1} reduced={reduced}/>
  <Light position={[6,2,-5.8]} color="#ff9a4e" intensity={16} distance={11}/><Light position={[0,2.2,-7.6]} color="#7f9fd8" intensity={5} distance={6}/>
  <Light position={[-3.4,2.6,-5.4]} color={ally?'#ffc27a':'#9fb0c8'} intensity={ally?9:6} distance={9}/>
 </>;
}

// ── depth-3 The Engine of Hunger: a round glass seal in a machine wall, the dark pressing behind it, three visions on the glass ──
const ehWall:Part[]=[[0,4,-8.6,24,8,1.4]],ehButtress:Part[]=[-8.6,-3.5,3.5,8.6].map(x=>[x,4,-7.75,.9,8,.5]);
const ehRivets:Part[]=Array.from({length:28},(_,i)=>{const a=i/28*Math.PI*2;return [Math.cos(a)*2.78,3+Math.sin(a)*2.78,-7.62,.08,.08,.08] as Part;});
const ehPanes:Part[]=[-1,1].flatMap(s=>[[s*6,4.4,-7.8,2.3,.14,.14],[s*6,.8,-7.8,2.3,.14,.14],[s*7.1,2.6,-7.8,.14,3.7,.14],[s*4.9,2.6,-7.8,.14,3.7,.14],[s*6,2.6,-7.8,.08,3.6,.08]] as Part[]);
const ehPipes:Part[]=[[0,6.05,-7.7,.16,7.6,.16,0,0,Math.PI/2],[-3.05,3,-7.72,.12,6,.12],[3.05,3,-7.72,.12,6,.12],[-6,5.2,-7.7,.1,2,.1,0,0,Math.PI/2],[6,5.2,-7.7,.1,2,.1,0,0,Math.PI/2]];
const ehPistons:Part[]=[-4.2,-1.6,1].flatMap(z=>[[-7,1.1,z,.45,2.2,.45],[-7,2.85,z,.13,1.5,.13],[-7,3.6,z,.3,.18,.3]] as Part[]);
const ehCracks=lines([...crack(0,-6.4,0,5.4,6,41),...crack(-.9,-6.4,-.25,4.2,5,51),...crack(1,-6.4,.3,4,5,61),...crack(-2.6,-6.4,-.6,3.2,4,71),...crack(2.7,-6.4,.55,3,4,81)],.006);
const ehCloth:Part[]=[[5.7,2.75,-7.66,1.3,3.4,.06,.04,.05,.03],[6.45,2.9,-7.62,1.2,3.2,.06,-.06,.08,-.05]],ehHeap:Part[]=[[6.5,.22,-6.3,.9,.36,.7,.4]];
const ehRock=cavern(301,{back:-9.4,gap:[-9,9],west:-8});
const ehGears:[number,number,number,number][]=[[-6,5.85,1.25,.22],[-8.15,4.55,.85,-.33],[6,5.85,1.25,-.22],[8.15,4.55,.85,.33]];
function EngineOfHunger({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Floor parts={slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7})} color="#30272a" seam="#5c1612" base="#0e0808" roughness={.55} metalness={.45} jitter={.1}/>
  <group>
   <Instances parts={ehCracks} color="#ff6a4a" material={lit('#ff5236',.85)} shadow={false}/>
   <mesh position={[0,3,-7.86]} geometry={discZ} scale={2.62} material={darkGlass} raycast={noRaycast}/>
   {[[.5,.9],[1.3,1.65],[2,2.25]].map(([a,b])=><mesh key={a} position={[0,3,-7.84]} material={lit('#000000',.55)} raycast={noRaycast}><ringGeometry args={[a,b,40]}/></mesh>)}
   {[-6,6].map(x=><mesh key={x} position={[x,2.6,-7.86]} geometry={wallPlane} scale={[2.2,3.6,1]} material={darkGlass} raycast={noRaycast}/>)}
   <Instances parts={ehCloth} color="#5a5040" jitter={.2} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={ehRock} color="#2a2221"/>
   <Solid ctx={room} parts={ehWall} color="#221918" jitter={0} roughness={.7} radius={thin}/><Solid ctx={room} parts={ehButtress} color="#3c302c" roughness={.5} metalness={.6} jitter={.05} radius={thin}/>
   <mesh position={[0,3,-7.78]} scale={2.78} geometry={ring} material={iron} castShadow raycast={noRaycast}/><Instances parts={ehRivets} geometry={geo.rock} color="#7c665a" roughness={.4} metalness={.7} shadow={false}/>
   <Instances parts={ehPanes} color="#40332d" roughness={.45} metalness={.7} shadow={false}/><Instances parts={ehPipes} geometry={geo.cyl} color="#5a4c3c" roughness={.4} metalness={.7} shadow={false}/>
   <Solid ctx={room} parts={ehPistons} geometry={geo.cyl} radius={fixed(.25)} color="#504139" roughness={.4} metalness={.7}/>
   <Solid ctx={room} parts={ehHeap} geometry={geo.rock} color="#5a5040" flat radius={fixed(.45)}/>
   {ehGears.map(([x,y,r,v])=><Spin key={x+':'+y} position={[x,y,-7.82]} speed={v} reduced={reduced}><mesh geometry={GEAR} scale={[r,r,1]} material={iron} castShadow raycast={noRaycast}/></Spin>)}
  </group>
  <Light position={[0,3,-6.4]} color="#ff3a26" intensity={18} distance={11}/><Light position={[5,5,-2]} color="#ffb27a" intensity={8} distance={14}/><Light position={[0,6.4,-5.6]} color="#ff6236" intensity={10} distance={10}/><Light position={[-6.4,2.6,-1.6]} color="#c4503a" intensity={4} distance={7}/>
 </>;
}

// ── depth-4 The Last Living Keeper: a worn circle older than Briarwatch, standing stones, Neris's alcove and a wall of names ──
const lkStones:Part[]=[200,220,240,300,320,340].map((d,i)=>{const a=d*Math.PI/180;return [Math.cos(a)*8.6,0,Math.sin(a)*8.6,3,2.6+rand(i)*1.4,3,-a] as Part;});
const lkStubs:Part[]=[25,60,120,155].map((d,i)=>{const a=d*Math.PI/180;return [Math.cos(a)*8.4,0,Math.sin(a)*8.4,3,3,3,rand(i)*6] as Part;});
const lkRunes:Part[]=Array.from({length:30},(_,i)=>{const a=i/30*Math.PI*2;return [Math.cos(a)*4.55,.005,Math.sin(a)*4.55,.07,.002,i%3?.3:.5,Math.PI/2-a] as Part;});
const lkSpokes=lines(Array.from({length:6},(_,i)=>{const a=i/6*Math.PI*2+.26;return [Math.cos(a)*2.25,Math.sin(a)*2.25,Math.cos(a)*3.85,Math.sin(a)*3.85,.07] as [number,number,number,number,number];}),.005);
/** Names of every replacement who never arrived, cut in rows into the alcove walls, and her tallies beside them. */
const lkNames:Part[]=[-1,1].flatMap(s=>Array.from({length:8},(_,r)=>Array.from({length:6},(_,c)=>{const i=r*6+c+(s>0?60:0);return [s*(2.1+c*.62+rand(i)*.08),.75+r*.36,-8.38,.3+rand(i+5)*.25,.05,.01] as Part;})).flat());
const lkTallies:Part[]=[-1,1].flatMap(s=>Array.from({length:5},(_,g)=>[...Array.from({length:4},(_,k)=>[s*(1.95+g*.4+k*.07),3.85,-8.38,.025,.26,.01] as Part),[s*(2.05+g*.4),3.85,-8.37,.025,.34,.01,0,0,s*1.1] as Part]).flat());
const lkWalls:Part[]=wallRow(-8.9,[-4,4]),lkUrns:Part[]=[[-2.3,0,-7.4,3,3,3],[-3,0,-7.7,2.4,2.4,2.4],[3,0,-7.5,3,3,3]];
const lkCandles:Part[]=[[-1.6,0,-7.1,.6,.6,.6],[1.6,0,-7.2,.6,.6,.6],[-.5,.98,-7.55,.45,.45,.45],[.45,.98,-7.45,.45,.45,.45],[-3.8,0,-7.4,.5,.5,.5],[3.9,0,-7.6,.5,.5,.5]];
const lkBedroll:Part[]=[[2.1,.15,-7.15,.19,1.3,.19,0,0,Math.PI/2]],lkBlanket:Part[]=[[2.1,.06,-6.9,1.4,.06,.7,.1]];
const lkRock=cavern(401,{back:-10.4,gap:[-6.5,6.5],tall:1.2,west:-9.4});
function LastLivingKeeper({room}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Floor parts={slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7})} color="#5b554b" seam="#1d1914" base="#14110d" jitter={.2}/>
  <group>
   {[[2.1,2.24,0,Math.PI*2],[3.86,4,.3,Math.PI*1.7],[5.02,5.16,-.4,Math.PI*1.5],[5.02,5.16,Math.PI*1.25,Math.PI*.6]].map(([a,b,t0,tl])=><mesh key={a+':'+t0} position={[0,.005,0]} rotation={[-Math.PI/2,0,0]} material={lit('#e7c878',.75)} raycast={noRaycast}><ringGeometry args={[a,b,72,1,t0,tl]}/></mesh>)}
   <Instances parts={[...lkRunes,...lkSpokes]} color="#e7c878" material={lit('#e7c878',.75)} shadow={false}/>
   <Instances parts={[...lkNames,...lkTallies]} color="#d8c391" material={lit('#cdb98a',.7)} shadow={false}/>
   <mesh position={[0,1.7,-9.25]} geometry={wallPlane} scale={[2.8,3.2,1]} material={lit('#0e1414')} raycast={noRaycast}/>
   <Instances parts={lkBlanket} color="#6d5a48" jitter={0} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={lkRock} color="#3c362e"/>
   <SolidKit ctx={room} url={K.wall} parts={lkWalls} tint="#bdb096" radius={p=>.5*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={K.arched} parts={wallRow(-8.9,[0])} tint="#bdb096" radius={p=>.5*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={G.square} parts={lkStones} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#9c968a',.9)} radius={p=>.17*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={G.broken} parts={lkStubs} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#8c867a',.9)} radius={p=>.28*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={G.altar} parts={[[0,0,-7.6,2,2,2]]} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#a39c8e',.9)} radius={p=>.33*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={G.urn} parts={lkUrns} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#d8c4a4',.9)} shadow={false} radius={p=>.13*Math.min(p[3],p[5])}/>
   <KitInstances url={K.candle} parts={lkCandles} shadow={false}/>
   <Solid ctx={room} parts={lkBedroll} geometry={geo.cyl} radius={fixed(.2)} color="#5f5a4c"/>
  </group>
  <Light position={[0,1.8,-7]} color="#ffcf8a" intensity={14} distance={9}/><Light position={[0,3.4,-1.5]} color="#ecd9a4" intensity={5} distance={10}/><Light position={[-5.6,5,-5]} color="#8fd8d0" intensity={6} distance={10}/>
 </>;
}

// ── depth-5 The Fracture Gallery: a cracked landing over the chasm, three broken bridges to the core, the counterweights that mend them ──
const fgLanding=slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7,extent:6});
const fgBridges:[number,[number,number][]][]=[[-4,[[5,7]]],[0,[[9,10],[15,99]]],[4,[[3,4],[12,99]]]];
const fgDeck:Part[]=fgBridges.flatMap(([x,gaps],b)=>Array.from({length:17},(_,i)=>{if(gaps.some(([a,c])=>i>=a&&i<=c))return [];const before=gaps.some(([a])=>i===a-1),after=gaps.some(([,c])=>i===c+1),sag=Math.sin(i/16*Math.PI)*.35;return [[x+(rand(i+b*20)-.5)*.12,-.15-sag-(before||after?.25:0),-7.2-i*1.02,1.8,.26,.94,(rand(i+b*7)-.5)*.06,before?-.32:after?.32:0,(rand(i+b*3)-.5)*.05] as Part];}).flat());
const fgRails:Part[]=fgDeck.filter((_,i)=>i%2===0).flatMap(([x,y,z,,,,ry,rx])=>[-1,1].map(s=>[x+s*.88,y+.5,z,.05,.95,.05,ry,rx] as Part));
const fgAbut:Part[]=[-4,0,4].flatMap(x=>[[x-1.15,0,-6.3,2.2,2,2.2],[x+1.15,0,-6.3,2.2,2,2.2]] as Part[]);
const fgAnchors:Part[]=[-4,0,4].flatMap(x=>[[x-.62,.03,-5.95,.2,.2,.2,0,Math.PI/2],[x+.62,.03,-5.95,.2,.2,.2,0,Math.PI/2]] as Part[]);
const fgMarks:Part[]=[-4,0,4].flatMap(x=>[-.62,.62].flatMap(o=>[[x+o-.1,.006,-5.55,.05,.002,.34,.6],[x+o+.1,.006,-5.55,.05,.002,.34,-.6]] as Part[]));
const fgParapet:Part[]=[...[-1,1].flatMap(s=>[-4.4,-3,-1.2,.6,2.2,3.8,5.6].filter((_,i)=>rand(i+s)>.2).map((z,i)=>[s*6.45,.3,z,.3,.45+rand(i+s*3)*.35,1.1] as Part)),...[-5.2,-3.4,-1.6,.6,2.4,4.2].map((x,i)=>[x,.3,6.45,1.1,.45+rand(i+9)*.3,.3] as Part)];
const fgGantry:Part[]=[-1,1].flatMap(s=>[[s*6.3,3.4,-6.2,.3,6.8,.3],[s*6.3,3.4,-1.4,.3,6.8,.3],[s*6.3,6.85,-5.6,.36,.36,8.8]] as Part[]);
const fgWeights:Part[]=[[-6.3,2.6,-9.6,1.3,1.6,1.3],[6.3,3.4,-9.6,1.3,1.6,1.3]],fgBands:Part[]=fgWeights.flatMap(([x,y,z])=>[[x,y+.45,z,1.36,.12,1.36],[x,y-.45,z,1.36,.12,1.36]] as Part[]);
const fgCracks=lines([...crack(-5,-6.4,.6,7,6,501),...crack(4.8,-6.5,-.5,6,5,511),...crack(-1,-6.5,.1,9,7,521),...crack(6.4,2,-1.9,6,5,531),...crack(-6.4,3.5,1.7,5,4,541)],.006);
const fgGlass:Part[]=[...cluster(-6.2,-6.1,6,551),...cluster(6.1,4.6,5,561,.8),...cluster(-6.2,1.4,5,571,.9),...cluster(6.25,-3.4,4,581,.7),...cluster(-2,-6.35,4,591,.7)];
const fgBones:Part[]=Array.from({length:14},(_,i)=>{const s=i%2?1:-1,z=-5+i*.75;return [s*(6.15+rand(i)*.3),.25,z,.07,.6+rand(i+1)*.5,.07,rand(i+2)*6,(rand(i+3)-.5)*.8,s*(.4+rand(i+4)*.5)] as Part;});
const fgCliffs:Part[]=[...[-1,1].flatMap(s=>Array.from({length:8},(_,i)=>[s*(13+rand(i+s*5)*3),-8,-32+i*5.5,5+rand(i)*3,16+rand(i+2)*6,5,rand(i+4)*6] as Part)),...Array.from({length:5},(_,i)=>[-10+i*5,-6,-38,6,18,5,i] as Part)];
const fgIsland:Part[]=[[0,-2,-27,4.6,3.4,3.8,.4],[-1.8,-3.4,-26,2.6,2.6,2.4,1.2]];
function FractureGallery({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  {/* No cavern floor: the landing is a block over the chasm. */}
  <mesh position={[0,-32,0]} geometry={plane} scale={[120,1,120]} material={lit('#020306')} raycast={noRaycast}/>
  <mesh position={[0,-.15,-.3]} geometry={plane} scale={[13.2,1,13.6]} material={lit('#5fd0ff')} raycast={noRaycast}/>
  <mesh position={[0,-2.3,-.3]} material={mat('#1c1f26',1)} receiveShadow raycast={noRaycast}><boxGeometry args={[13.4,4.2,13.8]}/></mesh>
  <Instances parts={fgLanding} color="#3a3e48" jitter={.18} shadow={false}/>
  <group>
   <Instances parts={fgCracks} color="#bff0ff" material={lit('#a8e8ff',.9)} shadow={false}/><Instances parts={fgMarks} color="#e2b23a" material={lit('#e2b23a',.85)} shadow={false}/>
   <Instances parts={fgAnchors} geometry={ring} color="#5a5e66" roughness={.4} metalness={.7} shadow={false}/>
   <Instances parts={fgRails} geometry={geo.cyl} color="#4a3c30" shadow={false}/>
   <Instances parts={[...chain(-6.3,-9.6,3.4,6.7),...chain(6.3,-9.6,4.2,6.7)]} geometry={geo.link} color="#4f5052" roughness={.5} metalness={.7} shadow={false}/>
   <Instances parts={fgCliffs} geometry={geo.rock} color="#1e222b" flat jitter={.2} shadow={false}/><Instances parts={fgIsland} geometry={geo.rock} color="#2a2430" flat shadow={false}/>
   {/* The core beyond the bridges. */}
   <mesh position={[0,4,-27]} scale={2.2} geometry={orb} material={glow('#ffd0f4','#ff6ad8',2.2)} raycast={noRaycast}/>
   <Spin position={[0,4,-27]} rotation={[.5,0,.3]} speed={.15} reduced={reduced}><mesh scale={3.4} geometry={ring} material={glow('#ffb8ee','#ff6ad8',1.4)} raycast={noRaycast}/></Spin>
  </group>
  <group userData={{blocksLabels:true}}>
   <Instances parts={fgDeck} color="#5a4a3a" jitter={.25}/><Instances parts={fgWeights} color="#4a4e56" jitter={.1}/><Instances parts={fgBands} color="#2e3036" roughness={.4} metalness={.7} shadow={false}/>
   <Solid ctx={room} parts={fgParapet} color="#3e424c" jitter={.12} radius={thin}/>
   <Solid ctx={room} parts={fgGantry} radius={fixed(.2)} color="#4a3c30"/>
   <SolidKit ctx={room} url={G.square} parts={fgAbut} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#6a6e7a',.9)} radius={p=>.17*Math.min(p[3],p[5])}/>
   <Solid ctx={room} parts={fgGlass} geometry={shard} radius={fixed(.3)} color="#d8f2ff" material={glow('#d8f2ff','#5fb8ff',.7,.82)} shadow={false}/>
   <Solid ctx={room} parts={fgBones} geometry={geo.cone} radius={fixed(.1)} color="#d8d0bc" jitter={.1} shadow={false}/>
  </group>
  <Light position={[0,1.2,-1]} color="#7fd6ff" intensity={7} distance={9}/><Light position={[0,4,-23]} color="#ff7ae0" intensity={60} distance={30}/><Light position={[5,6,3]} color="#c8d8ff" intensity={5} distance={14}/>
 </>;
}

// ── depth-6 The Sixth Stone: a ring of blades turning round the last tuning stone, a forge of old machine parts, the controls behind ──
const ssBlades:Part[]=Array.from({length:16},(_,i)=>{const a=i/16*Math.PI*2;return [Math.cos(a)*2.2,Math.sin(a)*2.2,0,.26,1.1,.06,0,0,a+Math.PI/2] as Part;});
const ssColumns:Part[]=[-8.4,-4.8,4.8,8.4].map(x=>[x,0,-7.6,3.6,5,3.6]);
const ssPistons:Part[]=[-1,1].flatMap(s=>[[s*3.5,1.6,-7.4,.34,3.2,.34,0,0,s*.38],[s*2.9,3.05,-7.4,.14,1.6,.14,0,0,s*.38]] as Part[]);
const ssConsole:Part[]=[[0,.55,-6.35,2.6,1.1,.8],[0,1.17,-6.15,2.6,.08,.72,0,-.6]],ssLevers:Part[]=[-.9,-.45,0,.45,.9].map((x,i)=>[x,1.42,-5.98,.035,.5,.035,0,.35+(i%2)*.25]);
const ssKnobs:Part[]=[-.9,-.45,0,.45,.9].map(x=>[x,1.67,-5.9,.07,.07,.07]);
const ssScrap:Part[]=[[6.6,0,1.8,3,3,3,.4],[6.9,0,-2.6,2.6,2.6,2.6,1.6],[-6.8,0,3.2,3,3,3,2.4]],ssParts:Part[]=[[6.7,.08,1.3,.5,.5,1,0,Math.PI/2],[6.4,.12,2.4,.35,.35,1,.6,Math.PI/2-.3],[-6.9,.08,2.6,.45,.45,1,0,Math.PI/2],[7.1,.1,-2.1,.38,.38,1,0,Math.PI/2+.2]];
const ssBands:Part[]=[0,2.4,4.8,7.2].map(y=>[0,y+.6,-8.75,24,.18,.06]);
const ssRock=cavern(601,{back:-10,gap:[-10,10],west:-9.4});
function SixthStone({room,reduced}:{room:RoomCtx;reduced:boolean}){
 const lifted=room.save&&roomState(room.save).settled;
 return <>
  <mesh position={[0,-1.1,0]} geometry={plane} scale={[40,1,40]} material={mat('#0e0a08',1)} raycast={noRaycast}/>
  <mesh position={[0,-.7,0]} geometry={plane} scale={[16,1,16]} material={lit('#c4501c')} raycast={noRaycast}/>
  <TintedKit url={A.grate} parts={kitFloor(0)} tint="#6e5c4a" shadow={false}/>
  <group>
   {[[2.6,2.76],[1,1.08]].map(([a,b])=><mesh key={a} position={[0,.07,0]} rotation={[-Math.PI/2,0,0]} material={decal('#c89a4a',.75)} raycast={noRaycast}><ringGeometry args={[a,b,64]}/></mesh>)}
   <Instances parts={ssBands} color="#a07a3e" material={brass} shadow={false}/>
   <Instances parts={ssKnobs} geometry={geo.rock} color="#9cff8a" material={glow('#c8ffb0','#58e04a',1.4)} shadow={false}/>
   <Instances parts={ssParts} geometry={GEAR_SMALL} color="#5a4a3a" roughness={.5} metalness={.6} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={ssRock} color="#2e241e"/>
   <Solid ctx={room} parts={[[0,4.5,-9.4,24,9,1.2]]} color="#221c18" jitter={0} roughness={.7} radius={thin}/>
   <mesh position={[0,3.3,-8.5]} rotation={[Math.PI/2,0,0]} material={iron} castShadow raycast={noRaycast}><cylinderGeometry args={[3.5,3.5,.4,40]}/></mesh>
   {/* The ring of blades and the sixth stone at its heart. */}
   <Spin position={[0,3.3,-7.95]} speed={.22} reduced={reduced||!!lifted}>
    <mesh scale={2.95} geometry={ring} material={brass} castShadow raycast={noRaycast}/><mesh scale={1.15} geometry={ring} material={brass} raycast={noRaycast}/>
    <Instances parts={ssBlades} geometry={geo.tent} color="#c4c7cf" material={steel}/>
   </Spin>
   {!lifted&&<Spin position={[0,3.3,-7.8]} axis="y" speed={.7} reduced={reduced}><mesh scale={.62} geometry={shard} material={glow('#fff3cf','#ffc45a',2.4)} raycast={noRaycast}/></Spin>}
   <SolidKit ctx={room} url={G.column} parts={ssColumns} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#9a7a5a',.9)} radius={p=>.2*Math.min(p[3],p[5])}/>
   {([[-6.6,5,1.6,.18],[-6.6,1.9,1,-.29],[6.6,5,1.6,-.18],[6.6,1.9,1,.29]] as const).map(([x,y,r,v])=><Spin key={x+':'+y} position={[x,y,-8.75]} speed={v} reduced={reduced}><mesh geometry={GEAR} scale={[r,r,1]} material={iron} castShadow raycast={noRaycast}/></Spin>)}
   <Solid ctx={room} parts={ssPistons} geometry={geo.cyl} radius={fixed(.25)} color="#5a4c3c" roughness={.4} metalness={.7}/>
   <Solid ctx={room} parts={ssConsole} radius={fixed(.38)} color="#3a302a" roughness={.5} metalness={.5}/><Instances parts={ssLevers} geometry={geo.cyl} color="#a07a3e" material={brass} shadow={false}/>
   <SolidKit ctx={room} url={G.debris} parts={ssScrap} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#7a6250',.9)} shadow={false} radius={p=>.3*Math.min(p[3],p[5])}/>
  </group>
  <Light position={[0,3.3,-6.6]} color="#ffe0a0" intensity={24} distance={12}/><Light position={[-6,3,-3]} color="#ff9a50" intensity={7} distance={9}/><Light position={[5,4,2]} color="#ffb070" intensity={4} distance={12}/>
 </>;
}

// ── depth-7 The Heart Below: six tuning stones on pylons round a hollow where the hungry force pushes through, a circuit of light ──
const HOLLOW:[number,number]=[0,-12.5];
const hbPylonAt=Array.from({length:6},(_,i)=>{const a=(30+i*60)*Math.PI/180;return [HOLLOW[0]+Math.cos(a)*5.4,HOLLOW[1]+Math.sin(a)*5.4] as [number,number];});
const hbPylons:Part[]=hbPylonAt.map(([x,z],i)=>[x,0,z,2.6,1.9,2.6,i*.5]);
const STONE_COLOURS=['#7fe0ff','#ffb24a','#b8fff0','#c9a0ff','#ff8a7a','#fff2c0'];
const hbCircuit=lines([...hbPylonAt.map(([x,z],i)=>{const [nx,nz]=hbPylonAt[(i+1)%6];return [x,z,nx,nz,.09] as [number,number,number,number,number];}),...hbPylonAt.map(([x,z])=>{const dx=HOLLOW[0]-x,dz=HOLLOW[1]-z,d=Math.hypot(dx,dz);return [x+dx/d*.7,z+dz/d*.7,x+dx/d*1.6,z+dz/d*1.6,.07] as [number,number,number,number,number];}),[hbPylonAt[1][0],hbPylonAt[1][1]+.6,0,-2.2,.1]],.008);
const hbFractures=lines([...crack(-3.2,-9.4,.5,6,6,701),...crack(3.4,-9.6,-.4,6.4,6,711),...crack(-6,-12,1.2,5,5,721),...crack(5.8,-12.4,-1.3,4.6,5,731),...crack(0,-8.8,.05,5.5,6,741)],.007);
const hbBulges:Part[]=Array.from({length:9},(_,i)=>{const a=i/9*Math.PI*2+.3;return [HOLLOW[0]+Math.cos(a)*3.1,.1,HOLLOW[1]+Math.sin(a)*3.1,.5+rand(i)*.5,.45+rand(i+1)*.5,.5+rand(i+2)*.4,a] as Part;});
const hbStalactites:Part[]=Array.from({length:22},(_,i)=>{const x=-12+rand(i+700)*24,z=-8-rand(i+710)*12;return [x,10.5,z,.35+rand(i+720)*.4,2.5+rand(i+730)*3.5,.35+rand(i+720)*.4,rand(i)*3,Math.PI] as Part;});
const hbRock=cavern(701,{back:-19.5,gap:[-9,9],tall:1.8,west:-9.8});
// The hollow has two light sources. The six stones feed a warm circuit in
// the floor. Cold threads turn around a lightless centre on the curved shell.
// Both are cheap local effects, with no second scene render or post-processing.
const voidMat=new THREE.MeshStandardMaterial({color:'#211432',roughness:.35,metalness:.62});
const heartVert=`
 varying vec3 outward;
 varying vec3 eye;
 void main(){
  vec4 point=modelViewMatrix*vec4(position,1.);
  outward=normalMatrix*normal;
  eye=-point.xyz;
  gl_Position=projectionMatrix*point;
 }`;
const heartFrag=`
 uniform float phase;
 varying vec3 outward;
 varying vec3 eye;
 void main(){
  vec3 v=normalize(eye);
  vec3 n=normalize(outward);
  vec3 right=normalize(cross(vec3(0.,1.,0.),v));
  vec2 uv=vec2(dot(n,right),dot(n,cross(v,right)));
  float r=length(uv);
  float a=atan(uv.y,uv.x+.00001);
  float theta=a*3.0-r*14.+phase*.7;
  float current=sin(theta+sin(a*5.+phase-r*17.)*.56+sin(a*10.-r*21.)*.12);
  float edge=.47+current*.056;
  float strands=sin(r*56.-a*5.+current*3.-phase);
  float corona=exp(-abs(r-edge)*21.);
  float rim=pow(1.-max(dot(n,v),0.),3.);
  float stream=smoothstep(.4,.5,r)*(.5+.5*strands)*(.6+.4*current);
  vec3 c=vec3(.007,.002,.025);
  c+=vec3(.24,.055,.66)*smoothstep(.4,.85,r);
  c+=vec3(.2,.55,1.2)*stream;
  c+=vec3(1.9,.97,.63)*corona;
  c+=vec3(.64,.35,.92)*rim;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
const sealVert=`
 varying vec2 p;
 void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const sealFrag=`
 varying vec2 p;
 float line(float d,float w){
  return 1.-smoothstep(w,w+max(fwidth(d)*.85,.002),abs(d));
 }
 void main(){
  float r=length(p),a=atan(p.y,p.x+.00001);
  float t=mod(a+.5235988,1.0471976)-.5235988;
  vec2 q=vec2(cos(t),sin(t))*r;
  float stroke=line(r-.42,.003)+line(r-.505,.002)+line(r-.47,.001)*smoothstep(.3,.46,cos(36.*a));
  stroke+=line(abs(q.x-.50)+abs(q.y)*1.6-.09,.004);
  stroke+=line(q.y,.001)*smoothstep(.56,.67,q.x)*(1.-smoothstep(.67,.92,q.x));
  stroke+=line(r-.91,.002)*smoothstep(.1,.5,cos(a*6.));
  float halo=exp(-abs(r-.46)*13.);
  vec3 light=vec3(1.,.61,.20)*stroke+vec3(.11,.045,.22)*halo;
  gl_FragColor=vec4(light,1.);
  #include <colorspace_fragment>
 }`;
function HollowLight({reduced}:{reduced:boolean}){
 const phase=useMemo(()=>({phase:{value:0}}),[]);
 useFrame((_,delta)=>{if(!reduced)phase.phase.value+=Math.min(delta,.06);});
 return <>
  <mesh position={[HOLLOW[0],.92,HOLLOW[1]]} scale={[2.55,2.23,2.55]} raycast={noRaycast}>
   <sphereGeometry args={[1,48,32]}/>
   <shaderMaterial uniforms={phase} vertexShader={heartVert} fragmentShader={heartFrag}/>
  </mesh>
  <mesh position={[0,.022,0]} rotation-x={-Math.PI/2} raycast={noRaycast}>
   <planeGeometry args={[7.6,7.6]}/>
   <shaderMaterial vertexShader={sealVert} fragmentShader={sealFrag} depthWrite={false} transparent blending={THREE.AdditiveBlending}/>
  </mesh>
  <group position={[0,1.15,HOLLOW[1]]}>
   {[-1,1].map(sign=><Spin key={sign} position={[0,0,0]} speed={sign*.14} axis="y" reduced={reduced}>
    <mesh rotation={[1.2,0,sign*.72]} material={beam(sign===1?'#9ac4ff':'#ffe3ac',.82)} raycast={noRaycast}>
     <torusGeometry args={[3.32,.026,5,80]}/>
    </mesh>
   </Spin>)}
   {!reduced&&<Sparkles position={[0,1,0]} count={100} size={4.2} speed={.42} opacity={.93} color="#ffdfa4" scale={[9,5,8]}/>}
  </group>
 </>
}
// The six plinths key into the cap. After the circuit closes, each stone
// retains its own colour. Remove the live fractures and their violet light.
// NAU-525: when Scrit kept the seal at the relay, its plinth holds light, not a stone.
const circuitCap=(relay:boolean)=>Set3D.arrange(l=>{
 l.stem('#101d2b',0,.039,0,3.584,.19);
 l.stem('#334051',0,.139,0,2.848,.081);
 for(const r of [.59,1.162,2.652,3.276])l.ring(Set3D.brass,0,.182,0,r,true);
 for(let i=0;i<36;i++){
  const t=Math.PI*i/18,x=Math.cos(t),z=Math.sin(t);
  l.box('#e8cf8e',x*2.958,.209,z*2.958,.237,.042,.069,-t);
 }
 STONE_COLOURS.forEach((color,i)=>{
  const a=(30+60*i)*Math.PI/180,x=Math.cos(a),z=Math.sin(a);
  l.box('#c69051',x*1.928,.244,z*1.928,2.91,.157,.371,-a);
  l.glass(color,x*1.871,.325,z*1.871,2.846,.042,.092,-a);
  l.box('#f8d691',x*1.872,.337,z*1.872,.542,.152,.542,-a+.785);
  if(!(relay&&i===0))l.put('stone',color,[x*1.872,.468,z*1.872,.267,.301,.267,-a],'glass');
 });
 l.stem('#955c33',0,.321,0,.519,.33);
 l.put('point','#fff0ba',[0,.775,0,.413,.596,.413],'glass');
});
const closedCircuit=circuitCap(false),closedCircuitAtRelay=circuitCap(true);
function HeartBelow({room,reduced}:{room:RoomCtx;reduced:boolean}){
 const sealed=room.save&&roomState(room.save).settled,relay=!!room.save&&!room.save.inventory.seal;
 return <>
  <Floor parts={slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7})} color="#25212b" seam="#5a1a50" base="#09070c" jitter={.14} roughness={.6}/>
  <group>
   <Instances parts={hbCircuit} color="#ffe9a8" material={lit('#ffe6a0')} shadow={false}/>{!sealed&&<Instances parts={hbFractures} color="#c070ff" material={lit('#b45cff',.85)} shadow={false}/>}
   {sealed?<group position={[HOLLOW[0],0,HOLLOW[1]]}><Set3D.SetPieces layout={relay?closedCircuitAtRelay:closedCircuit}/><Set3D.Halo at={[0,.715,0]} size={3.654} color="#ffdb85"/></group>:<HollowLight reduced={reduced}/>}
   {/* The hollow: black, rimmed in violet, with the force bulging up through it. */}
   <mesh position={[HOLLOW[0],-.2,HOLLOW[1]]} geometry={plane} rotation={[0,0,0]} scale={[7.4,1,7.4]} material={lit('#000000')} raycast={noRaycast}/>
   <mesh position={[HOLLOW[0],-.19,HOLLOW[1]]} rotation={[-Math.PI/2,0,0]} material={lit('#b05cff')} raycast={noRaycast}><ringGeometry args={[3.5,3.68,64]}/></mesh>
   <mesh position={[HOLLOW[0],-.19,HOLLOW[1]]} rotation={[-Math.PI/2,0,0]} material={lit('#5a1f8a',.8)} raycast={noRaycast}><ringGeometry args={[4.1,4.2,64]}/></mesh>
   <Instances parts={hbStalactites} geometry={geo.cone} color="#2a2430" flat jitter={.2} shadow={false}/>
   {hbPylonAt.map(([x,z],i)=><Spin key={i} position={[x,2.9,z]} speed={.33} axis="y" reduced={reduced}>
    {!(relay&&i===0)&&<mesh rotation-y={i} scale={[.42,.6,.42]} geometry={shard} material={glow(STONE_COLOURS[i],STONE_COLOURS[i],.58)} raycast={noRaycast}/>}
    <mesh rotation-x={1.24} material={beam(STONE_COLOURS[i],.58)} raycast={noRaycast}><torusGeometry args={[.56,.021,5,32]}/></mesh>
   </Spin>)}
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={hbRock} color="#221d27"/>
   {!sealed&&<Instances parts={hbBulges} geometry={geo.rock} color="#07050b" material={voidMat}/>}
   <SolidKit ctx={room} url={G.square} parts={hbPylons} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#4a4258',.9)} radius={p=>.17*Math.min(p[3],p[5])}/>
  </group>
  <Light position={[HOLLOW[0],1.8,HOLLOW[1]]} color={sealed?'#ffcf90':'#b45cff'} intensity={40} distance={18}/><Light position={[0,3.4,-8.6]} color="#ffd27a" intensity={26} distance={13}/><Light position={[-3,3,-2]} color="#69aaff" intensity={25} distance={10}/><Light position={[4,3,2]} color="#ffb463" intensity={22} distance={10}/>
 </>;
}

// ── depth-8 The First Morning: the open relay, a shaft of dawn, the bell hung quiet over the road out, people waiting along it ──
const SHAFT_Z=-7.8;
const fmSteps:Part[]=Array.from({length:14},(_,i)=>{const h=(i+1)*.42;return [0,h/2,-6.3-i*.7,5.2,h,.7] as Part;}).concat([[0,2.94,-17.4,9,5.88,3.4]]);
const stepTop=(z:number)=>z>-5.95?0:Math.min(5.88,(Math.floor((-5.95-z)/.7)+1)*.42);
const fmColumns:Part[]=[-1,1].flatMap(s=>[-7.4,-10.8,-14.2].map(z=>[s*4.7,0,z,4.2,8.4,4.2] as Part));
const fmStairWalls:Part[]=[[-3.2,1.6,-11.6,1.2,3.2,11],[3.2,1.6,-11.6,1.2,3.2,11]];
const fmYoke:Part[]=[[0,7.1,SHAFT_Z,9.8,.55,.6],[0,6.62,SHAFT_Z,.3,.45,.3]];
const fmLanterns:Part[]=[-1,1].flatMap(s=>[-6.6,-8,-9.4,-10.8,-12.2,-13.6,-15].map(z=>[s*2.25,stepTop(z),z,2.4,2.4,2.4] as Part));
const fmLanternGlow:Part[]=fmLanterns.map(([x,y,z])=>[x,y+.42,z,.13,.2,.13]);
const fmBanners:[string,Part[]][]=[['#9a3a2a',[[-4.7,5.6,-6.25,1.3,3.6,.05],[4.7,5.6,-13.05,1.3,3.6,.05]]],['#3e5a9a',[[4.7,5.6,-6.25,1.3,3.6,.05],[-4.7,5.6,-9.65,1.3,3.6,.05]]],['#4c6a3a',[[4.7,5.6,-9.65,1.3,3.6,.05],[-4.7,5.6,-13.05,1.3,3.6,.05]]]];
const fmInlays:Part[]=Array.from({length:6},(_,i)=>{const a=i/6*Math.PI*2+Math.PI/6;return [Math.cos(a)*3.3,.006,Math.sin(a)*3.3,.28,.002,.28,a] as Part;});
const fmRock=cavern(181,{back:-19.5,gap:[-6,6],tall:1.6,west:-8.6,low:.55});
const fmLedge:Part[]=[[-7.4,-.05,-3.6,2.8,.2,6.4],[6.9,-.05,-6.2,2.4,.2,2.4]];
let motes:THREE.Points|undefined;
/** Dust in the dawn shaft: one Points draw, sinking slowly, frozen when `reduced`. */
function Motes({reduced}:{reduced:boolean}){
 const H=9,points=useMemo(()=>{if(motes)return motes;const p=new Float32Array(160*6);for(let i=0;i<160;i++){const a=rand(i*3.1)*Math.PI*2,r=Math.sqrt(rand(i*5.3))*3.4,x=Math.cos(a)*r,z=SHAFT_Z+Math.sin(a)*r,y=rand(i*7.7)*H;p.set([x,y,z,x,y+H,z],i*6);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const o=new THREE.Points(g,new THREE.PointsMaterial({color:'#ffe9c4',size:.06,transparent:true,opacity:.75,depthWrite:false}));o.frustumCulled=false;o.raycast=noRaycast;return motes=o;},[]);
 useFrame(({clock})=>{if(!reduced)points.position.y=-(clock.elapsedTime*.12)%H;});
 return <primitive object={points}/>;
}
function FirstMorning({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Floor parts={slabs(1.2,{gap:.07,jitter:.015,seed:(i,j)=>i*31+j*7})} color="#776c5c" seam="#2c251f" base="#1e1a17" jitter={.2}/>
  <group>
   <mesh position={[0,.005,0]} rotation={[-Math.PI/2,0,0]} material={decal('#b9a47c',.45)} raycast={noRaycast}><ringGeometry args={[3.24,3.34,64]}/></mesh>
   <Instances parts={fmInlays} geometry={geo.disc} color="#a9946c" material={decal('#9c8a66',.9)} shadow={false}/>
   {/* Dawn: the sky at the head of the road, and the light falling down the open shaft past the bell. */}
   <mesh position={[0,8.6,-19.05]} geometry={wallPlane} scale={[7,6,1]} material={lit('#ffe2b8')} raycast={noRaycast}/>
   <mesh position={[0,14,SHAFT_Z]} material={beam('#ffdcaa',.07)} raycast={noRaycast}><coneGeometry args={[4.6,28,28,1,true]}/></mesh>
   <mesh position={[0,14,SHAFT_Z]} material={beam('#fff2d8',.06)} raycast={noRaycast}><coneGeometry args={[2.4,28,20,1,true]}/></mesh>
   <mesh position={[0,.008,SHAFT_Z+1.2]} geometry={geo.disc} scale={[3.6,1,2.4]} material={beam('#ffe2b0',.12)} raycast={noRaycast}/>
   <Instances parts={fmLanternGlow} color="#ffd08a" material={glow('#ffe2a8','#ffb44d',1.6)} shadow={false}/>
   {fmBanners.map(([c,p])=><Instances key={c} parts={p} color={c} jitter={.1} shadow={false}/>)}
  </group>
  <group userData={{blocksLabels:true}}>
   <Cavern room={room} parts={fmRock} color="#5a4c40"/><Solid ctx={room} parts={fmLedge} color="#6e6253" jitter={.1} radius={thin}/>
   <Solid ctx={room} parts={fmSteps} color="#8d8170" jitter={.08} radius={thin}/><Solid ctx={room} parts={fmStairWalls} color="#6f6456" jitter={.08} radius={thin}/>
   <SolidKit ctx={room} url={G.column} parts={fmColumns} material={mapTint('/assets/env/kenney-graveyard-descent/Textures/colormap.png','#b8a68a',.9)} radius={p=>.2*Math.min(p[3],p[5])}/>
   <Instances parts={fmYoke} color="#4a3a2c" jitter={.05}/>
   {/* Briarwatch's bell, hung still over the road: for once only a bell. */}
   <mesh position={[0,4.3,SHAFT_Z]} scale={1.75} geometry={BELL} material={bronze} castShadow raycast={noRaycast}/>
   <mesh position={[0,4.75,SHAFT_Z]} scale={.26} geometry={orb} material={bronze} raycast={noRaycast}/>
   <KitInstances url={G.lantern} parts={fmLanterns} material={mat('#3a332c',.6,.5)} shadow={false}/>
  </group>
  <Motes reduced={reduced}/>
  <Light position={[0,7,-6.6]} color="#ffe2b0" intensity={40} distance={20}/><Light position={[0,4.6,-13]} color="#ffc070" intensity={12} distance={10}/><Light position={[0,3.4,-1]} color="#ffdcb4" intensity={8} distance={12}/><Light position={[-6.8,2.4,-3.4]} color="#ffc78f" intensity={5} distance={6}/>
 </>;
}

// ── Rooms by number ──
const ROOMS:Record<number,(p:{room:RoomCtx;reduced:boolean})=>ReactNode>={1:FoundersDescent,2:AbandonedWatch,3:EngineOfHunger,4:LastLivingKeeper,5:FractureGallery,6:SixthStone,7:HeartBelow,8:FirstMorning};
/** The eight Last Descent rooms, chosen by scene id. */

const scratchedStone=Set3D.arrange(l=>{
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const y=fdSteps[i][1]*2;
  Set3D.lamp(l,side*2.583,y,-6.1-i*.62,.92,'#ffd197');
  for(let j=0;j<=i%3;j++)l.glass('#f0c57f',side*(1.721+j*.115),y-.18,-5.784-i*.62,.032,.164,.012);
 }
});
const welcome=Set3D.arrange(l=>{
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const x=side*(3.89+i*.133),z=-5.918-i*1.59;
  Set3D.flowers(l,x,0,z,.675);Set3D.lamp(l,x,0,z,.875,'#ffe2ad',1.158);
 }
});
// From the steps the party can recognise the workers, captives and singers
// they have met. The last two rows sit on the stair treads, not in the air.
function LastCompany({save}:RoomProps){
 if(!save)return null;
 const {settled,won,fork}=roomState(save);
 switch(save.scene.id){
  case 'depth-1':return <>
   <Set3D.SetPieces layout={scratchedStone}/>
   <pointLight position={[-1.9,2.6,-5.41]} color="#f8b678" intensity={10} distance={6.7}/>
  </>;
  case 'depth-2':return settled||won?null:<>
   <Player who="guard" at={[1.671,0,-3.482]} yaw={-.68} talk={fork}/>
   <Player who="runner" at={[-1.884,0,-3.849]} yaw={.58} pose={fork?undefined:'worried'}/>
   {!fork&&<Player who="guard" part="watch" at={[-3.087,0,-4.693]} yaw={.224}/>}
  </>;
  case 'depth-3':return settled?null:<>
   {save.party.slice(0,3).map((a,i)=><Reflection key={a.id} person={a} at={[[0,2.117,-7.26],[-1.322,1.925,-7.194],[1.328,1.925,-7.234]][i] as Vec3} yaw={(i===1?1:i===2?-1:0)*.387}/>)}
   <mesh position={[0,3,-6.77]} geometry={discZ} scale={2.53} material={beam('#ffca99',.124)} raycast={noRaycast}/>
   <pointLight position={[.448,3.867,-4.989]} color="#ffd495" intensity={14} distance={5.8}/>
  </>;
  case 'depth-4':return <Player who="neris" at={[-.171,0,-3.28]} yaw={.333} talk/>;
  case 'depth-5':return settled||won?null:<>
   <Player who="sentinel" at={[-3.733,0,-4.576]} yaw={.652} size={.939}/>
   <Player who="sentinel" part="crack" at={[.133,0,-5.098]} yaw={-.159}/>
   <pointLight position={[-2.068,1.926,-3.39]} color="#84f0ff" intensity={12} distance={6.38}/>
  </>;
  case 'depth-6':return settled||won?null:<Player who="colossus" at={[.245,0,-4.025]} yaw={.065} size={1.06}/>;
  case 'depth-7':return <>
   <Player who="neris" at={settled?[2.918,0,-4.46]:[-2.155,0,-2.418]} yaw={settled?-.677:2.519} talk={settled}/>
   {STONE_COLOURS.map((color,i)=>{
    const a=i*Math.PI/3,x=Math.cos(a)*1.776,z=Math.sin(a)*1.776;
    return <group key={i} position={[x,.049,z]}>
     <mesh geometry={geo.disc} scale={[.214,1,.214]} material={lit(settled?'#fff0bb':color)} raycast={noRaycast}/>
     <Set3D.Halo at={[0,.092,0]} color={color} size={settled?1.2:.526}/>
    </group>;
   })}
  </>;
  case 'depth-8':return <>
   <Set3D.SetPieces layout={welcome}/>
   <Player who="baker" at={[-2.918,0,-2.546]} yaw={.931} talk/>
   <Player who="child" at={[-3.239,0,-3.819]} yaw={1.405}/>
   <Player who="blower" at={[-2.631,0,-4.812]} yaw={.652}/>
   <Player who="apprentice" at={[2.658,0,-3.046]} yaw={-.952}/>
   <Player who="porter" at={[3.287,0,-4.722]} yaw={-.776} talk/>
   <Player who="singer" at={[1.416,stepTop(-6.3),-6.3]} yaw={-.543}/>
   <Player who="chorister" at={[-1.346,stepTop(-7),-7]} yaw={.433}/>
   <Player who="elder" at={[-1.37,stepTop(-9.1),-9.1]} yaw={.547}/>
   <Player who="clerk" at={[1.415,stepTop(-9.8),-9.8]} yaw={-.359}/>
  </>;
  default:return null;
 }
}
export default function LastDescent({scene,save,reduced}:RoomProps){if(save?.journey&&save.journey.stage!=='road')return <DepthCrossing journey={save.journey} reduced={reduced}/>;const Room=ROOMS[Number(scene.split('-')[1])]??FoundersDescent;return <><Room key={scene} room={{save,scene}} reduced={reduced}/>{save&&<Company key={'cast-'+scene} save={save} reduced={reduced}><LastCompany scene={scene} save={save} reduced={reduced}/></Company>}</>;}

const stepsHome=Set3D.arrange(l=>{
 for(let j=0;j<13;j++){
  const Y=(j+1)*.149,Z=-2.569-.269*j;
  l.box('#525b78',-.935,Y/2,Z,3.17,Y,.276);
  for(const s of [-1,1]){
   l.box(Set3D.brass,-.935+s*1.142,Y+.006,Z,.058,.025,.273);
   if(j%3===0)Set3D.lamp(l,-.935+s*1.435,Y,Z,.913,'#ffb364');
  }
 }
 for(let i=0;i<13;i++)Set3D.letter(l,-2.141+rand(i)*2.622,.013+i*.005,-1.038+rand(18+i)*.413,i*.39);
});
const hearthStone=Set3D.arrange(l=>{
 const {brass,timber,oak}=Set3D;
 l.box('#cc9470',-.8,1.697,-4.499,8.39,3.392,.31);
 for(let i=-4;i<=3;i++)l.box(timber,i*1.773,1.634,-4.279,.126,3.263,.23);
 for(const y of [.21,3.096])l.box(oak,-.74,y,-4.34,8.546,.19,.317);
 for(let j=0;j<8;j++){
  l.box('#854c37',-2.752,.173+j*.331,-3.756,1.562,.319,.764);
  for(const s of [-1,1])l.box(j%2?'#946249':'#aa6f49',-2.741+s*.68,.173+j*.331,-3.311,.353,.317,.416);
 }
 l.box('#28161d',-2.741,.828,-3.295,1.017,1.351,.224);
 l.box(oak,-2.731,1.78,-3.291,1.99,.173,.848);
 l.box('#5f4137',-2.745,3.11,-3.766,1.185,1,.663);
 for(let i=0;i<4;i++)l.stem(timber,-2.75,.15+i*.081,-2.927+rand(i)*.171,.085,.83,0,Math.PI/2);
 Set3D.lamp(l,-3.536,1.871,-3.263);
 for(let j=0;j<3;j++){
  l.box(oak,1.623,1.12+j*.589,-3.962,2.254,.093,.659);
  for(let i=0;i<6;i++){
   const x=.795+i*.354,y=1.183+j*.59,h=.228+rand(i+j*6)*.189;
   l.stem(['#c68835','#9c6738','#427178','#64402e'][(i+j)%4],x,y+h*.5,-3.871,.125,h);
   l.stem(brass,x,y+h,-3.871,.132,.048);
  }
 }
});
const covenant=Set3D.arrange(l=>{
 l.box('#c6aa7e',-.784,1.949,-4.172,1.354,1.764,.153);
 for(let j=0;j<8;j++)l.box('#503c39',-.802,2.619-j*.113,-4.08,.653+rand(j+99)*.419,.048,.018);
 l.stem('#a02a21',-.62,1.389,-4.068,.176,.081,Math.PI/2);
});
const supper=(plateInHand=false)=>Set3D.arrange(l=>{
 const {brass}=Set3D;
 Set3D.woodTable(l,0,0,2.976,1.044);
 l.box('#a53a28',-.337,.835,-.019,.669,.017,1.064);
 for(let j=0;j<3;j++)l.box('#fad89e',-.341,.849,-.462+j*.036,.668,.012,.017);
 for(let j=0;j<4;j++){
  const x=-1.138+j*.751;
  l.stem('#75472c',x+.18,.952,-.277,.09,.217);
  l.stem(brass,x+.18,1.068,-.277,.084,.03);
  if(plateInHand&&j===2)continue;
  l.stem('#e4d5ac',x,.864,.112,.246,.047);l.ring('#558983',x,.891,.112,.206,true);
  l.put('stone','#b77727',[x,.931,.129,.143,.082,.085,j]);
 }
});
const fullTable=supper(),served=supper(true);
const barePlaster=Set3D.arrange(l=>{
 l.box('#734634',-.784,1.949,-4.172,1.354,1.764,.13);
 for(let j=0;j<14;j++)l.box('#925839',-.78,1.164+j*.123,-4.093,1.308,.091,.042);
 for(let j=0;j<12;j++)l.put('stone','#f4cc98',[.72*rand(j)-1.4,.08,-3.929+.55*rand(j+19),.151,.084,.131,j*.87]);
});
const shutDoor=Set3D.arrange(l=>{
 for(let i=0;i<7;i++)l.box(i%2?'#285270':'#244b68',-1.382+i*.19,1.131,-4.112,.187,2.229,.119);
 for(const x of [-1.544,-.084])l.box('#4a2b21',x,1.157,-4.077,.119,2.371,.211);
 for(const y of [.316,1.95,2.284])l.box('#452b23',-.812,y,-4.001,1.543,.104,.092);
 l.ring('#ddaf65',-.38,1.006,-3.975,.105);
});
const nightSky=Set3D.arrange(l=>{
 for(let i=0;i<426;i++){
  const a=rand(i)*6.284,r=7.3+rand(300+i)*6.4,s=.009+rand(i+209)*.035;
  l.glass(i%3?'#96cefd':'#ffda73',r*Math.cos(a),rand(i+310)*12.41-3,r*Math.sin(a),s,s,s);
 }
 for(let i=-5;i<5;i++){
  const x=i*2.181;
  Set3D.archway(l,x,-1.11,-5.64,1.69,4.611,'#414567',.568);
  Set3D.lamp(l,x,.1,-5.663,.71,'#7fdef6',1.188);
 }
});
const starlight=Set3D.arrange(l=>{
 for(let i=0;i<28;i++){
  const a=i*Math.PI/14;
  l.glass(i%3?'#ffcb6b':'#fff6c3',Math.cos(a)*1.222,Math.sin(a)*1.222,0,.054,.055,.042);
 }
 for(const r of [.71,1.222,1.347])l.ring(Set3D.brass,0,0,0,r);
 for(let i=0;i<8;i++){
  const a=i*Math.PI*.25;
  l.box('#ad7d37',.762*Math.cos(a),.762*Math.sin(a),0,1.216,.037,.028,0,0,a);
 }
});
const postTable=Set3D.arrange(l=>Set3D.woodTable(l,-.76,-2.097,2.386,1.137,.819));
const ballots=Set3D.arrange(l=>{
 for(let i=0;i<11;i++)Set3D.letter(l,-.694+rand(i)*.584,.834+i*.034,-2.36+rand(i)*.297,rand(i)-.5);
 Set3D.letter(l,-1.246,.834,-1.865,-.141,1.02);
});
const sheets=Set3D.arrange(l=>{
 for(const side of [-1,1])l.box('#ffedc9',-.573+.345*side,.84,-2.055,.596,.031,.765,.072*side);
});
const dispatches={
 ballot:Set3D.arrange(l=>{
  l.box('#fce9bf',0,0,0,1.03,.684,.033);
  for(const d of [-1,1]){
   l.box('#ac7552',d*.268,.146,.019,.574,.02,.012,0,0,.589*d);
   l.box('#ce9a69',d*.268,-.16,.019,.56,.018,.012,0,0,-.522*d);
  }
  l.stem('#86311e',0,-.05,.038,.231,.035,Math.PI/2);
  for(const d of [-1,1]){
   l.stem('#ffe299',.049*d,-.115,.06,.082,.015,Math.PI/2);
   l.stem('#ffe299',.134*d,-.006,.06,.042,.015,Math.PI/2);
   l.stem('#ffe299',.053*d,.065,.06,.051,.015,Math.PI/2);
  }
  l.stem('#ffe299',0,-.068,.06,.083,.016,Math.PI/2);
 }),
 invitation:Set3D.arrange(l=>{
  Set3D.lamp(l,0,0,0,1.723,'#fff0a2');
  for(let i=0;i<5;i++)Set3D.letter(l,Math.sin(i)*.731,.026+.057*i,.246+Math.cos(i)*.117,i*.37,.811);
 }),
 record:Set3D.arrange(l=>{
  l.box('#ffe8b5',0,0,0,1.015,.858,.041);
  for(const y of [-.428,.428])l.stem('#a36a32',0,y,0,.05,1.095,0,Math.PI/2);
  for(let i=0;i<6;i++)for(let k=0;k<7;k++){
   const x=-.347+.353*(i%3)+.034*k,y=.184-Math.floor(i/3)*.275;
   l.box('#443445',x,y+.031*Math.sin(k+i),.031,.027,k?.121:.202,.017,0,0,.334+.627*Math.cos(i+k*1.517));
  }
  l.stem('#ab3630',.324,-.297,.045,.091,.042,Math.PI/2);
 }),
};
function PostalSky({reduced,delivery,twoSheets}:{reduced:boolean;delivery:Journey['delivery'];twoSheets?:boolean}){
 const kind=delivery&&'dispatch' in delivery?delivery.dispatch:undefined;
 const message=useRef<THREE.Group>(null),elapsed=useRef(kind?2:0);
 useFrame((_,dt)=>{
  if(!kind||!message.current){elapsed.current=0;return;}
  const t=elapsed.current=reduced?2:Math.min(2,elapsed.current+Math.min(.067,dt));
  const p=THREE.MathUtils.smoothstep(t,0,.84),letter=kind==='ballot';
  message.current.scale.setScalar(.41+p*.59);
  message.current.position.y=.833+p*(letter?.951:kind==='record'?.46:0);
  message.current.rotation.x=kind==='invitation'?0:-1.515+p*1.242;
 });
 return <><Set3D.SetPieces layout={nightSky}/><Set3D.SetPieces layout={postTable}/>
  {kind?<group ref={message} position={[-.634,.832,-1.93]} rotation-y={.366}>
   <Set3D.SetPieces layout={dispatches[kind]}/>
   {kind==='invitation'&&<Set3D.Halo at={[0,.427,.149]} size={2.48}/>}
  </group>:<Set3D.SetPieces layout={twoSheets?sheets:ballots}/>}
  <group position={[-1.125,2.066,-3.144]} rotation-y={.52}>
   <Float speed={reduced?0:1.23} floatIntensity={.307} rotationIntensity={.391}>
    <Set3D.SetPieces layout={starlight}/>
    <group rotation={[.82,1.084,.058]}><Set3D.SetPieces layout={starlight}/></group>
    <group rotation={[1.31,.181,.111]}><Set3D.SetPieces layout={starlight}/></group>
    <mesh><icosahedronGeometry args={[.346,2]}/><meshBasicMaterial color="#ffdc73" toneMapped={false}/></mesh>
    <Set3D.Halo at={[0,.01,.37]} size={3.614}/>
   </Float>
   <Light position={[0,0,.08]} color="#ffa927" intensity={8.21}/>
  </group>
  <Set3D.PostBird at={[-1.791,.819,-2.121]} reduced={reduced}/>
  <Balustrade/>
 </>;
}
const framing=Set3D.arrange(l=>{
 const {brass,timber,oak}=Set3D;
 for(const x of [-3.436,.371]){
  l.box(timber,x,1.98,-3.281,.218,3.96,.315);
  for(const y of [.845,1.221,3.401])l.box(brass,x,y,-3.281,.256,.142,.364);
  l.rod(oak,[x,2.877,-3.281],[x+(x>0?-1:1)*.739,3.778,-3.281],.145);
 }
 l.box(oak,-1.518,3.847,-3.281,4.295,.334,.322);
 for(const s of [-1,1])for(let i=0;i<9;i++){
  l.stem('#6f393c',s*3.01-1.01,.291,-.927-i*.326,.124,.596);
  l.stem('#c4874e',s*3.01-1.01,.53,-.927-i*.326,.136,.115);
 }
 for(const c of [-1,1])l.glass('#ff7f2b',-1.48+c*.61,.084,-3.36,.86,.084,.67);
 l.box(brass,.541,.081,-2.357,1.018,.162,1.22,-.547);
 for(let j=-2;j<=2;j++)l.box('#875f44',.542+j*.13,.165,-2.362+j*.084,.104,.014,1.109,-.547);
 l.rod('#8e5b31',[-1.43,.614,-2.327],[-.036,1.136,-2.272],.047);
 l.rod(brass,[-.141,1.136,-2.338],[.07,1.136,-2.203],.047);
 l.rod('#825b49',[-.053,1.136,-2.29],[.45,.18,-2.42],.051);
});
const mould=Set3D.arrange(l=>{
 l.box('#4c3542',0,.084,0,.757,.171,.59);
 l.box('#99624b',0,.176,0,.702,.043,.519);
 for(const s of [-1,1])l.box('#c38c5b',0,.219,s*.251,.742,.086,.057);
 l.put('stone','#e4ad6b',[-.097,.241,0,.174,.059,.146]);
 for(let i=0;i<4;i++)l.rod('#e4ad6b',[0,.234,-.097+.067*i],[.211+Math.sin(1.31*i)*.062,.222,-.116+.081*i],.029);
 l.rod('#e4ad6b',[-.121,.243,.063],[.029,.235,.186],.052);
});
const doorway=Set3D.arrange(l=>{
 for(const s of [-1,1])l.box('#30212a',-.82+s*.747,1.106,-4.097,.134,2.419,.221);
 l.box('#30212a',-.82,2.304,-4.097,1.674,.119,.221);
 l.glass('#fff3bb',-.82,1.16,-4.096,1.364,2.256,.109);
 for(let i=0;i<19;i++)l.put('stone','#eac190',[-1.734+rand(i)*1.793,.087,-4.036+rand(i+26)*.924,.192,.099,.119,i*.79]);
});
const returnPost=Set3D.arrange(l=>{
 Set3D.woodTable(l,-.95,-2.127,2.779,1.003,.834);
 l.box('#544334',-.949,.857,-2.187,1.094,.031,.644);
 Set3D.letter(l,-.94,.891,-2.173,.153,1.22);
 l.stem('#342b41',-.16,.928,-2.236,.11,.176);
 l.rod('#fff1c5',[-.164,1.007,-2.228],[.088,1.498,-2.251],.026);
 l.stem(Set3D.brass,-1.801,.882,-2.117,.214,.093);
 l.put('stone','#c18540',[-1.801,1.016,-2.117,.159,.143,.162]);
 l.stem('#694231',-1.801,1.243,-2.117,.045,.232);
});
function DepthCrossing({journey:{location,stage,stop,guest,history,lanterns,delivery,twoSheets},reduced}:{journey:Journey;reduced:boolean}){
 if(stage==='vow')return <Daybreak reduced={reduced} lanterns={lanterns}/>;
 const result=stage==='result'?history.at(-1)?.result:undefined,home=location==='hearth';
 const out=result==='both'||result==='people';
 return <>
  <CrossingFloor chapter={6} boards={home}/>
  {stop==='observatory'?<PostalSky reduced={reduced} delivery={delivery} twoSheets={twoSheets}/>:home?<><Set3D.SetPieces layout={hearthStone}/>
   <Set3D.SetPieces layout={out?doorway:result==='proof'?barePlaster:result==='lost'?shutDoor:covenant}/>
   {out&&<><Set3D.Halo at={[-.85,1.364,-3.847]} size={4.58}/><Light position={[-.85,1.382,-3.683]} color="#ffe7b8" intensity={5.611}/></>}
   <group position={[-.732,0,-1.776]} rotation-y={.217}><Set3D.SetPieces layout={out?served:fullTable}/></group>
   {[-1,0,1].map(i=><Flame key={i} reduced={reduced} position={[-2.764+i*.176,.599,-2.967]} size={i?.874:1.68}/>)}
   <Light position={[-2.684,.817,-2.434]} color="#ff953f" intensity={6.44}/>
   <Candlelight at={[.862,0,-2.873]} reduced={reduced}/>
  </>:location==='foundry'?<>
   <Arcade chapter={6} windows={false}/><Set3D.SetPieces layout={framing}/>
   <StudioProp slot="briarwatch-bell" height={2.46} rotation={.093} position={[-1.52,.669,-3.273]}>
    <group position={[-1.52,1.922,-3.273]} scale={1.6}><mesh geometry={geo.bell} material={mat('#c29659',.43,.58)}/></group>
   </StudioProp>
   <Instances parts={chain(-1.52,-3.275,2.794,4.1)} geometry={geo.link} color="#b68757"/>
   {!result&&<group position={[-.317,0,-1.315]} rotation-y={.22}><Set3D.SetPieces layout={mould}/></group>}
   <Set3D.Flywheel position={[-1.433,.631,-2.339]} radius={.436} reduced={out||reduced}/>
   <Set3D.Halo at={[-1.52,.41,-3.273]} size={2.897}/>
   {[-1,1].map(x=><Light key={x} position={[-1.46+x*.958,.594,-2.983]} color="#ff7125" intensity={5.1}/>)}
   {!reduced&&<Sparkles count={51} position={[-1.418,1.131,-2.408]} scale={[3.4,2,2]} color="#ffb55b" size={4.6} speed={.55}/>}
  </>:<>
   <Set3D.SetPieces layout={nightSky}/>
   <Set3D.SetPieces layout={stepsHome}/>
   {guest?<WritingDesk at={[-.873,0,-1.653]} yaw={.314} mugs/>:<Set3D.SetPieces layout={returnPost}/>}
   <Float speed={reduced?0:1.09} floatIntensity={.391} rotationIntensity={.194}>
    <StudioProp slot="resonance-seal" height={1.886} position={[-.913,1.491,-4.307]} rotation={-1.318}>
     <group position={[-.913,2.433,-4.307]} scale={.789}><Set3D.SetPieces layout={starlight}/></group>
    </StudioProp>
    <Set3D.Halo at={[-.913,2.472,-4.18]} size={3.904} color="#899dff"/>
   </Float>
   <Light position={[-.918,2.486,-3.372]} color="#91bcff" intensity={8.119}/>
   <Candlelight at={[-2.333,0,-1.741]} reduced={reduced}/>
  </>}
 </>;
}
