import {Company,Player,roomState} from './Company';
import StudioProp from '../StudioProp';
import {StoneSlabs} from './StoneSurface';
import {CrossingFloor,Candlelight,WritingDesk,Arcade} from './CrossingFloor';
import * as Set3D from './SetPieces';
import type {Journey} from '../../shared/journey';
import {fixed,slabs} from './parts';
import {useEffect,useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Solid,SolidKit,type RoomCtx,mapTint,Instances,KitInstances,Prop,Flame,chain,mat,cached,decal,geo,noRaycast,rand,type Part,type RoomProps,type Vec3} from './kit';

// Ash Market (#48): a burned market in a cavern around the old furnace. Every room shares the same four anchors
// (evidence -2,0 · way forward 0,-3.5 · supplies 3,0 · camp -3,2 in world x,z), so each room's identity lives on the
// perimeter: tall landmarks behind the door (-z) and along the west wall (-x), low dressing east (+x) and south (+z).
// Solid lists stand outside the ±5.4 m footprint and pass through useSolidParts; inside it there are only floor decals.
// Kenney Fantasy Town pieces share one colormap; mapTint(url,tint,roughness) is this file's cached, darkened copy of that material,
// so burned and intact stalls cost one shader program. Contract: ./README.md.
const DUNGEON={wall:'/assets/env/kaykit-dungeon/wall.glb',wallGated:'/assets/env/kaykit-dungeon/wall_gated.glb',wallArched:'/assets/env/kaykit-dungeon/wall_arched.glb',pillar:'/assets/env/kaykit-dungeon/pillar.glb',crates:'/assets/env/kaykit-dungeon/crates_stacked.glb',box:'/assets/env/kaykit-dungeon/box_large.glb',banner:'/assets/env/kaykit-dungeon/banner_thin_brown.glb'};
const TOWN={stall:'/assets/env/kenney-fantasy-town/stall.glb',stallRed:'/assets/env/kenney-fantasy-town/stall-red.glb',stallGreen:'/assets/env/kenney-fantasy-town/stall-green.glb',bench:'/assets/env/kenney-fantasy-town/stall-bench.glb',cart:'/assets/env/kenney-fantasy-town/cart.glb',cartHigh:'/assets/env/kenney-fantasy-town/cart-high.glb',lantern:'/assets/env/kenney-fantasy-town/lantern.glb',fountain:'/assets/env/kenney-fantasy-town/fountain-round.glb',post:'/assets/env/kenney-fantasy-town/pillar-wood.glb',planks:'/assets/env/kenney-fantasy-town/planks.glb'};

const orb=new THREE.IcosahedronGeometry(1,1),ground=new THREE.CircleGeometry(24,32).rotateX(-Math.PI/2);
// Footprint radii for solid lists: pieces behind the room measure their depth, pieces beside it their width.
const back=(p:Part)=>p[5]/2,side=(p:Part)=>p[3]/2,round=(p:Part)=>Math.max(p[3],p[5]);

// ── Shared pieces: cavern rock, ash, charred beams, embers ──
/** Rock walls ringing the market: tall behind (-z) and west (-x), low east and south so the camera keeps the party. `gap` leaves the back clear for the room's landmark. */
function cavern(seed:number,gap:[number,number],tall=1,west=5.6):Part[]{
 const out:Part[]=[];
 for(let i=0;i<15;i++){const x=-12+i*1.7+rand(seed+i)*.6;if(x>gap[0]-1&&x<gap[1]+1)continue;const s=1.4+rand(seed+i+20)*.9;out.push([x,s*.9*tall,-5.6-s*1.15,s*1.1,s*1.7*tall,s,seed+i,rand(seed+i+3)*.4,0]);}
 for(let i=0;i<11;i++){const z=-9+i*1.6+rand(seed+i+40)*.5,s=1.2+rand(seed+i+50)*.8;out.push([-west-s*1.15,s*.8*tall,z,s,s*1.5*tall,s*1.1,seed+i+7,0,rand(seed+i+60)*.3]);}
 for(let i=0;i<10;i++){const z=-8+i*1.5,s=.3+rand(seed+i+70)*.35;out.push([5.6+s*1.35,s*.25,z,s*1.3,s*.55,s,seed+i]);}
 for(let i=0;i<10;i++){const x=-7+i*1.5,s=.3+rand(seed+i+80)*.35;out.push([x,s*.25,5.6+s*1.35,s*1.3,s*.55,s,seed+i]);}
 return out;
}
/** Grey ash drifts: flat decals anywhere (they never block), low mounds only outside the footprint. */
const drifts=(seed:number,n=9):Part[]=>Array.from({length:n},(_,i)=>{const a=rand(seed*3+i)*Math.PI*2,r=1.5+rand(seed+i*7)*4.5;return [Math.cos(a)*r,.004+i*.0004,Math.sin(a)*r,.4+rand(seed+i)*.7,1,.25+rand(seed+i+9)*.4,a] as Part;});
const mounds=(seed:number):Part[]=>Array.from({length:12},(_,i)=>{const s=.4+rand(seed+i*5)*.5,edge=i%3,t=-6+rand(seed+i*11)*12;return (edge===0?[t,s*.12,-5.5-s*1.3,s*1.3,s*.25,s]:edge===1?[-5.5-s*1.3,s*.12,t*.8,s,s*.25,s*1.3]:[5.5+s*1.3,s*.12,t*.8,s,s*.22,s*1.2]) as Part;});
function Ash({ctx,seed,n}:{ctx:RoomCtx;seed:number;n?:number}){
 const flat=useMemo(()=>drifts(seed,n),[seed,n]),heaps=useMemo(()=>mounds(seed),[seed]);
 return <><Instances parts={flat} geometry={geo.disc} color="#7a746c" material={decal('#8a847b',.22)} shadow={false}/><group userData={{blocksLabels:true}}><Solid ctx={ctx} parts={heaps} geometry={geo.rock} color="#5f5953" flat jitter={.2} radius={round} shadow={false}/></group></>;
}
const emberMaterials=new Map<string,THREE.PointsMaterial>();
/** Rising embers: one Points draw. Each ember is stored twice, one cycle apart, so lifting the cloud loops seamlessly. Frozen when `reduced`. */
function Embers({count,color='#ff9a4a',speed=.35,size=.09,reduced}:{count:number;color?:string;speed?:number;size?:number;reduced:boolean}){
 const H=7,points=useMemo(()=>{const p=new Float32Array(count*6);for(let i=0;i<count;i++){const x=-8+rand(i*3.31+1)*16,z=-9.5+rand(i*5.17+2)*15,y=rand(i*7.73+3)*H;p.set([x,y,z,x,y-H,z],i*6);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));let m=emberMaterials.get(color+size);if(!m){m=new THREE.PointsMaterial({color,size,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});emberMaterials.set(color+size,m);}
  const o=new THREE.Points(g,m);o.frustumCulled=false;o.raycast=noRaycast;return o;},[count,color,size]);
 useEffect(()=>()=>points.geometry.dispose(),[points]);
 useFrame(({clock})=>{if(reduced)return;const t=clock.elapsedTime;points.position.set(Math.sin(t*.4)*.25,(t*speed)%H,0);});
 return <primitive object={points}/>;
}
/** Floor: kit tiles across the room (receive shadows, cast none) plus the dark cavern ground beyond. */
const grid12=slabs(1.2,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j}),cobbles=slabs(.6,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j}),brokenGrid=slabs(1.2,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j,pick:(i,j)=>rand(i*7+j*13)>.12}),ashPits=slabs(1.2,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j,pick:(i,j)=>rand(i*7+j*13)<=.12}).map(p=>[p[0],-.16,p[2],p[3],p[4],p[5]] as Part),checkA=slabs(1.2,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j,pick:(i,j)=>(i+j)%2===0}),checkB=slabs(1.2,{gap:.05,jitter:.02,seed:(i,j)=>i*31+j,pick:(i,j)=>(i+j)%2!==0});
function Floor({parts,color,jitter=.22,ground:groundColor='#1d1714'}:{parts:Part[];color:string;jitter?:number;ground?:string}){return <><mesh geometry={ground} material={mat(groundColor,1)} position={[0,-.12,0]} receiveShadow raycast={noRaycast}/><StoneSlabs parts={parts} color={color} jitter={jitter} shadow={false}/>{parts===brokenGrid&&<Instances parts={ashPits} color="#4d4741" jitter={.15} shadow={false}/>}</>;}
const plankGrid:Part[]=[-7,-5,-3,-1,1,3,5,7].flatMap(x=>[-7,-5,-3,-1,1,3,5,7].map((z,i)=>[x,-.07,z,2,1.1,2,i%2?0:Math.PI] as Part));

// ── 1 · The Cinder Gate: the toll wall and its gate, a cold furnace beyond, the refugee queue along the east rope ──
const gateWalls:Part[]=[[-4,0,-6.6,1,1,1],[4,0,-6.6,1,1,1],[-8,0,-6.6,1,1,1]],gateBars:Part[]=[[0,0,-6.6,1,1,1]];
const tollBooth:Part[]=[[-6.6,0,-3.6,2.4,2.8,2.6]];
const waterJars:Part[]=[[-6.5,1.25,-4.3,.17,.36,.17],[-6.5,1.25,-3.8,.15,.3,.15],[-6.6,1.25,-3.3,.18,.38,.18],[-6.4,1.25,-2.8,.14,.28,.14],[-7.3,.25,-5.7,.24,.5,.24],[-6.8,.25,-5.9,.22,.46,.22],[-7.5,.25,-5,.2,.42,.2],[-6.3,.23,-6.1,.2,.42,.2]];
const tally:Part[]=[[-7.2,1.9,-.6,.1,1.2,2.2],[-7.2,.9,-1.6,.12,1.8,.12],[-7.2,.9,.4,.12,1.8,.12]];
const tallyMarks:Part[]=[...Array.from({length:14},(_,i)=>[-7.14,1.95+(i%2?.02:0),-1.5+i*.13+Math.floor(i/5)*.12,.01,.42,.03] as Part),...[0,1].map(k=>[-7.14,1.95,-1.25+k*.77,.01,.04,.62,0,.5] as Part)],altered:Part[]=[[-7.13,1.6,.05,.01,.05,.5,0,-.3],[-7.13,1.75,.05,.01,.32,.05]];
const queuePosts:Part[]=[-4.6,-2.2,.2,2.6,5].map(z=>[5.75,0,z,2,1.15,2] as Part),queueRope:Part[]=[-3.4,-1,1.4,3.8].map(z=>[5.75,1.02,z,.03,.03,2.4,0,.08] as Part);
const bedrolls:Part[]=[[6.5,.16,-3.6,.16,1.3,.16,0,0,Math.PI/2],[6.7,.16,-1.4,.15,1.2,.15,.3,0,Math.PI/2],[6.4,.15,1,.15,1.1,.15,-.2,0,Math.PI/2],[6.8,.16,3.2,.16,1.3,.16,.1,0,Math.PI/2],[6.2,.14,4.6,.14,1,.14,1.2,0,Math.PI/2]];
const bundles:Part[]=[[7.1,.25,-2.7,.32,.28,.3,1],[6.3,.22,-.4,.28,.24,.26,2],[7,.3,.4,.36,.32,.32,3],[6.5,.24,2.3,.3,.26,.3,4],[7.2,.22,4,.27,.22,.26,5],[6.3,.2,-4.6,.26,.22,.24,6]];
const queueCart:Part[]=[[6.8,0,6.4,1.6,1.6,1.6,.3]];
const gateBeams:Part[]=[[-6.6,1.5,-6.3,.32,3.6,.32,.2,0,.7],[6.4,1,-6.2,.3,3.2,.3,-.4,0,-.9],[-7.2,.25,1.8,.3,.3,3.6,.3]];
const openGate=Set3D.arrange(l=>{
 Set3D.archway(l,0,0,-6.6,3.175,3.67,'#716358',.683);
 for(const k of [-1,1])Set3D.lamp(l,1.8*k,0,-6.038,1.11,'#ffd297',1.65);
});
function CinderGate({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(11,[-6.2,6.2],.9,8),[]);
 return <>
  <Floor parts={brokenGrid} color="#5a4c41" jitter={.3}/><Ash ctx={ctx} seed={1} n={11}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#4d4641" flat jitter={.22} radius={round}/>
   <SolidKit ctx={ctx} url={DUNGEON.wall} parts={gateWalls} radius={fixed(.6)}/>{ctx.save&&roomState(ctx.save).settled?<Set3D.SetPieces layout={openGate}/>:<SolidKit ctx={ctx} url={DUNGEON.wallGated} parts={gateBars} radius={fixed(.6)}/>}
   {/* The cold furnace the market grew around, dark above the toll wall. */}
   <group position={[1.5,0,-14]}><mesh position={[0,3.5,0]} material={mat('#39332f')} castShadow><cylinderGeometry args={[3.4,4,7,10]}/></mesh><mesh position={[0,8,0]} material={mat('#332e2b')}><coneGeometry args={[3.6,2.4,10]}/></mesh><mesh position={[1.4,11,0]} material={mat('#2d2926')}><cylinderGeometry args={[.8,1,6,8]}/></mesh><mesh position={[0,2,3.62]} material={decal('#14100e')}><planeGeometry args={[2.4,2.6]}/></mesh></group>
   {/* The toll booth: a counter of water jars and the tally board that carries the new tax. */}
   <SolidKit ctx={ctx} url={TOWN.stall} parts={tollBooth} radius={fixed(.8)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#a38b76',.92)}/>
   <Solid ctx={ctx} parts={waterJars} geometry={geo.cyl} color="#8a6448" radius={fixed(.25)}/><Solid ctx={ctx} parts={tally} color="#3a2c22" radius={side}/>
   <SolidKit ctx={ctx} url={TOWN.post} parts={queuePosts} radius={fixed(.2)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#9b8270',.92)}/><Solid ctx={ctx} parts={queueRope} color="#9b8562" radius={fixed(.05)} shadow={false}/>
   <Solid ctx={ctx} parts={bedrolls} geometry={geo.cyl} color="#6a5a48" jitter={.5} radius={fixed(.2)}/><Solid ctx={ctx} parts={bundles} geometry={geo.rock} color="#75644f" jitter={.4} flat radius={round}/>
   <SolidKit ctx={ctx} url={TOWN.cartHigh} parts={queueCart} radius={fixed(1.2)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#8c7766',.92)}/>
   <Solid ctx={ctx} parts={gateBeams} color="#2a1e18" radius={fixed(.4)}/>
  </group>
  <group><Instances parts={tallyMarks} color="#ddd5c2" material={decal('#d9d2bf')} shadow={false}/><Instances parts={altered} color="#b5432f" material={decal('#b4442f')} shadow={false}/></group>
  <pointLight position={[-5.6,2.4,-3.6]} color="#ffb871" intensity={9} distance={8}/><pointLight position={[0,2.2,-7.6]} color="#8fa6c4" intensity={6} distance={7}/>
  <Embers count={45} reduced={reduced} speed={.25}/>
 </>;
}

// ── 2 · The Glassblower’s Stall: a lane of stalls, strings of glass lamps and the glassblower’s kiln ──
const laneStalls:Part[]=[[-6.9,0,-4,2.2,2.2,2.2,Math.PI/2],[-6.9,0,1.8,2.2,2.2,2.2,Math.PI/2],[3.3,0,-7,2.3,2.4,2.3,0]],laneGreen:Part[]=[[-6.9,0,-1.1,2.2,2.3,2.2,Math.PI/2],[-3.4,0,-7,2.3,2.3,2.3,0]];
const glassBench:Part[]=[[.2,0,-6.9,2.6,2.6,2.2,Math.PI/2]],lampPosts:Part[]=[[-5.9,0,4.4,1.5,1.5,1.5],[5.9,0,-4.6,1.5,1.5,1.5],[5.9,0,1.2,1.5,1.5,1.5]];
const lampStrings:Part[]=[[0,3.05,-5.7,.03,.03,11.4,Math.PI/2],[-5.7,3.05,-.5,.03,.03,10.4]];
const glassA:Part[]=[...Array.from({length:8},(_,i)=>[-5+i*1.4,2.8-(i%2)*.12,-5.7,.13,.15,.13] as Part),...Array.from({length:4},(_,i)=>[-5.7,2.8-(i%2)*.12,-4.6+i*2.6,.13,.15,.13] as Part),[-5.9,2.32,4.4,.16,.2,.16],[5.9,2.32,-4.6,.16,.2,.16],[5.9,2.32,1.2,.16,.2,.16]];
const glassB:Part[]=[...Array.from({length:7},(_,i)=>[-4.3+i*1.4,2.85-(i%2)*.12,-5.7,.12,.14,.12] as Part),...Array.from({length:4},(_,i)=>[-5.7,2.85,-3.3+i*2.6,.12,.14,.12] as Part)];
const brokenLamps:Part[]=[[.6,.9,-6.6,.12,.15,.12],[0,.9,-6.8,.1,.13,.1],[-.5,.9,-6.5,.12,.14,.12],[.3,.9,-7.3,.11,.13,.11],[-.3,.9,-7.2,.1,.12,.1],[-6.4,.86,-4.5,.11,.13,.11],[-6.5,.86,-3.6,.1,.12,.1]];
const kiln:Part[]=[[5.6,.9,-8,1.5,1.8,1.5]],kilnDome:Part[]=[[5.6,1.8,-8,1.5,1.2,1.5]],kilnPipe:Part[]=[[6.1,4.2,-8.4,.3,4.8,.3]];
const glassShards:Part[]=Array.from({length:14},(_,i)=>[3.6+rand(i+3)*2.6,.006,-5.2-rand(i+9)*1.6,.06+rand(i)*.08,1,.04,i] as Part);
const crateStack:Part[]=[[-6.9,0,4.7,.7,.7,.7,.4]];
function GlassblowerStall({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(23,[-5,7.4],1.05,8.1),[]);
 return <>
  <Floor parts={cobbles} color="#5f5248" jitter={.35}/><Ash ctx={ctx} seed={2} n={7}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#4f4741" flat jitter={.22} radius={round}/>
   <SolidKit ctx={ctx} url={TOWN.stallRed} parts={laneStalls} radius={fixed(1.15)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#ffffff',.92)}/><SolidKit ctx={ctx} url={TOWN.stallGreen} parts={laneGreen} radius={fixed(1.15)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#e8dcd2',.92)}/>
   <SolidKit ctx={ctx} url={TOWN.stall} parts={glassBench} radius={fixed(1)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#c9b6a4',.92)}/>
   <SolidKit ctx={ctx} url={TOWN.lantern} parts={lampPosts} radius={fixed(.2)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#a99482',.92)}/>
   <SolidKit ctx={ctx} url={DUNGEON.crates} parts={crateStack} radius={fixed(.85)}/>
   {/* The glassblower's kiln: a brick bell with a bright mouth, its flue lost in the smoke above. */}
   <Solid ctx={ctx} parts={kiln} geometry={geo.cyl} color="#6a4636" radius={round}/><Solid ctx={ctx} parts={kilnDome} geometry={orb} color="#5d3e31" radius={round}/><Solid ctx={ctx} parts={kilnPipe} geometry={geo.cyl} color="#3b302b" radius={round}/>
  </group>
  <group>
   <mesh position={[5.6,.95,-6.48]} material={decal('#ffb35a')} raycast={noRaycast}><circleGeometry args={[.55,12]}/></mesh><mesh position={[5.6,.95,-6.47]} material={decal('#fff0b8')} raycast={noRaycast}><circleGeometry args={[.28,10]}/></mesh>
   <Instances parts={lampStrings} geometry={geo.cyl} color="#2b2420" shadow={false}/>
   <Instances parts={glassA} geometry={orb} color="#ffc56a" material={decal('#ffc56a')} shadow={false}/><Instances parts={glassB} geometry={orb} color="#7fd6c8" material={decal('#86d9c6')} shadow={false}/>
   <Instances parts={brokenLamps} geometry={orb} color="#6f8086" roughness={.2} metalness={.3} shadow={false}/>
   <Instances parts={glassShards} geometry={geo.disc} color="#ffe2a6" material={decal('#ffd794',.7)} shadow={false}/>
   {/* Tavin's token, still set in the cracked lamp on the glassblower's bench. */}
   <mesh position={[.15,1.05,-6.55]} rotation={[-.4,0,0]} material={mat('#d6ad52',.35,.8)} raycast={noRaycast}><cylinderGeometry args={[.09,.09,.02,12]}/></mesh>
  </group>
  <pointLight position={[5.4,1.6,-5.8]} color="#ff9a45" intensity={16} distance={10}/><pointLight position={[-3,3,-4.6]} color="#ffc98a" intensity={8} distance={9}/><pointLight position={[-5,2.6,1]} color="#79d1c4" intensity={5} distance={7}/>
  <Embers count={60} reduced={reduced}/>
 </>;
}

// ── 3 · The Bone Auction: a block stage with its display frame, the old company’s banners, benches of bidders ──
const auctionStage:Part[]=[[0,.42,-7.4,10,.84,3.4]],stageSteps:Part[]=[[2.6,.14,-5.55,1.8,.28,.3],[2.6,.42,-5.75,1.8,.28,.3]];
const displayFrame:Part[]=[[-2.2,2.3,-7,.18,3,.18],[-.2,2.3,-7,.18,3,.18],[-1.2,3.75,-7,2.3,.2,.22],[-1.2,.98,-7,1.9,.14,1.2]];
const lectern:Part[]=[[2.6,1.4,-7.2,.8,1.1,.6],[2.6,2,-7.15,1,.08,.8,0,-.25]];
const companyBanners:Part[]=[-3.6,0,3.6].map(x=>[x,3.4,-9.1,1.3,2.8,.08] as Part),insignia:Part[]=[-3.6,0,3.6].map(x=>[x,3.6,-9.04,.38,.03,.38,0,Math.PI/2] as Part);
const bidderBenches:Part[]=[[6.9,0,-3.2,2.4,2.4,2.4,Math.PI/2],[6.9,0,-1.2,2.4,2.4,2.4,Math.PI/2],[6.9,0,.8,2.4,2.4,2.4,Math.PI/2],[6.9,0,2.8,2.4,2.4,2.4,Math.PI/2],[-6.9,0,-.6,2.4,2.4,2.4,Math.PI/2],[-6.9,0,1.4,2.4,2.4,2.4,Math.PI/2],[-6.9,0,3.4,2.4,2.4,2.4,Math.PI/2]];
const bones:Part[]=Array.from({length:22},(_,i)=>{const pile=i%3,c=[[-6.5,-5.9],[4.4,-6.5],[-4.4,-6.3]][pile];return [c[0]+(rand(i)-.5)*1.1,(pile===0?.06:.9)+rand(i+4)*.05,c[1]+(rand(i+8)-.5)*.6,.045,.42+rand(i+2)*.3,.045,rand(i+5)*3,Math.PI/2,0] as Part;});
const skulls:Part[]=[[-6.4,.18,-5.7,.17,.16,.19],[-6.9,.17,-6.2,.16,.15,.18],[4.2,1.02,-6.6,.15,.14,.17]];
const lotTags:Part[]=[[-6.4,1.4,-3.4,.04,.3,.24],[-6.4,1.4,-2.2,.04,.3,.24]];
const auctionChains=[...chain(-1.8,-7,1.4,3.6),...chain(-.6,-7,1.6,3.6)].map(p=>[p[0],p[1],p[2],p[3],p[4],p[5],p[6]] as Part);
function BoneAuction({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(37,[-5.4,5.4],1.1,8.2),[]);
 return <>
  <mesh geometry={ground} material={mat('#251c17',1)} position={[0,-.06,0]} receiveShadow raycast={noRaycast}/><KitInstances url={TOWN.planks} parts={plankGrid} shadow={false} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#5e4b3e',.92)}/>
  <Ash ctx={ctx} seed={3} n={8}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#4a433e" flat jitter={.2} radius={round}/>
   <Solid ctx={ctx} parts={auctionStage} color="#4a3626" radius={back}/><Solid ctx={ctx} parts={stageSteps} color="#57402d" radius={back}/>
   <Solid ctx={ctx} parts={displayFrame} color="#3a2a1f" radius={fixed(.3)}/><Solid ctx={ctx} parts={lectern} color="#5b412c" radius={fixed(.5)}/>
   <Solid ctx={ctx} parts={companyBanners} color="#6b2a24" radius={back} jitter={.05}/>
   <SolidKit ctx={ctx} url={TOWN.bench} parts={bidderBenches} radius={fixed(1.15)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#9a8676',.92)}/>
   <Prop file="Cage_Small.gltf" position={[-6.9,0,-3.9]} height={1.5} rotation={.4}/>
   <Solid ctx={ctx} parts={lotTags} color="#c9b28a" radius={fixed(.15)} shadow={false}/>
  </group>
  <group>
   <Instances parts={insignia} geometry={geo.cyl} color="#b4904c" roughness={.4} metalness={.6} shadow={false}/>
   <Instances parts={bones} geometry={geo.cyl} color="#d8cfb8" shadow={false}/><Instances parts={skulls} geometry={orb} color="#d9d0bb" shadow={false}/>
   <Instances parts={auctionChains} geometry={geo.link} color="#5a5f60" roughness={.5} metalness={.7} shadow={false}/>
  </group>
  <pointLight position={[-1,3.8,-5.6]} color="#efe2c6" intensity={14} distance={9}/><pointLight position={[5.4,2.4,1]} color="#ffb070" intensity={6} distance={8}/>
  <Embers count={55} reduced={reduced}/>
 </>;
}

// ── 4 · The Well Under the Forge: a glowing well under the cooling pipe, the children’s stair, two guilds’ banners ──
const forgeWall:Part[]=[[-2.4,0,-9.9,1,1.1,1],[2.4,0,-9.9,1,1.1,1]],well:Part[]=[[0,0,-7.5,1.55,1.8,1.55]],winch:Part[]=[[-1.75,1.4,-7.5,.16,2.8,.16],[1.75,1.4,-7.5,.16,2.8,.16],[0,2.75,-7.5,3.7,.14,.14]];
const bucket:Part[]=[[.3,1.7,-7.5,.2,.28,.2]],rope:Part[]=[[.3,2.25,-7.5,.015,.9,.015]];
const coolingPipe:Part[]=[[0,3.4,-9.2,.34,19,.34,0,0,Math.PI/2],[-4.6,1.7,-9.2,.3,3.4,.3],[4.6,1.7,-9.2,.3,3.4,.3],[2.6,2.15,-8.2,.24,2.6,.24,0,.75,.55],[-7.4,3.4,-9.2,.46,.3,.46,0,0,Math.PI/2],[7.4,3.4,-9.2,.46,.3,.46,0,0,Math.PI/2]];
const crackLeak:Part[]=[[1.7,.005,-6.4,.35,1,.9,.3],[1.2,.006,-5.6,.25,1,.6,.2],[-.6,.005,-5.9,.4,1,.3,1.1]],slimeGlow:Part[]=[[0,.43,-7.5,1.3,1,1.3]];
const childStair:Part[]=Array.from({length:8},(_,i)=>[-7.1,(i+1)*.21,1.5-i*.85,1.7,(i+1)*.42,.85] as Part).concat([[-7.1,1.6,-6.6,1.7,3.2,1.8]]);
const stairRail:Part[]=[[-6.3,1.9,-2.3,.06,.06,8.4,0,-.47]];
const forge:Part[]=[[6.5,.55,-6.6,1.8,1.1,1.6]],forgeHood:Part[]=[[6.5,2.2,-6.7,1.3,1.4,1.2]],anvil:Part[]=[[6.4,.3,-3.6,.4,.6,.4],[6.4,.7,-3.6,.9,.22,.36]];
const guildRed:Part[]=[[6.3,2.2,-1.4,.06,1.9,1,0,0,0],[6.3,1.6,-1.4,.12,3.2,.12]],guildBlue:Part[]=[[-6.9,3.8,-2.2,.06,1.9,1],[-6.9,3.8,1.8,.06,1.9,1]];
const buckets:Part[]=[[-1.9,.2,-6.1,.22,.4,.22],[1.9,.2,-6.2,.2,.38,.2],[6.4,.2,-1.8,.2,.36,.2],[6.6,.2,.6,.22,.4,.22]];
function WellUnderForge({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(41,[-6.5,6.5],1.15,8.1),[]);
 return <>
  <Floor parts={grid12} color="#4a4d48" jitter={.25} ground="#161a19"/><Ash ctx={ctx} seed={4} n={6}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#474641" flat jitter={.2} radius={round}/>
   <SolidKit ctx={ctx} url={TOWN.fountain} parts={well} radius={fixed(1.6)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#a6a29a',.92)}/>
   <Solid ctx={ctx} parts={winch} color="#3e3024" radius={fixed(.2)}/><Solid ctx={ctx} parts={bucket} geometry={geo.cyl} color="#5a4532" radius={fixed(.2)}/>
   <SolidKit ctx={ctx} url={DUNGEON.wall} parts={forgeWall} radius={fixed(.6)}/>
   <Solid ctx={ctx} parts={coolingPipe} geometry={geo.cyl} color="#5c4b3e" roughness={.5} metalness={.6} radius={fixed(.5)}/>
   <Solid ctx={ctx} parts={childStair} color="#5b5750" jitter={.14} radius={side}/>
   <Solid ctx={ctx} parts={forge} color="#3d3330" radius={fixed(.9)}/><Solid ctx={ctx} parts={forgeHood} geometry={geo.tent} color="#2e2826" radius={fixed(.9)}/><Solid ctx={ctx} parts={anvil} color="#3b3c3e" roughness={.5} metalness={.6} radius={fixed(.5)}/>
   <Solid ctx={ctx} parts={guildRed} color="#7a2c22" radius={fixed(.2)} jitter={0}/><Solid ctx={ctx} parts={guildBlue} color="#2c4a68" radius={side} jitter={0}/>
   <Solid ctx={ctx} parts={buckets} geometry={geo.cyl} color="#5e4834" radius={fixed(.25)}/>
  </group>
  <group>
   <Instances parts={rope} geometry={geo.cyl} color="#9a8664" shadow={false}/><Instances parts={stairRail} color="#3e3024" shadow={false}/>
   <Instances parts={slimeGlow} geometry={geo.disc} color="#9dff76" material={decal('#8ef56c',.85)} shadow={false}/><Instances parts={crackLeak} geometry={geo.disc} color="#7be05c" material={decal('#79d95c',.4)} shadow={false}/>
   <mesh position={[2.15,1.55,-7.8]} material={decal('#8ef56c',.6)} rotation={[0,0,.5]} raycast={noRaycast}><planeGeometry args={[.1,1.1]}/></mesh>
   <mesh position={[6.5,1.12,-6.6]} rotation={[-Math.PI/2,0,0]} material={decal('#ff8a3a')} raycast={noRaycast}><planeGeometry args={[1.5,1.3]}/></mesh>
  </group>
  <pointLight position={[0,1.2,-7.2]} color="#8ef56c" intensity={14} distance={9}/><pointLight position={[6.3,1.8,-5.6]} color="#ff8a3a" intensity={10} distance={8}/>
  <Embers count={35} reduced={reduced} color="#ffae5c" speed={.2}/>
 </>;
}

// ── 5 · The Ember Theatre: a raised stage, red curtains, the painted fall of Briarwatch, footlights and the east wing ──
const stage:Part[]=[[0,.45,-7.5,11,.9,3.8]],apron:Part[]=[[0,.93,-5.63,11,.06,.08]],proscenium:Part[]=[[-5.6,2.7,-6.1,.7,5.4,.7],[5.6,2.7,-6.1,.7,5.4,.7],[0,5.3,-6.1,11.9,.7,.7]];
const backdrop:Part[]=[[0,3.2,-9.25,11,5,.1]],painted:Part[]=[[-2.6,2.6,-9.18,.9,2.6,.01],[-2.6,4.15,-9.18,.5,.5,.01,0,0,Math.PI/4],[1.8,1.8,-9.18,3.2,.8,.01],[3.4,2.3,-9.18,.7,1.1,.01],[-.6,1.6,-9.18,1.6,.4,.01]];
const wing:Part[]=[[6,1.6,-3.6,.12,3.2,1.8],[6.05,1.6,-1,.12,3,1.4,.2]],costumeRack:Part[]=[[6.8,1.8,.6,.06,.06,1.6,0,Math.PI/2],[6.8,.9,-.2,.06,1.8,.06],[6.8,.9,1.4,.06,1.8,.06]];
const costumes:Part[]=[[6.8,1.25,.1,.12,1,.42],[6.8,1.3,.6,.12,.9,.38],[6.8,1.2,1.05,.12,1.1,.4]],masks:Part[]=[[6.05,2.4,-3.9,.16,.03,.16,0,0,Math.PI/2],[6.05,2.4,-3.3,.16,.03,.16,0,0,Math.PI/2]];
const writerDesk:Part[]=[[7,0,-4.8,1.6,2.2,1.4,0]],scripts:Part[]=[[6.9,.84,-5.1,.3,1,.4,.3],[7.1,.84,-4.6,.28,1,.36,-.2]];
const audience:Part[]=[[-6.9,0,-3.2,2.4,2.4,2.4,Math.PI/2],[-6.9,0,-1.2,2.4,2.4,2.4,Math.PI/2],[-6.9,0,.8,2.4,2.4,2.4,Math.PI/2],[-6.9,0,2.8,2.4,2.4,2.4,Math.PI/2],[-1.4,0,6.6,2.4,2.4,2.4,0],[1.6,0,6.6,2.4,2.4,2.4,0]];
const aisle:Part[]=[[0,.005,.6,2.2,.01,11.6]];
// The company plays downstage of the flying scenery. All three finishes are
// baked once on entry, including the folds, footlights and the gold leaf.
function theatreScenery(){
 const wood:THREE.BufferGeometry[]=[],gilt:THREE.BufferGeometry[]=[],lit:THREE.BufferGeometry[]=[];
 const brass='#d99845',cord='#cfaa72',dark='#432230',lemon='#ffe598',walnut='#673827';
 const add=(batch:THREE.BufferGeometry[],colour:string,shape:THREE.BufferGeometry,at:Vec3,scale:Vec3=[1,1,1],turn=0)=>{
  const g=shape.index?shape.toNonIndexed():shape;
  g.deleteAttribute('uv');g.scale(...scale).rotateZ(turn).translate(...at);
  const paint=new THREE.Color(colour),rgb=new Float32Array(g.getAttribute('position').count*3);
  for(let i=0;i<rgb.length;i+=3)paint.toArray(rgb,i);
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));batch.push(g);
 };
 const box=(colour:string,at:Vec3,size:Vec3,angle=0)=>add(wood,colour,geo.box,at,size,angle);
 const curve=(colour:string,r:number,points:Vec3[],batch=wood)=>add(batch,colour,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),points.length*2,r,5),[0,0,0]);
 const stud=(colour:string,at:Vec3,r:number,batch=wood)=>add(batch,colour,new THREE.CylinderGeometry(r,r,.049,12).rotateX(Math.PI/2),at);
 const relief=(shape:THREE.Shape,depth:number,b:number)=>new THREE.ExtrudeGeometry(shape,{depth,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:10});
 const star=new THREE.Shape(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?.42:1;return new THREE.Vector2(Math.sin(a)*r,Math.cos(a)*r);}));
 star.closePath();
 // Two lines over sheaves on a wooden batten, returning to a cleat in the right wing.
 const rail=-7.82;
 box(walnut,[0,4.76,rail],[9.91,.21,.21]);
 for(const s of [-1,1]){
  box(walnut,[s*4.84,2.81,rail],[.19,3.82,.22]);
  box(walnut,[s*4.84,4.82,-7.61],[.21,.19,3.16]);
  box(walnut,[s*4.5,4.38,rail],[.14,1.1,.15],s*.78);
 }
 const mx=2.36,my=2.1,z=rail+.109;
 for(const [i,dx,dy] of [[0,-.58,.666],[1,-.082,.872]]){
  const x=mx+dx,y=my+dy,lift=4.71+i*.06,pulley=x+.115,returnWheel=4.227+i*.339;
  add(wood,brass,new THREE.TorusGeometry(.063,.018,5,12),[x,y,z]);
  box(cord,[x,(y+.05+lift)/2,z],[.031,lift-y-.05,.031]);
  for(const px of [pulley,returnWheel]){
   stud(dark,[px,lift,z],.144);stud(brass,[px,lift,z+.04],.081);
  }
  box(cord,[(pulley+returnWheel)/2,lift+.116,z],[returnWheel-pulley,.029,.029]);
  box(cord,[returnWheel+.115,(lift+1.68)/2,z],[.03,lift-1.68,.03]);
 }
 box(walnut,[4.553,1.68,z],[.731,.1,.16],.15);
 // The carved profile faces the little star hanging from its upper horn.
 const crescent=new THREE.Shape().moveTo(.49,.73).bezierCurveTo(-.15,1.03,-.88,.6,-.896,0)
  .bezierCurveTo(-.92,-.69,-.135,-1.14,.52,-.68)
  .bezierCurveTo(.185,-.68,-.07,-.48,-.088,-.284)
  .quadraticCurveTo(.005,-.229,-.074,-.18).lineTo(.047,-.117).quadraticCurveTo(.109,-.072,-.047,.057)
  .bezierCurveTo(-.151,.334,.092,.606,.49,.73);
 add(gilt,'#bf7129',relief(crescent,.117,.034),[mx,my,z-.04]);
 add(gilt,'#ffca58',relief(crescent,.047,.018),[mx-.033,my,z+.102],[.919,.915,1]);
 const face=z+.169;
 curve('#773719',.023,[[mx-.46,my+.226,face],[mx-.35,my+.267,face],[mx-.21,my+.24,face]],gilt);
 curve('#572538',.026,[[mx-.466,my+.137,face],[mx-.34,my+.081,face],[mx-.18,my+.139,face]],gilt);
 curve('#92351e',.022,[[mx-.29,my-.18,face],[mx-.214,my-.234,face],[mx-.105,my-.232,face]],gilt);
 stud('#ec7d38',[mx-.389,my-.053,face],.085,gilt);
 for(let i=-4;i<=4;i++){
  const a=i*.271;
  stud(i%2?lemon:brass,[mx-.102-.672*Math.cos(a),my+.681*Math.sin(a),face],i%2?.021:.035,gilt);
 }
 for(const [x,y,r,top] of [[mx+.328,my+.005,.171,my+.73],[-3.29,2.626,.196,4.71],[-1.185,3.164,.283,4.71],[-.354,2.639,.174,4.71],[.509,3.38,.222,4.71]]){
  box(cord,[x,(y+r+top)/2,z],[.017,top-y-r+.029,.017]);
  add(gilt,'#edaa46',relief(star,.22,.074),[x,y,z],[r,r,r]);
  add(lit,lemon,relief(star,.045,.018),[x,y,z+r*.295],[r*.7,r*.7,r]);
 }
 // A gathered pair of velvet drops. The pleats narrow at the tiebacks.
 for(const s of [-1,1]){
  const drape=new THREE.PlaneGeometry(1,1,40,14),p=drape.attributes.position;
  for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,v=.5-p.getY(i),tuck=Math.exp(-((v-.61)**2)/.041),fold=Math.cos(10*Math.PI*u);
   const width=1.916-.327*v-1.003*tuck;
   p.setXYZ(i,s*(5.304-width*(s>0?1-u:u)),5.093-v*4.144+.039*fold*v,-5.854+fold*(.137-.073*tuck));
  }
  drape.computeVertexNormals();add(wood,'#ac2037',drape,[0,0,0]);
  for(const y of [2.481,2.55])curve(brass,.034,[[s*4.53,y+.164,-5.913],[s*4.635,y+.071,-5.744],[s*5.021,y,-5.703],[s*5.31,y+.148,-5.818]]);
  curve(brass,.027,[[s*5.065,2.53,-5.706],[s*5.148,2.37,-5.646],[s*5.103,2.158,-5.637]]);
  add(wood,brass,new THREE.CylinderGeometry(.054,.117,.25,9),[s*5.1,2.04,-5.642]);
  stud(lemon,[s*5.081,2.504,-5.662],.105);
 }
 const swag=new THREE.PlaneGeometry(1,1,66,9),p=swag.attributes.position;
 const hem=(u:number)=>4.816-.509*Math.sin(Math.PI*3*u)**2;
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)+.5,v=.5-p.getY(i);
  p.setXYZ(i,(u-.5)*10.48,5.141*(1-v)+hem(u)*v,-5.639+.048*Math.cos(v*Math.PI*4)+.019*Math.cos(u*60*Math.PI));
 }
 swag.computeVertexNormals();add(wood,'#96142d',swag,[0,0,0]);
 curve(brass,.034,Array.from({length:37},(_,i)=>[(i/36-.5)*10.48,hem(i/36),-5.569]));
 // The glowing city in the painted fall of Briarwatch and a row of hooded footlights.
 const fire=new THREE.Shape().moveTo(0,0).quadraticCurveTo(-.5,.02,-.33,.69).lineTo(-.14,.49)
  .quadraticCurveTo(.068,.673,-.06,1).quadraticCurveTo(.756,.114,0,0);
 for(const [x,y,r] of [[.42,2.17,.572],[3.6,2.76,.776],[-1.4,1.79,.612]]){
  add(lit,'#e26a35',relief(fire,.017,.005),[x,y,-9.145],[r,r,1]);
  add(lit,'#ffb74e',relief(fire,.014,.003),[x,y,-9.119],[r*.55,r*.63,1]);
 }
 for(let i=-5;i<5;i++){
  const x=i+.5;
  box(walnut,[x,.48,-5.587],[.947,.598,.048]);
  box('#48212a',[x,.48,-5.557],[.86,.517,.027]);
  box(brass,[x,.48,-5.528],[.192,.192,.028],Math.PI/4);
  box(dark,[x,.48,-5.509],[.109,.109,.026],Math.PI/4);
  add(wood,brass,new THREE.CylinderGeometry(.142,.105,.109,10),[x,.962,-5.789]);
  stud(walnut,[x,1.052,-5.903],.162);
  add(lit,'#ffc557',new THREE.SphereGeometry(1,9,5),[x,1.065,-5.785],[.091,.118,.09]);
  add(lit,'#fff4b4',new THREE.SphereGeometry(1,7,4),[x,1.067,-5.724],[.066,.081,.04]);
 }
 // Let label rays reject the whole set before testing individual triangles.
 return [wood,gilt,lit].map(parts=>{const g=mergeGeometries(parts);g.computeBoundingBox();return g;});
}
function TheatreScenery(){
 const pieces=useMemo(theatreScenery,[]);
 useEffect(()=>()=>pieces.forEach(g=>g.dispose()),[pieces]);
 const paint=cached('theatre:paint',()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide}));
 const gold=cached('theatre:gold',()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.17,emissive:'#502209'}));
 const bright=cached('theatre:light',()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
 return <><mesh geometry={pieces[0]} material={paint}/><mesh geometry={pieces[1]} material={gold}/><mesh geometry={pieces[2]} material={bright} raycast={noRaycast}/></>;
}
function EmberTheatre({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(53,[-6.8,6.8],1.2,8.2),[]);
 return <>
  <Floor parts={grid12} color="#4d3f3a" jitter={.25} ground="#1a1314"/><Ash ctx={ctx} seed={5} n={7}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#463d3a" flat jitter={.2} radius={round}/>
   <Solid ctx={ctx} parts={stage} color="#3d2a20" radius={back}/><Solid ctx={ctx} parts={proscenium} color="#5a3b2a" radius={fixed(.4)}/><TheatreScenery/>
   <Solid ctx={ctx} parts={backdrop} color="#40303d" radius={back} shadow={false}/>
   <Solid ctx={ctx} parts={wing} color="#56473b" radius={side}/><Solid ctx={ctx} parts={costumeRack} geometry={geo.cyl} color="#3c3027" radius={fixed(.1)}/><Solid ctx={ctx} parts={costumes} color="#8a4a5c" jitter={.6} radius={side}/>
   <SolidKit ctx={ctx} url={TOWN.stall} parts={writerDesk} radius={fixed(.8)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#a08a78',.92)}/>
   <SolidKit ctx={ctx} url={TOWN.bench} parts={audience} radius={fixed(1.15)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#8a7666',.92)}/>
  </group>
  <group>
   <Instances parts={apron} color="#b4904c" roughness={.4} metalness={.6} shadow={false}/>
   <Instances parts={painted} color="#1c1418" material={decal('#1d1519')} shadow={false}/>
   <Instances parts={masks} geometry={geo.cyl} color="#e8dcc2" shadow={false}/>
   <Instances parts={scripts} geometry={geo.disc} color="#e6dcc4" material={decal('#e3d9c0')} shadow={false}/>
   <Instances parts={aisle} color="#5a1c20" material={decal('#4c1a1d',.55)} shadow={false}/>
   <Flame position={[7.3,.88,-4.3]} size={.25} reduced={reduced}/>
  </group>
  <pointLight position={[0,1.6,-5]} color="#ffbe78" intensity={14} distance={8}/><pointLight position={[0,4.4,-8.2]} color="#d86a6a" intensity={8} distance={8}/><pointLight position={[6.4,2.2,-2.6]} color="#ffb070" intensity={5} distance={6}/>
  <Embers count={70} reduced={reduced} color="#ff7d4f"/>
 </>;
}

// ── 6 · The Furnace Heart: the great furnace and its tuning stone, the hidden coal channel, chains into the prison below ──
const furnace:Part[]=[[0,.4,-8.8,2.9,.8,2.9],[0,2.2,-8.8,2.6,3.6,2.6]],furnaceCone:Part[]=[[0,4.8,-8.8,2.8,1.8,2.8]],flue:Part[]=[[.9,8.6,-9.1,.8,6,.8]];
const furnaceBands:Part[]=Array.from({length:6},(_,i)=>{const a=Math.PI*(.12+i*.152);return [Math.cos(a)*2.62,2.2,-8.8+Math.sin(a)*2.62,.16,3.7,.16,-a] as Part;});
const stoneCage:Part[]=[[0,.4,-6.1,1,.8,1]],cageRibs:Part[]=[0,1,2,3].map(i=>[Math.cos(i*Math.PI/2+.78)*.5,1.5,-6.1+Math.sin(i*Math.PI/2+.78)*.5,.05,1.4,.05] as Part);
const coalTrough:Part[]=[[-6.05,.28,-1,.16,.56,11],[-7.25,.28,-1,.16,.56,11],[-6.65,.05,-1,1.2,.1,11]],coal:Part[]=Array.from({length:30},(_,i)=>[-6.65+(rand(i)-.5)*.8,.2+rand(i+3)*.1,-6+i*.36,.16+rand(i+7)*.1,.12,.16,i] as Part);
const coalCart:Part[]=[[-6.65,0,5.6,1.7,1.7,1.7]],engineerBench:Part[]=[[6.9,0,-3.4,2.3,2.4,2.3,Math.PI/2]],plans:Part[]=[[6.85,.87,-3.4,.22,1,.3,.2]];
const grates:Part[]=[[-4.3,.006,-6.4,1.2,1,1.2],[4.3,.006,-6.4,1.2,1,1.2]],draw:Part[]=[[-2.2,.007,-6.1,.06,.01,3.4,1.25],[2.2,.007,-6.1,.06,.01,3.4,-1.25],[-4.3,.006,-7.8,.06,.01,2,0],[4.3,.006,-7.8,.06,.01,2,0]];
const prisonerChains=[...chain(-4.3,-6.4,.2,9),...chain(4.3,-6.4,.2,9),...chain(-4.7,-6.8,.2,9)];
const scorch:Part[]=[[0,.004,-5.2,4.5,1,1.8],[0,.005,-3.8,2.4,1,1.2]];
function FurnaceHeart({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(67,[-4.4,4.4],1.25,7.5),[]),stone=useRef<THREE.Mesh>(null);
 useFrame(({clock})=>{if(stone.current&&!reduced)stone.current.rotation.y=clock.elapsedTime*.6;});
 return <>
  <Floor parts={brokenGrid} color="#5c4034" jitter={.3} ground="#2a1813"/><Ash ctx={ctx} seed={6} n={10}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#4a3832" flat jitter={.22} radius={round}/>
   <Solid ctx={ctx} parts={furnace} geometry={geo.cyl} color="#4a342b" radius={round}/><Solid ctx={ctx} parts={furnaceCone} geometry={geo.cone} color="#3d2c25" radius={round}/><Solid ctx={ctx} parts={flue} geometry={geo.cyl} color="#2f2522" radius={round}/>
   <Solid ctx={ctx} parts={furnaceBands} color="#2b2522" roughness={.5} metalness={.6} radius={fixed(.2)}/>
   <Solid ctx={ctx} parts={stoneCage} geometry={geo.cyl} color="#3a3330" roughness={.5} metalness={.5} radius={fixed(.6)}/><Solid ctx={ctx} parts={cageRibs} color="#3a3330" roughness={.5} metalness={.6} radius={fixed(.1)}/>
   <Solid ctx={ctx} parts={coalTrough} color="#3b302a" radius={side}/><Solid ctx={ctx} parts={coal} geometry={geo.rock} color="#1d1916" flat radius={fixed(.2)}/>
   <SolidKit ctx={ctx} url={TOWN.cart} parts={coalCart} radius={fixed(1.2)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#6e5c50',.92)}/>
   <SolidKit ctx={ctx} url={TOWN.stall} parts={engineerBench} radius={fixed(1)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#a2907f',.92)}/>
  </group>
  <group>
   {/* The furnace mouth and the third tuning stone burning in its cage. */}
   <mesh position={[0,1.6,-6.16]} material={decal('#ff9d3f')} raycast={noRaycast}><planeGeometry args={[2,2.2]}/></mesh><mesh position={[0,1.4,-6.14]} material={decal('#ffe2a0')} raycast={noRaycast}><planeGeometry args={[1.2,1.3]}/></mesh>
   <mesh ref={stone} position={[0,1.5,-6.1]} raycast={noRaycast}><octahedronGeometry args={[.42]}/><meshStandardMaterial color="#ffcf8a" emissive="#ff8a2a" emissiveIntensity={1.6}/></mesh>
   <Instances parts={grates} geometry={geo.disc} color="#0b0a0d" material={decal('#0c0b10')} shadow={false}/><Instances parts={draw} color="#9a6cff" material={decal('#9b74ff',.55)} shadow={false}/>
   <Instances parts={prisonerChains} geometry={geo.link} color="#4f5052" roughness={.5} metalness={.7} shadow={false}/>
   <Instances parts={plans} geometry={geo.disc} color="#c8d6e6" material={decal('#bccbdb')} shadow={false}/>
   <Instances parts={scorch} geometry={geo.disc} color="#130d0b" material={decal('#140e0b',.5)} shadow={false}/>
  </group>
  <pointLight position={[0,2.4,-5.4]} color="#ff7f30" intensity={26} distance={13}/><pointLight position={[-4.3,.6,-6.4]} color="#9a6cff" intensity={5} distance={5}/><pointLight position={[4.3,.6,-6.4]} color="#9a6cff" intensity={5} distance={5}/>
  <Embers count={200} reduced={reduced} color="#ffa040" speed={.6} size={.1}/>
 </>;
}

// ── 7 · The Council of Three: the guild hall, its balcony with three seats, banners and the ledger table ──
const hallBack:Part[]=[-8,-4,0,4,8].map(x=>[x,0,-9.6,1,1.2,1] as Part),hallSide:Part[]=[-6,-2,2].map(z=>[-8.6,0,z,1,1.2,1,Math.PI/2] as Part);
const hallColumns:Part[]=[[-4.6,0,-6.2,.5,.8,.5],[-1.8,0,-6.2,.5,.8,.5],[1.8,0,-6.2,.5,.8,.5],[4.6,0,-6.2,.5,.8,.5],[-6.3,0,1.6,.5,1.2,.5]];
const balcony:Part[]=[[0,3.35,-7.9,11.4,.3,3.8]],balustrade:Part[]=[[0,4.25,-6.05,11.2,.12,.14],...Array.from({length:23},(_,i)=>[-5.5+i*.5,3.85,-6.05,.08,.7,.08] as Part)];
const seats:Part[]=[-2.6,0,2.6].flatMap(x=>[[x,3.85,-8.4,1,.7,.9],[x,4.9,-8.85,1.1,2.4,.18]] as Part[]),ledgerTable:Part[]=[[0,3.95,-7.2,2.2,.12,.8]],ledgers:Part[]=[[-.6,4.07,-7.2,.42,.12,.3,.2],[.1,4.07,-7.25,.4,.14,.32,-.1],[.7,4.08,-7.15,.36,.16,.3,.3]];
const councilBanners:[string,Part[]][]=[['#7e2a22',[[-2.6,2.4,-5.95,1.1,1.7,.05]]],['#b08a3a',[[0,2.4,-5.95,1.1,1.7,.05]]],['#2f5a3e',[[2.6,2.4,-5.95,1.1,1.7,.05]]]];
const hallStair:Part[]=Array.from({length:8},(_,i)=>[-7.1,(i+1)*.21,.6-i*.6,1.6,(i+1)*.42,.6] as Part).concat([[-7.1,1.7,-5.6,1.6,3.4,4]]);
const sideBanners:Part[]=[[-7.95,0,-2,1.2,1.3,1.2,Math.PI/2],[-7.95,0,2,1.2,1.3,1.2,Math.PI/2]];
const carpet:Part[]=[[0,.005,.2,2.2,.01,10.4]],carpetEdge:Part[]=[[-1.15,.006,.2,.1,.01,10.4],[1.15,.006,.2,.1,.01,10.4]];
const sootStreaks:Part[]=[[-4,1.6,-9.05,1.6,2.6,.01],[3.2,1.4,-9.05,1.2,2.2,.01]];
function CouncilOfThree({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 return <>
  <Floor parts={checkA} color="#6a5c4c" jitter={.12}/><Instances parts={checkB} color="#3a302a" jitter={.12} shadow={false}/><Ash ctx={ctx} seed={7} n={4}/>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={ctx} url={DUNGEON.wallArched} parts={hallBack} radius={fixed(.6)}/><SolidKit ctx={ctx} url={DUNGEON.wall} parts={hallSide} radius={fixed(.6)}/>
   <group scale-y={.6}>
   <SolidKit ctx={ctx} url={DUNGEON.pillar} parts={hallColumns} radius={fixed(.4)}/>
   <Solid ctx={ctx} parts={balcony} color="#4a3b30" radius={back}/><Solid ctx={ctx} parts={balustrade} color="#6b5a46" radius={fixed(.1)}/>
   <Solid ctx={ctx} parts={seats} color="#3c2a20" radius={fixed(.6)}/><Solid ctx={ctx} parts={ledgerTable} color="#4e3828" radius={back}/><Solid ctx={ctx} parts={ledgers} color="#6d2f26" jitter={.5} radius={fixed(.3)}/>
   {councilBanners.map(([color,parts])=><Solid key={color} ctx={ctx} parts={parts} color={color} jitter={0} radius={back}/>)}
   <Solid ctx={ctx} parts={hallStair} color="#5a5248" jitter={.12} radius={side}/>
   </group>
   <SolidKit ctx={ctx} url={DUNGEON.banner} parts={sideBanners} radius={fixed(.6)}/>
  </group>
  <group>
   <Instances parts={carpet} color="#5c1e1c" material={decal('#561d1b',.85)} shadow={false}/><Instances parts={carpetEdge} color="#b08a3a" material={decal('#a7843a',.85)} shadow={false}/>
   <Instances parts={sootStreaks} color="#120d0b" material={decal('#120d0b',.45)} shadow={false}/>
   {[-1,1].map(s=><Flame key={s} position={[s*5.6,2.4,-6.3]} size={.5} reduced={reduced}/>)}
  </group>
  <pointLight position={[0,4.4,-5.53]} color="#ffd59a" intensity={22} distance={11}/><pointLight position={[0,3,-3]} color="#ffcf9a" intensity={9} distance={10}/>
  <Embers count={25} reduced={reduced} speed={.2}/>
 </>;
}

// ── 8 · The Rootlift: the freight cage under its headframe, roots wider than houses, Tavin’s handprint ──
const cagePosts:Part[]=[[-1.7,0,-6.4,2.6,6.2,2.6],[1.7,0,-6.4,2.6,6.2,2.6],[-1.7,0,-9,2.6,6.2,2.6],[1.7,0,-9,2.6,6.2,2.6]];
const cageFrame:Part[]=[[0,.1,-7.7,3.4,.2,2.6],[0,2.9,-7.7,3.5,.14,2.7],[0,6.2,-6.4,4,.3,.3],[0,6.2,-9,4,.3,.3],[0,9.2,-7.7,.3,.3,3]];
const cageBars:Part[]=[...[-1.2,-.7,-.2,.3].map(x=>[x,1.5,-6.4,.04,2.8,.04] as Part),...[-8.4,-7.8,-7.2,-6.8].flatMap(z=>[-1.7,1.7].map(x=>[x,1.5,z,.04,2.8,.04] as Part)),[0,1.5,-9,3.4,.04,.04]];
const cables:Part[]=[[-.4,6,-7.7,.03,6.2,.03],[.4,6,-7.7,.03,6.2,.03],[2.3,5.4,-8.2,.03,7.4,.03]],counterweight:Part[]=[[2.3,1.9,-8.2,.6,1.2,.6]],headPosts:Part[]=[[-2.2,4.6,-7.7,.3,9.2,.3,0,0,.1],[2.2,4.6,-7.7,.3,9.2,.3,0,0,-.1]];
const freight:Part[]=[[6.8,0,-5.8,.75,.75,.75,.4]],freightBoxes:Part[]=[[-6.7,0,-5.9,.75,.75,.75,.3],[6.6,0,-2.6,.6,.6,.6,1.1]];
const letterSacks:Part[]=[[-3,.28,-6.2,.42,.36,.38,1],[-3.6,.25,-6.5,.36,.3,.34,2],[3.2,.27,-6,.4,.34,.36,3]],letters:Part[]=[[-3,.62,-6.2,.2,1,.14,.4],[3.2,.6,-6,.18,1,.13,1]];
const shaftDark:Part[]=[[0,.003,-7.7,3.6,.01,2.9]],handprint:Part[]=[[.85,1.55,-6.36,.16,.2,.01],[.73,1.78,-6.36,.04,.18,.01,0,0,.25],[.81,1.82,-6.36,.04,.2,.01,0,0,.08],[.89,1.83,-6.36,.04,.2,.01,0,0,-.05],[.97,1.79,-6.36,.04,.17,.01,0,0,-.2],[1,1.55,-6.36,.04,.13,.01,0,0,-.9]];
const rootPaths:[number,[number,number,number][]][]=[[1.3,[[-10,9,-10],[-6.8,4.4,-8.4],[-4.4,1.3,-7.6],[-3.2,-1,-6.9]]],[1.1,[[9,9,-11],[6,4.4,-8.8],[4.3,1.2,-7.4],[3.6,-1.2,-6.8]]],[.9,[[-10.5,7,4],[-8.2,3,1.4],[-7.2,.7,-1.6],[-7.4,-1,-4.8]]],[.6,[[-4,9,-10],[-1.6,6.6,-9.4],[1.4,5.4,-9.6],[4,6.4,-10]]]];
function Roots(){
 const geometries=useMemo(()=>rootPaths.map(([r,points])=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),24,r,7,false)),[]);
 useEffect(()=>()=>geometries.forEach(g=>g.dispose()),[geometries]);
 return <>{geometries.map((g,i)=><mesh key={i} geometry={g} material={mat('#6a5038',1)} castShadow={i<2} receiveShadow raycast={noRaycast}/>)}</>;
}
function Rootlift({ctx,reduced}:{ctx:RoomCtx;reduced:boolean}){
 const rock=useMemo(()=>cavern(83,[-3.4,3.4],1.3,8),[]);
 return <>
  <Floor parts={brokenGrid} color="#4c4538" jitter={.3} ground="#16140f"/><Ash ctx={ctx} seed={8} n={6}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={ctx} parts={rock} geometry={geo.rock} color="#48433a" flat jitter={.2} radius={round}/>
   <SolidKit ctx={ctx} url={TOWN.post} parts={cagePosts} radius={fixed(.3)} material={mapTint('/assets/env/kenney-fantasy-town/Textures/colormap.png','#8e7a68',.92)}/>
   <Solid ctx={ctx} parts={cageFrame} color="#3e3026" radius={back}/><Solid ctx={ctx} parts={headPosts} color="#3a2d24" radius={fixed(.3)}/>
   <Solid ctx={ctx} parts={counterweight} color="#3d3d3c" roughness={.5} metalness={.6} radius={fixed(.4)}/>
   <SolidKit ctx={ctx} url={DUNGEON.crates} parts={freight} radius={fixed(.85)}/><SolidKit ctx={ctx} url={DUNGEON.box} parts={freightBoxes} radius={fixed(.6)}/>
   <Solid ctx={ctx} parts={letterSacks} geometry={geo.rock} color="#8c7a5e" flat jitter={.2} radius={round}/>
   <Roots/>
  </group>
  <group>
   <Instances parts={cageBars} geometry={geo.cyl} color="#5a6058" roughness={.5} metalness={.6} shadow={false}/><Instances parts={cables} geometry={geo.cyl} color="#2c2b28" shadow={false}/>
   <mesh position={[0,9.2,-7.7]} rotation={[0,Math.PI/2,0]} material={mat('#4a4844',.5,.6)} raycast={noRaycast}><torusGeometry args={[.9,.12,6,16]}/></mesh>
   <Instances parts={shaftDark} geometry={geo.disc} color="#040605" material={decal('#050706')} shadow={false}/>
   <Instances parts={handprint} color="#a6f0dc" material={decal('#a6f0dc',.85)} shadow={false}/>
   <Instances parts={letters} geometry={geo.disc} color="#e8e0cc" material={decal('#e6decb')} shadow={false}/>
  </group>
  <pointLight position={[0,.6,-7.7]} color="#79d6a2" intensity={12} distance={8}/><pointLight position={[2.4,4.4,-6]} color="#ffbf7a" intensity={9} distance={9}/>
  <Embers count={35} reduced={reduced} speed={.2} color="#ffb070"/>
 </>;
}

const ROOMS:Record<string,(p:{ctx:RoomCtx;reduced:boolean})=>ReactNode>={'market-1':CinderGate,'market-2':GlassblowerStall,'market-3':BoneAuction,'market-4':WellUnderForge,'market-5':EmberTheatre,'market-6':FurnaceHeart,'market-7':CouncilOfThree,'market-8':Rootlift};

// The market plays to the square. No bystander can take part in a turn.
const tollBook=Set3D.arrange(l=>{
 Set3D.woodTable(l,-3.96,-5.98,2.1,.89);
 Set3D.volume(l,-4.18,.842,-5.97,'#b56b4b',.08,1.33);
 Set3D.lamp(l,-4.7,.842,-6,.82);
 for(let i=0;i<3;i++){l.stem('#92663c',-3.61+i*.188,.942,-5.96,.077,.196);l.stem('#80d6e1',-3.61+i*.188,1.041,-5.96,.063,.014);}
});
const auctionLot=Set3D.arrange(l=>{
 // Oren's company badge on the numbered lot.
 l.box('#573824',-.18,1.142,-5.85,.74,.63,.068);
 l.box('#d2a25d',-.18,1.142,-5.799,.645,.533,.043);
 l.box('#284556',-.18,1.142,-5.759,.572,.466,.042);
 for(const side of [-1,1])l.box('#f4c372',-.18+side*.08,1.142,-5.719,.052,.267,.031,0,0,side*-.62);
});
function MarketCompany({save,reduced}:RoomProps){
 if(!save)return null;
 const {settled,won,fork}=roomState(save);
 switch(save.scene.id){
  case 'market-1':return <>
   <Set3D.SetPieces layout={tollBook}/>
   <Player who="warden" at={[-3.79,0,-4.88]} yaw={1.27} talk={!settled}/>
   {!settled&&<><Player who="baker" at={[-1.62,0,-4.21]} yaw={-1.44}/><Player who="child" at={[-1.258,0,-2.772]} yaw={-.82}/><Player who="apprentice" at={[.281,0,-2.188]} yaw={-2.23}/></>}
  </>;
  case 'market-2':return <>
   <StudioProp slot="glassblower-cracked-lamp" position={[-.09,.899,-6.449]} height={.786} rotation={.3}><Candlelight at={[-.09,.899,-6.449]} reduced={reduced}/></StudioProp>
   <Player who="blower" at={[-.396,0,-4.113]} yaw={.47} talk={!settled}/>
   {!settled&&<Player who="baker" at={[-2.232,0,-3.7]} yaw={1.55}/>}
   <Player who="child" at={[-3.282,0,-3.274]} yaw={1.51}/>
  </>;
  case 'market-3':return settled||won?null:<>
   <Set3D.SetPieces layout={auctionLot}/>
   <Player who="sentinel" at={[-1.2,.846,-6.793]} yaw={.17} size={1.135}/>
   <Player who="elder" at={[1.48,.846,-6.474]} yaw={-.288} talk/>
   <Player who="clerk" at={[-2.31,0,-2.922]} yaw={2.94}/>
  </>;
  case 'market-4':return <>
   <Player who="porter" at={[1.492,0,-4.003]} yaw={-1.233} talk={!settled}/>
   <Player who="matron" at={[-1.639,0,-4.425]} yaw={1.46} talk={!settled}/>
   <Player who="child" at={[-7.048,1.26,-.205]} yaw={1.92} size={.81}/>
   <Player who="clerk" at={[-7.083,2.1,-1.87]} yaw={1.67} size={.76}/>
  </>;
  case 'market-5':return <>
   <Player who="apprentice" at={[-1.911,.905,-6.46]} yaw={.896} talk/>
   <Player who="elder" at={[.915,.905,-6.773]} yaw={-.772}/>
   {!fork&&<Player who="porter" at={[2.562,.905,-6.41]} yaw={-.64} talk={!settled}/>}
   <Player who="clerk" at={[-2.746,0,-2.017]} yaw={2.735}/>
  </>;
  case 'market-6':return <Player who="apprentice" at={[1.843,0,-3.301]} yaw={-1.13} talk={!settled}/>;
  case 'market-7':return won||settled?null:<>
   <Player who="matron" at={[-2.6,2.1,-7.184]} yaw={.33}/>
   <Player who="elder" at={[0,2.1,-7.867]} yaw={.06} talk/>
   <Player who="warden" at={[2.6,2.1,-7.184]} yaw={-.25}/>
  </>;
  case 'market-8':return settled?null:<>
   <Player who="apprentice" at={[-2.521,0,-4.266]} yaw={1.202} talk/>
   <Player who="baker" at={[-.917,0,-4.96]} yaw={-.717}/>
  </>;
  default:return null;
 }
}

export default function AshMarket({scene,save,reduced}:RoomProps){if(save?.journey&&save.journey.stage!=='road')return <MarketCrossing journey={save.journey} reduced={reduced}/>;const Room=ROOMS[scene]??CinderGate;return <><Room key={scene} ctx={{save,scene}} reduced={reduced}/>{save&&<Company key={'cast-'+scene} save={save} reduced={reduced}><MarketCompany scene={scene} save={save} reduced={reduced}/></Company>}</>;}

const vendors=Set3D.arrange(l=>{
 const {timber,brass,oak}=Set3D;
 for(let j=-2;j<=1;j++){
  const x=j*3.23-.864;
  for(const s of [-1,1])for(const z of [-4.87,-3.37]){
   l.box(timber,x+s*1.364,1.308,z,.115,2.616,.115);
   l.stem(brass,x+s*1.364,2.678,z,.082,.163);
  }
  for(let k=-5;k<=5;k++){
   const cloth=k%2===0?'#d8a867':['#8e3426','#2a5b66','#853630','#643957'][j+2];
   l.box(cloth,x+k*.273,2.663,-4.098,.272,.077,2.15,0,.26);
   l.box(cloth,x+k*.273,2.272,-3.068,.271,.243,.066);
   l.put('point',cloth,[x+k*.273,2.12,-3.067,.14,.182,.054,0,Math.PI]);
  }
  l.box(oak,x,.34,-4.32,2.81,.681,1.05);
  for(let i=-7;i<=7;i++)l.box(i%2?timber:oak,x+i*.181,.355,-3.759,.172,.67,.046);
  for(const side of [-1,1]){
   Set3D.lamp(l,x+side*1.22,.71,-3.923,.93);
   for(let k=0;k<21;k++)l.put('stone',['#e6b134','#d03625','#822519','#dd7936'][(k+j+2)%4],[x+side*(.681+rand(k+8)*.37),.781+rand(k+55)*.174,-4.06-rand(k+43)*.42,.117,.116,.137,k]);
  }
 }
});
const pane=Set3D.arrange(l=>{
 const {brass,timber}=Set3D;
 for(const x of [-1.037,1.037]){
  l.box(timber,x,1.372,0,.117,2.329,.187);
  for(const y of [.492,1.991])l.box(brass,x,y,0,.15,.11,.217);
  l.box('#694335',x,.146,0,.352,.292,.657);
 }
 for(const h of [.358,2.439])l.box('#945831',0,h,0,2.358,.141,.238);
 l.box('#b07135',-.55,1.38,0,.057,1.98,.108);
 l.box('#b07135',0,1.956,0,2.036,.075,.109);
 for(let i=0;i<7;i++)l.box('#e4c596',.657,.427+i*.042,.171,.375,.027,.251,-.1+i*.06);
});
const smelter=Set3D.arrange(l=>{
 const {brass,iron}=Set3D;
 for(let j=0;j<11;j++)for(let i=0;i<16;i++){
  if(j<6&&i>=3&&i<=6)continue;
  const angle=(i+j%2*.5)*Math.PI/8,r=1.357-j*j*.0061;
  l.box(j%2?'#79473c':'#91523b',r*Math.cos(angle),j*.266+.144,r*Math.sin(angle),.355,.253,r*.39,-angle);
 }
 for(const h of [.21,1.88,2.63])l.stem(h===.21?'#411d19':iron,0,h,0,h>2?1.061:1.46,.116);
 l.stem(brass,0,2.917,0,.726,.43);l.stem('#483832',0,3.91,0,.538,1.62);
 l.glass('#ff5c28',-.133,.843,.386,1.421,1.17,.12);
 Set3D.archway(l,0,.12,1.04,1.503,1.594,'#a35331',.52);
});
const mintDie=Set3D.arrange(l=>{
 const {brass,iron}=Set3D;
 for(const [h,r,d] of [[.166,1.24,.332],[.573,1,.631],[.925,1.19,.124]])l.stem(h>.8?brass:iron,0,h,0,r,d);
 l.ring('#ffcb62',0,.992,0,.849,true);
 for(let i=0;i<27;i++){
  const a=i*Math.PI*2/27;
  l.box('#5f4326',Math.cos(a)*1.026,1,Math.sin(a)*1.026,.117,.026,.058,-a);
 }
 for(const i of [-1,1]){
  l.stem('#424040',i*1.06,1.423,0,.111,2.795);l.stem(brass,i*1.06,2.81,0,.158,.17);
 }
 l.box(iron,0,2.724,0,2.44,.19,.25);
 l.stem(brass,0,2.706,0,.17,1.193);l.stem(iron,0,2.1,0,.687,.315);
 l.stem('#c99546',0,1.91,0,.654,.101);
});
const cooledBrass=Set3D.arrange(l=>{
 l.stem('#ce872a',0,1.012,0,1.071,.05);
 for(let i=0;i<15;i++){
  const a=i*.406,r=.815+.181*rand(i+40);
  l.put('stone',i%3?'#e3a341':'#ffcc68',[Math.cos(a)*r,1.028,Math.sin(a)*r,.171,.027,.205,a]);
 }
 for(const [x,z,h] of [[-.669,.982,.482],[-.701,.972,.307],[.596,1.007,.256]]){
  l.stem('#de8e2c',x,1.027-h/2,z,.051,h);
  l.put('stone','#da9131',[x,1.043-h,z,.054,.074,.055]);
 }
});
const wages=Set3D.arrange(l=>{
 for(let i=0;i<19;i++){
  const x=-1.86+rand(53+i)*1.829,z=-1.583+rand(311+i)*.48;
  for(let n=0;n<(i%4===0?7:1);n++)l.stem(i%2?'#efaa33':'#e7923d',x,n*.034+.02,z,.096,.033);
 }
});
const councilStair=Set3D.arrange(l=>{
 for(let i=0;i<9;i++){
  const y=.139*(i+1);
  l.box('#764d44',-1,y*.5,-2.63-i*.312,5.132,y,.313);
  l.box('#863d37',-1,y+.015,-2.63-i*.312,1.461,.027,.32);
  for(const s of [-1,1])l.stem(Set3D.brass,-1+s*2.18,y+.476,-2.63-i*.312,.04,.964);
 }
 for(const s of [-1,1]){
  Set3D.lamp(l,-1+s*2.18,.15,-2.61,1.354,'#ff9a45',.94);
  l.rod(Set3D.brass,[-1+s*2.18,1.081,-2.59],[-1+s*2.18,2.221,-5.131],.072);
 }
 Set3D.letter(l,-.716,.152,-2.582,-.53,1.251);
 for(const i of [0,1,2])l.stem('#d08943',-1.34+i*.145,.158,-2.694+rand(i)*.2,.048,.038);
});
const sill=.462;
const teaCounter=Set3D.arrange(l=>{
 Set3D.woodTable(l,.09,.685,1.658,.49,sill);
 for(const side of [-1,1]){
  const x=.09+side*.768;
  l.box('#344552',x,.36,.689,.077,.16,.55);
  l.box('#d99545',x,.453,.683,.042,.032,.541);
  l.box('#64ced4',x,.36,.975,.065,.065,.023,0,0,.785);
  l.ring('#ffc770',x,.36,.973,.069);
 }
 for(let i=0;i<12;i++)l.box(i%2?'#407076':'#a46938',i*.122-.579,.322,.869,.084,.084,.028,0,0,Math.PI/4);
 l.box('#cc934e',.09,.428,.931,1.616,.026,.015);
 l.box('#5c372e',.09,.234,.865,1.556,.038,.041);
 l.stem('#f2d5a6',-.23,sill+.008,.608,.161,.016);
 l.ring('#b7652a',-.23,sill+.021,.608,.143,true);
 // A warm pane of light at the far end, visible through the open cup.
 l.glass('#ffcf85',.562,sill+.002,.64,.242,.003,.321,.17);
});
const crooked=Set3D.arrange(l=>{
 l.ring('#ffcd87',-.021,.176,0,.103,true);
 l.ring('#b2ddd2',-.139,.104,0,.053);
 l.ring('#fcaf63',0,.029,0,.085,true);
 l.stem('#8b552e',0,.021,0,.085,.021);
});
const openCup=Set3D.arrange(l=>{
 for(const y of [.012,.149,.174])l.ring(y===.149?'#5aa8ac':'#ffcb75',0,y,0,.09+.062*y,true);
 l.ring('#92e1d7',.135,.108,0,.051);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  l.stem('#5ea7ab',Math.cos(a)*.091,.055,Math.sin(a)*.091,.006,.09);
 }
});
/** The kettle and elbow move in the actor's space. Sample the same clock after the
 * mixer update. The stock actor and reduced motion show the finished setting. */
export function TeaService({action,spout}:{action?:THREE.AnimationAction;spout?:THREE.Object3D}){
 const stream=useRef<THREE.Mesh>(null),surface=useRef<THREE.Mesh>(null),cup=useRef<THREE.Group>(null);
 useFrame(()=>{
  const s=stream.current,tea=surface.current,open=cup.current;
  if(!s?.parent||!tea||!open||!action||!spout)return;
  const t=action.time,rise=THREE.MathUtils.smoothstep(t,1.548,2.448);
  const level=sill+.064+.111*rise;
  tea.position.y=level;tea.position.x=-.219-.013*rise;
  tea.scale.x=tea.scale.z=1+rise*.164;
  open.position.x=.434+.11*THREE.MathUtils.smoothstep(t,4.059,4.65);
  s.visible=t>=1.458&&t<2.43;
  if(!s.visible)return;
  s.parent.worldToLocal(spout.getWorldPosition(s.position));
  const fall=THREE.MathUtils.smoothstep(t,1.458,1.591),tail=THREE.MathUtils.smoothstep(t,2.317,2.43);
  const height=s.position.y-level;
  s.scale.y=height*(fall-tail);
  s.position.y-=height*(fall+tail)/2;
 });
 return <group>
  <Set3D.SetPieces layout={teaCounter}/>
  <group position={[-.216,sill+.014,.608]}>
   <Set3D.SetPieces layout={crooked}/>
   <mesh castShadow position={[-.009,.092,0]} rotation-z={.122}><cylinderGeometry args={[.103,.083,.171,16,1,true]}/><meshStandardMaterial roughness={.21} color="#60cfbf" side={THREE.DoubleSide}/></mesh>
  </group>
  <mesh ref={surface} position={[-.232,sill+.175,.608]}><cylinderGeometry args={[.081,.081,.012,20]}/><meshStandardMaterial color="#bc4e14" roughness={.19}/></mesh>
  <mesh ref={stream} visible={false}><cylinderGeometry args={[.016,.01,1,8]}/><meshStandardMaterial color="#ffaf43" emissive="#ab460b" roughness={.19}/></mesh>
  <group ref={cup} position={[.544,sill,.599]}>
   <Set3D.SetPieces layout={openCup}/>
   <mesh position={[0,.09,0]}><cylinderGeometry args={[.1,.09,.17,20,1,true]}/><meshStandardMaterial transparent depthWrite={false} opacity={.43} color="#87fff3" roughness={.18} side={THREE.DoubleSide}/></mesh>
  </group>
 </group>;
}
function MarketCrossing({journey:{location,guest,stage,history},reduced}:{journey:Journey;reduced:boolean}){
 const kiln=location==='kiln',mint=location==='mint',rusk=guest?.name==='Council Marshal Rusk',broken=stage==='result';
 const hot=kiln&&!broken,mark=history.at(-1)?.result,frosted=broken&&mark==='lost';
 return <>
  <CrossingFloor chapter={3}/><Arcade chapter={3}/>
  {rusk?<><Set3D.SetPieces layout={councilStair}/>
   <StudioProp slot="market-auction-lectern" position={[-1,1.257,-5.081]} height={1.26} rotation={-1.12}><WritingDesk at={[-1,1.251,-4.98]}/></StudioProp></>:
  <><Set3D.SetPieces layout={kiln?smelterBackdrop:vendors}/>
   {kiln&&<>
    <StudioProp slot="furnace-heart-body" height={3.14} position={[-2.784,0,-3.651]} rotation={-1.12}>
     <group position={[-2.789,0,-3.642]} rotation-y={.6}><Set3D.SetPieces layout={smelter}/></group>
    </StudioProp>
    {hot&&<><Flame position={[-1.863,.734,-2.38]} size={1.07} reduced={reduced}/><Set3D.Halo at={[-1.863,.936,-2.38]} size={4.07} color="#ff7b1b"/></>}
   </>}
   {mint?<><group position={[-1.31,0,-2.55]} rotation-y={.32}>
    <Set3D.SetPieces layout={mintDie}/>
    {broken&&mark==='lost'&&<Set3D.SetPieces layout={cooledBrass}/>}
    {!broken&&[-1,1].map(i=><Instances key={i} parts={chain(i*.619,.402,1.111,2.75)} geometry={geo.link} color="#967148"/>)}
    <Set3D.Flywheel radius={.462} position={[1.102,1.553,.16]} reduced={broken||reduced} rate={.21}/>
   </group>
   {(!broken||mark==='proof')&&<Set3D.SetPieces layout={wages}/>}</>:guest?null:
   <group position={kiln?[-.349,0,-2.152]:[-1.11,0,-2.143]} rotation-y={.32}>
    <Set3D.SetPieces layout={pane}/>
    <mesh position={[0,1.332,0]}><boxGeometry args={[2.049,2,.031]}/><meshStandardMaterial color={frosted?'#f4f9ff':hot?'#ffb263':'#83dacc'} roughness={frosted?.86:.13} emissive={frosted?'#83858e':'#000000'} transparent opacity={frosted?.96:.214} depthWrite={false}/></mesh>
    {kiln&&[-1,1].map(j=><mesh key={j} geometry={geo.box} material={mat('#302632')} position={[-1.318,1.22+j*.148,0]} rotation-z={j*.51} scale={[.871,.068,.068]}/>)}
   </group>}
  </>}
  <StudioProp slot="glassblower-cracked-lamp" position={[-2.571,0,-.557]} height={.796} rotation={.59}><Candlelight at={[-2.57,0,-.55]} reduced={reduced}/></StudioProp>
  <pointLight position={[-2.1,1.27,-1.58]} color={hot?'#ff4d15':'#ffb050'} intensity={hot?13.3:4.27} distance={6.61}/>
  <pointLight position={[.68,1.723,-2.51]} color={hot?'#ff7528':'#77ded8'} intensity={hot?6.08:3.6} distance={4.64}/>
 </>;
}
const smelterBackdrop=Set3D.arrange(l=>{
 for(let i=0;i<7;i++)l.stem('#593528',i*.59-1.983,1.84,-4.941,.231,3.68+rand(i)*1.78);
});
