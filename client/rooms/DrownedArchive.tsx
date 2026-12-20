import {impression} from './postmark';
import {Sparkles} from '@react-three/drei';
import StudioProp from '../StudioProp';
import {channel,landing,shoal} from '../crossing-memories';
import Passengers,{Stranded} from './drowned-archive/Passengers';
import {CrossingFloor,Candlelight,WritingDesk,Arcade} from './CrossingFloor';
import * as Set3D from './SetPieces';
import {StoneSlabs} from './StoneSurface';
import type {Journey} from '../../shared/journey';
import {fixed} from './parts';
import {useEffect,useMemo,useRef,type ReactElement,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {Solid,SolidKit,type RoomCtx,Instances,KitInstances,Flame,chain,mat,decal,geo,noRaycast,rand,type Part,type RoomProps} from './kit';

// Drowned Archive rooms (archive-1 … archive-8), #47: a flooded library. Each room is an island of floor in black water.
// The play footprint (±5.4 m) carries only floors and decals; every solid piece stands outside it, tall pieces at −x/−z, and the
// camera side (+x/+z) stays low. Contract, helpers and budget: ./README.md. Kit files: kaykit-dungeon (starter) and kaykit-archive.
// Local helpers (not in kit.tsx): Tint (instanced pieces from a colour palette), Water (the dark water surface, #82), Lamps (lanterns over the water) and Boat.
const PI=Math.PI,WATER=-.45;
const plane=new THREE.PlaneGeometry(1,1).rotateX(-PI/2),ball=new THREE.SphereGeometry(1,10,7),arc=new THREE.TorusGeometry(1,.05,5,20,PI),gem=new THREE.OctahedronGeometry(1);
const extra=new Map<string,THREE.Material>();
/** Unlit glow (lantern panes, the tuning stone, painted stars). Shared by key like kit.mat. */
function glow(color:string,opacity=1){const key='glow'+color+opacity;let m=extra.get(key);if(!m){m=new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1,side:THREE.DoubleSide});extra.set(key,m);}return m;}
/** Glossy wet film over a floor: the sluice current, puddles and spilled ink. */
function sheen(color:string,opacity=.85){const key='sheen'+color+opacity;let m=extra.get(key);if(!m){m=new THREE.MeshStandardMaterial({color,roughness:.06,metalness:.55,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});extra.set(key,m);}return m;}
const span=(from:number,to:number,step:number)=>Array.from({length:Math.round((to-from)/step)+1},(_,i)=>+(from+i*step).toFixed(3));
/** Floor tiles on the cell grid. Kit floors top out at +0.05 m, so they sit at y −0.06 to stay under actor and marker rings. */
const tiles=(xs:number[],zs:number[],s:number,y=-.06,sy=1):Part[]=>xs.flatMap(x=>zs.map(z=>[x,y,z,s,sy,s] as Part));
const row=(xs:number[],z:number,y=0,s=1,ry=0):Part[]=>xs.map(x=>[x,y,z,s,s,s,ry]);
const col=(zs:number[],x:number,y=0,s=1,ry=PI/2):Part[]=>zs.map(z=>[x,y,z,s,s,s,ry]);
/** Book spines from a to b along a shelf board at height y. */
function books(ax:number,az:number,bx:number,bz:number,y:number,seed:number):Part[]{const len=Math.hypot(bx-ax,bz-az),ry=-Math.atan2(bz-az,bx-ax),out:Part[]=[];let t=.05,i=0;while(t<len-.08){const r=rand(seed+i*1.7),w=.05+r*.06,h=.2+rand(seed+i*2.3)*.15,u=(t+w/2)/len;if(rand(seed+i*4.1)>.07)out.push([ax+(bx-ax)*u,y+h/2,az+(bz-az)*u,w,h,.17,ry,0,rand(seed+i*5.3)>.88?.18:0]);t+=w+.012;i++;}return out;}
/** Shelf boards plus books along a wall, facing the room (n = unit normal toward the room). */
function shelving(ax:number,az:number,bx:number,bz:number,n:[number,number],levels:number[],seed:number){const ry=-Math.atan2(bz-az,bx-ax),len=Math.hypot(bx-ax,bz-az),[nx,nz]=n,o=.22;
 return {boards:levels.map(y=>[(ax+bx)/2+nx*o,y,(az+bz)/2+nz*o,len,.05,.42,ry] as Part),books:levels.flatMap((y,k)=>books(ax+nx*o,az+nz*o,bx+nx*o,bz+nz*o,y+.025,seed+k*37))};}

/** Instanced pieces coloured from a palette: books, masks, drawers. One draw call, no shadow, not raycast. */
function Tint({parts,colors,geometry=geo.box,roughness=.9,metalness=0}:{parts:Part[];colors:string[];geometry?:THREE.BufferGeometry;roughness?:number;metalness?:number}){
 const mesh=useMemo(()=>{const m=new THREE.InstancedMesh(geometry,mat('#ffffff',roughness,metalness),parts.length),o=new THREE.Object3D(),c=new THREE.Color();
  parts.forEach(([x,y,z,sx,sy,sz,ry=0,rx=0,rz=0],i)=>{o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.set(colors[Math.floor(rand(i*7.3+x+z)*colors.length)]));});
  m.receiveShadow=true;m.raycast=noRaycast;m.computeBoundingSphere();return m;},[parts,colors,geometry,roughness,metalness]);
 useEffect(()=>()=>{mesh.dispose();},[mesh]);return parts.length?<primitive object={mesh}/>:null;
}
type P=RoomProps;
/** Thin floor marks (no shadow, not raycast). Opaque marks use a depth-writing unlit material: an opaque kit decal (depthWrite off) can be painted over by whichever mesh three.js sorts after it. */
function Marks({parts,color,opacity=1,material,geometry=plane}:{parts:Part[];color:string;opacity?:number;material?:THREE.Material;geometry?:THREE.BufferGeometry}){return <Instances parts={parts} geometry={geometry} color={color} jitter={0} shadow={false} material={material??(opacity<1?decal(color,opacity):glow(color))}/>;}

// ── Water (#82): one opaque plane per room. Tiling ripple normals, generated in code, break the lamps into glints; they drift unless reduced. ──
let ripples:THREE.DataTexture|undefined;
/** Ripple normals: a sum of waves with whole-number frequencies, so the 128 px tile wraps without a seam. Built once. */
function rippleMap(){
 if(ripples)return ripples;const N=128,data=new Uint8Array(N*N*4),waves=[[3,1,1,.3],[-2,4,.8,1.1],[5,-3,.5,2],[1,6,.45,.7],[7,2,.3,4],[-6,5,.25,3],[9,-7,.15,5.2]];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let dx=0,dy=0;for(const [kx,ky,a,f] of waves){const c=a*2*PI*Math.cos(2*PI*(kx*x+ky*y)/N+f);dx+=c*kx;dy+=c*ky;}const n=new THREE.Vector3(-dx*.02,-dy*.02,1).normalize(),i=(y*N+x)*4;data[i]=(n.x*.5+.5)*255;data[i+1]=(n.y*.5+.5)*255;data[i+2]=(n.z*.5+.5)*255;data[i+3]=255;}
 ripples=new THREE.DataTexture(data,N,N);ripples.wrapS=ripples.wrapT=THREE.RepeatWrapping;ripples.repeat.set(12,12);ripples.magFilter=THREE.LinearFilter;ripples.minFilter=THREE.LinearMipmapLinearFilter;ripples.generateMipmaps=true;ripples.needsUpdate=true;return ripples;
}
/** Water: low metalness (with no environment map, metal reads black) and a soft roughness so each lamp spreads into a sheen. Shared per colour. */
function waterMat(color:string){const key='water'+color;let m=extra.get(key);if(!m){m=new THREE.MeshStandardMaterial({color,roughness:.512,metalness:.12,normalMap:rippleMap(),normalScale:new THREE.Vector2(.158,.158)});extra.set(key,m);}return m;}
function Water({level=WATER,color='#0b171c',reduced}:{level?:number;color?:string;reduced:boolean}){
 useFrame((_,dt)=>{if(reduced)return;const t=rippleMap().offset;t.set((t.x+dt*.012)%1,(t.y+dt*.007)%1);});
 return <mesh position={[0,level,0]} scale={[90,1,90]} geometry={plane} material={waterMat(color)} receiveShadow raycast={noRaycast}/>;
}
/** Where water meets stone: flat strips of width w hugging each face of the plinth blocks, just above the surface. */
const lap=(blocks:Part[],w:number,level=WATER+.004):Part[]=>blocks.flatMap(([x,,z,sx,,sz])=>[[x,level,z-sz/2-w/2,sx+w*2,1,w],[x,level,z+sz/2+w/2,sx+w*2,1,w],[x-sx/2-w/2,level,z,w,1,sz],[x+sx/2+w/2,level,z,w,1,sz]] as Part[]);
/** Dark water around the island and the plinth the floor sits on, with a pale wet line and a lighter band (three stacked strips) at the stone. */
function Basin({plinth,color='#3a4140',water,edge='#8fb1ae',reduced}:{plinth:Part[];color?:string;water?:string;edge?:string;reduced:boolean}){
 const {line,band}=useMemo(()=>({line:lap(plinth,.09),band:[.35,.9,1.8].flatMap(w=>lap(plinth,w))}),[plinth]);
 return <><Water color={water} reduced={reduced}/><Instances parts={plinth} color={color} jitter={.06} shadow={false}/>
  <Marks parts={band} color={edge} material={decal(edge,.035)}/><Marks parts={line} color={edge} material={decal(edge,.38)}/></>;
}
// Lanterns over the water: [x, lantern y, z, hanging?]. Posts rise from the water; hanging lanterns ride a chain up into the dark.
type Lamp=[number,number,number,boolean?];
function Lamps({at,lit=2,color='#ffc477'}:{at:Lamp[];lit?:number;color?:string}){
 const {posts,metal,panes,links}=useMemo(()=>{const posts:Part[]=[],metal:Part[]=[],panes:Part[]=[],links:Part[]=[];
  at.forEach(([x,y,z,hang])=>{if(hang)links.push(...chain(x,z,y+.3,y+7));else posts.push([x,(y-.2+WATER-.3)/2,z,.07,y-.2-WATER+.3,.07]);metal.push([x,y-.19,z,.26,.06,.26],[x,y+.2,z,.3,.07,.3],[x,y+.29,z,.12,.1,.12]);panes.push([x,y,z,.19,.32,.19]);});
  return {posts,metal,panes,links};},[at]);
 return <group>
  {posts.length>0&&<Instances parts={posts} geometry={geo.cyl} color="#2f2a24" shadow={false}/>}
  {links.length>0&&<Instances parts={links} geometry={geo.link} color="#3e4446" roughness={.5} metalness={.7} shadow={false}/>}
  <Instances parts={metal} color="#2b2722" roughness={.6} metalness={.5} shadow={false}/><Instances parts={panes} color={color} material={glow(color)} shadow={false}/>
  {at.slice(0,lit).map(([x,y,z])=><pointLight key={x+':'+z} position={[x,y,z]} color={color} intensity={6} distance={7} decay={2}/>)}
 </group>;
}
// A flat-bottomed ferry boat, in its own local space (long axis z).
const boatParts:Part[]=[[0,.08,0,.95,.16,3],[-.5,.3,0,.1,.42,3,0,0,.22],[.5,.3,0,.1,.42,3,0,0,-.22],[0,.3,1.52,.95,.42,.1],[0,.3,-1.52,.95,.42,.1],[0,.36,.7,1,.06,.32],[0,.36,-.8,1,.06,.32]];
function Boat({position,ry=0,list=.08,children}:{position:[number,number,number];ry?:number;list?:number;children?:ReactNode}){return <group position={position} rotation={[0,ry,list]} userData={{blocksLabels:true}}><Instances parts={boatParts} color="#4b3826"/>{children}</group>;}

const K={
 wall:'/assets/env/kaykit-dungeon/wall.glb',arched:'/assets/env/kaykit-dungeon/wall_arched.glb',broken:'/assets/env/kaykit-dungeon/wall_broken.glb',gated:'/assets/env/kaykit-dungeon/wall_gated.glb',
 tile:'/assets/env/kaykit-dungeon/floor_tile_small.glb',tileBroken:'/assets/env/kaykit-dungeon/floor_tile_small_broken_A.glb',tileLarge:'/assets/env/kaykit-dungeon/floor_tile_large.glb',
 stairs:'/assets/env/kaykit-dungeon/stairs.glb',pillar:'/assets/env/kaykit-dungeon/pillar.glb',barrel:'/assets/env/kaykit-dungeon/barrel_large.glb',box:'/assets/env/kaykit-dungeon/box_large.glb',crates:'/assets/env/kaykit-dungeon/crates_stacked.glb',torch:'/assets/env/kaykit-dungeon/torch_mounted.glb',banner:'/assets/env/kaykit-dungeon/banner_thin_brown.glb',
 pillarDeco:'/assets/env/kaykit-archive/pillar_decorated.glb',wallPillar:'/assets/env/kaykit-archive/wall_pillar.glb',window:'/assets/env/kaykit-archive/wall_window_closed.glb',
 bed:'/assets/env/kaykit-archive/bed_frame.glb',grate:'/assets/env/kaykit-archive/floor_tile_big_grate.glb',woodDark:'/assets/env/kaykit-archive/floor_wood_large_dark.glb',
 table:'/assets/env/kaykit-archive/table_long.glb',chair:'/assets/env/kaykit-archive/chair.glb',candles:'/assets/env/kaykit-archive/candle_triple.glb',coins:'/assets/env/kaykit-archive/coin_stack_medium.glb',barrier:'/assets/env/kaykit-archive/barrier_column.glb',
};
// The difficult row (cells [1..7,4], world z = 0) is the archive's current in every room; each room dresses it differently.
const current=(w=1.05,y=.004):Part[]=>[[-2.4,y,0,3.6,1,w],[2.4,y,0,3.6,1,w]];
const cellLines=(c:number[]):Part[]=>[...c.map(x=>[x,.003,0,.04,1,10.8] as Part),...c.map(z=>[0,.003,z,10.8,1,.04] as Part)];

// ── 1 · The Sluice Stair: Briarwatch's stair comes down to a wet landing; the sluice opens in the west wall and its current runs across the room into open water ──
const walkstone=tiles(span(-4.8,4.8,1.2),span(-4.8,4.8,1.2),1.186,-.117,.226);
const wharf:Part[]=[[0,-.379,0,10.815,.63,10.815]];
const mooring=Set3D.arrange(l=>{
 for(let i=0;i<22;i++){
  const x=-5.137+i*.486;
  l.box(i%3?'#755039':'#633e32',x,-.128,-5.701,.473,.237,.64);
  l.box(Set3D.brass,x,.002,-5.853,.083,.01,.083,.15);
 }
 for(const x of [-5.165,-.481,2.622,5.167]){
  l.stem(Set3D.timber,x,-.207,-5.793,.169,2.137);
  for(let j=0;j<5;j++)l.stem('#baa27a',x,.409+j*.047,-5.793,.19,.043);
  l.stem('#96653e',x,.852,-5.793,.206,.078);
  Set3D.lamp(l,x,.893,-5.793,1.333);
 }
 for(let j=0;j<14;j++){
  const i=-1.955-j*.173;
  Set3D.letter(l,i,.024,-5.755,rand(i)*.651,.34);
 }
});
const sluice=Set3D.arrange(l=>{
 // A rain stair on one bank and a pair of working spillways on the other.
 for(let i=0;i<20;i++){
  const y=.114+i*.263,z=-6.166-i*.386;
  l.box(i%2?'#5e6e76':'#667b7f',2.645,y-.126,z,3.061,.228,.376);
  for(const sign of [-1,1]){
   const x=2.645+sign*1.784;
   l.box('#35485a',x,y*.5-.389,z,.562,y+1.402,.379);
   l.box('#ad915d',x,y+.32,z,.621,.122,.423);
   if(i%4===0)Set3D.lamp(l,x,y+.444,z,1.2,'#ffc163',.731);
  }
 }
 for(const x of [-9.51,-5.573,-1.637]){
  Set3D.archway(l,x,-.849,-10.758,3.072,5.029,'#465467',1.007);
  for(let j=-4;j<=4;j++)l.box('#132632',x+j*.311,1.463,-11.352,.122,4.141,.201);
  l.box('#213f47',x,3.528,-12.461,4.187,7.616,.523);
  for(const h of [4.699,5.26])l.box('#827561',x,h,-10.801,3.897,.436,.946);
  l.stem('#59646b',x-1.996,1.138,-10.267,.397,4.728);
  Set3D.lamp(l,x-1.996,2.983,-9.831,1.681,'#68e3f8');
 }
 for(let j=0;j<9;j++){
  const z=-7.44+j*1.768;
  l.box('#293c4a',-7.859,1.909,z,.847,5.492,1.74);
  l.box('#667380',-7.46,4.456,z,.857,.403,1.737);
  l.stem('#53666b',-7.203,1.402,z,.387,4.111);
  l.stem('#a28146',-7.203,3.476,z,.469,.22);
  if(j%3===1)Set3D.lamp(l,-7.203,3.663,z,1.374);
 }
});
const s1Steps:Part[]=[[0,-.17,5.75,11,.2,.7],[.4,-.3,6.4,10,.2,.6],[5.75,-.17,-.6,.7,.2,10.274],[6.4,-.3,-.2,.6,.2,10.546]];
const s1Current=current(),s1Bridge:Part[]=[[0,.006,0,1.3,1,1.25]],s1Spill:Part[]=[[5.925,WATER+.005,0,1.14,1,1.1],[-5.859,.004,0,1,1,1.1]];
const s1Pages:Part[]=Array.from({length:15},(_,i)=>[(rand(i)-.5)*9,WATER+.01+rand(i+3)*.004,6.6+rand(i+5)*2.4,.22,.01,.3,rand(i+8)*PI]);
const s1Chain:Part[]=Array.from({length:33},(_,i)=>{const t=i/32;return [-5.186+t*4.815,.533-.881*Math.sin(t*PI),-5.781-.757*Math.sin(t*PI),.626,.68,.68,0,i%2?PI/2:0];});
const lockBeam=Set3D.arrange(l=>{
 for(let i=-4;i<=4;i++)l.box(i%2?'#714533':'#674337',i*.317,.53,0,.303,3.861,.271);
 for(const y of [.2,.6,1.4,2.1])l.box('#465560',0,y,.159,3.231,.181,.193);
});
function Landing({reduced,drift=0,abandoned=false,empty=false}:{reduced:boolean;drift?:number;abandoned?:boolean;empty?:boolean}){
 return <>
  <Set3D.SetPieces layout={mooring}/>
  {!empty&&<group position={[-1.605,abandoned?-.447:-.013,-2.93-drift]} rotation-y={-.196} rotation-z={abandoned?-.171:0}><CrossingFerry reduced={reduced} waterline={abandoned?undefined:WATER+.013}/></group>}
  {[-5.165,-.481,2.622,5.167].map(x=><Set3D.Halo key={x} at={[x,1.218,-5.637]} color="#ffab57" size={3.782}/>)}
  <pointLight position={[-2.74,1.855,-6.297]} intensity={13.712} distance={6.362} color="#ffbe75"/>
 </>;
}
function SluiceStair({p}:{p:P}){
 const abandoned=p.save?.scene.resolution===1,lift=p.save?.scene.resolution===0;
 return <>
  <Basin plinth={wharf} color="#394956" reduced={p.reduced}/>
  <StoneSlabs parts={walkstone} color="#465860" jitter={.34} roughness={.692} shadow={false}/>
  <Instances parts={s1Steps} color="#4f5753" jitter={.1} shadow={false}/>
  <Marks parts={s1Current} color="#2f6f80" material={sheen('#2f6f80',.68)}/><Marks parts={s1Spill} color="#123039" material={sheen('#16404b',.6)}/><Marks parts={s1Bridge} color="#968361" opacity={.65}/><Marks parts={s1Pages} color="#d3c295" opacity={.6}/>
  <group userData={{blocksLabels:true}}>
   <Set3D.SetPieces layout={sluice}/>
   <group position={[-5.573,lift?3.671:0,-10.219]}><Set3D.SetPieces layout={lockBeam}/></group>
   <Landing reduced={p.reduced} drift={abandoned?.995:0} abandoned={abandoned}/>
   <Instances parts={s1Chain} geometry={geo.link} color="#8b705b" roughness={.5} metalness={.64} shadow={false}/>
   <group position={[-6.771,1.413,-1.913]} rotation-y={1.274}>
    <Set3D.Flywheel position={[0,0,0]} radius={1.23} reduced={p.reduced||lift}/>
    <Set3D.Flywheel position={[1.968,.173,0]} radius={.574} reduced={p.reduced||lift} rate={-.278} color="#9a6046" teeth={12}/>
   </group>
   <SolidKit ctx={p} url={K.crates} parts={[[5.978,0,-5.73,.74,.74,.74]]} radius={fixed(.43)}/>
  </group>
  <Set3D.Halo at={[-1.75,1.117,-10.456]} size={8.286} color="#4dcae8"/>
  <pointLight position={[-5.93,1.983,-1.684]} intensity={11.046} distance={6.884} color="#fac270"/>
  <pointLight position={[-2.06,1.969,-8.116]} intensity={18} distance={8.07} color="#69def1"/>
  <pointLight position={[2.419,2.64,-6.713]} intensity={12.383} distance={7.514} color="#ffe3b4"/>
 </>;
}

// ── 2 · The Ink Garden: no masonry; shelf towers rise out of a bed of black reeds, every leaf a copied sentence ──
const inkFloor=tiles(span(-6,6,1.2),span(-6,6,1.2),1.17,-.07,.12),inkPlinth:Part[]=[[0,-.33,0,13.4,.54,13.4]];
/** A free-standing bookcase in world space: sides, back, top, boards and books; it faces local +z, turned by ry about its base. */
function bookcase(cx:number,y0:number,cz:number,ry:number,w:number,h:number,seed:number){const c=Math.cos(ry),s=Math.sin(ry),frame:Part[]=[],shelf:Part[]=[];
 const at=(lx:number,ly:number,lz:number):[number,number,number]=>[cx+lx*c+lz*s,y0+ly,cz-lx*s+lz*c];
 frame.push([...at(-w/2,h/2,0),.1,h,.5,ry],[...at(w/2,h/2,0),.1,h,.5,ry],[...at(0,h/2,-.22),w,h,.06,ry],[...at(0,h,0),w+.12,.1,.56,ry]);
 for(let y=.35,k=0;y<h-.3;y+=.58,k++){frame.push([...at(0,y,0),w,.05,.5,ry]);const [ax,,az]=at(-w/2+.06,0,.02),[bx,,bz]=at(w/2-.06,0,.02);shelf.push(...books(ax,az,bx,bz,y0+y+.025,seed+k*13));}
 return {frame,shelf};}
const inkCases=[...[[-6.6,WATER-.2,5],[-4.2,WATER,6.4],[-1.4,WATER-.3,7.4],[1.4,WATER-.1,6.8],[4.2,WATER-.25,5.6],[6.6,WATER,4.2]].map(([x,y,h],i)=>bookcase(x,y,-7.3,0,2.4,h,100+i*50)),...[[-4.4,5.2],[-1.6,4.4],[1.2,3.6],[4,2.6]].map(([z,h],i)=>bookcase(-7.3,WATER-.15*i,z,PI/2,2.4,h,500+i*50)),bookcase(7.5,-1.4,-3,-PI/2,2.4,2.8,800)];
const inkFrames=inkCases.flatMap(c=>c.frame),inkBooks=inkCases.flatMap(c=>c.shelf);
function reedBand(n:number,seed:number,x0:number,x1:number,z0:number,z1:number,h0:number,h1:number):Part[]{return Array.from({length:n},(_,i)=>{const x=x0+rand(seed+i)*(x1-x0),z=z0+rand(seed+i+.37)*(z1-z0),h=h0+rand(seed+i+.71)*(h1-h0);return [x,WATER+h/2,z,.026,h,.026,0,(rand(seed+i+.13)-.5)*.3,(rand(seed+i+.53)-.5)*.3] as Part;});}
const inkReeds=[...reedBand(150,1,-9.5,9.5,-9.6,-6.8,1.2,2.6),...reedBand(110,200,-9.6,-6.8,-6.8,7.4,1,2.4),...reedBand(60,400,6.8,8.8,-7,6,.5,1.3),...reedBand(60,600,-7,6.6,6.8,8.4,.4,1)];
const inkLeaves:Part[]=inkReeds.filter((_,i)=>rand(i*1.9)>.4).map(([x,y,z,,h],i)=>[x+.06,y+h*.32,z,.15,.21,.012,rand(i+3)*PI,0,(rand(i+7)-.5)*.6]);
const inkBed:Part[]=current(1.1),inkStubble:Part[]=Array.from({length:70},(_,i)=>{const x=(i%2?1:-1)*(.8+rand(i)*3.4);return [x,.006,(rand(i+50)-.5)*.9,.04,1,.16+rand(i+90)*.14,rand(i+20)*PI] as Part;}),inkPages:Part[]=Array.from({length:10},(_,i)=>[(rand(i+3)-.5)*12,WATER+.01,6.9+rand(i+8)*1.6,.24,1,.32,rand(i)*PI] as Part);
const inkLamps:Lamp[]=[[-6.9,1.7,5.6],[6.9,1.3,-5.2],[-2.8,3.4,-6.6,true],[2.8,3.2,-6.6,true]];
// Black roots and leaves curl round the stacks; the interaction stays next to the copyist.
const inkRoots=Set3D.arrange(l=>{
 for(let j=0;j<24;j++){
  const side=j>=13,x=side?-5.846:(j-6)*.899,z=side?(j-18)*.946:-5.832;
  const h=.262+.14*rand(j);
  l.box(j%2?'#39403e':'#52614a',x,h/2,z,side?.632:.879,h,side?.896:.724);
  l.box('#795237',x,h+.035,z,side?.718:.897,.071,side?.921:.806);
  for(let k=0;k<11;k++){
   const idx=k+21*j,a=idx*2.33,xx=x+.246*Math.sin(a),zz=z+.259*Math.cos(a);
   const y=h+.411+1.477*rand(idx);
   l.rod('#142f32',[xx,h,zz],[xx+.211*Math.sin(a),y,zz+.192*Math.cos(a)],.017);
   const leaf=idx%9===0;
   l.box(leaf?'#d1b68c':idx%3?'#276653':'#4f925f',xx+.24*Math.sin(a),y,zz+.192*Math.cos(a),leaf?.161:.081,.352,.022,a,0,a*.27);
  }
  if(j%4===1)Set3D.lamp(l,x,h+.098,z,1.212,'#fff4a1',1.183);
 }
 for(const x of [-5.432,-2.585,0,2.585,5.432]){
  l.rod('#765837',[x,-.093,-6.814],[x,6.463,-6.814],.108);
  for(const y of [.423,1.951,4.127,5.915])l.stem('#bf9e60',x,y,-6.814,.173,.14);
 }
 for(let i=0;i<59;i++){
  const a=i*2.373,x=Math.cos(a)*(.816+rand(i+7)*3.473),z=Math.sin(a)*.393;
  l.rod('#213a35',[x,.019,z],[x+.302,.031,z+.132*Math.sin(i)],.026);
 }
});
function InkGarden({p}:{p:P}){
 return <>
  <Basin plinth={inkPlinth} color="#2e2a22" water="#09130f" edge="#93a98c" reduced={p.reduced}/>
  <StoneSlabs parts={inkFloor} color="#696343" roughness={.72} jitter={.36} shadow={false}/>
  <group><Marks parts={inkBed} color="#141c17" opacity={.92}/><Marks parts={inkStubble} color="#0b100d"/><Marks parts={inkPages} color="#8f8a74" opacity={.6}/></group>
  <group userData={{blocksLabels:true}}>
   <Set3D.SetPieces layout={inkRoots}/>
   <Solid ctx={p} parts={inkFrames} color="#3c2e22" radius={fixed(.3)}/>
  </group>
  <Tint parts={inkBooks} colors={['#2d3d33','#3b4a3c','#1f2a24','#55634f','#7d7a62','#2a3530']} roughness={.85}/>
  <Instances parts={inkReeds} geometry={geo.cyl} color="#2c3b31" jitter={.4} shadow={false}/>
  <Tint parts={inkLeaves} colors={['#bdbca2','#a9ad94','#d0cbb0','#8e9c86']}/>
  <Lamps at={inkLamps} lit={3} color="#ffcf86"/>
  <pointLight position={[0,3.692,-4.85]} color="#77e8b2" intensity={11.442} distance={9}/>
  <pointLight position={[-4.517,2.81,-3.944]} color="#ffb148" intensity={9.614} distance={6.9}/>
  <Set3D.Halo at={[-4.483,1.89,-5.577]} size={3.242} color="#ffca67"/>
  <Set3D.Halo at={[1.763,1.92,-5.531]} size={3.723} color="#7bf7bd"/>
 </>;
}

// ── 3 · The Bell Index: a catalogue hall of bronze drawers; the bronze librarian stands in its alcove between suspended chains and bells not yet forged ──
const idxC=span(-6.6,5.4,1.2),idxFloor=tiles(idxC,idxC,1.18,-.098,.192),idxPlinth:Part[]=[[-.6,-.33,-.6,14.4,.54,14.4]];
const idxInlay=cellLines(span(-5.4,5.4,1.2)),idxGutter=current(.5,.005);
const idxWalls:Part[]=[...row([-5.5,5.5],-7.1),...row([-5.5,5.5],-7.1,4),[0,0,-9.8,1.5,1,1],[0,4,-9.8,1.5,1,1],...col([-8.2],-3,0,1),...col([-8.2],3,0,1),...col([-4.6,-.6,3.4,-8.6],-7.6),...col([-4.6,-.6],-7.6,4)];
function drawers(ax:number,az:number,bx:number,bz:number,y0:number,rows:number,seed:number):Part[]{const len=Math.hypot(bx-ax,bz-az),ry=-Math.atan2(bz-az,bx-ax),n=Math.floor(len/.76),out:Part[]=[];for(let r=0;r<rows;r++)for(let c=0;c<n;c++){if(rand(seed+r*31+c)<.03)continue;const u=(c+.5)/n;out.push([ax+(bx-ax)*u,y0+r*.5,az+(bz-az)*u,.7,.44,.32,ry]);}return out;}
const idxDrawers=[...drawers(-7.4,-6.45,-3.6,-6.45,.3,7,1),...drawers(3.6,-6.45,7.4,-6.45,.3,7,2),...drawers(-6.95,-6.2,-6.95,3.6,.3,7,3).map(([x,y,z,sx,sy,sz])=>[x,y,z,sx,sy,sz,PI/2] as Part)];
const idxPulls:Part[]=idxDrawers.map(([x,y,z,,,,ry=0])=>[x+Math.sin(ry)*.17,y-.09,z+Math.cos(ry)*.17,.22,.06,.03,ry]),idxCards:Part[]=idxDrawers.map(([x,y,z,,,,ry=0])=>[x+Math.sin(ry)*.165,y+.08,z+Math.cos(ry)*.165,.3,.12,.01,ry]),idxBacking:Part[]=[[-5.5,2,-6.64,3.9,3.9,.06],[5.5,2,-6.64,3.9,3.9,.06],[-7.13,1.8,-1.3,.06,3.5,9.9]];
const catalogue=Set3D.arrange(l=>{
 Set3D.archway(l,0,-.026,-7.236,4.615,5.411,'#67584e',.851);
 Set3D.archway(l,0,0,-7.652,3.877,4.962,'#baa67b',.753);
 for(const i of [-1,1]){
  const x=i*2.929;
  for(const h of [1.564,4.253])l.box('#b58d5c',x,h,-6.684,.638,.162,.532);
  Set3D.lamp(l,x,1.696,-6.433,1.413);
  l.rod('#765336',[x,4.473,-6.566],[x*.473,5.322,-6.566],.118);
  for(let k=0;k<7;k++)l.box('#ad7a47',i*(3.792+k*.564),3.018,-6.241,.059,5.846,.156);
 }
 l.box('#855735',0,5.431,-6.514,7.759,.257,.322);
 for(const y of [.184,.461,2.12,2.366,4.501,4.731])l.box('#98723e',0,y,-8.818,5.435,.121,.169);
 for(let j=0;j<11;j++){
  const x=(j-5)*.432;
  l.box('#201a2d',x,2.715,-9.336,.414,5.459,.363);
  l.glass('#88d9d8',x,3.354,-9.131,.051,2.012-.571*Math.cos(x),.071);
 }
 l.ring('#d9994e',0,2.678,-7.752,1.712);
 l.ring('#d9994e',0,2.678,-7.751,1.486);
 for(let i=0;i<30;i++){
  const a=i*Math.PI/15;
  l.box(i%5?'#955129':'#fff6ab',Math.cos(a)*1.609,2.678+Math.sin(a)*1.609,-7.533,i%5?.096:.426,.032,.061,0,0,a);
 }
});
const forged=[-1.799,1.799];
const idxChains:Part[]=forged.flatMap(x=>chain(x,-6.45,3.139,5.709)).concat(...[-4.673,4.673].map(x=>chain(x,-5.966,3.457,8.361)));
const idxUnforged:Part[]=[[-4.673,3.053,-5.966,.465,.465,.465],[4.673,3.053,-5.966,.465,.465,.465]];
const idxLamps:Lamp[]=[[7.4,1.5,-1.8],[3.2,1.4,7.4],[-7.6,1.6,5.6]];
function BellIndex({p}:{p:P}){
 return <>
  <Basin plinth={idxPlinth} color="#38352e" reduced={p.reduced}/>
  <StoneSlabs parts={idxFloor} color="#655c55" jitter={.241} roughness={.743} shadow={false}/>
  <group><Marks parts={idxInlay} color="#9a7a45" opacity={.55}/><Marks parts={idxGutter} color="#6b5531" material={sheen('#5a4528',.9)}/>
   {[[2.15,2.25],[3.9,3.97]].map(([a,b])=><mesh key={a} position={[0,.005,0]} rotation={[-PI/2,0,0]} material={decal('#a88a52',.5)} raycast={noRaycast}><ringGeometry args={[a,b,48]}/></mesh>)}
  </group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={p} url={K.wallPillar} parts={idxWalls} radius={fixed(.5)}/>
   <Instances parts={idxBacking} color="#14100c" shadow={false}/><Tint parts={idxDrawers} colors={['#3b2a1c','#46311f','#3f2d1d','#4a3522']} roughness={.7}/><Instances parts={idxPulls} color="#d4ad62" roughness={.3} metalness={.85} shadow={false}/><Instances parts={idxCards} color="#ddd4bb" material={glow('#ddd4bb')} shadow={false}/>
   <Set3D.SetPieces layout={catalogue}/>
   <Set3D.Flywheel position={[0,2.703,-7.583]} radius={1.032} color="#d49548" rate={-.104} reduced={p.reduced||!!p.save?.scene.bellIndex?.solved}/>
   {forged.map(x=><group key={x} position={[x,1.558,-6.45]}>
    <StudioProp slot="briarwatch-bell" height={1.538} position={[0,0,0]} rotation={x*.236}>
     <mesh geometry={geo.bell} position={[0,.742,0]} scale={[.712,1.147,.712]} castShadow material={mat('#c99753',.428,.554)}/>
    </StudioProp>
    <Set3D.Halo at={[0,.232,.211]} size={2.898} color="#ffcf76"/>
   </group>)}
  </group>
  <Instances parts={idxUnforged} geometry={geo.bell} color="#d9c08a" material={glow('#d9c08a',.22)} shadow={false}/>
  <Instances parts={idxChains} geometry={geo.link} color="#4f5658" roughness={.5} metalness={.7} shadow={false}/>
  <Lamps at={idxLamps} lit={2} color="#ffbe6e"/>
  <pointLight position={[1.73,1.441,-5.379]} color="#ffd189" intensity={8.44} distance={6.399}/><pointLight position={[0,5,-6.2]} color="#86e3cc" intensity={10} distance={9}/><pointLight position={[-4.5,3.6,-4.8]} color="#ffcf91" intensity={6} distance={9}/>
 </>;
}

// ── 4 · The Flooded Infirmary: a tiled ward; cots float pinned against the ceiling under the inverted pocket, the triage board on the back wall ──
const infA:Part[]=[],infB:Part[]=[];span(-6,6,1.2).forEach((x,i)=>span(-6,4.8,1.2).forEach((z,k)=>((i+k)%2?infA:infB).push([x,-.07,z,1.17,.12,1.17])));
const infPlinth:Part[]=[[0,-.36,-.6,13.4,.5,12.2]],infGrates:Part[]=[-3.6,-2.4,-1.2,1.2,2.4,3.6].map(x=>[x,-.022,0,.29,.4,.29] as Part),infPuddles:Part[]=[[2.6,.004,-3.4,2.2,1,1.3,.4],[-4.4,.004,3.8,1.6,1,1,1.2],[4.6,.004,4.2,1.2,1,.8,.3],[-1.2,.004,-5.4,2.6,1,.7]];
const infWalls:Part[]=[...row([-6,-2,2,6],-7.1),...col([-4.6,-.6,3.4],-7.1)],infLow:Part[]=[[7.1,0,-3.6,1,1,1,PI/2],[7.1,0,.4,1,1,1,PI/2]];
const infCots:Part[]=[[-6.3,0,-3.4,.8,.8,.8],[-6.3,0,.2,.8,.8,.8],[-6.3,0,3.8,.8,.8,.8,0,0,.06],[-3.4,6.4,-7.6,.8,.8,.8,PI/2,0,PI],[1.4,6.5,-7.4,.8,.8,.8,PI/2,.08,PI],[5.6,6.3,-7.7,.8,.8,.8,PI/2,-.06,PI],[-7.6,6.4,-1.6,.8,.8,.8,.1,0,PI],[7.8,-1.25,-1.2,.8,.8,.8,.3,.25,.2]];
const infPocket:Part[]=[[0,5.4,-7.4,17,2.6,3],[-7.6,5.4,-1.6,2,2.6,10]],infCurtains:Part[]=[[-6.15,1.2,-1.6,.03,2,1.4],[-6.15,1.2,2,.03,2,1.4],[-3.8,1.25,-6.5,1.6,2.1,.03],[.4,1.25,-6.5,1.6,2.1,.03]],infRails:Part[]=[[-6.15,2.3,.2,.04,.04,7.4],[-1.7,2.4,-6.5,7.6,.04,.04]];
const infBoard:Part[]=[[4,2.3,-6.52,2.6,1.6,.08]],infChalk:Part[]=[...span(1.9,2.9,.2).map(y=>[3.35,y,-6.47,1,.035,.01] as Part),...span(1.9,2.9,.2).map(y=>[4.65,y,-6.47,1,.035,.01] as Part),[4,2.4,-6.47,.03,1.3,.01],[4,3,-6.47,2.3,.03,.01]];
const infBottles:Part[]=[...books(5.3,-6.45,7,-6.45,.9,11),...books(5.3,-6.45,7,-6.45,1.55,12)].map(([x,y,z,w,h])=>[x,y,z,w*.9,h*.9,w*.9] as Part),infShelf:Part[]=[[6.15,.88,-6.45,1.9,.05,.4],[6.15,1.53,-6.45,1.9,.05,.4]];
const infLamps:Lamp[]=[[7.6,1.6,3.8],[2.6,1.5,7.6]];
function FloodedInfirmary({p}:{p:P}){
 return <>
  <Basin plinth={infPlinth} color="#46524f" water="#0a1b20" edge="#9fcfcf" reduced={p.reduced}/>
  <StoneSlabs parts={infA} color="#587375" jitter={.138} roughness={.5} shadow={false}/><StoneSlabs parts={infB} color="#778e84" jitter={.142} roughness={.5} shadow={false}/>
  <KitInstances url={K.grate} parts={infGrates} shadow={false}/>
  <group><Marks parts={infPuddles} color="#2b5560" material={sheen('#24505b',.55)}/><Marks parts={current(1.05,.003)} color="#2b5560" material={sheen('#1f4650',.45)}/></group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={p} url={K.window} parts={infWalls} radius={fixed(.5)}/><SolidKit ctx={p} url={K.barrier} parts={infLow} radius={fixed(.5)}/>
   <SolidKit ctx={p} url={K.bed} parts={infCots} radius={fixed(.7)}/>
   <Instances parts={infBoard} color="#1d2724"/><Instances parts={infChalk} color="#d8dccd" material={decal('#d8dccd',.85)} shadow={false}/>
   <Instances parts={infShelf} color="#59625a"/><Tint parts={infBottles} geometry={geo.cyl} colors={['#5d8a7a','#a1b8a4','#7c5a3e','#c9c6a8']} roughness={.3}/>
   <Instances parts={infCurtains} color="#8fa79a" shadow={false}/><Instances parts={infRails} color="#6f7770" metalness={.6} shadow={false}/>
  </group>
  {/* The inverted pocket hangs above the walls, never over the play floor: World draws the mechanism's own pocket over the cot. */}
  <Instances parts={infPocket} color="#4aa8b8" material={glow('#3f9fb0',.16)} shadow={false}/>
  <Lamps at={infLamps} lit={1} color="#f6e2b0"/>
  <pointLight position={[0,5,-6.2]} color="#7fe0e8" intensity={9} distance={11}/><pointLight position={[4,3.2,-5.6]} color="#ffe6b8" intensity={5} distance={6}/>
 </>;
}

// ── 5 · The Witness Vault: a walled vault of polished stone; masks cover the walls and Tavin's hangs cracked at the centre ──
const vaultC=span(-6.6,5.4,1.2),vaultFloor=tiles(vaultC,vaultC,1.187,-.094,.182),vaultPlinth:Part[]=[[-.6,-.33,-.6,14.4,.54,14.4]];
const vaultWalls:Part[]=[...row([-6,-2,2,6],-7.1),...row([-6,-2,2,6],-7.1,4),...col([-4.6,-.6,3.4],-7.1),...col([-4.6,-.6],-7.1,4),...[-4.6,-.6,3.4].map(z=>[7.1,0,z,1,.35,1,PI/2] as Part)],vaultPillars:Part[]=[[-7,0,-7,1,1.6,1,PI/4],[7,0,-7,1,1.3,1,-PI/4]];
const mask=(x:number,y:number,z:number,ry:number,i:number):Part=>{const s=.85+rand(i*3.1)*.3;return [x,y+(rand(i)-.5)*.12,z,.27*s,.36*s,.09,ry,0,(rand(i+7)-.5)*.25];};
const vaultMasks:Part[]=[...span(-6,6,1).flatMap((x,a)=>span(1.3,5.3,1).map((y,k)=>[x,y,k,a] as const)).filter(([x,,k],i)=>!(Math.abs(x)<.5&&k===2)&&rand(i*5.7)>.06).map(([x,y],i)=>mask(x,y,-6.52,0,i)),...span(-5.6,3.4,1).flatMap(z=>span(1.3,4.3,1).map(y=>[z,y] as const)).filter((_,i)=>rand(i*4.3+9)>.06).map(([z,y],i)=>mask(-6.52,y,z,PI/2,i+200))];
const maskFeatures=(m:Part[]):Part[]=>m.flatMap(([x,y,z,,,,ry=0])=>{const nx=Math.sin(ry)*.105,nz=Math.cos(ry)*.105,ex=Math.cos(ry)*.1,ez=-Math.sin(ry)*.1;return [[x-ex+nx,y+.07,z-ez+nz,.1,.055,.02,ry],[x+ex+nx,y+.07,z+ez+nz,.1,.055,.02,ry],[x+nx,y-.15,z+nz,.12,.03,.02,ry]] as Part[];});
const tavin:Part[]=[[0,2.94,-6.45,.38,.48,.15]],vaultFeatures=maskFeatures([...vaultMasks,[0,2.94,-6.39,.38,.48,.15]]),tavinCrack:Part[]=[[.05,2.98,-6.29,.02,.42,.01,0,0,.4],[-.06,2.86,-6.29,.015,.2,.01,0,0,-.5]];
const vaultInlay:Part[]=[[-2.4,.004,0,3.6,1,.12],[2.4,.004,0,3.6,1,.12],...span(-4.2,4.2,1.2).filter(x=>x).map(x=>[x,.005,0,.32,1,.32,PI/4] as Part)];
const vaultRibs:Part[]=[-4,0,4].map(x=>[x,4.1,-6.5,2.1,2.1,2.1,0] as Part),vaultStands:Part[]=[[-6.1,0,-6.1,1.3,1.3,1.3],[6.1,0,-6.1,1.3,1.3,1.3]];
const maskGallery=Set3D.arrange(l=>{
 l.box('#182136',0,2.936,-6.773,13.297,6.376,.311);
 l.box('#1b2034',-6.744,2.787,-1.263,.238,6.184,11.343);
 for(let j=0;j<14;j++){
  const x=j-6.5;
  l.box('#88684e',x,3.371,-6.554,.039,5.232,.087);
  if(j<11)l.box('#88684e',-6.571,2.873,x+.422,.079,4.239,.039);
 }
 for(let j=0;j<6;j++){
  const y=.802+j;
  l.box('#89745d',0,y,-6.591,13.261,.078,.127);
  l.box('#89745d',-6.591,y,-1.296,.127,.078,11.497);
 }
 for(const [x,y,z,,,,a=0] of vaultMasks){
  const dx=Math.sin(a),dz=Math.cos(a);
  l.rod('#835238',[x,y-.018,z],[x+.153*dx,y-.094,z+.153*dz],.037);
  l.box('#ae936c',x,y-.402,z,.383,.073,.043,a);
  if(y<1.477&&rand(x+z)<.56)Set3D.lamp(l,x+.131*dx,.086,z+.139*dz,.88,'#ffc486',.254);
 }
 for(const i of [-1,1]){
  Set3D.archway(l,i*3.841,-.218,-6.183,3.946,5.509,'#48465d',.462);
  Set3D.lamp(l,i*2.316,1.459,-5.895,.981,'#ffeacd');
 }
 l.ring('#db9b54',0,2.937,-6.131,.628);
 l.ring('#916739',0,2.937,-6.128,.842);
});
const fissures:Part[]=vaultMasks.flatMap(([x,y,z,,,,a=0])=>[0,1].map(k=>[x+.118*Math.sin(a),y+(k?-.088:.105),z+.118*Math.cos(a),.017,.246,.024,a,0,k?.486:-.424] as Part));
function WitnessVault({p}:{p:P}){
 return <>
  <Basin plinth={vaultPlinth} color="#24282e" water="#0b1219" edge="#a9b6c6" reduced={p.reduced}/>
  <StoneSlabs parts={vaultFloor} color="#454859" roughness={.648} metalness={.124} shadow={false}/>
  <group><Marks parts={vaultInlay} color="#c9d2dc" opacity={.4}/>{[[3.3,3.36],[4.9,4.94]].map(([a,b])=><mesh key={a} position={[0,.005,0]} rotation={[-PI/2,0,0]} material={decal('#aeb9c6',.35)} raycast={noRaycast}><ringGeometry args={[a,b,48]}/></mesh>)}</group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={p} url={K.wall} parts={vaultWalls} radius={fixed(.5)}/><SolidKit ctx={p} url={K.pillarDeco} parts={vaultPillars} radius={fixed(.9)}/><SolidKit ctx={p} url={K.candles} parts={vaultStands} radius={fixed(.3)} shadow={false}/>
   <Set3D.SetPieces layout={maskGallery}/>
   {p.save?.scene.resolution===0&&<Instances parts={fissures} color="#131530" shadow={false}/>}
   <Tint parts={vaultMasks} geometry={ball} colors={['#d9d2c0','#c8c1ae','#b9b4a6','#e2dccb','#9d978a']} roughness={.55}/>
   <Instances parts={vaultFeatures} color="#121417" material={glow('#121417')} shadow={false}/>
   <Instances parts={tavin} geometry={ball} color="#e9e4d4" material={mat('#ece6d4',.4)} shadow={false}/><Instances parts={tavinCrack} color="#1a1c1f" material={glow('#1a1c1f')} shadow={false}/>
   <Instances parts={vaultRibs} geometry={arc} color="#5d636d" shadow={false}/>
  </group>
  <Flame position={[-6.1,.9,-6.1]} size={.3} reduced={p.reduced}/><Flame position={[6.1,.9,-6.1]} size={.3} reduced={p.reduced}/>
  <Set3D.Halo at={[0,2.922,-6.132]} color="#cdbeff" size={2.573}/>
  <pointLight position={[0,3,-5.2]} color="#acb4ff" intensity={5.53} distance={7}/><pointLight position={[-5.6,1.6,-5.6]} color="#ffcf91" intensity={5} distance={7}/><pointLight position={[5.6,1.6,-5.6]} color="#ffcf91" intensity={5} distance={7}/>
 </>;
}

// ── 6 · The Glass Causeway: a glass bridge over deep water, no walls; shadows pace beneath it and the route runs on toward the archivist ──
const GLASS_WATER=-3.2;
const glassPanes:Part[]=[...tiles(span(-4.8,4.8,1.2),span(-4.8,4.8,1.2),1.16,-.07,.12).map(([x,y,z])=>[x,y,z,1.16,.12,1.16] as Part),...span(-1.2,1.2,1.2).flatMap(x=>span(-15.6,-6,1.2).map(z=>[x,-.07,z,1.16,.12,1.16] as Part)),...span(-1.2,1.2,1.2).flatMap(x=>[6,7.2].map(z=>[x,-.07,z,1.16,.12,1.16] as Part))];
const glassGirders:Part[]=[...span(-4.8,4.8,2.4).map(x=>[x,-.6,0,.25,.5,10.8] as Part),[0,-.6,-11.4,.3,.5,10]];
const glassSeams=[...cellLines(span(-4.2,4.2,1.2)),[0,.003,0,10.8,1,.05] as Part];
const glassPiers:Part[]=[[-5.6,(GLASS_WATER-.2)/2,-5.6,.5,-GLASS_WATER,.5],[5.6,(GLASS_WATER-.2)/2,-5.6,.5,-GLASS_WATER,.5],[-5.6,(GLASS_WATER-.2)/2,5.6,.5,-GLASS_WATER,.5],[5.6,(GLASS_WATER-.2)/2,5.6,.5,-GLASS_WATER,.5],[0,(GLASS_WATER-.2)/2,-10.8,.5,-GLASS_WATER,.5]];
const glassRuins:Part[]=[[-8.2,GLASS_WATER,-3.6,1,1.5,1],[7.8,GLASS_WATER,-9.6,1,1.3,1],[-7.4,GLASS_WATER,4.4,1,1.05,1],[-4.6,GLASS_WATER,-13,1,1.6,1]];
const causewayFooting=Set3D.arrange(l=>{
 for(const x of [-5.42,5.42]){
  l.box('#355e6c',x,-.206,0,.173,.361,11.027);
  l.box('#bb8e54',x,-.001,0,.051,.029,11.062);
  for(let i=-4;i<=4;i++){
   const z=i*1.2;
   l.stem('#483b40',x,-1.924,z,.164,3.763);
   l.stem('#aa8454',x,.017,z,.251,.133);
   l.stem('#403c42',x,.148,z,.161,.143);
   l.glass('#a9ffff',x,.271,z,.122,.181,.121,0,0,.792);
   if(i%3===0)l.rod('#437381',[x,-.366,z],[x*.621,-2.885,z],.124);
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   const z=-6.251-i*1.718,x=1.927*s;
   l.box('#4c7085',x,-.23,z,.131,.368,1.723);
   l.rod('#b17e46',[x,-.43,z],[x,1.031,z],.045);
   if(i%2===0)Set3D.lamp(l,x,1.006,z,1.24,'#bcfaff');
  }
  for(let i=0;i<4;i++){
   const x=s*(6.922+i*.357),z=-4.588-i*4.388;
   l.stem('#26405e',x,1.915,z,.571,10.268);
   for(const y of [-1.462,1.382,3.962]){
    l.stem('#826e57',x,y,z,.698,.409);
    l.stem('#355268',x,y+.402,z,.813,.384);
   }
   l.rod('#718fa1',[x*.891,-2,z],[x*.891,6.919,z],.05);
  }
 }
});
const safetyLine=Set3D.arrange(l=>{
 for(const x of [-1.333,1.333]){
  for(let i=0;i<8;i++){
   const z=-4.819+i*1.374;
   l.stem('#855832',x,.092,z,.061,.178);
   if(i<7)l.rod('#e7cc96',[x,.091,z],[x,.091,z+1.374],.027);
  }
 }
});
const seamWeb:Part[]=[...span(-5.4,5.4,1.2).flatMap(u=>[[u,-.138,0,.062,.143,10.91],[0,-.138,u,10.91,.143,.062]] as Part[]),...[-1.84,1.84].map(x=>[x,-.162,-11.17,.109,.219,11.204] as Part)];
const surface=new THREE.MeshStandardMaterial({color:'#6caab7',roughness:.262,metalness:.087,opacity:.318,transparent:true,depthWrite:false});
/** Four submerged walkers and three people on the deck. Their footfalls lag
 * the party, and the stranger has its own rhythm. All limbs share one draw. */
function UnderGlass({p}:{p:P}){
 const drift=useMemo(()=>Array.from({length:4},()=>({at:new THREE.Vector3(),set:false})),[]);
 const pose=useMemo(()=>new THREE.Object3D(),[]);
 const figures=useRef<THREE.InstancedMesh>(null);
 useFrame(({clock},dt)=>{
  const mesh=figures.current;if(!mesh)return;
  const t=p.reduced?0:clock.elapsedTime;
  let idx=0;
  function joint(x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
   pose.position.set(x,y,z);pose.rotation.set(angle,0,0);pose.scale.set(w,h,d);pose.updateMatrix();mesh!.setMatrixAt(idx++,pose.matrix);
  }
  for(let i=0;i<4;i++){
   const member=p.save?.party[i],m=drift[i],stranger=i===3;
   const wave=t*(stranger?1.921:2.938)+i*.437;
   const x=member?.position[0]??1.239,z=member?-member.position[1]:-2.635;
   const rate=p.reduced||!m.set?1:1-Math.exp(-3.27*dt);
   m.at.x+=(x-m.at.x)*rate;m.at.z+=(z-m.at.z)*rate;m.set=true;
   const xx=m.at.x+.108*Math.cos(wave*.318),zz=m.at.z-.567+.313*Math.cos(wave*.477);
   const y=-1.073+.057*Math.sin(wave*2),s=stranger?1.22:i===2?.831:1;
   joint(xx,y,zz,.308*s,.213,.552*s,.262);
   joint(xx,y-.18,zz-.696*s,.185*s,.211,.217*s);
   for(const sign of [-1,1]){
    const step=sign*Math.cos(wave)*.423;
    joint(xx+sign*.309*s,y+.041,zz-.224*s,.11,.131,.256*s,.411-step);
    joint(xx+sign*.347*s,y+.128-step*.259,zz+.042*s,.077,.122,.267*s,-step*.657);
    joint(xx+sign*.149*s,y+.093,zz+.53*s,.119,.155,.347*s,.194+step);
    joint(xx+sign*.154*s,y+.189+step*.227,zz+.996*s,.082,.117,.311*s,.291-step*.62);
   }
  }
  mesh.instanceMatrix.needsUpdate=true;
 });
 return <instancedMesh ref={figures} args={[ball,glow('#071422'),40]} frustumCulled={false} raycast={noRaycast}/>;
}
const glassDeep:Part[]=[[-7.6,GLASS_WATER+.05,-.8,1.4,.2,.7,.3],[7.2,GLASS_WATER+.05,2.2,1.2,.2,.6,-.5],[3.6,GLASS_WATER+.05,-8.8,1.5,.2,.7,1],[-3.2,GLASS_WATER+.05,-7.8,1.3,.2,.6,.8]];
const glassRails:Part[]=[...span(-16,-6.4,1.6).flatMap(z=>[[-1.95,.5,z,.07,1,.07],[1.95,.5,z,.07,1,.07]] as Part[]),[-5.9,.5,-5.9,.09,1,.09],[5.9,.5,-5.9,.09,1,.09],[-5.9,.5,5.9,.09,1,.09],[-1.95,.5,5.9,.09,1,.09],[1.95,.5,5.9,.09,1,.09]];
const glassRope:Part[]=[[-1.95,.95,-11.2,.025,.025,9.7],[1.95,.95,-11.2,.025,.025,9.7],[-5.9,.95,0,.025,.025,11.8],[-3.92,.95,-5.9,3.95,.025,.025],[3.92,.95,-5.9,3.95,.025,.025]];
/** Pale wet rings where the piers and the drowned pillars break the surface. */
const lapRing=new THREE.RingGeometry(1,1.18,24).rotateX(-PI/2),glassLap:Part[]=[...glassPiers.map(([x,,z])=>[x,GLASS_WATER+.004,z,.52,1,.52] as Part),...glassRuins.map(([x,,z])=>[x,GLASS_WATER+.004,z,.62,1,.62] as Part)];
const glassArch:Part[]=[[0,0,-16.8,1,1,1]],glassLamps:Lamp[]=[[-1.95,1.3,-8,false],[1.95,1.3,-12.8,false],[-5.9,1.4,5.9],[5.9,1.4,-5.9]];
// These galleries sit well outside the bridge. The near face cuts away on orbit,
// leaving the party visible from above and giving the reverse angle a horizon.
const galleries=Set3D.arrange(l=>{
 const stone=(color:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0)=>l.put('box',color,[x,y,z,w,h,d,0,0,rz],'distant');
 for(let b=-3;b<=3;b++){
  const x=b*5.49,z=-18.947;
  for(let a=0;a<11;a++){
   const t=PI*(a+.5)/11;
   stone(a===5?'#90774e':a%2?'#334b5d':'#385368',x+2.415*Math.cos(t),2.357+2.415*Math.sin(t),z,.638,.711,1.17,t);
  }
  for(const side of [-1,1]){
   const u=x+side*2.527;
   stone('#304057',u,-.217,z,.444,5.724,1.123);
   stone('#527181',u,2.21,z,.598,.227,1.273);
   stone('#917146',u,2.063,z,.571,.088,1.248);
   stone('#30475c',u,5.096,z,.54,4.988,.921);
   stone('#617585',u,5.327,z,.697,.338,1.236);
  }
  // Pools of light in the recessed reading cells descend into the water.
  stone('#102439',x,1.381,z-3.649,5.529,13.201,.855);
  for(let i=-3;i<=3;i++){
   const h=3.55+rand(31+b*7+i)*2.7;
   stone(i%2?'#263e51':'#243647',x+.691*i,GLASS_WATER+h/2,z-1.995,.608,h,1.312);
   if((i+b)%3!==0)l.glass(i===1?'#bc9462':'#447e8e',x+.691*i,GLASS_WATER+h-.759,z-1.313,.132,.78,.074);
  }
  stone('#435c6b',x,5.275,z,5.491,.397,1.356);
  stone('#22374b',x,5.69,z,5.491,.339,1.257);
  const lamp=1.969+rand(b+11)*1.506;
  stone('#997f61',x,(lamp+5.117)/2,z+.268,.055,5.117-lamp,.055);
  l.glass('#83d4d6',x,lamp,z+.271,.281,.281,.281,.761,0,.786);
  stone('#836b47',x,lamp+.254,z+.261,.274,.133,.274);
 }
});
function FloodedGallery({angle}:{angle:number}){
 const arcade=useRef<THREE.Group>(null);
 useFrame(({camera})=>{
  if(!arcade.current)return;
  const eye=camera.position;
  arcade.current.visible=eye.x*Math.sin(angle)+eye.z*Math.cos(angle)>-13;
 });
 return <group ref={arcade} rotation-y={angle}><Set3D.SetPieces layout={galleries}/></group>;
}
function GlassCauseway({p}:{p:P}){
 return <>
  {[0,PI/2,PI,-PI/2].map(angle=><FloodedGallery key={angle} angle={angle}/>)}
  <Water level={GLASS_WATER} color="#0e2633" reduced={p.reduced}/><Instances parts={glassLap} geometry={lapRing} color="#9cc8d8" material={decal('#9cc8d8',.3)} shadow={false}/>
  <Instances parts={glassPanes} color="#8cc4c9" material={surface} shadow={false}/>
  <Instances parts={seamWeb} color="#396474" metalness={.53} roughness={.477} shadow={false}/><Instances parts={glassGirders} color="#2e383c" metalness={.5} shadow={false}/><Instances parts={glassPiers} geometry={geo.cyl} color="#3a4448" shadow={false}/>
  <group><Marks parts={glassSeams} color="#cdf6ff" opacity={.35}/><Marks parts={current(1.05,.003)} color="#bff0f6" opacity={.12}/></group>
  <Set3D.SetPieces layout={causewayFooting}/>
  {p.save?.scene.resolution!==0&&<UnderGlass p={p}/>}
  {p.save?.scene.resolution===1&&<Set3D.SetPieces layout={safetyLine}/>}
  <mesh geometry={geo.disc} position={[0,-3.068,-1.779]} scale={[6.18,1,8.072]} material={glow('#24506a',.62)} raycast={noRaycast}/>
  <Set3D.Halo at={[.024,-2.468,-.961]} size={11.394} color="#16dad8"/>
  <Instances parts={glassDeep} geometry={ball} color="#010203" material={decal('#010203',.85)} shadow={false}/>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={p} url={K.pillar} parts={glassRuins} radius={fixed(.8)}/><SolidKit ctx={p} url={K.arched} parts={glassArch} radius={fixed(.5)}/>
   <Solid ctx={p} parts={glassRails} geometry={geo.cyl} color="#4a3d2c" radius={fixed(.1)} shadow={false}/>
  </group>
  <Instances parts={glassRope} color="#9b8455" shadow={false}/>
  <Set3D.Halo at={[0,1.6,-16.43]} color="#ffb366" size={4.422}/>
  <Lamps at={glassLamps} lit={2} color="#bfe8ff"/>
  <pointLight position={[0,2.2,-15.6]} color="#ffaa5c" intensity={10} distance={10}/><pointLight position={[0,-1.6,0]} color="#4fb6c8" intensity={8} distance={9}/>
 </>;
}

// ── 7 · The Keeper of Debts: Archivist Sel's gilded office; the tuning stone turns inside a bronze rib cage in the alcove behind his desk ──
const debtC=span(-6.6,5.4,2.4),debtFloor=tiles(debtC,debtC,.6),debtPlinth:Part[]=[[-.6,-.33,-.6,14.4,.54,14.4]];
const debtWalls:Part[]=[...row([-5.5,5.5],-7.1),...row([-5.5,5.5],-7.1,4),[0,0,-9.8,1.5,1,1],[0,4,-9.8,1.5,1,1],...col([-8.2],-3,0,1),...col([-8.2],3,0,1),...col([-4.6,-.6,3.4,-8.6],-7.6),...col([-4.6,-.6],-7.6,4)];
const debtShelf=shelving(-7.05,-6.2,-7.05,3.6,[1,0],[.55,1.3,2.05,2.8,3.55],5),debtShelf2=shelving(-7.4,-6.6,-3.6,-6.6,[0,1],[.55,1.3,2.05,2.8],9),debtShelf3=shelving(3.6,-6.6,7.4,-6.6,[0,1],[.55,1.3,2.05,2.8],13);
const debtBoards=[...debtShelf.boards,...debtShelf2.boards,...debtShelf3.boards],debtBooks=[...debtShelf.books,...debtShelf2.books,...debtShelf3.books];
const debtChamber=Set3D.arrange(l=>{
 for(const x of [-3.458,3.458]){
  l.box('#6c4236',x,3.245,-6.241,.419,6.727,.49);
  for(const y of [.224,.953,1.635,4.734,5.039])l.box('#a57c4d',x,y,-6.24,.562,.166,.603);
  Set3D.lamp(l,x,1.689,-5.908,1.318);
 }
 Set3D.archway(l,0,.014,-7.969,5.411,6.068,'#715446',.821);
 for(const y of [.044,.178,.338])l.stem(y===.178?'#bf8d50':'#4d3b41',0,y,-7.512,1.996-y,.157);
 l.stem('#284149',0,.578,-7.512,1.272,.409);
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5;
  l.glass('#ffd185',.896*Math.cos(a),.836,-7.512+.896*Math.sin(a),.086,.11,.119,a);
 }
 for(const x of [-6.819,-5.466,-4.111,4.113,5.469,6.819])l.box('#3f2730',x,2.667,-6.283,.095,5.331,.116);
 for(let i=0;i<36;i++){
  const x=Math.cos(i*.718)*2.94,z=Math.sin(i*.718)*2.816;
  l.box('#ba8748',x,.009,z,.076,.014,.261,-i*.718);
 }
});
const ribs=Set3D.arrange(l=>{
 for(const y of [-1.58,1.58]){
  l.stem('#995b38',0,y,0,.715,.14);l.ring('#efb760',0,y+.076,0,.644,true);
 }
 for(const r of [.133,.258,.408])l.stem('#aa7041',0,1.671+r*.657,0,.535-r,.116);
 l.ring('#daa565',0,2.092,0,.22);
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5;
  for(let j=0;j<14;j++){
   function pt(t:number):[number,number,number]{
    const r=.569+.638*Math.sin(t*Math.PI);
    return [r*Math.sin(a),t*3.141-1.57,r*Math.cos(a)];
   }
   l.rod(i%2?'#bf8745':'#e19d56',pt(j/14),pt((j+1)/14),.034);
  }
 }
 for(const y of [-1.224,0,1.224])l.ring('#d0974d',0,y,0,y?.826:1.23,true);
});
const ribChain=chain(0,-7.458,4.684,10.214);
function BronzeCage({p}:{p:P}){
 const frame=useRef<THREE.Group>(null);
 useFrame(({clock})=>{if(frame.current&&!p.reduced)frame.current.rotation.y=Math.sin(clock.elapsedTime*.367)*.267;});
 const done=p.save?.scene.resolution!==undefined;
 return <>
  <Set3D.SetPieces layout={debtChamber}/>
  <group ref={frame} position={[0,2.437,-7.46]}>
   <Set3D.SetPieces layout={ribs}/>
   {!done&&<>
    <mesh scale={[.36,.582,.36]} geometry={gem} material={glow('#80ebdf')} raycast={noRaycast}/>
    <Set3D.Halo at={[0,.023,0]} size={4.839} color="#3affdc"/>
    <pointLight position={[0,.031,.664]} color="#6cfcdc" intensity={3.991} distance={3.851}/>
   </>}
  </group>
  <Instances parts={ribChain} geometry={geo.link} color="#a77242" shadow={false}/>
  {!p.reduced&&!done&&<Sparkles count={24} size={3.3} color="#edfda3" scale={[1.932,2.791,1.642]} position={[0,2.439,-7.498]} speed={.221}/>}
 </>;
}
const debtGilt:Part[]=[[0,.004,-5.5,11,1,.08],[0,.004,5.5,11,1,.08],[-5.5,.004,0,.08,1,11],[5.5,.004,0,.08,1,11]],debtLedger:Part[]=Array.from({length:34},(_,i)=>[(i%2?1:-1)*(.8+rand(i)*3.5),.005,(rand(i+11)-.5)*.95,.2,1,.27,rand(i+4)*PI] as Part);
const debtDesk:Part[]=[[-6.35,0,-2.4,.7,.85,.7]],debtChair:Part[]=[[-7.4,0,-2.4,.9,.9,.9,-PI/2]],debtCandles:Part[]=[[-6.3,.85,-1.5,.8,.8,.8],[6.4,1.15,-5.9,.8,.8,.8]],debtCoins:Part[]=[[6.3,0,-4.4,.8,.8,.8],[-6.2,0,4.8,.7,.7,.7,1]],debtBanners:Part[]=[[-1.2,1.6,-9.8,1,1,1],[1.2,1.6,-9.8,1,1,1]];
const debtLectern:Part[]=[[6.3,.55,-5.9,.12,1.1,.12],[6.3,1.12,-5.9,.8,.05,.6,0,.5]],debtContract:Part[]=[[6.3,1.16,-5.88,.6,.01,.45,0,.5]],debtStrike:Part[]=[[6.3,1.18,-5.86,.5,.01,.03,.3,.5]],debtStacks:Part[]=[[-6.5,1.0,-3.4,.3,.3,.4],[-6.2,.95,-3.0,.3,.2,.4,.2],[-6.4,.92,-2.2,.45,.14,.32,.5]];
function KeeperOfDebts({p}:{p:P}){
 return <>
  <Basin plinth={debtPlinth} color="#2d241b" water="#11130f" edge="#b9aa86" reduced={p.reduced}/>
  <KitInstances url={K.woodDark} parts={debtFloor} shadow={false}/>
  <group><Marks parts={debtGilt} color="#c9a45c" opacity={.7}/><Marks parts={debtLedger} color="#d7ccb0" opacity={.9}/>{[[1.55,1.62]].map(([a,b])=><mesh key={a} position={[0,.005,0]} rotation={[-PI/2,0,0]} material={decal('#c9a45c',.6)} raycast={noRaycast}><ringGeometry args={[a,b,40]}/></mesh>)}</group>
  <group userData={{blocksLabels:true}}>
   <SolidKit ctx={p} url={K.wall} parts={debtWalls} radius={fixed(.5)}/><SolidKit ctx={p} url={K.banner} parts={debtBanners} shadow={false} radius={fixed(.5)}/>
   <Instances parts={debtBoards} color="#4a3423"/><Tint parts={debtBooks} colors={['#6f2b22','#3f2a1f','#8a6a32','#2f3a2c','#5b2430','#a68c5a']} roughness={.8}/>
   <BronzeCage p={p}/>
   <SolidKit ctx={p} url={K.table} parts={debtDesk} radius={fixed(.6)}/><SolidKit ctx={p} url={K.chair} parts={debtChair} radius={fixed(.5)}/><SolidKit ctx={p} url={K.candles} parts={debtCandles} radius={fixed(.3)} shadow={false}/><SolidKit ctx={p} url={K.coins} parts={debtCoins} radius={fixed(.5)}/>
   <Tint parts={debtStacks} colors={['#6f2b22','#3f2a1f','#8a6a32']}/>
   <Instances parts={debtLectern} color="#3d2a1c"/><Instances parts={debtContract} color="#e2d7b8" shadow={false}/><Instances parts={debtStrike} color="#8e1f1a" material={glow('#8e1f1a')} shadow={false}/>
  </group>
  <Flame position={[-6.3,1.6,-1.5]} size={.22} reduced={p.reduced}/><Flame position={[6.4,1.9,-5.9]} size={.22} reduced={p.reduced}/>
  <pointLight position={[-3.136,2.226,-5.166]} color="#ffad57" intensity={12.28} distance={7.137}/><pointLight position={[-5.8,2,-1.6]} color="#ffbf6e" intensity={7} distance={8}/><pointLight position={[5.8,2.2,-5.2]} color="#ffbf6e" intensity={6} distance={8}/>
 </>;
}

// ── 8 · The Ferry of Names: a plank landing under a sky painted on wet stone; the ferryman waits at the moorings, warm light through the far arch ──
// Dock boards run across the landing, 0.3 m wide and staggered row by row.
const ferryFloor:Part[]=span(-5.25,6.45,.3).flatMap((z,k)=>span(-7.8+(k%2?1.2:0),6.6,2.4).map(x=>{const a=Math.max(x,-7.8),b=Math.min(x+2.4,6.6);return [(a+b)/2,-.065+rand(k*9+x)*.01,z,b-a-.03,.1,.27] as Part;}).filter(p=>p[3]>.3)),ferryPlinth:Part[]=[[-.6,-.36,.6,14.4,.46,12]];
const ferryPilings:Part[]=[...span(-7.2,6,1.2).map(z=>[6.75,-.5,z,.14,1,.14] as Part),...span(-7.2,6,1.2).map(x=>[x,-.5,6.75,.14,1,.14] as Part)];
const ferryBollards:Part[]=[[6.15,.3,-4.2,.16,.6,.16],[6.15,.3,-.6,.16,.6,.16],[6.15,.3,3,.16,.6,.16],[-3,.3,6.15,.16,.6,.16],[2.4,.3,6.15,.16,.6,.16]],ferryRopes:Part[]=[[6.6,.12,-3.4,.04,.04,1.8,.6],[6.6,.12,-1.4,.04,.04,1.8,-.6]];
const marketShore=Set3D.arrange(l=>{
 for(const x of [-9.759,-5.928,-2.097,1.734,5.565,9.396]){
  Set3D.archway(l,x,-1.111,-11.732,3.021,5.624,'#524958',.739);
  l.box('#462e3c',x,5.525,-11.93,3.879,1.283,.733);
  l.box('#805a51',x,4.887,-11.875,3.891,.26,.842);
  l.box('#b58453',x,5.119,-11.869,3.867,.112,.846);
  for(const k of [-1,0,1])l.glass('#ffaf66',x+k*.681,5.489,-11.549,.152,.416,.037);
  Set3D.lamp(l,x-1.854,1.926,-11.18,1.316,'#ffc784');
 }
 for(const s of [1,-1]){
  for(let i=0;i<5;i++){
   const z=-9.841+i*2.516,x=7.745*s;
   l.stem('#422a29',x,.516,z,.202,2.991);
   l.stem('#85502d',x,1.881,z,.251,.136);
   Set3D.lamp(l,x,1.979,z,1.536);
  }
 }
 for(let i=0;i<17;i++){
  const x=3.86,z=-5.82-i*.39;
  l.box('#856145',x,-.046,z,1.868,.107,.36,i*.311/13);
  if(i%3===1){
   for(const q of [-1,1]){
    l.stem('#5b3327',x+q*.922,-.091,z,.103,1.328);
    if(i>1)l.rod('#cc9a68',[x+q*.922,.4,z],[x+q*.922,.4,z+1.169],.027);
   }
  }
 }
 // Lanterns for the names that have made it across the water.
 for(let j=0;j<17;j++){
  const x=-6.81+j*.752,y=3.338+j*.202-2.001*Math.sin(j/17*Math.PI);
  l.rod('#b49978',[x,y,-9.794],[x+.752,3.54+j*.202-2.001*Math.sin((j+1)/17*Math.PI),-9.794],.029);
  if(j%2===0)Set3D.lamp(l,x,y-.667,-9.794,.969,j%4?'#ff8a56':'#ffdf9a');
 }
});
const ferryWalk:Part[]=[[3.866,-.127,-8.729,1.894,.116,6.359]],ferryWalkPosts:Part[]=[[3.011,-.4,-8,.1,.9,.1],[4.697,-.4,-8,.1,.9,.1]];
// Mail awaiting the crossing. Twine, letters and wet timbers share the dock batches.
const ferryMail=Set3D.arrange(l=>{
 for(let j=0;j<7;j++){
  const x=-6.143+(j%2===0?-.413:.412),z=-4.448+Math.floor(j/2)*1.017;
  const h=.58+rand(j+17)*.348;
  for(let n=0;n<5;n++)l.box(n%2?'#724634':'#875135',x+(n-2)*.143,h/2,z,.138,h,.829);
  for(const f of [-1,1]){
   l.box('#432823',x,h/2+.03,z+f*.423,.789,.132,.078);
   for(const b of [-1,1]){
    l.box('#754025',x+f*.352,h/2,z+b*.414,.073,h+.019,.075);
    l.box('#513128',x,h/2+b*(h/2-.06),z+f*.418,.831,.093,.104);
    l.box('#835331',x+f*.342,h/2+b*(h/2-.06),z,.116,.096,.88);
   }
   l.box('#ccb881',x+.229*f,h+.013,z,.022,.023,.842);
   l.box('#ccb881',x-.366,h*.5,z+.229*f,.022,h+.025,.022);
   l.box('#ccb881',x+.366,h*.5,z+.229*f,.022,h+.025,.022);
  }
  for(let k=0;k<3;k++)Set3D.letter(l,x,h+.038+.034*k,z,k*1.348+j,.89);
  l.box('#debb84',x+.392,h*.608,z,.017,.121,.259,0,-.18);
 }
 for(let i=0;i<5;i++)l.ring('#b89b68',-4.62,.027+i*.041,-4.538,.319+rand(i)*.061,true);
 for(const x of [-7.475,6.233]){
  for(let j=0;j<8;j++){
   const z=-4.58+j*1.402;
   l.stem('#613b2c',x,.106,z,.137,.973);
   l.stem('#ad7045',x,.59,z,.142,.031);
   for(let i=0;i<3;i++)l.ring('#af9767',x,.253+i*.046,z,.154,true);
   if(j<7){
    l.rod('#ac885e',[x,.377,z],[x,.249,z+.695],.031);
    l.rod('#ac885e',[x,.249,z+.695],[x,.377,z+1.402],.031);
   }
  }
 }
});
const ferryBarrels:Part[]=[[-6.3,0,4.4,.42,.42,.42]];
const ferryCurrent=current(.9,.004);
const ferryLamps:Lamp[]=[[2.6,1.5,7.6],[-3.8,1.5,7.4],[8.4,1.6,4.2],[-7.6,1.8,-8.2]];
// The painted sky: a curved wall of wet stone behind the landing, dusk-blue overhead fading to warm at the waterline.
function PaintedSky(){
 const geometry=useMemo(()=>{const g=new THREE.CylinderGeometry(13.5,13.5,14,48,12,true,PI*.72,PI*.98),c=new THREE.Color(),top=new THREE.Color('#1b2a4a'),mid=new THREE.Color('#3f5a78'),low=new THREE.Color('#c48a55'),pos=g.attributes.position,colors:number[]=[];
  for(let i=0;i<pos.count;i++){const t=(pos.getY(i)+7)/14;c.copy(low).lerp(mid,THREE.MathUtils.smoothstep(t,.02,.3)).lerp(top,THREE.MathUtils.smoothstep(t,.3,.85)).multiplyScalar(.9+rand(i)*.1);colors.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g;},[]);
 const material=useMemo(()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.15,side:THREE.BackSide}),[]);
 useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
 return <mesh position={[0,6.55,-.5]} geometry={geometry} material={material} raycast={noRaycast}/>;
}
const skyStars:Part[]=Array.from({length:90},(_,i)=>{const a=PI*.74+rand(i)*PI*.94,y=5+rand(i+300)*7.5,r=13.4;return [Math.sin(a)*r,y,Math.cos(a)*r-.5,.05+rand(i+9)*.06,.05+rand(i+9)*.06,.05] as Part;}),skyStrokes:Part[]=Array.from({length:9},(_,i)=>{const a=PI*.8+rand(i+50)*PI*.8,y=3+rand(i+60)*3.4,r=13.35;return [Math.sin(a)*r,y,Math.cos(a)*r-.5,2.4+rand(i+70)*2.6,.22,.05,a] as Part;}),skyMoon:Part[]=[[Math.sin(PI*1.12)*13.3,9.4,Math.cos(PI*1.12)*13.3-.5,.9,.9,.1]];
function FerryOfNames({p}:{p:P}){
 return <>
  <Basin plinth={ferryPlinth} color="#2f2820" water="#0b1120" edge="#a6aec6" reduced={p.reduced}/>
  <Tint parts={ferryFloor} colors={['#5b4a3a','#4f4033','#62503e','#463a2f','#6b5a47','#54473b']} roughness={.8}/>
  <Instances parts={ferryPilings} geometry={geo.cyl} color="#3b2d20" shadow={false}/><Instances parts={ferryWalk} color="#6a5137" jitter={.2} shadow={false}/><Instances parts={ferryWalkPosts} geometry={geo.cyl} color="#3b2d20" shadow={false}/>
  <group><Marks parts={ferryCurrent} color="#1d2b33" material={sheen('#1b2a33',.55)}/>{[[1.15,1.2],[2.3,2.34]].map(([a,b])=><mesh key={a} position={[0,.005,0]} rotation={[-PI/2,0,0]} material={decal('#82e2cc',.32)} raycast={noRaycast}><ringGeometry args={[a,b,40]}/></mesh>)}</group>
  <PaintedSky/>
  <Instances parts={skyStars} geometry={ball} color="#f4ead0" material={glow('#f4ead0',.85)} shadow={false}/><Instances parts={skyStrokes} color="#e3c49a" material={glow('#e3c49a',.18)} shadow={false}/><Instances parts={skyMoon} geometry={ball} color="#f6ecd2" material={glow('#f6ecd2',.9)} shadow={false}/>
  <group userData={{blocksLabels:true}}>
   <Solid ctx={p} parts={ferryBollards} geometry={geo.cyl} color="#3b2d20" radius={fixed(.2)}/><Instances parts={ferryRopes} geometry={geo.cyl} color="#9b8455" shadow={false}/>
   <Set3D.SetPieces layout={ferryMail}/><SolidKit ctx={p} url={K.barrel} parts={ferryBarrels} radius={fixed(.5)}/>
   <Landing reduced={p.reduced} drift={p.save?.scene.resolution!==undefined?.523:0} empty={!!p.save?.scene.boatLost}/>
   <Set3D.SetPieces layout={marketShore}/>
  </group>
  <Set3D.Halo at={[3.814,1.2,-13.329]} color="#ff9a4a" size={6.751}/>
  <Lamps at={ferryLamps} lit={2}/>
  <Set3D.Halo at={[3.949,1.673,-11.727]} color="#ff6a30" size={7.404}/>
  <Set3D.Halo at={[-3.482,2.528,-10.062]} color="#ff8646" size={4.842}/>
  <pointLight position={[1.591,2.137,-5.538]} color="#ff9770" intensity={8.475} distance={7.611}/><pointLight position={[4.4,1.8,-10.6]} color="#ff9045" intensity={12} distance={11}/>
 </>;
}

const ROOMS:Record<string,(props:{p:P})=>ReactElement>={'archive-1':SluiceStair,'archive-2':InkGarden,'archive-3':BellIndex,'archive-4':FloodedInfirmary,'archive-5':WitnessVault,'archive-6':GlassCauseway,'archive-7':KeeperOfDebts,'archive-8':FerryOfNames};
export default function DrownedArchive(props:RoomProps){if(props.save?.journey&&props.save.journey.stage!=='road')return <ArchiveCrossing journey={props.save.journey} reduced={props.reduced}/>;const Room=ROOMS[props.scene]??SluiceStair;return <Room key={props.scene} p={props}/>;}

const stacks=Set3D.arrange(l=>{
 const {timber,oak,brass}=Set3D;
 for(let i=-3;i<3;i++){
  const x=i*1.48;
  l.box(timber,x,1.82,-4.91,1.46,3.64,.46);
  for(let j=0;j<5;j++){
   const y=j*.672+.19;
   l.box(oak,x,y,-4.59,1.452,.113,.55);
   l.box(timber,x-.695,y+.33,-4.6,.073,.672,.51);
   for(let k=0;k<9;k++){
    const X=x-.565+k*.142,h=.33+rand(56+i*127+j*12+k)*.217;
    if(j===2&&k>=5)continue;
    l.box(['#844b32','#80382b','#406574','#6c5033','#90663a','#685366'][(i+6+j+k)%6],X,y+.062+h/2,-4.41,.134,h,.257);
    l.box(brass,X,y+.112,-4.276,.141,.02,.01);
   }
   if(j===2)Set3D.lamp(l,x+.376,y+.052,-4.45,.82,'#85fdce');
  }
  l.box(brass,x,3.57,-4.58,1.46,.066,.54);
 }
});
const slip=Set3D.arrange(l=>{
 const {timber,oak,brass}=Set3D;
 for(const s of [-1,1]){
  l.stem(timber,-1.15+s*2.74,-.45,-2.14,.148,2.4);
  l.stem(brass,-1.15+s*2.74,.64,-2.14,.166,.096);
  Set3D.lamp(l,-1.15+s*2.74,.735,-2.14,1.09,'#8bf4e0');
 }
 for(let i=-3;i<3;i++)for(let r=0;r<3;r++){
  const x=i*3.91,z=-8.41-r*3.24;
  Set3D.archway(l,x,-2,z,3.06,5.14+r*.75,'#406777',1.03);
  for(const side of [-1,1])l.glass('#68c4c3',x+side*1.7,.56,z+.54,.078,2.44,.069);
  Set3D.lamp(l,x,1.83,z,.95,'#77f6e7');
  l.rod(brass,[x,2.48,z],[x,3.54+r*.75,z],.017);
 }
});
// The list rests across the stern benches. Its written face turns towards the
// quay when Anja rigs it as a sail. The same names transfer to the paper rubbing.
function passengerList(paper=false){return Set3D.arrange(l=>{
 const h=paper?.014:.164;
 l.box(paper?'#e7ce9a':'#8b8374',0,h/2,0,1.574,h,.988);
 l.box(paper?'#f3ddaf':'#b5aa8c',0,h+.007,0,1.466,.016,.875);
 for(const s of [-1,1])l.box('#72472f',s*.656,h+.017,0,.015,.009,.803);
 for(let i=0;i<5;i++)for(let n=-1;n<=1;n++){
  const w=.19+rand(i*3+n)*.153;
  l.box('#333039',n*.411-.154+w/2,h+.019,-.29+i*.118,w,.009,.032);
 }
 l.box('#78422a',0,h+.019,.31,.697,.009,.043);
 l.stem('#9a3728',.516,h+.035,.306,.089,.041);
 l.stem('#d6974c',.516,h+.059,.306,.049,.014);
});}
const sealPlate=passengerList(),rubbing=passengerList(true);
const lashings=Set3D.arrange(l=>{
 for(const x of [-1.691,-.462]){
  l.box('#4a3127',x,.504,-.04,.127,.343,1.147);
  for(const z of [-.6,.524])l.rod('#dbb27b',[x,.866,z],[x,.384,z],.023);
  l.rod('#dbb27b',[x,.866,-.6],[x,.866,.524],.023);
 }
});
const sternLight=Set3D.arrange(l=>{
 l.stem(Set3D.timber,-2.088,.693,-.533,.063,.823);
 for(let i=0;i<4;i++)l.stem('#d1a871',-2.088,.932+i*.043,-.533,.072,.038);
 Set3D.lamp(l,-2.088,1.105,-.533,.847,'#ffe8a9');
});
const mapTable=Set3D.arrange(l=>{
 Set3D.woodTable(l,0,0,2.16,.96,.883);
 l.box('#e3c686',0,.902,-.062,1.583,.023,.744);
 for(const s of [-1,1])l.stem('#e8ca99',s*.817,.943,-.06,.068,.842,Math.PI/2);
 for(let i=0;i<7;i++)for(let j=0;j<3;j++)if(i!==3)l.box(i%2?'#a46d39':'#905739',-.64+i*.204,.919,-.32+j*.234,.157,.011,.178,0);
 l.box('#142838',-.021,.927,-.043,.072,.014,.656,.1);
 Set3D.lamp(l,-.942,.884,-.28,.79);
});
const platen=Set3D.arrange(l=>{
 const {timber,oak,brass}=Set3D;
 Set3D.woodTable(l,0,0,1.97,1.28,.83);
 for(const s of [-1,1]){
  l.box(timber,s*.828,1.66,0,.192,1.75,.282);
  for(const h of [1.04,2.16])l.box(brass,s*.828,h,0,.209,.087,.306);
 }
 l.box(oak,0,2.34,0,2.14,.21,.369);
 l.box(brass,0,.864,.012,1.38,.058,.884);
 l.stem(brass,0,1.963,0,.127,1.717);
 for(let i=0;i<10;i++)l.stem('#583624',0,1.57+i*.111,0,.151,.037);
 l.rod(timber,[-.72,2.74,-.14],[.72,2.74,.14],.055);
 l.box(timber,0,1.443,0,1.17,.24,.778);
 l.box('#c0a16c',0,1.304,0,1.25,.06,.84);
 // Support the same sloped plate while the imported press loads.
 l.box('#875237',-.191,.984,.366,1.22,.218,1.36,0,.098);
});
const printLamp=Set3D.arrange(l=>{
 l.rod(Set3D.iron,[-.83,1.983,-.684],[-.83,1.983,.016],.034);
 l.rod(Set3D.iron,[-.83,1.983,0],[-1.163,1.983,.266],.034);
 l.rod(Set3D.brass,[-1.163,1.983,.266],[-1.163,1.844,.266],.018);
 Set3D.lamp(l,-1.163,1.323,.266,.81,'#ffce81');
});
// A street through two rows of houses. Keep the blocks and the ink together
// in the tilted platen's frame, so the impression can lift off in one piece.
const streetPlate=Set3D.arrange(l=>{
 l.box('#ad5735',0,0,0,.929,.028,1.184);
 l.box('#ed995a',0,.016,0,.886,.009,1.139);
 for(const s of [-1,1])for(const j of [-1,1])l.stem('#663e32',s*.403,.026,j*.525,.021,.018);
});
const streetPlan=Set3D.arrange(l=>{
 l.box('#efd8aa',0,.009,0,.749,.015,1.012);
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const z=(i-1.5)*.22,w=.114+rand(i*7+s)*.108;
  l.box('#a25839',s*(.297-w/2),.019,z,w,.009,.174);
  l.box('#633828',s*.308,.019,z,.016,.009,.197);
 }
 l.box('#936342',0,.019,0,.019,.009,.887);
 l.box('#936342',0,.019,0,.592,.009,.016);
});
const strike=Set3D.arrange(l=>{
 for(const s of [-1,1])l.box('#1a1820',0,.029+s*.001,0,.917,.011,.076,s*.963);
});
const prints=Set3D.arrange(l=>{
 for(let i=0;i<5;i++){
  const x=-2.107+i*.451,y=.009+.007*i,z=-1.393+rand(i)*.374,a=(rand(31+i)-.5)*1.3;
  l.box('#dec392',x,y,z,.463,.009,.394,a);
  for(const s of [-1,1])l.box('#231f25',x,y+.006+s*.001,z,.38,.007,.039,s*.744+a);
 }
});
const slurry=Set3D.arrange(l=>{
 for(let i=0;i<18;i++){
  const a=i*2.4,d=Math.sqrt(i)*.135;
  l.put('disc',i%3?'#9d937d':'#776f63',[Math.cos(a)*d,.007+i*.001,Math.sin(a)*d*.58,.32,.01,.189,a],'distant');
 }
 // The apple traced in the pulp, with a short stem and a single leaf.
 for(const s of [-1,1])l.put('disc','#493438',[s*.091,.028,0,.159,.01,.246,-s*.319],'distant');
 l.box('#493438',.01,.028,-.207,.047,.008,.268,.214);
 l.put('disc','#493438',[.114,.028,-.26,.12,.01,.055,-.311],'distant');
});
function SaltPress({journey,reduced}:{journey:Journey;reduced:boolean}){
 const taken=journey.stage==='result',result=taken?journey.history.at(-1)?.result:undefined;
 return <>
  <Set3D.Flywheel reduced={taken||reduced} position={[.344,1.093,-2.19]} radius={.402}/>
  <StudioProp slot="copper-press" position={[-.91,0,-2.894]} rotation={.32} height={2.774}>
   <group position={[-.91,0,-2.894]} rotation-y={.32}><Set3D.SetPieces layout={platen}/></group>
  </StudioProp>
  <group position={[-.91,0,-2.894]} rotation-y={.32}>
   <Set3D.SetPieces layout={printLamp}/><Set3D.Halo at={[-1.163,1.537,.266]} color="#ff9d4c" size={1.57}/>
   {/* At game scale the copper bed has y = 1.132 - .0988z in local metres. */}
   <group position={[-.267,1.105,.386]} rotation-x={.0984}>
    {result!=='both'&&<Set3D.SetPieces layout={streetPlate}/>}
    {!taken&&<group position={[0,.023,0]}>
     <Set3D.SetPieces layout={streetPlan}/>
     <group rotation-y={journey.stage==='setback'?-.22:0}><Set3D.SetPieces layout={strike}/></group>
    </group>}
   </group>
  </group>
  {!taken&&<Set3D.SetPieces layout={prints}/>}
  {result==='proof'&&<group position={[-.96,.002,-1.048]} rotation-y={1.313}><Set3D.SetPieces layout={streetPlan}/></group>}
  {result==='both'&&<group position={[-.96,.014,-.979]} rotation-y={1.421}>
   <Set3D.SetPieces layout={streetPlate}/><group position={[0,.023,0]}><Set3D.SetPieces layout={streetPlan}/></group>
  </group>}
  {result==='lost'&&<group position={[-.96,0,-1.048]}><Set3D.SetPieces layout={slurry}/></group>}
 </>;
}
const drawer=Set3D.arrange(l=>{
 const {brass}=Set3D;
 Set3D.woodTable(l,-.86,-2.82,2.49,1.18,.82);
 for(const x of [-1.819,.111]){
  l.stem(brass,x,1.761,-2.81,.066,1.88);
  l.ring(brass,x,2.78,-2.81,.123);
 }
 for(let i=0;i<13;i++)l.stem(brass,-1.759+.15*i,1.744,-3.27,.034,1.844);
 for(const h of [.95,2.61])l.box(brass,-.86,h,-3.31,2.04,.097,.14);
 l.box('#734537',-.84,.952,-2.15,1.13,.192,.582);
 l.stem('#b4a16d',-.84,.934,-1.843,.074,.119,PI/2);
 Set3D.volume(l,-1.47,.824,-2.73,'#654325');
 l.put('stone','#5ae6ca',[-.831,1.21,-2.112,.14,.192,.13]);
 l.stem('#66bda9',-.831,1.405,-2.112,.069,.154);
 l.stem('#bc8763',-.831,1.5,-2.112,.066,.053);
});
const copies=(['wing','hand','key'] as const).map(sign=>Set3D.arrange(l=>{
 l.box('#755139',0,-.02,-.051,1.13,.709,.079);
 l.box('#f2deb0',0,0,0,1.09,.683,.046);
 for(const i of [-1,1]){
  l.box('#a47944',.276*i,.17,.028,.613,.02,.009,0,0,.531*i);
  l.box('#c29353',.276*i,-.17,.028,.613,.014,.009,0,0,-.531*i);
  l.box('#992d2b',i*.086,-.232,.038,.118,.389,.024,0,0,i*.22);
 }
 l.stem('#781b22',0,0,.067,.303,.091,Math.PI/2);
 l.ring('#ea9654',0,0,.113,.255);
 impression(l,sign,0,0,.135);
}));
const roost=Set3D.arrange(l=>{
 const {timber,oak}=Set3D;
 for(let i=-4;i<=3;i++){
  if(i===0||i===-1)continue;
  const x=i*.851-.36;
  l.box(timber,x,1.54,-3.96,.846,3.07,.37);
  for(let j=0;j<4;j++){
   const y=.26+j*.72;
   l.box(oak,x,y,-3.677,.875,.09,.664);
   l.box(oak,x+.417,y+.352,-3.659,.058,.72,.68);
   Set3D.letter(l,x,y+.068,-3.59,rand(i+j)*.45,1.18);
  }
 }
 Set3D.archway(l,-.79,0,-3.854,1.935,3.34,'#788783');
 l.box(oak,-.832,1.273,-3.548,2.525,.136,1.21);

 Set3D.lamp(l,-1.808,1.341,-3.171,1.31);
});
const raisedHatch=Set3D.arrange(l=>{
 const {timber,oak,brass}=Set3D;
 // One palm on the sill and one under the raised lid.
 for(const s of [-1,1]){
  l.box(timber,s*.516,.131,.056,.147,.375,1.016);
  l.box(timber,s*.536,.593,.06,.126,.571,1.031);
  l.box(oak,s*.538,.882,.062,.157,.102,1.061);
  for(const h of [.36,.762]){
   l.box('#403737',s*.476,h,.451,.142,.093,.048);
   l.stem(brass,s*.476,h,.478,.028,.027,PI/2);
  }
  l.rod(brass,[s*.524,.907,-.43],[s*.524,1.526,.371],.038);
  l.rod(oak,[s*.525,.925,-.411],[s*.525,1.598,-.039],.046);
 }
 l.box('#40291d',0,.242,.394,1.141,.168,.078);
 l.box(brass,0,.724,.45,.158,.172,.037);
 l.box(oak,0,.901,.371,1.167,.085,.111);
 // The lid is propped to one side so we see the pilot through the hatch.
 l.box(oak,-.51,1.528,.371,.381,.087,.126);
 for(let j=0;j<6;j++)l.box(j%2?oak:timber,-.665,1.009+.099*j,-.365+.129*j,.41,.085,.173,0,-.635);
 for(let j=0;j<7;j++)l.box(j%2?oak:timber,-.49+j*.164,.574,.397,.161,.554,.076);
 l.ring(brass,0,.748,.459,.085);
});
// Shallow, broken arcs sit at the waterline even when the hull rocks.
const waveArc=new THREE.RingGeometry(.974,1,16,1,-.607,1.214).rotateX(-PI/2);
const wake:Part[]=[[-.25,0,-.036,1.174,1,3.418,-PI/2],[.631,0,-.063,1.349,1,2.213,-PI/2],
 [-.303,0,-.116,1.162,1,3.346,PI/2],[-.384,0,-.152,1.335,1,2.209,PI/2],
 [1.135,0,-.174,1.165,1,1.504,.118],[-1.254,0,-.033,1.248,1,1.756,PI]];
const afterWake:Part[]=Array.from({length:9},(_,i)=>[0,0,0,.69+i*.202,1,.59+i*.144,i*2.38]);
function BoatWake({sunk=false,surge=false}:{sunk?:boolean;surge?:boolean}){
 return <Marks parts={sunk?afterWake:wake} geometry={waveArc} color="#b2f9e6" opacity={surge?.79:.408}/>;
}
/** The whole company shares the lift, drift and roll of the hull. Only the
 * wake stays level. A restored voyage starts out in the channel. */
function CrossingFerry({reduced,waterline,bound,surge,sail=false,resumed=false,children}:{reduced:boolean;waterline?:number;bound?:boolean;surge?:boolean;sail?:boolean;resumed?:boolean;children?:ReactNode}){
 const track=useRef<THREE.Group>(null),vessel=useRef<THREE.Group>(null);
 const departing=!!children,elapsed=useRef(resumed||reduced?2:0);
 useFrame(({clock},dt)=>{
  if(!vessel.current||!track.current)return;
  const t=reduced?0:clock.elapsedTime;
  if(departing){
   elapsed.current=reduced?2:Math.min(2,elapsed.current+Math.min(dt,.08));
   const p=elapsed.current/2,k=p*p*(3-2*p);
   track.current.position.set(landing.x+(channel.x-landing.x)*k,0,landing.z+(channel.z-landing.z)*k);
   track.current.rotation.y=.12+.13*Math.sin(Math.PI*p);
  }
  const lift=departing?.073-.073*Math.exp(-4*elapsed.current)*Math.cos(11*elapsed.current):0;
  vessel.current.position.y=-.563+lift+Math.sin(t*1.7)*.038;
  vessel.current.rotation.z=Math.sin(t*.83)*.014;
 });
 return <group ref={track} position={[landing.x,0,landing.z]} rotation-y={.12}>
  {waterline!==undefined&&<group position={[0,waterline+.013,0]} rotation-y={.1}><BoatWake surge={surge}/></group>}
  <group ref={vessel}>
  <StudioProp slot="archive-ferry" position={[0,0,0]} rotation={.1} height={1.61}>
   <group scale={1.56}><Boat position={[0,0,0]} ry={1.57} list={.05}>
    {[-1.14,.14].map(z=><mesh key={z} position={[0,.34,z]} scale={[1,.064,.32]} geometry={geo.box} material={mat('#6e5338')}/>)}
    <mesh position={[0,.79,-1.35]} scale={[.08,1.46,.08]} geometry={geo.cyl} material={mat('#514238')}/>
   </Boat></group>
  </StudioProp>
  <group rotation-y={.1}>
   <Set3D.SetPieces layout={sternLight}/>
   <Set3D.Halo at={[-2.088,1.324,-.533]} color="#ffb960" size={2.04}/>
   {bound&&<>
    <Set3D.SetPieces layout={lashings}/>
    <group position={[-1.076,.669,-.04]}><Set3D.SetPieces layout={sealPlate}/></group>
   </>}
   {sail&&<group position={[-1.475,1.388,-.39]} rotation-x={PI/2} scale={[.74,1,1.474]}><Set3D.SetPieces layout={sealPlate}/></group>}
   {children}
  </group>
 </group></group>;
}
export function Farewell({reduced,sail,resumed,wreck,children}:{reduced:boolean;sail:boolean;resumed:boolean;wreck:boolean;children:ReactNode}){
 if(wreck)return <group position={shoal} rotation-y={.18}><Stranded reduced={reduced}>{children}</Stranded></group>;
 return <CrossingFerry reduced={reduced} waterline={-.42} sail={sail} resumed={resumed}>
  <group position={[.2,.33,0]} rotation-y={.22} scale={.95}>{children}</group>
  <Passengers reduced={reduced} sail={sail}/>
 </CrossingFerry>;
}
function ArchiveCrossing({journey,reduced}:{journey:Journey;reduced:boolean}){
 const {location,stop,guest,stage,history}=journey;
 const stamp=journey.delivery&&'mark' in journey.delivery?journey.delivery.mark:undefined;
 const loft=stop==='roost',press=location==='press',sel=guest?.name==='Archivist Sel',dock=!loft&&!press&&!sel;
 const taken=stage==='result',last=taken?history.at(-1)?.result:undefined;
 const sunk=last==='proof'||last==='lost',aboard=location==='barge'&&!taken;
 return <>
  <Set3D.Water reduced={reduced} y={-.42} color={dock?'#10384a':undefined}/>
  <group position={[0,0,dock?3.135:0]}><CrossingFloor chapter={2} boards={dock||loft}/></group>
  {dock?<><Set3D.SetPieces layout={slip}/>
   {sunk?<group position={[landing.x,-.407,landing.z]}><BoatWake sunk/></group>:
    !taken&&<CrossingFerry reduced={reduced||aboard} waterline={-.42} bound={aboard} surge={stage==='setback'}/>}
   {last==='proof'&&<group position={[-1.133,.002,-1.674]} rotation-y={.067}><Set3D.SetPieces layout={rubbing}/></group>}
   {aboard&&<group position={[-.844,.042,-4.26]} rotation-y={.25} scale={.95}><Set3D.SetPieces layout={raisedHatch}/></group>}
   {!location&&!guest&&<group position={[-1.13,0,-1.856]} rotation-y={.18}><Set3D.SetPieces layout={mapTable}/></group>}
   <pointLight position={taken&&!sunk?[channel.x-2.16,1.33,channel.z+.31]:[-3.196,1.272,-4.316]} color={sunk?'#70e9d6':'#ffb561'} intensity={5.47} distance={5.1}/>
  </>:loft?<><Arcade chapter={2}/><Set3D.SetPieces layout={roost}/>
   <WritingDesk at={[-2.89,0,-1.6]} yaw={1.35}/>
   {stamp?<group position={[-.528,1.696,-3.16]} rotation={[-.275,.254,0]}>
    <Set3D.SetPieces layout={copies[stamp==='wing'?0:stamp==='hand'?1:2]}/>
   </group>:<Set3D.PostBird at={[-.985,1.35,-3.241]} reduced={reduced}/>}
   <Set3D.Halo at={[-1.78,1.65,-3.14]} size={1.9}/>
  </>:<>
   <Arcade chapter={2}/><Set3D.SetPieces layout={stacks}/>
   <StudioProp slot="archive-cabinet" position={[-3.435,0,-2.543]} rotation={-PI/2+.74} height={1.21}><WritingDesk at={[-3.43,0,-2.52]} yaw={1.28}/></StudioProp>
   {sel?<><Set3D.SetPieces layout={drawer}/><Set3D.Halo at={[-.831,1.21,-2.112]} color="#6de8ed" size={1.77}/></>:<SaltPress journey={journey} reduced={reduced}/>}
  </>}
  <StudioProp slot="archive-lantern" position={[-2.235,0,-.48]} height={.768} rotation={.42}><Candlelight at={[-2.235,0,-.48]} reduced={reduced}/></StudioProp>
  <pointLight position={[-1.97,.79,-.31]} color="#ffc273" intensity={3.73} distance={3.8}/>
  <pointLight position={[1.57,1.72,-2.884]} color="#66dcff" intensity={6.63} distance={5.6}/>
 </>;
}
