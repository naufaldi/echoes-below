import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {impression} from './postmark';
import {Company,Player,roomState} from './Company';
import {surveySeat} from '../echo-formation';
import StudioProp from '../StudioProp';
import {CrossingFloor,Candlelight,WritingDesk,Arcade,Balustrade} from './CrossingFloor';
import * as Set3D from './SetPieces';
import type {Journey} from '../../shared/journey';
import {thin,wallRow,wallColumn} from './parts';
import * as THREE from 'three';
import {Solid,SolidKit,type RoomCtx,TintedKit,Light,Instances,KitInstances,Prop,Flame,chain,mat,decal,geo,noRaycast,rand,type Part,type RoomProps,type Vec3} from './kit';

// Rootbound Prison (roots-1 … roots-8): a prison overgrown by giant roots. Contract, helpers and budget: ./README.md.
// Every room shares one encounter footprint (±5.4 m) and the same markers, so all solid dressing stands outside it:
// tall walls at −z and −x, low edges at +x/+z for the camera. Inside the footprint only floors, decals and sunken root humps.
// Kit flames and the postal doors respect reduced motion.

// ── Kit files: full literals so the asset gate can follow them ──
const WALL='/assets/env/kaykit-dungeon/wall.glb',WALL_BROKEN='/assets/env/kaykit-dungeon/wall_broken.glb',WALL_GATED='/assets/env/kaykit-dungeon/wall_gated.glb',WALL_ARCHED='/assets/env/kaykit-dungeon/wall_arched.glb',WALL_DOOR='/assets/env/kaykit-dungeon/wall_doorway.glb';
const TILE='/assets/env/kaykit-dungeon/floor_tile_large.glb',DIRT='/assets/env/kaykit-dungeon/floor_dirt_large.glb',PILLAR='/assets/env/kaykit-dungeon/pillar.glb',CANDLE='/assets/env/kaykit-dungeon/candle_lit.glb',TABLE='/assets/env/kaykit-dungeon/table_medium.glb',BOX='/assets/env/kaykit-dungeon/box_large.glb',BARREL='/assets/env/kaykit-dungeon/barrel_large.glb',BANNER='/assets/env/kaykit-dungeon/banner_thin_brown.glb',TORCH='/assets/env/kaykit-dungeon/torch_mounted.glb';
const STUMP='/assets/env/kenney-nature-kit/stump_oldTall.glb',LOG='/assets/env/kenney-nature-kit/log_large.glb',STONE_A='/assets/env/kenney-nature-kit/stone_largeA.glb',STONE_C='/assets/env/kenney-nature-kit/stone_largeC.glb',TALL_A='/assets/env/kenney-nature-kit/stone_tallA.glb',TALL_B='/assets/env/kenney-nature-kit/stone_tallB.glb';
const FUNGUS='/assets/env/kenney-nature-kit/mushroom_tanGroup.glb',FUNGUS_RED='/assets/env/kenney-nature-kit/mushroom_redGroup.glb',BUSH='/assets/env/kenney-nature-kit/plant_bushLarge.glb',FERN='/assets/env/kenney-nature-kit/plant_flatTall.glb',LILY='/assets/env/kenney-nature-kit/lily_large.glb';

// Kenney models ship bright flat colours; one shared tint per role keeps them in the prison's damp palette.
const rockTint=mat('#55574f',1,0,true),caveTint=mat('#3f413b',1,0,true),barkTint=mat('#5a4330',1,0,true),leafTint=mat('#3e5a32',1,0,true),fernTint=mat('#4f6e3a',1,0,true);
const glow=(color:string,emissive:string,intensity=1,opacity=1)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:intensity,roughness:.35,transparent:opacity<1,opacity,depthWrite:opacity>=1});
const fungusGlow=glow('#b9e3c6','#3fae86',.9),fruitGlow=glow('#f1d48a','#c08a2a',.8),knotGlow=glow('#5f6b34','#7f9a2e',.45),amber=glow('#e3a03a','#b0600f',1.1,.78),tuningStone=glow('#b8fff0','#4ad9c0',1.6),lampGlass=glow('#ffe2a8','#ffb44d',1.4);
const puddle=new THREE.MeshStandardMaterial({color:'#4f6461',roughness:.08,metalness:.4,polygonOffset:true,polygonOffsetFactor:-2});

// ── Procedural roots: one tapered tube per shape, instanced at every placement ──
function rootGeo(points:Vec3[],r0:number,r1:number,tubular=22,radial=6){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),g=new THREE.TubeGeometry(curve,tubular,1,radial,false),pos=g.attributes.position,c=new THREE.Vector3(),v=new THREE.Vector3();
 for(let i=0;i<=tubular;i++){curve.getPointAt(i/tubular,c);const r=r0+(r1-r0)*Math.pow(i/tubular,.8);for(let j=0;j<=radial;j++){const k=i*(radial+1)+j;v.fromBufferAttribute(pos,k).sub(c).multiplyScalar(r).add(c);pos.setXYZ(k,v.x,v.y,v.z);}}
 g.computeVertexNormals();return g;
}
// ARCH bursts out of a wall face (local +z is into the room) and dives into the floor within 1.1 m of it.
const ARCH_PTS:Vec3[]=[[0,3.7,-.3],[0,3.3,.6],[.18,2.3,1.05],[.05,1,.95],[0,-.3,.55]],DROP_PTS:Vec3[]=[[0,7.5,0],[.25,5.6,.15],[-.15,4,.1],[.12,2.8,0],[0,2,.05]];
const ARCH=rootGeo(ARCH_PTS,.42,.12),DROP=rootGeo(DROP_PTS,.32,.03),CRAWL=rootGeo([[0,0,0],[.5,0,1],[-.3,0,2.1],[.25,0,3.2],[0,0,4.2]],.24,.05,26,5);
const TRUNK=rootGeo([[0,10,0],[.5,6.5,.3],[.2,3.2,0],[.9,1.2,.4],[1.9,.1,.9],[2.7,-.5,1.2]],1.15,.25,28,8),BRANCH=rootGeo([[-7,0,0],[-3.5,.6,.3],[0,.1,-.2],[3.5,.7,.25],[7,0,0]],.55,.32,28,7);
const VINE_PTS:Vec3[]=[[0,0,0],[1.5,.45,0],[3,-.2,0],[4.5,.4,0],[6,0,0]],VINE=rootGeo(VINE_PTS,.09,.05,30,5);
/** Points spread along a root curve placed at [x,y,z,ry], each as a small spike: thorns, knots or buds. */
function along(points:Vec3[],[x,y,z,ry]:[number,number,number,number],count:number,size:[number,number,number],seed=0):Part[]{
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),v=new THREE.Vector3(),cs=Math.cos(ry),sn=Math.sin(ry);
 return Array.from({length:count},(_,i)=>{curve.getPointAt((i+.5)/count,v);return [x+v.x*cs+v.z*sn,y+v.y,z-v.x*sn+v.z*cs,...size,rand(i+seed)*6,(rand(i+seed+3)-.5)*2.6,(rand(i+seed+5)-.5)*2.6] as Part;});
}
const crawlTorus=new THREE.TorusGeometry(1,.09,6,18),valveTorus=new THREE.TorusGeometry(1,.12,6,20),lampPool=new THREE.CircleGeometry(1,32).rotateX(-Math.PI/2);

// ── Layout helpers. Kit walls are 4 m wide, 4 m tall and 1 m thick with the pivot at the bottom centre. ──
const SIDE_Z=[-4.7,-.7,3.3];
/** 4 m kit floor tiles over ±8 m; `dirt` lists the tile indices (x-major, 0–15) broken through to earth. */
const tiles=(dirt:number[]=[]):Part[]=>[-6,-2,2,6].flatMap((x,i)=>[-6,-2,2,6].map((z,k)=>[x,-.05,z,1,1,1,((i+k)%4)*Math.PI/2] as Part)).filter((_,i)=>!dirt.includes(i));
const earth=(only:number[]):Part[]=>[-6,-2,2,6].flatMap((x,i)=>[-6,-2,2,6].map((z,k)=>[x,-.11,z,1,1,1,((i*3+k)%4)*Math.PI/2] as Part)).filter((_,i)=>only.includes(i));
/** Moss strands hanging from a ledge between two points. */
function moss(x0:number,z0:number,x1:number,z1:number,top:number,count:number,seed:number,max=1.8):Part[]{return Array.from({length:count},(_,i)=>{const t=(i+rand(i+seed)*.6)/count,len=.4+rand(i+seed+9)*max;return [x0+(x1-x0)*t,top-len/2,z0+(z1-z0)*t,.06+rand(i+seed+4)*.05,len,.06+rand(i+seed+6)*.05,rand(i+seed)*6,Math.PI] as Part;});}
/** Floor moss and damp patches: decals, free to cross the footprint. */
const patches=(seed:number,count:number,spread=7):Part[]=>Array.from({length:count},(_,i)=>[(rand(i+seed)-.5)*spread*2,.003+i*.0004,(rand(i+seed+50)-.5)*spread*2,.5+rand(i+seed+20)*1.1,.002,.35+rand(i+seed+30)*.8,rand(i+seed+40)*3]);
/** Damp, mirror-dark puddles: decals, free to cross the footprint. */
const puddles=(seed:number,count:number):Part[]=>Array.from({length:count},(_,i)=>[(rand(i+seed+7)-.5)*11,.008+i*.0003,(rand(i+seed+70)-.5)*11,.35+rand(i+seed+11)*.6,.002,.25+rand(i+seed+13)*.4,rand(i+seed+17)*3]);

const WALL_TINT='#a3a893',TILE_TINT='#8e8a7c',DIRT_TINT='#7b6c56';

/** Kaykit walls in the damp prison tint. */
const Walls=({room,url,parts,size}:{room:RoomCtx;url:string;parts:Part[];size?:number})=><SolidKit ctx={room} url={url} parts={parts} tint={WALL_TINT} radius={p=>(size??.5)*Math.min(p[3],p[5])}/>;
/** Earth slab under every room so no gap shows between tiles and the fog. */
function Bedrock({color='#22261f'}:{color?:string}){return <mesh position={[0,-.45,0]} material={mat(color,1)} receiveShadow raycast={noRaycast}><boxGeometry args={[30,.6,30]}/></mesh>;}
function Floor({tile,dirt}:{tile:Part[];dirt:Part[]}){return <><TintedKit url={TILE} parts={tile} tint={TILE_TINT} shadow={false}/><TintedKit url={DIRT} parts={dirt} tint={DIRT_TINT} shadow={false}/></>;}
/** A giant root lying along the top of the back wall (and optionally the west wall), with roots draped down the wall face from it. */
const WALL_ROOT_Y=4.45;
function WallRoots({backRoot=true,west,drops,color='#54402d'}:{backRoot?:boolean;west?:boolean;drops:[number,number,number][];color?:string}){
 const roots:Part[]=[...(backRoot?[[0,WALL_ROOT_Y,-7.2,1.25,.8,1] as Part]:[]),...(west?[[-7.8,WALL_ROOT_Y,-1,.95,.8,1,Math.PI/2] as Part]:[])];
 return <><Instances parts={roots} geometry={BRANCH} color={color}/><Instances parts={drops.map(([x,z,sy],i)=>[x,WALL_ROOT_Y+.1-7.5*sy,z,.8,sy,.8,i*1.7] as Part)} geometry={DROP} color={color} shadow={false}/></>;
}

// ── roots-1 The Garden of Locks: a sunless cavern, cells hanging from branches, knotted living locks, a gardener's beds ──
const caveBack:Part[]=Array.from({length:9},(_,i)=>[-9.6+i*2.4,0,-8.6-rand(i)*.7,2.6+rand(i+3),4.4+rand(i+5)*2.8,2.4,rand(i+7)*3]);
const caveLeft:Part[]=Array.from({length:6},(_,i)=>[-8.6-rand(i+20)*.5,0,-6+i*2.4,2.4,3.4+rand(i+21)*2.2,2.6,rand(i+22)*3]);
const caveRight:Part[]=Array.from({length:6},(_,i)=>[8.4+rand(i+30)*.5,0,-6+i*2.4,2.2,.9+rand(i+31)*.6,2.4,rand(i+32)*3]);
const gardenBoulders:Part[]=[[-6.8,0,-6.6,2.2,1,2.2,.4],[6.9,0,-6.8,2.4,1.4,2,1.2],[-7,0,4.6,1.6,1,1.6,2]];
const cages:[number,number,number][]=[[-4.3,1.7,-6.6],[-1.7,2.5,-7.3],[1.9,1.5,-6.5],[4.5,2.3,-7.2],[-6.9,2.1,-2.6],[-7.1,1.4,1.4]];
const cageBars:Part[]=cages.flatMap(([x,y,z])=>Array.from({length:10},(_,i)=>{const a=i/10*Math.PI*2;return [x+Math.cos(a)*.55,y+.9,z+Math.sin(a)*.55,.035,1.8,.035] as Part;}));
const cageRims:Part[]=cages.flatMap(([x,y,z])=>[[x,y,z,.6,.08,.6],[x,y+1.8,z,.6,.08,.6]] as Part[]);
const cageRoofs:Part[]=cages.map(([x,y,z])=>[x,y+2.1,z,.66,.55,.66]);
const cageChains:Part[]=cages.flatMap(([x,y,z])=>chain(x,z,y+2.35,x<-6?5.2:5.6));
const cageKnots:Part[]=cages.flatMap(([x,y,z],i)=>[[x+(x<-6?.6:0),y+.95,z+(x<-6?0:.6),.2,.24,.18,i],[x+(x<-6?.62:.12),y+1.2,z+(x<-6?.12:.62),.12,.14,.12,i+1]] as Part[]);
const gardenBranches:Part[]=[[0,5.6,-7.1,1,1,1],[-6.8,5.2,-.4,.85,1,1,Math.PI/2]],gardenTrunks:Part[]=[[-7.6,0,-8,1,1,1,.4],[7.4,0,-8.2,1,1,1,Math.PI-.3]];
const gardenDrops:Part[]=[[-3,-1.9,-7,1,1,1],[.4,-1.9,-7.3,1.1,1,1,1],[3.2,-1.9,-6.9,.9,1,1,2],[-6.8,-2.3,-4.8,1,1,1,.6],[-6.9,-2.3,3,1,1,1,2.2]];
const bedEdge:Part[]=[[6.4,.15,-3.5,.25,.3,4.6],[7.8,.15,-3.5,.25,.3,4.6],[7.1,.15,-1.3,1.6,.3,.25],[7.1,.15,-5.7,1.6,.3,.25],[6.4,.15,2.4,.25,.3,3.2],[7.8,.15,2.4,.25,.3,3.2],[7.1,.15,4,1.6,.3,.25]];
const bedPlants:Part[]=[...[-5.2,-4.4,-3.6,-2.8,-2].map((z,i)=>[7.1+(i%2?.25:-.25),0,z,2.4,2.6,2.4,i] as Part),...[1.3,2.1,2.9,3.6].map((z,i)=>[7.1+(i%2?-.25:.25),0,z,2.2,2.4,2.2,i+3] as Part)];
const bedFruit:Part[]=bedPlants.flatMap(([x,,z],i)=>[[x+.2,.62,z+.1,.07,.08,.07,i],[x-.15,.5,z-.2,.06,.07,.06,i]] as Part[]);
const gardenFungus:Part[]=[[-6.1,0,-5.9,3,3,3],[-5.8,0,-1.2,2.4,2.4,2.4,1],[-6,0,2.6,2.8,2.8,2.8,2],[2.8,0,-6.1,2.6,2.6,2.6,.5],[-1.2,0,-6.2,2,2,2,2.4]];
const irrigation:Part[]=[[7.1,.42,-.3,.07,9.6,.07,0,Math.PI/2],[3.5,.42,-6.15,.07,7,.07,0,0,Math.PI/2]];
const channel:Part[]=[[5.9,.007,-3.8,.32,.01,3.6,.5],[4.1,.007,-5.2,.32,.01,1.6,1.2]];
const gardenMoss=[...moss(-8,-7.4,8,-7.4,6.2,46,1,2.6),...moss(-7.5,-6,-7.5,5,5,22,60,2)];
const wildBank=Set3D.arrange(l=>{
 for(const [x,z] of [[-4.357,-6.47],[-1.679,-6.872],[1.91,-6.5],[4.53,-7.065],[-6.96,-2.651],[-7.03,1.389]]){
  Set3D.flowers(l,x,0,z,.728);
  for(let i=0;i<5;i++){
   const a=(i+1)*1.69,h=.298+rand(x+z+i*67)*.432,dx=x+Math.cos(a)*.43,dz=z+Math.sin(a)*.40;
   l.stem('#e3d697',dx,h*.5,dz,.037,h);
   l.put('stone',i%2?'#ecae65':'#b6de73',[dx,h,dz,.116,.091,.116,0,0,.21],'glass');
  }
 }
 // Little pools of moss around the worn causeway, all below a passing foot.
 for(let i=0;i<68;i++){
  const z=rand(i+30)*10.6-5.36,x=(i%2?-1:1)*(1.57+rand(i+581)*3.749)+Math.sin(z)*.53;
  const tint=['#45634c','#719a51','#68915e','#436845'][i%4];
  for(let k=0;k<5;k++)l.put('stone',tint,[x+Math.cos(k*2.4)*.227,-.019,z+Math.sin(k*2.4)*.218,.094+rand(881+i*k)*.27,.043,.26,rand(i*2+k)*6],'distant');
 }
 for(let i=0;i<14;i++){
  const z=i*.786-5.37;
  for(let k=-1;k<=1;k++)l.put('stone',k?'#78694d':'#9b8661',[Math.sin(z)*.64+k*.775,-.042,z,.503+rand(i)*.19,.082,.52+rand(i+7)*.156,rand(i*k+5)*4.71],'distant');
 }
});
const freeBridge=Set3D.arrange(l=>{
 Set3D.archway(l,0,0,-8.4,3.276,3.7,'#888068',.668);
 for(let i=0;i<8;i++)l.box('#795e43',0,i*.122-.098,-9.172-i*.583,4.32,.173,.553);
 for(const side of [-1,1]){
  Set3D.lamp(l,side*1.78,0,-7.769,1.192,'#ffd08a',1.36);
  Set3D.lamp(l,side*1.23,.58,-11.916,.971,'#ffe6a9',.87);
 }
});
function GardenOfLocks({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Set3D.SetPieces layout={wildBank}/><Bedrock color="#1d201a"/><Floor tile={[]} dirt={earth([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15])}/>
  <group>
   <Instances parts={patches(1,14)} geometry={geo.rock} color="#2f4426" material={decal('#2c4024',.45)} shadow={false}/><Instances parts={puddles(3,5)} geometry={geo.rock} color="#4f6461" material={puddle} shadow={false}/>
   <Instances parts={channel} color="#4f6461" material={puddle} shadow={false}/>
   <Instances parts={gardenMoss} geometry={geo.cone} color="#4f6b36" jitter={.3} shadow={false}/>
   <Instances parts={cageChains} geometry={geo.link} color="#4a5050" roughness={.5} metalness={.6} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={room} url={TALL_A} parts={caveBack} material={caveTint} radius={p=>.5*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={TALL_B} parts={[...caveLeft,...caveRight]} material={caveTint} radius={p=>.5*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={STONE_C} parts={gardenBoulders} material={rockTint} radius={p=>.5*Math.min(p[3],p[5])}/>
   <Instances parts={gardenBranches} geometry={BRANCH} color="#4f3c2b"/><Solid ctx={room} parts={gardenTrunks} radius={()=>1.4} geometry={TRUNK} color="#4a3828"/>
   <Instances parts={gardenDrops} geometry={DROP} color="#59442f" shadow={false}/>
   <Instances parts={cageBars} geometry={geo.cyl} color="#3f4644" roughness={.55} metalness={.55}/><Instances parts={cageRims} geometry={geo.cyl} color="#4a4f4b" roughness={.55} metalness={.5}/>
   <Instances parts={cageRoofs} geometry={geo.cone} color="#4b3a2a" flat/><Instances parts={cageKnots} geometry={geo.rock} color="#5f6b34" material={knotGlow}/>
   <Solid ctx={room} parts={bedEdge} color="#4a3a2a" radius={thin}/><SolidKit ctx={room} url={BUSH} parts={bedPlants} material={leafTint} radius={p=>.2*Math.min(p[3],p[5])}/>
   <Instances parts={bedFruit} geometry={geo.rock} color="#f1d48a" material={fruitGlow} shadow={false}/>
   <Solid ctx={room} parts={irrigation} geometry={geo.cyl} radius={()=>.1} color="#6a5a45" roughness={.6} metalness={.3}/>
   <SolidKit ctx={room} url={FUNGUS} parts={gardenFungus} material={fungusGlow} shadow={false} radius={p=>.14*Math.min(p[3],p[5])}/>
  </group>
  <Light position={[-4.96,3.2,-4.44]} color="#ffe1a3" intensity={22} distance={7}/><Light position={[0,3.6,-1.5]} color="#9fd8c0" intensity={9} distance={12}/><Light position={[1.5,3.1,-4.925]} color="#ffdda3" intensity={13} distance={6.92}/><Light position={[6.6,1.4,-1]} color="#f2c96f" intensity={6} distance={6}/>
  <Flame position={[7.1,.9,-6.3]} size={.4} reduced={reduced}/>
 </>;
}

// ── roots-2 The Nursery of Echoes: tiers of small clay figures under roots that feed them copied voices ──
const nurseryTiers:Part[]=[0,1,2].flatMap(i=>{const h=.38*(i+1);return [[-4,h/2,-5.95-.45*i,5.6,h,.45],[4,h/2,-5.95-.45*i,5.6,h,.45],[-5.95-.45*i,h/2,-.6,.45,h,9.6]] as Part[];});
const figures=[0,1,2].flatMap(i=>{const h=.38*(i+1),z=-5.95-.45*i,x=-5.95-.45*i;return [...Array.from({length:22},(_,k)=>[-6.3+k*.6+(rand(k+i*30)-.5)*.2,h,z+(rand(k+i*7)-.5)*.12,k+i*22] as [number,number,number,number]).filter(([fx])=>Math.abs(fx)>.9),...Array.from({length:15},(_,k)=>[x+(rand(k+i*11)-.5)*.12,h,-4.6+k*.58,100+k+i*15] as [number,number,number,number])];});
const figureBodies:Part[]=figures.map(([x,y,z,i])=>{const s=.8+rand(i)*.5;return [x,y+.13*s,z,.15*s,.26*s,.15*s,rand(i+1)*6,0,(rand(i+2)-.5)*.2] as Part;});
const figureHeads:Part[]=figures.map(([x,y,z,i])=>{const s=.8+rand(i)*.5;return [x+(rand(i+2)-.5)*.04,y+.33*s,z,.1*s,.11*s,.1*s,rand(i+3)*6] as Part;});
const nurseryCandles:Part[]=[-5.4,-3,3,5.4].map((x,i)=>[x,.38*(i%3+1),-5.95-.45*(i%3),.45,.45,.45]);
const nurseryDrops:[number,number,number][]=[[-4.8,-6.55,.62],[-2.6,-6.6,.55],[2.2,-6.6,.6],[4.6,-6.55,.62]];
const nurseryArches:Part[]=[[-4,0,-6.7,1,1,1],[4.2,0,-6.7,.9,1,1,.2],[-7.1,0,-2.6,1,1,1,Math.PI/2]];
const nurseryMoss=[...moss(-9,-6.6,9,-6.6,4,40,12,1.4),...moss(-6.9,-6,-6.9,5,4,20,90,1.2)];
function NurseryOfEchoes({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Bedrock/><Floor tile={tiles([1,4,13])} dirt={earth([1,4,13])}/>
  <group>
   <Instances parts={patches(5,10)} geometry={geo.rock} color="#2f4426" material={decal('#334227',.4)} shadow={false}/><Instances parts={puddles(5,4)} geometry={geo.rock} color="#4f6461" material={puddle} shadow={false}/>
   {/* Echo rings: copied voices spreading across the floor from the figures. */}
   {[[1.8,1.88],[3.4,3.46],[5,5.05]].map(([a,b])=><mesh key={a} position={[0,.006,-5.6]} rotation={[-Math.PI/2,0,0]} material={decal('#b7c5d8',.32)} raycast={noRaycast}><ringGeometry args={[a,b,48,1,Math.PI*.05,Math.PI*.9]}/></mesh>)}
   <Instances parts={nurseryMoss} geometry={geo.cone} color="#56703a" jitter={.3} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL} parts={[...wallRow(-7.2,[-8,-4,4,8]),...wallColumn(-7.8,SIDE_Z)]}/><Walls room={room} url={WALL_ARCHED} parts={wallRow(-7.2,[0])}/>
   <SolidKit ctx={room} url={STONE_A} parts={wallColumn(7.6,[-5.2,-2.4,.4,3.2,6]).map((p,i)=>[p[0],0,p[2],2+rand(i)*.6,1.3,2,i] as Part)} material={rockTint} radius={p=>.5*Math.min(p[3],p[5])}/>
   <Solid ctx={room} parts={nurseryTiers} color="#6b665a" jitter={.08} radius={thin}/>
   <Instances parts={figureBodies} geometry={geo.cone} color="#9c6448" jitter={.3} flat/><Instances parts={figureHeads} geometry={geo.rock} color="#b0765a" jitter={.25} flat shadow={false}/>
   <KitInstances url={CANDLE} parts={nurseryCandles} shadow={false}/>
   <Solid ctx={room} parts={nurseryArches} radius={()=>.6} geometry={ARCH} color="#57412e"/><WallRoots west drops={nurseryDrops}/>
  </group>
  <mesh position={[0,1.6,-7.75]} raycast={noRaycast}><planeGeometry args={[2.6,3.2]}/><meshBasicMaterial color="#0a0d0c"/></mesh>
  {nurseryCandles.map(([x,y,z])=><Flame key={x} position={[x,y+.62,z]} size={.28} reduced={reduced}/>)}
  <Light position={[-3,1.8,-5.6]} color="#ffc98a" intensity={8} distance={7}/><Light position={[3,1.8,-5.6]} color="#ffc98a" intensity={8} distance={7}/><Light position={[0,2.4,-4.4]} color="#9fb6e8" intensity={6} distance={8}/>
 </>;
}

// ── roots-3 The Thorn Infirmary: cells turned sickrooms, cots along the walls, thorned roots and drying bandages ──
const cots:[number,number,number][]=[[-4.3,-6.15,0],[2.3,-6.15,0],[4.7,-6.15,0],[-6.2,-3.4,Math.PI/2],[-6.2,-.6,Math.PI/2],[-6.2,2.2,Math.PI/2]];
const cotFrames:Part[]=cots.map(([x,z,ry])=>[x,.24,z,2,.14,.85,ry]),cotMattress:Part[]=cots.map(([x,z,ry])=>[x,.37,z,1.86,.12,.74,ry]);
const cotPillows:Part[]=cots.map(([x,z,ry])=>[x-(ry?0:.72),.47,z+(ry?.72:0),ry?.55:.32,.09,ry?.32:.55,0]),cotBlankets:Part[]=cots.filter((_,i)=>i!==1).map(([x,z,ry],i)=>[x+(ry?0:.25),.44,z-(ry?.25:0),ry?.78:1.2,.05,ry?1.2:.78,(rand(i)-.5)*.2]);
const thornVines:[number,number,number,number][]=[[-7.6,2.2,-6.6,0],[1.6,3,-6.6,0],[-6.9,2.5,4,Math.PI/2],[-6.9,1.6,-1.8,Math.PI/2]];
const thornVineParts:Part[]=thornVines.map(([x,y,z,ry])=>[x,y,z,1,1,1,ry]);
const thorns:Part[]=thornVines.flatMap((p,i)=>along(VINE_PTS,p,22,[.045,.2,.045],i*40));
const infirmaryArches:Part[]=[[-1.9,0,-6.7,1,1,1],[6.4,0,-6.7,.9,1,.9,-.3],[-7.3,0,.8,1,1,1,Math.PI/2]];
const archThorns:Part[]=infirmaryArches.flatMap(([x,,z,s,,,ry=0],i)=>along(ARCH_PTS.map(([a,b,c])=>[a*s,b*s,c*s] as Vec3),[x,0,z,ry],14,[.06,.24,.06],i*17+300));
const bandageLine:Part[]=[[-5.6,2.35,-6.45,.02,4.2,.02,0,0,Math.PI/2],[-6.75,2.1,2.8,.02,3.4,.02,0,Math.PI/2]];
const bandages:Part[]=[...Array.from({length:8},(_,i)=>[-7.4+i*.5,2.35-.32-rand(i)*.12,-6.45,.2,.6+rand(i+4)*.2,.015,0,0,(rand(i+2)-.5)*.1] as Part),...Array.from({length:6},(_,i)=>[-6.75,2.1-.3-rand(i+9)*.1,1.4+i*.55,.015,.55+rand(i+5)*.2,.2] as Part)];
const herbs:Part[]=Array.from({length:7},(_,i)=>[-6.85,3.1-.25,-5+i*.55,.12,.5,.12,i,Math.PI]);
const tableBottles:Part[]=[[6.35,1,-4.9,.06,.24,.06],[6.6,1,-4.7,.05,.18,.05],[6.85,1,-5,.07,.28,.07],[6.5,.98,-5.2,.05,.16,.05]];
const infirmaryMoss=[...moss(-9,-6.6,9,-6.6,4,36,23,1.3),...moss(-7.2,-6,-7.2,5,4,18,150,1.1)];
const straw:Part[]=[[-4.3,.006,-5.2,1.6,.01,.6,.1],[3.4,.006,-5.3,2.2,.01,.6,-.05],[-5.2,.006,-.6,.6,.01,4.6,.1],[-1,.006,1.4,1.2,.01,.7,.6],[2.6,.006,2.8,.9,.01,.5,1.4]];
function ThornInfirmary({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Bedrock/><Floor tile={tiles([0,7])} dirt={earth([0,7])}/>
  <group>
   <Instances parts={straw} color="#8d7a45" material={decal('#8a7743',.75)} shadow={false}/>
   <Instances parts={patches(9,8)} geometry={geo.rock} color="#2f4426" material={decal('#33452a',.4)} shadow={false}/><Instances parts={puddles(9,4)} geometry={geo.rock} color="#4f6461" material={puddle} shadow={false}/>
   <Instances parts={infirmaryMoss} geometry={geo.cone} color="#566e3a" jitter={.3} shadow={false}/>
   <Instances parts={bandageLine} geometry={geo.cyl} color="#8a7a5c" shadow={false}/><Instances parts={bandages} color="#d9d1bc" jitter={.12} shadow={false}/>
   <Instances parts={herbs} geometry={geo.cone} color="#6e7d43" jitter={.3} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL_GATED} parts={[...wallRow(-7.2,[-4,4]),...wallColumn(-7.8,SIDE_Z)]}/><Walls room={room} url={WALL} parts={wallRow(-7.2,[-8,8])}/><Walls room={room} url={WALL_DOOR} parts={wallRow(-7.2,[0])}/>
   <Walls room={room} url={WALL_BROKEN} parts={wallColumn(7.8,[-4.7,-.7,3.3],.28)}/>
   <Solid ctx={room} parts={cotFrames} color="#5e4632" radius={thin}/><Solid ctx={room} parts={cotMattress} color="#cbbf9f" jitter={.08} radius={thin}/><Instances parts={cotPillows} color="#e2dccb" jitter={.05} shadow={false}/><Instances parts={cotBlankets} color="#6d5a48" jitter={.35} shadow={false}/>
   <Instances parts={thornVineParts} geometry={VINE} color="#4b3a28" shadow={false}/><Instances parts={[...thorns,...archThorns]} geometry={geo.cone} color="#8b7a5a" jitter={.2} shadow={false}/>
   <Solid ctx={room} parts={infirmaryArches} radius={()=>.6} geometry={ARCH} color="#4f3b29"/>
   <SolidKit ctx={room} url={TABLE} parts={[[6.6,0,-4.95,.6,.9,.6]]} radius={p=>1*Math.min(p[3],p[5])}/><Instances parts={tableBottles} geometry={geo.cyl} color="#7fa38a" roughness={.2} metalness={.1} shadow={false}/>
   <SolidKit ctx={room} url={PILLAR} parts={[[-6.6,0,-6.4,.7,1,.7]]} radius={p=>.75*Math.min(p[3],p[5])}/>
   <Prop file="Bucket_83obI9bNun.glb" position={[5.9,0,-6.3]} height={.42}/>
  </group>
  <Flame position={[6.35,1.1,-4.75]} size={.25} reduced={reduced}/>
  <Light position={[6,1.6,-4.6]} color="#ffcf8f" intensity={7} distance={7}/><Light position={[-5,2,-4.8]} color="#ffd9a0" intensity={7} distance={8}/><Light position={[-5.4,1.6,1.6]} color="#c9e0b0" intensity={5} distance={6}/>
 </>;
}

// ── roots-4 Tavin's Survey Camp: a lamp on a desk with a half-finished map, a map board, survey gear ──
const seat:Vec3=[surveySeat[0],0,-surveySeat[1]];
const surveyStool=Set3D.arrange(l=>{
 for(let i=0;i<4;i++){
  const x=Math.cos(i*Math.PI/2+.68),z=Math.sin(i*Math.PI/2+.68);
  l.rod('#71452d',[.229*x,.019,.229*z],[.159*x,.437,.159*z],.046);
  l.stem('#b48445',.221*x,.084,.221*z,.05,.063);
 }
 l.stem('#633820',0,.41,0,.295,.081);l.stem('#a06e38',0,.452,0,.301,.024);
 l.stem('#633536',0,.469,0,.288,.047);
});
// The old table centre was behind the back wall. Keep the work surface
// inside the alcove, outside the tactical footprint and beside the chair.
const DESK:Vec3=[seat[0]-1.27,0,-5.988];
const surveyDesk=Set3D.arrange(l=>{
 Set3D.woodTable(l,0,0,1.638,.973,.782);
 Set3D.lamp(l,-.554,.782,-.198,.986,'#ffd483');
 Set3D.volume(l,-.54,.783,.203,'#66392e',.152,.875);
 l.box('#f2d299',.217,.791,.01,1.022,.016,.756,.077);
 for(const x of [-.283,.717])l.stem('#d8ad72',x,.824,.01,.041,.808,Math.PI/2);
 const points:Vec3[]=[[-.199,.805,.174],[.083,.805,.128],[.188,.805,-.041],[.421,.805,.064],[.593,.805,-.273]];
 points.forEach((p,i)=>{
  if(i)l.rod('#753929',points[i-1],p,.013);
  l.stem(i===4?'#a52314':Set3D.brass,p[0],.823,p[2],.027,.055);
 });
 l.stem('#38312c',.531,.854,.279,.071,.131);
 l.rod('#d79756',[.544,.907,.261],[.656,1.119,.177],.014);
});
const pinned:Part[]=[[-7.27,2.3,-3.2,.02,.4,.3,0,.1],[-7.27,2,-2.6,.02,.32,.26,0,-.1],[-7.27,2.5,-2.2,.02,.36,.3],[-7.27,1.8,-3.5,.02,.3,.24,0,.15],[-7.27,2.2,-1.6,.02,.42,.32,0,-.05],[.6,2.6,-6.66,.3,.36,.02,0,0,.1],[.9,1.9,-6.66,.26,.32,.02,0,0,-.12]];
const boardInk:Part[]=[[2.2,2.4,-6.64,1.8,.025,.02,0,0,.3],[1.9,1.9,-6.64,1.2,.025,.02,0,0,-.5],[2.8,2.1,-6.64,.025,1,.02],[1.4,2.6,-6.64,.9,.025,.02,0,0,-.15]];
const boardPins:Part[]=[[1.3,2.7,-6.6,.05,.05,.05],[2.9,2.6,-6.6,.05,.05,.05],[2.8,1.6,-6.6,.05,.05,.05],[1.5,1.7,-6.6,.05,.05,.05],[2.2,2.2,-6.6,.06,.06,.06]];
const tripod:Part[]=[0,1,2].map(i=>{const a=i/3*Math.PI*2;return [5.9+Math.cos(a)*.25,.62,-6.1+Math.sin(a)*.25,.025,1.3,.025,0,Math.sin(a)*.2,-Math.cos(a)*.2] as Part;});
const surveyStakes:Part[]=[[-6,.35,4.6,.04,.7,.04],[-6,.35,-5.8,.04,.7,.04],[6,.35,4.6,.04,.7,.04]];
const chalk:Part[]=[...Array.from({length:14},(_,i)=>[-2.3+i*.18*.6,.006,-5.6+i*.75,.05,.01,.42,-.14] as Part)];
const scatteredNotes:Part[]=[[-2.8,.008,-5.1,.3,.01,.22,.4],[-1.6,.008,-4.6,.3,.01,.22,1.1],[-2.2,.008,-4.2,.3,.01,.22,2.3],[-.9,.008,-5,.3,.01,.22,.2]];
const campBoxes:Part[]=[[-6.4,0,-5.9,.5,.5,.5,.3],[-6.3,.75,-5.9,.36,.36,.36,.9],[6.5,0,-1.4,.42,.42,.42,.3],[6.6,0,.1,.36,.36,.36,1],[6.5,.6,-1.3,.3,.3,.3,.7]];
const bedroll:Part[]=[[-6.4,.2,-1.4,.22,1.7,.22,0,Math.PI/2]],rolledMaps:Part[]=[[-6.3,.95,-4.4,.05,.8,.05,0,.15],[-6.2,.95,-4.3,.05,.8,.05,0,-.1,.12],[-6.4,.98,-4.25,.05,.85,.05,0,.05,-.15]];
const campArches:Part[]=[[-5.6,0,-6.7,1,1,1,.2],[4.8,0,-6.7,1,1,1,-.15],[-7.3,0,1.4,.9,1,.9,Math.PI/2]],campDrops:[number,number,number][]=[[-4.2,-6.6,.55],[.6,-6.6,.6],[3.8,-6.6,.5]];
const campMoss=[...moss(-9,-6.6,9,-6.6,4,30,40,1.2),...moss(-7.2,-6,-7.2,5,4,14,200,1)];
function SurveyCamp({room,reduced}:{room:RoomCtx;reduced:boolean}){
 // Track B companion fork: Oren sits down across the desk like a debriefing; with Mira, Tavin's notes are scattered where she rushed in.
 const oren=!!room.save?.scene.description.includes('Oren, who has');
 return <>
  <Bedrock color="#221f1a"/><Floor tile={tiles([0,1,4,5,8])} dirt={earth([0,1,4,5,8])}/>
  <group>
   {/* The lamplight pool and its edge, where one companion stops in the Oren variant. */}
   <mesh position={[DESK[0],.005,DESK[2]+1.8]} scale={[3.4,1,3.4]} geometry={lampPool} material={decal('#ffcf7a',.1)} raycast={noRaycast}/>
   <mesh position={[DESK[0],.006,DESK[2]+1.8]} rotation={[-Math.PI/2,0,0]} material={decal('#f0c070',.3)} raycast={noRaycast}><ringGeometry args={[3.34,3.42,64]}/></mesh>
   <Instances parts={chalk} color="#d8d0b8" material={decal('#d6cfb6',.45)} shadow={false}/>
   {!oren&&<Instances parts={scatteredNotes} color="#d9caa0" material={decal('#dccca2',.9)} shadow={false}/>}
   <Instances parts={patches(14,8)} geometry={geo.rock} color="#2f4426" material={decal('#33452a',.4)} shadow={false}/><Instances parts={pinned} color="#d8c89c" jitter={.1} shadow={false}/>
   <Instances parts={campMoss} geometry={geo.cone} color="#566e3a" jitter={.3} shadow={false}/>
   <Instances parts={boardInk} color="#7b2f25" shadow={false}/><Instances parts={boardPins} geometry={geo.rock} color="#b8413a" shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL_BROKEN} parts={[...wallRow(-7.2,[-8,-4,0,8]),...wallColumn(-7.8,[-4.7,3.3]),...wallColumn(7.8,[-4.7,-.7,3.3],.3)]}/><Walls room={room} url={WALL} parts={[...wallRow(-7.2,[4]),...wallColumn(-7.8,[-.7])]}/>
   <mesh position={[2.2,2.2,-6.66]} material={mat('#c9b88e')}><boxGeometry args={[2.4,1.5,.03]}/></mesh>
   <group position={DESK}><Set3D.SetPieces layout={surveyDesk}/></group>
   <group position={seat}><Set3D.SetPieces layout={surveyStool}/></group>
   {oren&&<Prop file="Chair_zMmKNm8w4a.glb" position={[DESK[0]-1.305,0,DESK[2]+.138]} height={1} rotation={1.116}/>}
   <Solid ctx={room} parts={tripod} geometry={geo.cyl} radius={()=>.4} color="#6b5236"/><mesh position={[5.9,1.33,-6.1]} material={mat('#a88a4c',.4,.6)}><boxGeometry args={[.22,.14,.14]}/></mesh>
   <Solid ctx={room} parts={surveyStakes} geometry={geo.cyl} radius={()=>.1} color="#7a6040"/>
   <Solid ctx={room} parts={bedroll} geometry={geo.cyl} radius={()=>.25} color="#4f5a64"/>
   <SolidKit ctx={room} url={BARREL} parts={[[-6.3,0,-4.3,.3,.32,.3]]} radius={p=>.9*Math.min(p[3],p[5])}/><Instances parts={rolledMaps} geometry={geo.cyl} color="#d4c49a" shadow={false}/>
   <SolidKit ctx={room} url={BOX} parts={campBoxes} radius={p=>.75*Math.min(p[3],p[5])}/>
   <Solid ctx={room} parts={campArches} radius={()=>.6} geometry={ARCH} color="#54402d"/><WallRoots drops={campDrops}/>
  </group>
  <Set3D.Halo at={[DESK[0]-.554,1.049,DESK[2]-.16]} size={1.432} color="#ffc679"/>
  <Light position={[DESK[0]-.17,1.789,DESK[2]+.65]} color="#ffc777" intensity={7.75} distance={10}/><Light position={[4,2.5,-5.4]} color="#b9c9b0" intensity={4} distance={7}/>
 </>;
}

// ── roots-5 The Sap Reservoir: the fourth tuning stone in a tank of amber, three valves from smallest to largest ──
const TANK:Vec3=[0,0,-8];
const tankHoops:Part[]=[.9,2.5,4.1].map(y=>[TANK[0],y,TANK[2],1.95,1.95,1.95,0,Math.PI/2]);
const valveWheels:Part[]=[[2.5,1.15,-6.42,.22,.22,.22],[3.9,1.15,-6.42,.34,.34,.34],[5.5,1.15,-6.42,.5,.5,.5]];
const valveBodies:Part[]=valveWheels.flatMap(([x,,,s])=>[[x,1.15,-6.6,s*.5,.34,s*.5,0,Math.PI/2],[x,.55,-6.75,s*.55,1.1,s*.55]] as Part[]);
const valveSpokes:Part[]=valveWheels.flatMap(([x,y,z,s])=>[[x,y,z+.02,s*1.9,.04,.04],[x,y,z+.02,.04,s*1.9,.04]] as Part[]);
const sapPipes:Part[]=[[4.1,1.15,-6.75,.14,4.4,.14,0,0,Math.PI/2],[-4.1,1.15,-6.75,.14,4.4,.14,0,0,Math.PI/2],[-6.2,2.4,-6.75,.14,2.6,.14]];
const sapChannels:Part[]=[[0,.007,-4.6,.5,.01,2.4],[0,.007,-1.6,.42,.01,3.8,.12],[-1.5,.007,1.2,.32,.01,3.4,.7],[1.6,.007,1.4,.32,.01,3.2,-.65],[0,.007,4.2,.3,.01,3.2]];
const sapPools:Part[]=[[-2.7,.009,2.6,.7,1,.45,.4],[2.8,.009,2.8,.6,1,.4,1],[.2,.009,5.8,.8,1,.5,.2],[-4.6,.009,-2.6,.5,1,.35,2]];
const reservoirDrops:Part[]=[[-.9,1.3,-7.7,1.3,1,1.3,0],[.8,1.4,-8.3,1.2,1,1.2,2],[0,1.6,-8.2,1.4,1,1.4,4]];
const reservoirArches:Part[]=[[-3.4,0,-6.7,1,1,1,.3],[3.2,0,-6.7,.9,1,.9,-.3],[-7.3,0,-3.2,1,1,1,Math.PI/2],[-7.3,0,2.4,1,1,1,Math.PI/2]];
const reservoirMoss=[...moss(-9,-6.6,-2.2,-6.6,4,18,44,1.3),...moss(2.2,-6.6,9,-6.6,4,18,70,1.3),...moss(-7.2,-6,-7.2,5,4,16,240,1.1)];
function SapReservoir({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Bedrock/><Floor tile={tiles([11])} dirt={earth([11])}/>
  <group>
   <Instances parts={sapChannels} color="#d48a22" material={decal('#c98120',.55)} shadow={false}/>
   <Instances parts={sapPools.map(p=>[p[0],p[1],p[2],p[3],.003,p[5],p[6]] as Part)} geometry={geo.rock} color="#d48a22" material={decal('#c98120',.6)} shadow={false}/>
   <Instances parts={reservoirMoss} geometry={geo.cone} color="#566e3a" jitter={.3} shadow={false}/>
   <Instances parts={valveSpokes} color="#5a5048" roughness={.5} metalness={.6} shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL} parts={[...wallRow(-7.2,[-8,-4,4,8]),...wallColumn(-7.8,SIDE_Z)]}/><WallRoots backRoot={false} west drops={[[-6.9,-4.6,.5],[-6.9,1.6,.55]]}/>
   <SolidKit ctx={room} url={TALL_B} parts={wallColumn(7.6,[-5,-2,1,4]).map((p,i)=>[p[0],0,p[2],2,1+rand(i+3)*.5,2,i] as Part)} material={rockTint} radius={p=>.5*Math.min(p[3],p[5])}/>
   {/* The reservoir: a stone plinth, a translucent amber tank bound in iron, the tuning stone suspended at its heart. */}
   <mesh position={[TANK[0],.3,TANK[2]]} material={mat('#5b5a52')} castShadow receiveShadow><cylinderGeometry args={[2.2,2.4,.6,16]}/></mesh>
   <mesh position={[TANK[0],2.6,TANK[2]]} material={amber}><cylinderGeometry args={[1.8,1.8,4,24]}/></mesh>
   <mesh position={[TANK[0],4.85,TANK[2]]} material={mat('#4a4640',.6,.5)} castShadow><coneGeometry args={[2,.9,16]}/></mesh>
   <Instances parts={tankHoops} geometry={crawlTorus} color="#3e3a35" roughness={.5} metalness={.6} shadow={false}/>
   {!(room.save&&roomState(room.save).settled)&&<mesh position={[TANK[0],2.6,TANK[2]]} rotation={[.4,.6,0]} material={tuningStone}><octahedronGeometry args={[.5]}/></mesh>}
   <Solid ctx={room} parts={sapPipes} geometry={geo.cyl} radius={()=>.15} color="#4e4740" roughness={.5} metalness={.5}/>
   <Instances parts={valveWheels} geometry={valveTorus} color="#8d6d3e" roughness={.4} metalness={.7}/><Solid ctx={room} parts={valveBodies} geometry={geo.cyl} radius={()=>.3} color="#4e4740" roughness={.5} metalness={.5}/>
   <Instances parts={reservoirDrops} geometry={DROP} color="#5c4631"/><Solid ctx={room} parts={reservoirArches} radius={()=>.6} geometry={ARCH} color="#54402d"/>
   <SolidKit ctx={room} url={LILY} parts={[[-5.9,0,-5.9,2,2,2],[5.9,0,5.9,2,2,2,1]]} material={fernTint} shadow={false} radius={p=>.16*Math.min(p[3],p[5])}/>
   <KitInstances url={TORCH} parts={[[-7.28,1.8,-1.6,.8,.8,.8,Math.PI/2]]} shadow={false}/>
  </group>
  <Flame position={[-6.95,2.42,-1.6]} size={.4} reduced={reduced}/>
  <Light position={[0,2.4,-5.4]} color="#ffad48" intensity={16} distance={11}/><Light position={[0,2.6,-8]} color="#6ae6cf" intensity={5} distance={4}/><Light position={[-6,2.8,-1.6]} color="#ffb46b" intensity={6} distance={7}/>
 </>;
}

// ── roots-6 The Warden's Table: a feast laid before a root throne, a guest book, a hearth that makes the cell feel like a home ──
const TABLE_Z=-6.35,places=[-4.4,-3.3,-2.2,-1.1,1.1,2.2,3.3,4.4];
const feastTable:Part[]=[[0,.78,TABLE_Z,10.6,.1,1.15],...[-5,-1.7,1.7,5].map(x=>[x,.38,TABLE_Z,.16,.76,.9] as Part)];
const feastPlates:Part[]=places.map(x=>[x,.84,TABLE_Z+.28,.17,.015,.17]),feastCups:Part[]=places.map(x=>[x+.28,.9,TABLE_Z+.15,.045,.13,.045]);
const feastDishes:Part[]=[[-3.8,.9,TABLE_Z-.15,.22,.14,.18,.3],[-1.6,.9,TABLE_Z-.2,.18,.12,.2,1],[0,.94,TABLE_Z-.1,.32,.2,.26,0],[1.7,.9,TABLE_Z-.2,.2,.13,.18,2],[3.9,.9,TABLE_Z-.15,.22,.12,.2,.8],...places.map((x,i)=>[x,.88,TABLE_Z+.28,.08,.05,.08,i] as Part)];
const feastBowls:Part[]=[[-3.8,.85,TABLE_Z-.15,.3,.04,.3],[-1.6,.85,TABLE_Z-.2,.28,.04,.28],[0,.85,TABLE_Z-.1,.42,.04,.42],[1.7,.85,TABLE_Z-.2,.28,.04,.28],[3.9,.85,TABLE_Z-.15,.3,.04,.3]];
const feastChairs:Part[]=places.flatMap(x=>[[x,.45,TABLE_Z-.85,.5,.08,.45],[x,1,TABLE_Z-1.05,.5,1.2,.08]] as Part[]);
const throne:Part[]=[[0,.35,-8.2,1.6,.7,1.2],[0,1.6,-8.75,1.7,2.6,.3],[-.85,.75,-8.2,.25,.8,1.1],[.85,.75,-8.2,.25,.8,1.1]];
const throneRoots:Part[]=[[-1.1,0,-9.3,1.05,1.05,1.05,.25],[1.1,0,-9.3,1.05,1.05,1.05,-.25]];
const lectern:Part[]=[[-6.5,.55,-2.4,.4,1.1,.4],[-6.4,1.12,-2.4,.6,.06,.7,0,0,.35]],guestBook:Part[]=[[-6.37,1.19,-2.55,.42,.04,.3,0,0,.35],[-6.37,1.19,-2.25,.42,.04,.3,0,0,.35]];
const hearth:Part[]=[[-7.05,.6,2,.6,1.2,2.2],[-6.75,1.3,2,.8,.2,2.4],[-6.8,.55,.95,.5,1.1,.25],[-6.8,.55,3.05,.5,1.1,.25]];
const rug:Part[]=[[0,.005,-1.2,6.4,.01,7.6]],rugBorder:Part[]=[[0,.006,-1.2,5.8,.01,7]];
const wardenCrawl:Part[]=[[-3.2,-.05,-4.9,1,.45,1,.5],[3.4,-.05,-5,1,.45,1,-.6],[-.4,-.05,2.6,.9,.4,.9,2.8]];
const wardenMoss=[...moss(-9,-6.6,9,-6.6,4,22,55,.9),...moss(-7.2,-6,-7.2,5,4,10,260,.8)];
function WardensTable({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Bedrock/><Floor tile={tiles()} dirt={[]}/>
  <group>
   <Instances parts={rug} color="#5b2422" material={decal('#5b2523',.92)} shadow={false}/><Instances parts={rugBorder} color="#7a3a2c" material={decal('#7d3b2e',.9)} shadow={false}/>
   <mesh position={[0,.007,-1.2]} rotation={[-Math.PI/2,0,0]} material={decal('#c09a5a',.55)} raycast={noRaycast}><ringGeometry args={[1.5,1.62,6]}/></mesh>
   <Instances parts={wardenCrawl} geometry={CRAWL} color="#4f3c2a"/>
   <Instances parts={wardenMoss} geometry={geo.cone} color="#566e3a" jitter={.3} shadow={false}/>
   <Instances parts={feastPlates} geometry={geo.cyl} color="#d9d2c0" jitter={.05} shadow={false}/><Instances parts={feastBowls} geometry={geo.cyl} color="#9a8a6a" jitter={.1} shadow={false}/>
   <Instances parts={feastCups} geometry={geo.cyl} color="#a88a4c" roughness={.4} metalness={.6} shadow={false}/><Instances parts={feastDishes} geometry={geo.rock} color="#9b5a2e" jitter={.5} flat shadow={false}/>
   <Instances parts={guestBook} color="#e4dccb" shadow={false}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL} parts={[...wallRow(-7.2,[-8,-4,4,8]),...wallColumn(-7.8,SIDE_Z),...wallColumn(7.8,[-4.7,-.7,3.3],.3),[-2.4,0,-8.4,.6,1,.6,Math.PI/2],[2.4,0,-8.4,.6,1,.6,Math.PI/2]]} size={.6}/><Walls room={room} url={WALL_ARCHED} parts={wallRow(-9.6,[0])}/>
   <KitInstances url={BANNER} parts={[[-4,0,-7.2,1,1,1],[4,0,-7.2,1,1,1]]} shadow={false}/>
   <Solid ctx={room} parts={feastTable} color="#5a3d26" jitter={.05} radius={thin}/><Solid ctx={room} parts={feastChairs} color="#4a3220" jitter={.08} radius={thin}/>
   <Instances parts={[[0,.855,TABLE_Z,10.2,.012,.5]]} color="#7a2a24"  shadow={false}/>
   <KitInstances url={CANDLE} parts={[-5,-2.75,2.75,5].map(x=>[x,.83,TABLE_Z-.05,.45,.45,.45] as Part)} shadow={false}/>
   <Solid ctx={room} parts={throne} color="#5d5a52" radius={()=>.6}/><Instances parts={throneRoots} geometry={ARCH} color="#4b3826"/><WallRoots backRoot={false} west drops={[[-6.9,-5.4,.5],[-6.9,-.6,.42]]}/>
   <Solid ctx={room} parts={lectern} color="#4f3826" radius={()=>.3}/>
   <Solid ctx={room} parts={hearth} color="#5f5b52" radius={()=>.3}/>
  </group>
  {[-5,-2.75,2.75,5].map(x=><Flame key={x} position={[x,1.45,TABLE_Z-.05]} size={.22} reduced={reduced}/>)}
  <Flame position={[-6.95,.35,2]} size={1.1} reduced={reduced}/><Flame position={[-6.2,1.42,-2.2]} size={.18} reduced={reduced}/>
  <Light position={[0,2,-5.6]} color="#ffc88a" intensity={14} distance={10}/><Light position={[-6.2,1.2,2]} color="#ff9a4e" intensity={12} distance={8}/><Light position={[0,2.4,-8.4]} color="#9fc29a" intensity={4} distance={5}/>
 </>;
}

// ── roots-7 The Hanging Bridge: a plank deck over a chasm, the roots drawing back, a guard's gate shut at the far end ──
const planks:Part[]=Array.from({length:25},(_,i)=>{const z=8.4-i*.6,cut=rand(i+3)<.25;return [cut?0:(rand(i)-.5)*.2,-.08,z,cut?11.1:11.6+rand(i+1)*.3,.16,.54,(rand(i+2)-.5)*.02] as Part;});
const deckBeams:Part[]=[[-4.4,-.42,1.1,.35,.5,15],[0,-.42,1.1,.35,.5,15],[4.4,-.42,1.1,.35,.5,15]];
const railPosts:Part[]=[-1,1].flatMap(s=>[7.6,5.2,2.8,.4,-2,-4.4].map(z=>[s*6.05,.55,z,.09,1.4,.09] as Part));
const ropes:Part[]=[-1,1].flatMap(s=>[1.1,.6].map(y=>[s*6.05,y,1.6,.025,12.8,.025,0,Math.PI/2] as Part));
const gateLanding:Part[]=[[0,-.3,-7.55,13,.6,2.9]];
const cliffs:Part[]=[-1,1].flatMap(s=>Array.from({length:7},(_,i)=>[s*(13+rand(i+s*5)*2.5),-16,-12+i*4.4,6+rand(i)*3,14+rand(i+2)*6,5,rand(i+4)*6] as Part));
const chasmDrops:Part[]=[[-8.6,-2,-3,1.6,1,1.6,0],[-9.4,-3.5,2.4,1.8,1,1.8,2],[8.8,-2.4,-1,1.6,1,1.6,1],[9.6,-4,4.4,1.9,1,1.9,3],[-7.8,1,-7.6,1.1,1,1.1,4],[7.6,1.2,-7.8,1,1,1,5]];
const chasmArches:Part[]=[[-10.5,-3,-6,1.8,2.2,1.8,Math.PI/2],[10.5,-3.4,-7,1.8,2.2,1.8,-Math.PI/2],[-11.5,-5,1,1.6,2.4,1.6,Math.PI/2]];
const bridgeMoss=[...moss(-6.05,-4.4,-6.05,7.6,.95,18,300,.9),...moss(6.05,-4.4,6.05,7.6,.95,18,330,.9),...moss(-6,-8.4,6,-8.4,4,26,360,1.4)];
function HangingBridge({room,reduced}:{room:RoomCtx;reduced:boolean}){
 return <>
  {/* No bedrock: the chasm drops away beyond the deck. */}
  <mesh position={[0,-26,0]} rotation={[-Math.PI/2,0,0]} raycast={noRaycast}><planeGeometry args={[90,90]}/><meshBasicMaterial color="#050909"/></mesh>
  <group>
   <Instances parts={bridgeMoss} geometry={geo.cone} color="#566e3a" jitter={.3} shadow={false}/>
   <Instances parts={ropes} geometry={geo.cyl} color="#8a7650" shadow={false}/>
   <Instances parts={chasmDrops} geometry={DROP} color="#5c4631" shadow={false}/><Instances parts={chasmArches} geometry={ARCH} color="#54402d" shadow={false}/>
   <SolidKit ctx={room} url={TALL_A} parts={cliffs} material={caveTint} shadow={false} radius={p=>.5*Math.min(p[3],p[5])}/>
  </group>
  <group userData={{blocksLabels:true}}>
   <pointLight position={[1.3,2.92,-4.767]} color="#ffcf8f" intensity={10} distance={8}/>
   <Instances parts={planks} color="#7a5c3c" jitter={.22}/><Instances parts={deckBeams} color="#4a3826" shadow={false}/>
   <Solid ctx={room} parts={railPosts} geometry={geo.cyl} radius={()=>.12} color="#5a4430"/>
   <Solid ctx={room} parts={gateLanding} color="#5c5b53" radius={()=>1.2}/>
   <Walls room={room} url={WALL} parts={wallRow(-8.4,[-4.2,4.2])}/>{room.save&&roomState(room.save).settled?<Set3D.SetPieces layout={freeBridge}/>:<Walls room={room} url={WALL_GATED} parts={wallRow(-8.4,[0])}/>}
   <SolidKit ctx={room} url={PILLAR} parts={[[-2.2,0,-7.7,.5,1.1,.5],[2.2,0,-7.7,.5,1.1,.5]]} radius={p=>.75*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={STUMP} parts={[[-6.6,-.4,-6.4,4,4,4,.4],[6.7,-.4,-6.6,3.6,3.6,3.6,2.2]]} material={barkTint} radius={p=>.2*Math.min(p[3],p[5])}/>
  </group>
  {[-2.2,2.2].map(x=><Flame key={x} position={[x,4.75,-7.4]} size={.5} reduced={reduced}/>)}
  <Light position={[0,3.2,-6.6]} color="#ffbe78" intensity={12} distance={9}/><Light position={[0,-5,1]} color="#6f9fb8" intensity={14} distance={16}/>
  {/* Lanterns hung on the rail posts light the crossing. */}
  {([[-6.05,1.55,2.8],[6.05,1.55,-2]] as Vec3[]).map(p=><group key={p[2]}><mesh position={p} material={lampGlass}><boxGeometry args={[.16,.22,.16]}/></mesh><Flame position={[p[0],p[1]-.05,p[2]]} size={.22} reduced={reduced}/><Light position={[p[0]*.9,p[1]+.3,p[2]]} color="#ffc070" intensity={7} distance={8}/></group>)}
 </>;
}

// ── roots-8 A Place Without Locks: the rootlift under a shaft of light, cell doors hanging open, a choir below ──
const LIFT_Z=-8.1;
const liftPosts:Part[]=[-1,1].flatMap(s=>[-6.6,-9.6].map(z=>[s*1.9,3.4,z,.2,6.8,.2] as Part));
const liftBeams:Part[]=[[0,6.8,-6.6,4,.22,.22],[0,6.8,-9.6,4,.22,.22],[-1.9,6.8,LIFT_Z,.22,.22,3.2],[1.9,6.8,LIFT_Z,.22,.22,3.2],[0,.12,LIFT_Z,3.6,.24,3]];
const liftBars:Part[]=[...[-1,1].flatMap(s=>Array.from({length:9},(_,i)=>[s*1.88,1.1,-9.3+i*.32,.03,2.2,.03] as Part)),...Array.from({length:11},(_,i)=>[-1.6+i*.32,1.1,-9.55,.03,2.2,.03] as Part),[0,2.2,-9.55,3.6,.06,.06],...[-1,1].map(s=>[s*1.88,2.2,LIFT_Z,.06,.06,3] as Part)];
const liftRopes:Part[]=[[-.6,10.5,LIFT_Z,.05,7.4,.05],[.6,10.5,LIFT_Z,.05,7.4,.05]];
const bundles:Part[]=[[2.7,0,-6.4,.36,.32,.36,.4],[3.4,0,-6.6,.3,.28,.3,1.1],[-2.8,0,-6.3,.34,.3,.34,.7],[-3.3,.48,-6.4,.26,.24,.26,1.4]];
const cellWalls:Part[]=[-4.6,-1.6,1.4,4.4].map(z=>[-7.1,0,z,.5,.8,.5,0]);
const cellFront:Part[]=[-3.1,-.1,2.9].flatMap(c=>[-1.2,-.9,.9,1.2].map(o=>[-6.05,1.25,c+o,.04,2.5,.04] as Part)).concat([-3.1,-.1,2.9].map(c=>[-6.05,2.5,c,.06,.06,2.9] as Part));
/** Cell doors swing open on their hinges: each bar is rotated about the hinge rather than drawn in its own group. */
const openDoors:Part[]=[[-3.1,1.25],[-.1,1.6],[2.9,1.05]].flatMap(([c,a])=>{const hz=c-.75;return [...Array.from({length:5},(_,i)=>{const d=.1+i*.32;return [-6.05-Math.sin(a)*d,1.2,hz+Math.cos(a)*d,.04,2.3,.04] as Part;}),[-6.05-Math.sin(a)*.74,2.35,hz+Math.cos(a)*.74,.05,.05,1.45,-a],[-6.05-Math.sin(a)*.74,.15,hz+Math.cos(a)*.74,.05,.05,1.45,-a]];});
const emptyBedrolls:Part[]=[[-7,.12,-3.1,.2,1.2,.2,0,Math.PI/2,.2],[-7,.12,2.9,.2,1.2,.2,0,Math.PI/2,-.1]];
const limpRoots:Part[]=[[-3.6,-.04,-5.2,1,.4,1,.3],[2.4,-.04,-5.4,.9,.4,.9,-.4],[4.6,-.04,1.6,.8,.35,.8,-1.4],[-1.2,-.04,3.4,.8,.35,.8,2.6]];
const paleArches:Part[]=[[-4.6,0,-6.7,.9,.9,.9,.2],[6.4,0,-6.7,.8,.8,.8,-.3],[-3.2,0,-6.7,.7,.7,.7,-.4]];
const liftMoss=[...moss(-9,-6.6,-2.2,-6.6,4,16,410,1.2),...moss(2.2,-6.6,9,-6.6,4,16,440,1.2),...moss(-7.6,-6,-7.6,5,4,12,470,1)];
function PlaceWithoutLocks({room}:{room:RoomCtx;reduced:boolean}){
 return <>
  <Bedrock/><Floor tile={tiles([9,10])} dirt={earth([9,10])}/>
  <group>
   <Instances parts={limpRoots} geometry={CRAWL} color="#7d705e"/>
   <Instances parts={patches(21,6)} geometry={geo.rock} color="#2f4426" material={decal('#3a4a2e',.35)} shadow={false}/><Instances parts={puddles(21,3)} geometry={geo.rock} color="#4f6461" material={puddle} shadow={false}/>
   <Instances parts={liftMoss} geometry={geo.cone} color="#6a7748" jitter={.3} shadow={false}/>
   <Instances parts={liftRopes} geometry={geo.cyl} color="#8a7650" shadow={false}/>
   <mesh position={[0,7.6,LIFT_Z]} rotation={[Math.PI/2,0,0]} material={mat('#5d5146',.5,.5)} raycast={noRaycast}><torusGeometry args={[.9,.12,6,20]}/></mesh>
   {/* A shaft of daylight falls down the lift: the way up is open. */}
   <mesh position={[0,6,LIFT_Z+.4]} raycast={noRaycast}><coneGeometry args={[2.8,12,24,1,true]}/><meshBasicMaterial color="#fff1cf" transparent opacity={.07} depthWrite={false} side={THREE.DoubleSide}/></mesh>
   <mesh position={[4,1.6,-7.75]} raycast={noRaycast}><planeGeometry args={[2.6,3.2]}/><meshBasicMaterial color="#060a12"/></mesh>
  </group>
  <group userData={{blocksLabels:true}}>
   <Walls room={room} url={WALL} parts={[...wallRow(-7.2,[-8,-4,8]),...wallColumn(-8.6,SIDE_Z),[0,0,-10.4,1,1.8,1]]}/><Walls room={room} url={WALL_ARCHED} parts={wallRow(-7.2,[4])}/>
   <Walls room={room} url={WALL_BROKEN} parts={[...cellWalls,...wallColumn(7.8,[-4.7,-.7,3.3],.26)]}/>
   <Solid ctx={room} parts={liftPosts} radius={()=>.2} color="#4a3a2a"/><Solid ctx={room} parts={liftBeams} radius={()=>.2} color="#544232"/>
   <Instances parts={liftBars} geometry={geo.cyl} color="#5c6460" roughness={.5} metalness={.6}/>
   <Instances parts={cellFront} geometry={geo.cyl} color="#5c6460" roughness={.5} metalness={.6}/><Instances parts={openDoors} geometry={geo.cyl} color="#69736c" roughness={.5} metalness={.6}/>
   <Solid ctx={room} parts={emptyBedrolls} geometry={geo.cyl} radius={()=>.25} color="#5f5a4c"/>
   <SolidKit ctx={room} url={BOX} parts={bundles} radius={p=>.75*Math.min(p[3],p[5])}/><SolidKit ctx={room} url={LOG} parts={[[-6.6,0,5.6,2,2,2,.4],[6.6,0,-6,1.8,1.8,1.8,1.9]]} material={mat('#7d705e',1,0,true)} radius={p=>.3*Math.min(p[3],p[5])}/>
   <Solid ctx={room} parts={paleArches} radius={()=>.6} geometry={ARCH} color="#7d705e"/>
   <SolidKit ctx={room} url={FUNGUS_RED} parts={[[-6.4,0,-6.2,2.2,2.2,2.2],[6.2,0,4.4,2,2,2,1]]} material={mat('#7a4636',1,0,true)} shadow={false} radius={p=>.14*Math.min(p[3],p[5])}/>
   <SolidKit ctx={room} url={FERN} parts={[[6.4,0,-2.6,2.4,2.4,2.4],[6.6,0,1.2,2.2,2.2,2.2,1],[-6.4,0,4.6,2.6,2.6,2.6,2]]} material={fernTint} shadow={false} radius={p=>.14*Math.min(p[3],p[5])}/>
  </group>
  <Light position={[0,5.5,-7.4]} color="#ffeccc" intensity={18} distance={13}/><Light position={[4,1.4,-8.2]} color="#7f9fe0" intensity={8} distance={6}/><Light position={[-5.4,2.2,-.2]} color="#d8d0b0" intensity={5} distance={8}/>
 </>;
}


// In the nursery one copied voice still answers from the centre plinth.
const echoChild=Set3D.arrange(l=>{
 l.stem('#46352b',0,.18,0,.5,.36);l.stem('#a88053',0,.385,0,.482,.055);
 for(const side of [-1,1]){
  l.stem('#a56346',side*.094,.518,0,.085,.22);
  l.rod('#b97550',[side*.16,.868,.012],[side*.302,.754,.178],.078);
  l.rod('#cc8660',[side*.302,.754,.178],[side*.216,1.01,.268],.073);
 }
 l.stem('#a65840',0,.774,0,.189,.379);
 l.stem('#b47754',0,1.18,0,.292,.403);
 l.ring('#ba8157',0,1.367,0,.281,true);
 for(const s of [-1,1])l.stem('#59332a',s*.11,1.219,.262,.033,.061);
 l.ring('#65372a',0,1.085,.291,.049);
});
function PrisonCompany({save}:RoomProps){
 if(!save)return null;
 const {settled,won}=roomState(save);
 switch(save.scene.id){
  case 'roots-1':return settled?<><Player who="child" at={[-1.486,0,-4.005]} yaw={1.06}/><Player who="baker" at={[1.27,0,-3.861]} yaw={-.92} talk/></>:<>
   <Player who="elder" at={[1.194,0,-3.347]} yaw={-.623} talk/>
   <Player who="child" at={[1.9,1.56,-6.5]} yaw={-.057} size={.923}/>
   <Player who="apprentice" at={[-4.3,1.765,-6.6]} yaw={.42} size={.804}/>
   <Player who="baker" at={[-6.9,2.162,-2.6]} yaw={1.29} size={.796}/>
   <Set3D.Halo at={[1.9,2.45,-5.859]} color="#a9dfa4" size={1.145}/>
  </>;
  case 'roots-2':return <group position={[0,0,-5.99]}>
   <Set3D.SetPieces layout={echoChild}/>
   {!settled&&<><Set3D.Halo at={[0,1.084,.34]} color="#ffe1a4" size={.865}/><pointLight position={[0,1.89,.82]} color="#ffc17a" intensity={5.4} distance={4.9}/></>}
  </group>;
  case 'roots-3':return settled?null:<>
   <Player who="matron" at={[-2.443,0,-3.488]} yaw={-.883} talk/>
   <Player who="apprentice" at={[-4.249,0,-4.546]} yaw={1.064} pose="worried"/>
   <Player who="baker" at={[2.168,0,-4.627]} yaw={-.699}/>
  </>;
  case 'roots-4':return settled?null:<Player who="tavin" at={seat} yaw={.623} pose="seated"/>;
  case 'roots-5':return settled?null:<>
   <StudioProp slot="rootbound-valve-housing" position={[-3.8,0,-6.03]} height={1.812} rotation={-.94}/>
   <Player who="porter" at={[-2.299,0,-4.307]} yaw={2.01}/>
  </>;
  case 'roots-6':return <>
   {!won&&!settled&&<Player who="ys" at={[.47,0,-4.364]} yaw={-.21} talk/>}
   <Player who="apprentice" at={[-2.487,0,-4.56]} yaw={1.063}/>
   <Player who="baker" at={[3.283,0,-4.363]} yaw={-1.127}/>
  </>;
  case 'roots-7':return <>
   {!won&&!settled&&<Player who="sentinel" at={[-.266,0,-5.097]} yaw={.111} size={1.2}/>}
   <Player who="baker" at={[-2.484,0,-2.437]} yaw={2.649}/>
   <Player who="child" at={[-3.272,0,-3.371]} yaw={2.117}/>
   <Player who="apprentice" at={[3.212,0,-2.884]} yaw={-2.328}/>
  </>;
  case 'roots-8':return <>
   {!settled&&<>
    <Player who="tavin" at={[-.457,0,-2.764]} yaw={.462} talk/>
    <Player who="baker" at={[-2.745,0,-4.556]} yaw={1.188}/>
    <Player who="apprentice" at={[2.742,0,-4.374]} yaw={-.737}/>
    <Player who="child" at={[1.739,0,-5.295]} yaw={-.695}/>
   </>}
  </>;
  default:return null;
 }
}

export default function RootboundPrison({scene,save,reduced}:RoomProps){if(save?.journey&&save.journey.stage!=='road')return <PrisonCrossing journey={save.journey} reduced={reduced}/>;
 const room={save,scene},n=Number(scene.split('-')[1]);
 const chamber=n===1?<GardenOfLocks room={room} reduced={reduced}/>:n===2?<NurseryOfEchoes room={room} reduced={reduced}/>:n===3?<ThornInfirmary room={room} reduced={reduced}/>:n===4?<SurveyCamp room={room} reduced={reduced}/>:n===5?<SapReservoir room={room} reduced={reduced}/>:n===6?<WardensTable room={room} reduced={reduced}/>:n===7?<HangingBridge room={room} reduced={reduced}/>:<PlaceWithoutLocks room={room} reduced={reduced}/>;
 return <>{chamber}{save&&<Company key={'cast-'+scene} save={save} reduced={reduced}><PrisonCompany scene={scene} save={save} reduced={reduced}/></Company>}</>;
}

function jamb(l:Set3D.Layout,x:number,z:number){
 Set3D.archway(l,x,0,z,1.076,1.74,'#6a6855',.255);
 l.box(Set3D.timber,x,.051,z+.126,1.428,.102,.427);
}
function frontDoor(l:Set3D.Layout,x:number,z:number,tone:string){
 jamb(l,x,z);doorPanel(l,x,z,tone);
}
function doorPanel(l:Set3D.Layout,x:number,z:number,tone:string,sign?:'wing'|'hand'|'key'){
 const {brass}=Set3D;
 for(let i=-3;i<=3;i++){
  const h=1.19+Math.sqrt(1-(i/4)**2)*.51;
  l.box(tone,x+i*.154,h*.5,z,.15,h,.102);
 }
 for(const h of [.286,1.393])l.box('#39392f',x-.338,h,z+.073,.397,.065,.054);
 l.stem(brass,x+.314,.594,z+.106,.069,.123,Math.PI/2);
 if(!sign)return;
 l.stem('#293c39',x,1.044,z+.061,.341,.064,Math.PI/2);
 l.ring(brass,x,1.044,z+.102,.311);
 impression(l,sign,x,1.044,z+.14);
}
const branches=Set3D.arrange(l=>{
 const bark=['#523923','#78492d','#3e3423'];
 for(let i=0;i<17;i++){
  let p:Vec3=[i*.65-5.63,0,-4.99+rand(i)*.63];
  for(let k=0;k<13;k++){
   const n:Vec3=[p[0]+Math.sin(i*.49+k*.46)*.267,p[1]+.39,p[2]-.087+Math.cos(k*.69)*.23];
   l.rod(bark[i%3],p,n,.231-k*.0124);
   if(k%3===1)Set3D.flowers(l,...n,.36+rand(i*k)*.206);
   p=n;
  }
 }
 for(let j=0;j<2;j++)for(let i=0;i<9;i++){
  const x=(j?1:-1)*(2.881+rand(i*j)*.99),z=-3.87+i*.586;
  Set3D.flowers(l,x,-.041,z,.64);
  if(i%2===0)l.put('stone','#7a7756',[x,.031,z,.7,.46,.47,x]);
 }
});
const doorRow=Set3D.arrange(l=>{
 frontDoor(l,-.91,-2.721,'#245977');
 frontDoor(l,-2.54,-2.843,'#904835');
 frontDoor(l,.72,-2.885,'#967536');
 l.rod('#c6d2c2',[-.836,.139,-2.604],[-.77,.058,-2.097],.023);
 l.put('stone','#bfb9a2',[-.849,.137,-2.61,.074,.038,.101]);
});
const lockMarks=['wing','hand','key'] as const;
const lockPanels=lockMarks.map((sign,i)=>Set3D.arrange(l=>{
 doorPanel(l,.537,0,['#325f5c','#8b553e','#66587a'][i],sign);
}));
const threeLocks=Set3D.arrange(l=>{
 for(let i=0;i<3;i++){
  const x=-2.76+1.587*i;
  jamb(l,x,-2.64);
  for(let n=-3;n<=3;n++){
   const h=1.23+Math.sqrt(1-(n/4)**2)*.51;
   l.box('#241a27',x+n*.154,h*.5,-2.789,.16,h,.056);
  }
 }
});
const voters=Set3D.arrange(l=>{
 for(let i=0;i<12;i++){
  const row=Math.floor(i/3),x=(i%3-1)*.307+.058*Math.sin(7*i),y=.279+row*.327+.056*Math.cos(i*3);
  const z=.089+.055*(i%3)+.086*Math.cos(i),tone=['#feefd1','#ffd382','#edba75','#ffeba4'][i%4];
  l.rod('#b38a59',[x-.076,y-.176,-.09],[x,y,z],.053);
  l.box(tone,x,y,z,.179,.144,.022,0,0,.18*Math.sin(i));
  for(let k=0;k<4;k++)l.box(tone,x+(k-1.5)*.048,y+.106,z,.036,.121+.022*Math.sin(k+i),.022,0,0,-.072*(k-1.5));
  l.box(tone,x-.102,y+.024,z,.045,.126,.023,0,0,.58);
 }
});
const redirected=Set3D.arrange(l=>{
 for(let i=0;i<12;i++)l.box(i%2?'#f8e8c8':'#d9be85',.132*Math.sin(i),.148+i*.038,.247+.26*Math.cos(i),.53,.033,.33,i*.83);
 for(const d of [-1,1])l.box('#fff0cd',.17*d,.725,.28,.46,.029,.242,.24,0,d*.59);
 l.box('#d8b781',0,.651,.311,.066,.115,.36,0,.19);
});
const pair=Set3D.arrange(l=>{
 for(const i of [-1,1])l.box('#fff2cc',i*.26,.018,.67,.415,.03,.61,-.081*i);
});
function AnsweringDoor({delivery,stage,reduced}:{delivery:Journey['delivery'];stage:Journey['stage'];reduced:boolean}){
 const reply=delivery&&'mark' in delivery?delivery:undefined;
 const index=reply&&reply.reply!=='stranded'?lockMarks.indexOf(reply.mark):-1;
 const panel=useRef<THREE.Group>(null),contents=useRef<THREE.Group>(null),time=useRef(reply?2:0);
 useFrame((_,dt)=>{
  if(!reply){time.current=0;return;}
  const t=time.current=reduced?2:Math.min(2,time.current+Math.min(.07,dt));
  if(panel.current)panel.current.rotation.y=-1.728*THREE.MathUtils.smoothstep(t,0,.77);
  if(contents.current){
   const s=THREE.MathUtils.smoothstep(t,.29,1.04);
   contents.current.scale.setScalar(s);
   contents.current.rotation.z=reduced||reply.reply!=='found'?0:.061*Math.sin(8*t)*Math.sin(Math.PI*t*.5);
  }
 });
 return <>
  <Set3D.SetPieces layout={threeLocks}/>
  {lockPanels.map((layout,i)=><group key={i} position={[-3.297+i*1.587,0,-2.64]} ref={i===index?panel:undefined}><Set3D.SetPieces layout={layout}/></group>)}
  {stage!=='sent'&&<Set3D.PostBird reduced={reduced} at={stage==='mislaid'?[-.363,2.407,-2.058]:[-1.203,1.93,-2.517]}/>}
  {reply&&<group position={[-2.76+(index===-1?2:index)*1.587,0,-2.633]}>
   <group ref={contents}><Set3D.SetPieces layout={reply.reply==='found'?voters:reply.reply==='redirected'?redirected:pair}/></group>
   {index!==-1&&<Set3D.Halo at={[0,.867,.159]} size={1.92} color="#efac52"/>}
  </group>}
 </>;
}
const keyTree=Set3D.arrange(l=>{
 for(let i=0;i<12;i++){
  const a=i*.524,x=Math.cos(a),z=Math.sin(a);
  l.rod('#6a4022',[0,1,0],[x,.14,z],.176);
  l.rod('#442e21',[x*.84,.14,z*.84],[x*1.72,.043,z*1.72],.084);
  const tip:Vec3=[x*(1.804+rand(i)*.37),2.612+rand(i+1)*1.409,z*1.29];
  l.rod('#573822',[0,1.25,0],[x*.831,2.594,z*.702],.219);
  l.rod('#794328',[x*.812,2.572,z*.69],tip,.128);
  l.put('stone',i%3?'#577c36':'#395c2d',[...tip,.836,.696,.776,i]);
  for(let j=0;j<4;j++){
   const X=tip[0]+Math.sin(j+i*.4)*.728,Z=tip[2]+Math.cos(j+i*.4)*.716;
   l.put('stone',j%2?'#7c973f':'#506336',[X,tip[1]+.054,Z,.479,.539,.462,j]);
  }
 }
 l.stem('#54391e',0,1.211,0,.564,2.422);
});
const keys=Set3D.arrange(l=>{
 for(let j=0;j<6;j++){
  const X=-1.705+j*.663,Y=1.442+rand(j+11)*.655,Z=.58+rand(j)*.542;
  l.rod(Set3D.brass,[X,Y+.132,Z],[X,2.91,Z],.014);
  l.ring('#ffcb4a',X,Y,Z,.116);
  l.stem('#edac37',X,Y-.267,Z,.036,.33);
  for(let i=0;i<2;i++)l.box('#f2bb4d',X+.062,Y-.422+i*.068,Z,.163,.039,.058);
 }
});
const lift=Set3D.arrange(l=>{
 for(let j=0;j<11;j++){
  const a=j*2*Math.PI/11;
  l.stem(Set3D.iron,Math.sin(a)*1.09,1.023,Math.cos(a)*1.09,.042,1.987);
 }
 for(const h of [.062,2.05])l.stem(Set3D.iron,0,h,0,1.218,.156);
 for(const h of [.21,1.9])l.ring(Set3D.brass,0,h,0,1.125,true);
});
const pedestal=Set3D.arrange(l=>{
 l.stem('#56453b',0,.392,0,.564,.784);
 l.stem('#957048',0,.795,0,.64,.127);
 l.box(Set3D.iron,0,1.192,0,.342,.75,.24);
});
const tableThings=Set3D.arrange(l=>{
 for(const j of [-1,1]){
  l.rod('#d79b46',[j*.139,.843,-.23],[j*.516,.843,.135],.017);
  for(let i=1;i<18;i++)if(j===1)l.put('stone','#d09b52',[rand(i)*.32,.837,rand(i*51)*.2,.016,.013,.023]);
 }
});
const brake=Set3D.arrange(l=>{
 // The brake is fixed to the case and held by both hands.
 l.rod('#8c572f',[-.486,1.13,.41],[.355,1.13,.41],.044);
 l.rod('#705142',[-.49,1.13,.41],[-.96,.812,.211],.054);
 for(const s of [-1,1])l.stem(Set3D.brass,s*.349,1.13,.41,.064,.043,0,Math.PI/2);
});
// The rescue party can still find Jory. Five roots close over her, then
// the hero cuts her name into a scrap of wood and ties it to the knot.
const rescueMark=Set3D.arrange(l=>{
 for(let i=0;i<5;i++){
  const x=(i-2)*.236,middle=.419-Math.abs(x)*.491;
  const bark=i%2?'#734129':'#945333';
  const b:Vec3=[x,1.172,middle],end:Vec3=[x*.63+.068,1.664+rand(i+35)*.35,.078];
  l.rod(bark,[x*1.424,.032,.064],b,.173);
  l.rod(bark,b,end,.166);
  l.rod(bark,end,[-.924,1.51,-.169],.112);
  for(let j=0;j<5;j++)l.put('stone',j%2?'#507034':'#84a733',[x*.7+.074+j*.043,end[1]+.03+(j%2)*.055,end[2]-.032*j,.142,.074,.089,0,0,j*.49]);
 }
 const rim='#f1bd79',ink='#421f1a';
 for(const s of [-1,1]){
  l.rod('#be8849',[s*.428,1.063,.589],[s*.054,1.54,.331],.028);
  l.stem('#644029',s*.424,1.131,.668,.033,.028,Math.PI/2);
 }
 l.box('#64341b',0,1.031,.583,1.132,.426,.079);
 l.box(rim,0,1.033,.628,1.079,.377,.036);
 // Shallow lettering in the timber rather than a floating caption.
 const cut=(x:number,y:number,...next:number[])=>{
  for(let i=0;i<next.length;i+=2){
   const X=next[i],Y=next[i+1];
   l.rod(ink,[x,1.034+y,.652],[X,1.034+Y,.652],.023);x=X;y=Y;
  }
 };
 cut(-.428,.111,-.248,.111);cut(-.303,.11,-.303,-.082,-.341,-.119,-.409,-.119,-.443,-.067);
 cut(-.189,-.068,-.189,.067,-.15,.112,-.073,.112,-.033,.067,-.033,-.069,-.073,-.112,-.15,-.112,-.189,-.068);
 cut(.046,-.129,.046,.11,.172,.11,.209,.067,.209,.03,.174,-.006,.046,-.006);
 cut(.122,-.006,.216,-.125);
 cut(.266,.124,.354,.006,.443,.124);cut(.354,.006,.354,-.126);
});
const bonds=Set3D.arrange(l=>{
 for(const s of [-1,1]){
  const wood=s===1?'#815138':'#704232';
  l.rod(wood,[s*.567,.014,.41],[s*.388,.784,.34],.072);
  l.rod(wood,[s*.388,.784,.34],[s*.288,.871,.36],.063);
  l.rod(wood,[s*.288,.871,.36],[-s*.24,.69,.391],.043);
  l.rod(wood,[s*.393,.741,.361],[-1.2,.77+s*.07,-.021],.047);
  for(let i=0;i<6;i++)l.put('stone',i%2?'#68822d':'#8b9e41',[s*.493,.221+i*.092,.364+i*.018,.093,.051,.092,0,.58,.51]);
 }
});
function PrisonCrossing({journey:{location,stop,guest,stage,history,delivery},reduced}:{journey:Journey;reduced:boolean}){
 const leaf=location==='orchard',turned=stage==='result',outcome=history.at(-1)?.result;
 const down=turned&&(outcome==='people'||outcome==='both');
 return <>
  <CrossingFloor chapter={4}/><Arcade chapter={4} windows={false}/>
  <Set3D.SetPieces layout={branches}/><Balustrade/>
  {stop==='junction'?<AnsweringDoor delivery={delivery} stage={stage} reduced={reduced}/>:guest?<><group position={[-1.061,0,-2.115]} rotation-y={.17}>
   <WritingDesk at={[0,0,0]} mugs={guest.name==='Tavin'}/>
   <Set3D.SetPieces layout={tableThings}/>
   {guest.name!=='Tavin'&&<mesh position={[.28,.876,.114]} scale={[.66,.106,.44]} rotation-y={.36} material={mat('#a92620')} geometry={geo.box}/>}
   </group>
   <StudioProp slot="rootbound-living-lock" position={[-1.417,1.697,-3.62]} height={1.309} rotation={-1.29}/>
   <Candlelight at={[-2.641,0,-.649]} reduced={reduced}/>
  </>:location==='switch'?<>
   {!down&&<group position={[.073,0,-2.145]} rotation-y={-.36}><Set3D.SetPieces layout={brake}/></group>}
   <group position={[-2.223,down?0:.69,-3.25]} rotation-y={.392}>
    <StudioProp slot="rootbound-cell-shell" position={[0,0,0]} height={2.29} rotation={-.29}><Set3D.SetPieces layout={lift}/></StudioProp>
    <Instances geometry={geo.link} parts={chain(0,0,2.18,5.56)} color="#665840"/>
    <Set3D.Halo at={[0,1.38,.37]} size={1.776} color="#f7c478"/>
    <pointLight color="#fcca73" position={[0,1.394,.32]} intensity={4.851} distance={4.125}/>
   </group>
   <group position={[-.903,0,-1.6]} rotation-y={.359}>
    <StudioProp slot="rootbound-valve-housing" position={[0,0,0]} height={1.262} rotation={-1.57}><Set3D.SetPieces layout={pedestal}/></StudioProp>
    <StudioProp slot="rootbound-valve-wheel" position={[0,.353,.537]} height={1.04} rotation={-1.57}><Set3D.Flywheel radius={.465} position={[0,.89,.47]} reduced={turned||reduced} color="#a94d2b"/></StudioProp>
   </group>
  </>:leaf?<>{!down&&<group position={[.008,0,-2.56]} rotation-y={.06} scale={.901}><Set3D.SetPieces layout={turned&&outcome==='lost'?rescueMark:bonds}/></group>}
   <group position={[-1.34,0,-2.87]} rotation-y={.16}>
   <StudioProp slot="rootbound-key-tree" position={[0,0,0]} height={4.063} rotation={.217}><Set3D.SetPieces layout={keyTree}/></StudioProp>
   <Set3D.SetPieces layout={keys}/>
   {!down&&<StudioProp slot="rootbound-living-lock" position={[0,1.37,.61]} height={.791} rotation={-1.526}><mesh position={[0,1.79,.52]}><torusGeometry args={[.38,.059,6,24]}/><meshStandardMaterial color="#ffe580"/></mesh></StudioProp>}
   {[-1.24,.049,1.287].map(x=><Set3D.Halo key={x} at={[x,1.722,.933]} size={1.432} color="#ffda4c"/>)}
   <Light position={[0,1.716,1.25]} color="#ffdc4a" intensity={4.7}/>
  </group></>:<>
   <Set3D.SetPieces layout={doorRow}/>
   <StudioProp slot="prison-gate-surround" height={4.53} position={[-.873,0,-4.27]} rotation={-Math.PI/2}/>
   <StudioProp slot="prison-gate-leaf" height={3.31} position={[-.873,.147,-4.008]} rotation={-Math.PI/2}/>
   <Set3D.Halo at={[-.834,.41,-2.51]} color="#ffca6c" size={1.61}/>
  </>}
  <Light position={[1.114,1.35,-2.189]} color="#9bea72" intensity={5.116}/>
  <Light position={[-2.878,2.91,-1.185]} color="#7cdcca" intensity={5.853}/>
 </>;
}
