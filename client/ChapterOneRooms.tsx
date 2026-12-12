import {useEffect,useMemo,useRef} from 'react';
import {Sparkles} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {Journey} from '../shared/journey';
import StudioProp,{StudioGrove} from './StudioProp';
import {courierSeat} from './echo-formation';
import {fitCellDoor,hingeX,sill,uprights} from './prison-grille';
import {Overlook,Roofline} from './rooms/Briarwatch';
import {arrange,SetPieces,Halo,Water,Flywheel,brass,timber,iron,oak,lamp,letter,woodTable,archway} from './rooms/SetPieces';
import {CrossingFloor,Candlelight,Arcade,Balustrade} from './rooms/CrossingFloor';
import {GroundPaint,StoneSlabs} from './rooms/StoneSurface';
import {Model,TintedKit,Prop,Instances,Flame,WallTorch,chain,mat,decal,geo,noRaycast,rand,smooth,type Part} from './rooms/kit';

// Each Chapter I room owns its layout. Server anchors map to world (x,0,-y); the curated
// tactical footprint is ±5.4 (nine 1.2 m cells), so solid shells stay outside it and floors
// stay at or below y=0. The camera sits in +x/+z, so that side stays low.

// ── Broken Approach: an exterior hillside in rain ──
export function groundHeight(x:number,z:number){
 const n=Math.sin(x*.55+z*.31)*.5+Math.sin(x*.21-z*.47)*.6,edge=8.6+Math.sin(x*.45)*.7;
 const hill=smooth(-z,5.8,8.8)*(5.2+n)+smooth(-z,9,17)*3,west=smooth(-x,9.5,18)*(2+n*.6),east=smooth(x,10.5,16)*(3+n*.5),drop=smooth(z,edge,edge+1.3)*9;
 // Continue the trench through the hill under the vault.
 const well=(1-smooth(Math.abs(x),1.2,1.65))*smooth(-z,5.39,6.08)*(1-smooth(-z,9.62,10.59));
 return hill-well*(hill+2.21)+west-east-drop+n*.3*Math.max(smooth(Math.abs(x),8,10),smooth(-z,5.4,6.6),smooth(z,7.4,8.4));
}
function Hillside(){
 const geometry=useMemo(()=>{
  const g=new THREE.PlaneGeometry(72,64,120,112).rotateX(-Math.PI/2),p=g.attributes.position,shade=new THREE.Color(),colors:number[]=[],shadow=new THREE.Color('#485369');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),y=groundHeight(x,z);
   p.setY(i,y);
   const margin=Math.min(1,.24*Math.abs(y));
   shade.set('#f4f5ff').lerp(shadow,margin);
   colors.push(shade.r,shade.g,shade.b);
   g.attributes.uv.setXY(i,.5+(x-.65)/17.8,.5-(z-y*.87-2)/17.8);
  }
  g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
 },[]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} receiveShadow raycast={noRaycast}><GroundPaint paint="hillside" color="#f4f5ff" fallback="#566343"/></mesh>;
}
const pines:[number,number,number][]=[[-7.4,-2,1.1],[-8.6,1.6,1.3],[-7.2,4.8,1],[-9.8,-4.8,1.2],[-11.2,3.8,1.4],[-6.4,-7.6,1.1],[-3.4,-9.8,1.2],[4.6,-8.8,1.3],[7.4,-6.6,1.1],[9.6,-3.4,1.2],[11.8,-7.4,1.4],[-12.6,-.8,1.3],[-4.8,-12.6,1.5],[1.4,-13,1.3],[8.2,-11.8,1.4],[-9.4,8.4,1.1]];
const grove:Part[]=pines.map(([x,z,s],i)=>[x,groundHeight(x,z)-.09,z,s*3.8,s*4.52,s*3.8,i*1.33]);
const trunks:Part[]=pines.map(([x,z,s])=>[x,groundHeight(x,z)+.8*s,z,.2*s,1.6*s,.2*s]);
const needles:Part[]=pines.flatMap(([x,z,s],i)=>[1.7,2.5,3.2].map((h,k)=>[x,groundHeight(x,z)+h*s,z,(1.5-k*.35)*s,1.6*s,(1.5-k*.35)*s,i+k] as Part));
const hillRocks:Part[]=Array.from({length:48},(_,i)=>{const a=rand(i)*Math.PI*2,r=7.2+rand(i+40)*9,x=Math.cos(a)*r,z=Math.sin(a)*r*.9-2,s=.25+rand(i+80)*.75;return [x,groundHeight(x,z)+s*.3,z,s*1.3,s,s*1.1,i,rand(i+9),0] as Part;}).filter(([x,,z])=>!(Math.abs(x)<7.5&&z>-6.5&&z<9)&&!(x>3&&z>3));
// Small plants at the tree line and around the camp leave the combat footprint clear.
const fringe:Part[]=Array.from({length:188},(_,i)=>{
 const radius=6.3+rand(i+41)*5.1,angle=rand(i+200)*Math.PI*2;
 const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius,h=.53+rand(i+21)*.79;
 return [x,groundHeight(x,z)-.03,z,h,h,h,i] as Part;
}).filter(([x,,z])=>(Math.abs(x)>6||z>5.85||z< -6.4)&&!(Math.abs(x)<2.4&&z<0));
const undergrowth:Part[]=pines.flatMap(([px,pz],n)=>[0,1,2].map(i=>{
 const x=px+Math.cos(i*2+n),z=pz+Math.sin(i*2+n),s=1.4+rand(n*21+i)*1.35;
 return [x,groundHeight(x,z)-.14,z,s,s,s,i+n] as Part;
})).filter(([x,,z])=>Math.abs(x)>6.1||z< -6.7);
const approachSteps:Part[]=[[0,.02,-4.95,2.3,.08,.5],[0,.01,-5.4,2.1,.06,.45]];
const relayRuin:Part[]=[[-2.4,groundHeight(-2.4,-10.4)+1.2,-10.4,3.2,2.4,.7,.1],[1.6,groundHeight(1.6,-10.8)+.8,-10.8,2.2,1.6,.7,-.15],[-.4,groundHeight(-.4,-10.6)+.25,-9.8,1.4,.5,1,.4]];
// Carry the painted stone surface from the underground piers through the lintel.
const relayPiers:Part[]=[-1,1].flatMap(s=>Array.from({length:6},(_,j)=>[
 [s*1.553,.245+j*.491,-5.77,.766,.483,1.234] as Part,
 [s*2.23,.238+j*.451,-5.97,.708,.439,.836,.214*s] as Part,
]).flat());
function Rain({reduced}:{reduced:boolean}){
 const lines=useMemo(()=>{
  const n=845,p=new Float32Array(n*12),colors=new Float32Array(n*16);
  for(let i=0;i<n;i++){
   const x=-16+rand(i)*32,y=rand(i+999)*12,z=-14+rand(i+555)*27,len=.18+rand(i+325)*.38;
   for(let j=0;j<2;j++){
    const top=y+12*j,index=i*2+j;
    p.set([x,top,z,x+.135*len,top-len,z+.084*len],index*6);
    colors.set([.68,.83,1,0,.78,.89,1,.15+rand(i+147)*.32],index*8);
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(colors,4));
  const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));l.raycast=noRaycast;l.frustumCulled=false;return l;
 },[]);
 useEffect(()=>()=>{lines.geometry.dispose();(lines.material as THREE.Material).dispose();},[lines]);
 useFrame(({clock})=>{lines.position.y=reduced?-4:-((clock.elapsedTime*11)%12);});
 return <primitive object={lines}/>;
}
// The hillside is cut away under successive arches, revealing real steps below grade.
const relayMouth=arrange(l=>{
 for(let i=0;i<4;i++)archway(l,0,-.64*i-.31,-5.789-i*1.111,2.34,3.56,i?'#595b5b':'#8c8071',1.138);
 for(let i=0;i<12;i++){
  const z=-5.579-i*.318;
  l.box(i<3?'#928676':'#68655d',0,-.118-i*.162,z,2.384,.223,.321);
  l.box('#a58759',0,-.037-i*.162,z+.151,2.342,.057,.044);
 }
 l.box('#111c23',0,.22,-9.417,2.531,5.211,.26);
 for(const side of [-1,1]){
  for(const y of [.145,2.81]){
   l.box('#615754',side*1.56,y,-5.77,.891,.197,1.337);
   l.box('#977d53',side*1.56,y+.071,-5.77,.912,.039,1.358);
  }
  for(let i=0;i<23;i++){
   const x=side*(1.14+rand(i+87)*.88),z=-5.19-rand(95+i)*.72;
   l.put('stone',i%3?'#485637':'#687749',[x,3.033+rand(i)*.048,z,.211,.084,.181,i]);
  }
  for(let j=0;j<3;j++){
   const base=side*(1.8+j*.07);
   for(let k=0;k<8+j*3;k++){
    const x=base+Math.sin(k*.8+j)*.071;
    l.put('stone',k%2?'#395531':'#647240',[x,2.995-k*.068,-5.073,.097,.079,.061,k,0,Math.sin(k)*.67]);
   }
  }
  l.box('#a18f74',side*1.563,2.932,-5.78,.951,.166,1.4);
  for(let i=0;i<74;i++){
   const f=rand(i+23),x=side*(1.613+rand(i+443)*2.67),z=-5.48+rand(i+16)*1.92;
   l.put('stone',i%3?'#66685c':'#927c55',[x,.005,z,.046+f*.086,.018+f*.043,.032+f*.071,i]);
  }
 }
 l.stem('#574438',0,3.044,-5.139,.32,.188,Math.PI/2);
 l.ring(brass,0,3.044,-5.034,.259);l.stem(brass,0,3.044,-5.032,.103,.052,Math.PI/2);
 for(let i=0;i<7;i++){
  const t=i*2*Math.PI/7;
  l.box('#e4ba67',.188*Math.sin(t),3.044+.188*Math.cos(t),-5.019,.039,.092,.054,0,0,-t);
 }
});
const tracks=arrange(l=>{
 for(let i=0;i<14;i++){
  const even=i%2?1:-1,x=-2.952+i*.196+even*.117,z=-.406-i*.304;
  const color=i%3?'#4e3c30':'#60473b',dir=-.51+even*.161;
  l.box(color,x,.008,z,.118,.011,.149,dir);
  l.box(color,x-.067,.007,z+.121,.089,.01,.078,dir);
 }
 for(const side of [-1,1])for(let i=0;i<10;i++)l.box('#4c392f',-4.23+side*.62+i*.213,.012,-.491-i*.337,.062,.009,.419,-.55);
});
function Sconce({x,y,z,reduced,yaw=0}:{x:number;y:number;z:number;reduced:boolean;yaw?:number}){
 return <group position={[x,y,z]} rotation-y={yaw}>
  <StudioProp slot="relay-sconce" position={[0,0,.251]} height={.964} rotation={-Math.PI/2}>
   <Prop file="Torch_Gq38E7hFZw.glb" position={[0,0,.383]} height={.973}/>
  </StudioProp>
  <Flame size={.91} position={[0,1.024,.419]} reduced={reduced}/><Flame size={.625} position={[-.083,1.063,.434]} reduced={reduced}/>
  <Halo at={[0,1.113,.458]} size={2.74}/>
  <pointLight position={[0,1.19,.794]} intensity={10.5} distance={6.83} color="#ffa64f"/>
 </group>;
}
function BrokenApproach({reduced}:{reduced:boolean}){
 const tarp=mat('#a15c35'),wood=mat('#54351f');
 return <>
  <Hillside/>
  <TintedKit url="/assets/env/kenney-nature-kit/plant_flatTall.glb" parts={fringe} tint="#9cac79" shadow={false}/>
  <TintedKit url="/assets/env/kenney-nature-kit/plant_bushLarge.glb" parts={undergrowth} tint="#98c696" shadow={false}/>
  <SetPieces layout={tracks}/>
  <pointLight position={[.12,.65,-6.552]} intensity={4.68} distance={4.9} color="#64cece"/>
  <group userData={{blocksLabels:true}}><StoneSlabs parts={relayPiers} color="#786c5f" jitter={.31}/><SetPieces layout={relayMouth}/></group>
  {[-1,1].map(s=><Sconce key={s} reduced={reduced} x={s*1.57} y={.77} z={-5.144}/>)}
  <group userData={{blocksLabels:true}}>
   <StudioGrove parts={grove}><Instances parts={trunks} geometry={geo.cyl} color="#574b37"/><Instances parts={needles} geometry={geo.cone} color="#1a4140" flat/></StudioGrove>
   <Instances parts={hillRocks} geometry={geo.rock} color="#6a6b62" flat/><StoneSlabs parts={relayRuin} color="#727166"/>
   <StudioProp slot="relay-cliff" position={[4.544,-.341,-6.051]} height={1.455} rotation={-1.584}/>
   <StudioProp slot="relay-cliff" position={[-4.566,-.366,-6.518]} height={1.364} rotation={-1.29}/>
   <StudioProp slot="slate-scree-apron" position={[-2.983,-.19,-5.118]} height={.685} rotation={.245}/>
   <StudioProp slot="slate-scree-apron" position={[3.218,-.137,-4.989]} height={.748} rotation={2.51}/>
   <StudioProp slot="pine-windswept" position={[5.03,0,-4.851]} height={4.423} rotation={3.311}/>
   <StudioProp slot="pine-windswept" position={[-6.32,0,.332]} height={3.83} rotation={.347}/>
   <StudioProp slot="briarwatch-belfry" position={[-5.68,groundHeight(-5.68,-6.08)-.13,-6.08]} height={4.2} rotation={.55}><Prop file="Column_wLubNpOTX4.glb" position={[-2.4,groundHeight(-2.4,-11.2)-.3,-11.2]} height={3.6}/></StudioProp><Prop file="Column_6y1EFzpRI9.glb" position={[1.2,groundHeight(1.2,-11.4)-.3,-11.4]} height={2.2}/>
   {/* Broken supply cart beside the tracks: one wheel lies in the mud. */}
   <StudioProp slot="broken-supply-cart" position={[-4.28,-.01,-.76]} height={1.45} rotation={1.08}>
   <group position={[-3.94,.04,-.61]} rotation={[.08,.6,.16]}>
    <Model url="/assets/env/kenney-fantasy-town/cart.glb" position={[0,-.13,0]} height={1.13}/>
   </group>
   <mesh position={[-2.76,.07,.9]} rotation={[-Math.PI/2,0,.4]}><torusGeometry args={[.43,.059,6,16]}/><meshStandardMaterial color="#62462c"/></mesh>
   </StudioProp>
   <Prop file="Crate_SfJtdV8GDr.glb" position={[-4.6,0,1]} height={.55} rotation={.5}/><Prop file="Barrel_ONdghDBByN.glb" position={[3.4,0,-1.6]} height={.9}/>
   {/* Sheltered camp: a lean-to east of the fire, sloping away so neither camera loses the party behind it. */}
   <StudioProp slot="wayfarer-shelter" position={[3.5,0,.48]} height={1.5} rotation={-.58}>
   {[.5,1.9].map(z=><mesh key={z} position={[3,.75,z]} material={wood} castShadow><cylinderGeometry args={[.05,.06,1.5,6]}/></mesh>)}
   <mesh position={[3.45,.8,1.2]} rotation={[0,0,-1]} material={tarp} castShadow><boxGeometry args={[1.7,.04,1.7]}/></mesh>
   <mesh position={[2.6,.12,2.1]} rotation={[0,.3,Math.PI/2]} material={tarp}><cylinderGeometry args={[.16,.16,1.2,8]}/></mesh>
   </StudioProp>
   <group position={[2.3,0,-4.4]} rotation={[0,-.35,0]}><mesh position={[0,.75,0]} material={wood} castShadow><boxGeometry args={[.1,1.5,.1]}/></mesh><mesh position={[.28,1.3,0]} rotation={[0,0,-.1]} material={wood}><boxGeometry args={[.75,.24,.05]}/></mesh></group>
   <Instances parts={approachSteps} color="#6c6c62" flat/>
  </group>
  <Rain reduced={reduced}/>
 </>;
}

// ── Counterweight Hall: a tall seamed hall, a western ledge and an open counterweight shaft to the east ──
// A suspended crossing. The copper inlay marks the plate. The western
// stair joins the ledge, the empty shaft is visible between the stone piers.
const hallSlabs:Part[]=Array.from({length:9},(_,i)=>Array.from({length:9},(_,j)=>[(i-4)*1.214,-.119,(j-4)*1.214,1.195,.24,1.195] as Part)).flat();
const hallPiers:Part[]=[
 [0,-.495,0,10.941,.522,10.936],[-6.32,-.137,-.368,1.777,.672,11.496],
 ...[-5.438,0,5.438].flatMap(x=>[-5.438,5.438].flatMap(z=>[
  [x,-4.14,z,.97,8.4,.97],[x,.061,z,1.077,.233,1.077],
  ...(x===0?[[z,-4.14,x,.97,8.4,.97],[z,.061,x,1.077,.233,1.077]]:[]),
 ] as Part[])),
 ...[-5.9,-1.896,2.104,6.104].map(x=>[x,-.608,-7.368,.821,14.42,1.24] as Part),
 ...[-9,-6,-3,0,3,6].map(z=>[-7.763,-1.26,z,.934,15.64,.84] as Part),
 ...[-6,-3,0,3,6].map(z=>[-7.786,3.13,z-1.5,.571,6.31,2.25] as Part),
 ...Array.from({length:12},(_,i)=>[-6.329,.251,-5.814+i*.966,1.713,.122,.949] as Part),
 [-4.791,.061,-1,1.448,.122,1.61],[-5.113,.134,-1,.776,.174,1.61],
 [.104,-.329,-6.368,2.673,.616,2.131],
 ...Array.from({length:13},(_,i)=>[.103,.082+i*.165,-7.549-i*.382,2.875,.192,.4] as Part),
];
const hallChains:Part[]=[...chain(6.74,-4.79,-6,11),...chain(-4.061,-6.688,-5.3,11),...chain(-6.579,-4.84,.336,11)];
const lowerArches=arrange(l=>{
 for(const z of [-5.359,5.359])for(const x of [-2.722,2.722])archway(l,x,-8.268,z,4.373,7.32,'#535961',.707);
});
const hallStonework=arrange(l=>{
 const bronze='#9e713d',pale='#a59475';
 // Aqueduct tiers across the shaft break up the far waterline. Keep an
 // unbroken warm sightline down the middle stair to the next room.
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){
   const x=s*(4.25+4.61*i);
   archway(l,x,-7.6,-13.56,3.591,9.72,'#344453',1.02);
   l.box('#374556',x,3.399,-13.56,4.61,1.75,1.16);
   l.box('#4c5154',x,2.664,-13.56,4.61,.133,1.38);
   l.box('#263442',x,-1.37,-19.87,4.615,11.51,.96);
  }
 }
 for(const x of [-3.9,.104,4.104]){
  archway(l,x,-.515,-7.42,3.093,5.322,'#877867',1.023);
  if(x!==.104)archway(l,x,-7.95,-7.42,3.091,7,'#46535c',1.023);
  for(let j=0;j<9;j++)l.box('#574d43',x-2,1.26+j*.283,-6.731,.863,.265,.131);
 }
 for(const x of [-5.9,-1.896,2.104,6.104]){
  for(const h of [-1.71,.114,3.261,3.553,5.81])l.box(pale,x,h,-7.368,1.071,.226,1.629);
  for(const h of [1.995,2.275,2.563])l.box('#201c1a',x,h,-6.646,.528,.078,.081);
 }
 for(const z of [-6,-3,0,3,6]){
  for(const h of [.429,3.222])l.box(pale,-7.763,h,z,1.142,.229,1.019);
  for(let j=0;j<3;j++)l.box('#211e1f',-7.476,2.09+j*.083,z-1.51,.075,.061,1.412);
 }
 for(const side of [-1,1]){
  for(const x of [1.531,5.291])for(let i=-4;i<5;i++){
   l.box(x<2?bronze:'#665141',side*x,.014,i*1.196,.056,.026,1.151);
   l.box(x<2?bronze:'#665141',i*1.196,.014,side*x,1.151,.026,.056);
  }
  for(const x of [-1,1]){
   l.box(pale,side*1.531,.028,x*1.531,.222,.028,.222,.785);
   l.box('#43352d',side*1.531,.047,x*1.531,.142,.022,.142,.785);
  }
  for(let i=-2;i<2;i++){
   const X=i*1.192+.623;
   l.box(iron,side*1.44,.009,X,.078,.018,1.18);
   l.box(iron,X,.009,side*1.44,1.18,.018,.078);
  }
  for(let j=0;j<=4;j++){
   const z=-5.393+j*2.682;
   l.box('#625346',side*5.396,.269,z,.34,.576,.359);
   l.box(bronze,side*5.396,.553,z,.393,.101,.394);
   if(j<4&&(side>0||j!==1))l.box('#6e5241',side*5.396,.421,z+1.348,.107,.097,2.682);
  }
  if(side===1)for(let i=0;i<2;i++)archway(l,.104,-.119,-9.46-i*2.221,3.09,5.622,'#696158',.64);
  for(let j=0;j<48;j++){
   const x=rand(j+23)*4.83,z=rand(j+11)*4.81,s=.026+rand(j+18)*.042;
   l.put('stone',j%3?'#796250':'#a08648',[side*x,.007,(j%2?1:-1)*z,s,.021,s*.62,j]);
  }
 }
});
function CounterweightHall({reduced}:{reduced:boolean}){
 return <>
  <Water y={-6.76} reduced={reduced} color="#155057"/>
  <group userData={{blocksLabels:true}}>
   <StoneSlabs parts={hallSlabs} color="#938072" jitter={.18}/><StoneSlabs parts={hallPiers} color="#766964" jitter={.22}/>
   <SetPieces layout={hallStonework}/>
   <SetPieces layout={lowerArches}/><group rotation-y={Math.PI/2}><SetPieces layout={lowerArches}/></group>
   <Sconce x={-1.896} y={.773} z={-6.639} reduced={reduced}/>
   <Sconce x={6.104} y={.773} z={-6.639} reduced={reduced}/>
   <Sconce x={-7.311} y={1.103} z={-3} yaw={Math.PI/2} reduced={reduced}/>
   <Instances parts={hallChains} geometry={geo.link} color="#765642" roughness={.55} metalness={.46} shadow={false}/>
  </group>
  <pointLight position={[.13,3.1,-10.69]} color="#ff9851" intensity={28} distance={7.32}/>
  {[-3.9,4.104].map(x=><group key={x}>
   <Halo at={[x,.93,-8.87]} size={8.94} color="#43adba"/>
   <pointLight position={[x,-.77,-6.857]} intensity={25} color="#39cecf" distance={8}/>
  </group>)}
  <pointLight position={[2.44,2.739,.312]} color="#ffb267" intensity={5.51} distance={5.93}/>
 </>;
}

// ── Goblin Cookfire: a rough cave, an earth floor and the goblin camp around the hearth ──
// A rocky shelf above the same underground watercourse as the hall.
const caveRocks:Part[]=Array.from({length:62},(_,i)=>{
 const a=i/62*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
 if(Math.abs(x)<.185&&z<0)return [];
 const front=z>.35||(x>.55&&z>-.52),s=front?.52+rand(i)*.5:1.27+rand(i)*.89,r=front?8.7:9.41+rand(i+3)*.73;
 const column:Part[]=[[x*r,front?s*.14:s*.77,z*r,s*1.09,s*(front?.85:1.84),s,i,rand(i+7)*.5,rand(i+11)*.34]];
 if(!front)column.push([x*(r+.94),s*2.09,z*(r+.77),s*1.135,s*2.48,s*1.164,i,rand(i+60)*.38,.18]);
 return column;
}).flat();
const bars=(xs:number[],z:number,y=1.4,h=2.8):Part[]=>xs.map(x=>[x,y,z,.045,h,.045]);
const passageBars:Part[]=[...bars([-1,-.6,-.2,.2,.6,1],-6.8),...[.27,1.992,2.64].map(y=>[0,y,-6.8,2.59,.112,.111] as Part)];
const caveFloor=new THREE.CircleGeometry(8.96,56).rotateX(-Math.PI/2);
const hollow=arrange(l=>{
 for(let i=0;i<2;i++)archway(l,0,-.08,-7.148-2.4*i,2.456,3.553,'#716556',.893);
 for(const side of [-1,1]){
  for(let i=0;i<5;i++)l.box('#665849',side*1.647,.27+i*.558,-6.949,.63,.552,.72);
  for(let i=0;i<13;i++)l.box('#635348',side*.776,-.115,-6.51-i*.526,1.555,.147,.518);
  for(let i=0;i<8;i++){
   const s=.55+rand(i)*.703;
   l.put('stone',i%3?'#484454':'#50474c',[side*(2.816+rand(26+i)*3.361),s*1.177,-6.89+rand(14+i)*.467,s,s*2.767,s*.923,i,rand(i+94)*.46,0]);
  }
 }
 for(let i=0;i<116;i++){
  const a=i*.177,r=8.01+rand(i+12)*.531,s=.535+rand(i+62)*.652;
  l.put('stone',i%3?'#413c40':'#494250',[Math.cos(a)*r,-2.835,Math.sin(a)*r,s*1.32,3.21,s,i,0,0]);
 }
 for(let i=0;i<83;i++){
  const x=rand(i)*11.499-5.654,z=-6.403+rand(i+16)*2.158,s=.265+rand(i+386)*.25;
  l.box(i%2?'#766352':'#685648',x,-.039,z,s,.089,s*.781,rand(i+90)*5);
 }
 for(let i=0;i<73;i++){
  const x=rand(i)*12.341-6.221,z=-6.361+rand(i+16)*1.041,s=.029+rand(i+68)*.134;
  l.put('stone',i%3?'#776452':'#685648',[x,.021,z,s,.055,s*.699,i]);
 }
});
const bedding=arrange(l=>{
 for(let i=0;i<3;i++){
  const x=-.67+i*.681;
  l.box(['#94503e','#7e533e','#804139'][i],.106,.068,x,1.586,.129,.577);
  l.stem('#826844',-.636,.254,x,.165,.584,Math.PI/2);
  for(const s of [-1,1])l.stem('#443129',-.636,.254,x+s*.191,.179,.058,Math.PI/2);
 }
 for(const s of [-1,1]){
  l.rod(oak,[.981,.02,s*1.351],[.861,2.398,s*1.239],.059);
  l.rod(oak,[-1.065,.02,s*1.351],[-1.084,1.666,s*1.241],.068);
  l.rod(timber,[.861,2.097,s*1.24],[-1.091,1.54,s*1.24],.063);
 }
 for(let i=-6;i<=6;i++){
  const z=i*.191,sz=i%3?.24:.41;
  l.box(i%3?'#963f2b':'#a84d31',-.102,1.791+Math.abs(z)*.084,z,2.176,.057,.198,0,0,.301);
  l.put('point','#803e26',[.922,1.958-sz*.313+Math.abs(z)*.076,z,.108,sz,.102,0,0,Math.PI]);
 }
 l.rod(timber,[.858,2.124,-1.243],[.858,2.124,1.244],.057);
});
const cooking=arrange(l=>{
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a),r=.159+rand(i)*.067;
  l.put('stone',i%3?'#625145':'#785f4b',[x*.759,.096,z*.759,r,.14,.181,i]);
  l.put('stone',i%2?'#ffbb50':'#fb5d1d',[x*.367,.161,z*.367,.12,.08,.136,i],'glass');
  if(i%2===0)l.rod('#45281f',[x*.657,.141,z*.657],[.16,.279,0],.071);
 }
 for(const side of [-1,1]){
  for(const j of [-1,1])l.rod(oak,[.87*side,.041,.393*j],[.813*side,2.007,-.181*j],.057);
  l.stem('#473326',.82*side,1.612,.005,.096,.146);
 }
 l.rod('#60351e',[-1.106,1.717,0],[1.108,1.719,0],.074);
 l.ring(iron,0,1.618,0,.127);l.ring(iron,0,1.421,0,.101);
 l.rod(iron,[-.491,.937,.003],[0,1.39,0],.031);
 l.rod(iron,[.491,.937,.003],[0,1.39,0],.031);
});
function Hearth({combat,reduced}:{combat:boolean;reduced:boolean}){
 // Draw the hearth beyond the edge of the combat board, keeping open cells free.
 return <group position={combat?[-5.83,-.017,-2.91]:[-3.996,-.01,-2.067]} scale={combat?.828:1}>
  <SetPieces layout={cooking}/>
  <StudioProp slot="goblin-cookpot" position={[0,.386,0]} height={.858}><Prop file="Cauldron.gltf" position={[0,.386,0]} height={.761}/></StudioProp>
  <mesh position={[0,.021,0]} geometry={geo.disc} material={decal('#251812',.64)} scale={1.028} raycast={noRaycast}/>
  {[-1,0,1].map(i=><Flame key={i} position={[i*.356,.352,i?.328:.451]} size={i?1.03:.767} reduced={reduced}/>)}
  {!reduced&&<Sparkles count={25} color="#ffac41" scale={[1.277,1.664,1.172]} position={[0,.98,0]} size={2.617} speed={.844}/>}
  <Halo at={[0,.413,.326]} color="#ff7628" size={3.731}/>
  <pointLight position={[.533,.933,.791]} intensity={12.432} distance={6.53} color="#ff9539"/>
 </group>;
}
const sharedSupper=arrange(l=>{
 woodTable(l,0,0,1.518,.674,.519);
 for(const [i,x] of [-.519,-.041,.428].entries()){
  const z=.061*Math.sin(i*4);
  l.stem('#673426',x,.581,z,.172,.11);l.ring('#aa6947',x,.636,z,.171,true);
  l.stem('#df9333',x,.64,z,.161,.018);
  l.rod(oak,[x,.629,z],[x+.148,.79,z-.119],.017);
  for(let j=0;j<4;j++)l.box(j===2?'#f5c472':'#6d8135',x+.078*Math.cos(j*2),.654,z+.063*Math.sin(j*2),.044,.019,.044,j*3);
 }
});
function Passage({open,reduced}:{open:boolean;reduced:boolean}){
 const port=useRef<THREE.Group>(null),start=useRef(open);
 useFrame((_,dt)=>{if(port.current)port.current.position.y+=((open?2.886:0)-port.current.position.y)*(reduced?1:1-Math.exp(-dt*3.41));});
 return <group ref={port} position-y={start.current?2.886:0}>
  <Instances parts={passageBars} color="#626d79" roughness={.47} metalness={.5}/>
 </group>;
}
function GoblinCookfire({reduced,combat,open,mealShared}:{reduced:boolean;combat:boolean;open:boolean;mealShared:boolean}){
 return <>
  <Water y={-4.92} reduced={reduced} color="#114448"/>
  <mesh position={[0,-.02,0]} geometry={caveFloor} receiveShadow raycast={noRaycast}><GroundPaint paint="cave" color="#cab196" fallback="#4b3b2b"/></mesh>
  <group userData={{blocksLabels:true}}>
   <SetPieces layout={hollow}/>
   <group position={[-5.851,.001,-4.292]} rotation-y={-.286}><SetPieces layout={bedding}/></group>
   <Instances parts={caveRocks} geometry={geo.rock} color="#4e4e5c" flat jitter={.28}/>
   <Hearth reduced={reduced} combat={combat}/>
   {mealShared&&!combat&&<group position={[-2.842,0,-.593]} rotation-y={.399}><SetPieces layout={sharedSupper}/>{!reduced&&<Sparkles count={12} color="#ffe0ae" scale={[1.036,.821,.411]} position={[0,.91,0]} size={2.36} speed={.546}/>}</group>}
   <StudioProp slot="slate-scree-apron" position={[5.09,-.347,-5.527]} height={.912} rotation={-.602}/>
   <StudioProp slot="slate-scree-apron" position={[-6.65,-.27,.927]} height={.846} rotation={.215}/>
   <Prop file="Banner_svYG8KZxjq.glb" position={[5.51,0,-4.859]} height={2.401} rotation={-.536}/>
   <Prop file="Skull_EAsVEJwsv7.glb" position={[-6.104,0,-3.263]} height={.326} rotation={.813}/>
   <Prop file="Barrel_ONdghDBByN.glb" position={[3.51,0,-5.959]} height={1.217}/>
   <Prop file="Barrel_ONdghDBByN.glb" position={[-5.929,0,1.334]} height={1.089}/>
   <Prop file="Crate_SfJtdV8GDr.glb" position={[2.539,0,-5.959]} height={.871} rotation={.213}/>
   <Prop file="Crate_SfJtdV8GDr.glb" position={[2.599,.865,-5.94]} height={.521} rotation={.941}/>
   <Prop file="Crate_SfJtdV8GDr.glb" position={[-5.883,0,2.571]} height={.764} rotation={.218}/>
   <Passage open={open} reduced={reduced}/>
   <Sconce x={1.632} y={.661} z={-6.587} reduced={reduced}/>
  </group>
  <Halo at={[0,1.404,-7.612]} size={6.02} color="#66e2ed"/>
  <Halo at={[-5.12,3.113,-5.831]} size={6.07} color="#3469b1"/>
  <pointLight position={[0,1.952,-7.56]} intensity={17.12} color="#48d9f6" distance={5.413}/>
  <pointLight position={[-3.12,2.8,-4.583]} intensity={9} color="#ffab5d" distance={6.91}/>
 </>;
}

// ── Prison Alcove: a narrow cell block with three cells along the back ──
const prisonSlabs:Part[]=Array.from({length:20},(_,row)=>Array.from({length:10},(_,col)=>[-5.4+col*1.2+(row%2?.6:0),-.12,-5.1+row*.62,1.16,.24,.58] as Part)).flat().filter(([x])=>x<5.6);
const prisonWalls:Part[]=[[-5.9,1.8,.6,.8,3.6,12.6],[0,1.8,-5.6,12.6,3.6,.8],[5.9,.45,.6,.8,.9,12.6],[-2.3,1.5,-3.9,.4,3,3.4],[2.3,1.5,-3.9,.4,3,3.4],[0,-.45,.6,12.6,.4,13]];
// Offset the joints in the back courses so no long seam or wall
// fitting meets the seated courier's head in the close shot.
const blockDepth=(i:number,row:number)=>.184+rand(i+row*7)*.068;
for(let row=0;row<7;row++){
 const n=10+row%2;
 for(let i=0;i<n;i++){
  const w=11/n;
  prisonWalls.push([-5.5+w*(i+.5),.225+row*.45,-5.153,w-.018,.435,blockDepth(i,row)]);
 }
}
const prisonBars:Part[]=[...bars([-2,-1.6,-1.25,1.25,1.6,2],-2.4,1.3,2.6),...bars([-5.3,-4.9,-4.5,-4.1,-3.7,-3.3,-2.9,-2.5,2.5,2.9,3.3,3.7,4.1,4.5,4.9,5.3],-2.4,1.3,2.6),[0,2.65,-2.4,.06,11.2,.06,0,0,Math.PI/2]],gateBars=bars([-1,...uprights,1],0,1.2,2.4);
const straw:Part[]=[[-1,.006,-4.3,1.3,.01,.8,.3],[-4,.006,-3.4,1,.01,.7,1],[1.4,.006,1.6,.8,.01,.5,2],[-3.6,.006,4,1,.01,.6,.6]];
const relayCell=arrange(l=>{
 for(let i=0;i<19;i++){
  const x=(i-9)*.565,h=3.812+.498*Math.sin(i*.31);
  l.box('#595550',x,(h+3.117)*.5,-5.238,.551,h-3.117,.348);
  l.box('#716352',x,h,-5.238,.592,.192,.552);
 }
 for(let i=0;i<2;i++)archway(l,3.881*(i===0?1:-1),.031,-2.494,2.762,3.162,'#73685b',.654);
 for(let i=0;i<11;i++){
  const x=rand(i)*2.5-1.25,z=-3.173-rand(i+6)*1.33;
  for(let j=0;j<7;j++)l.box('#b6935e',x+rand(j)*.251,.013,z+rand(j+4)*.391,.191,.013,.026,j);
 }
 // The captive sits on the rushes, with boots behind the moving iron leaf.
 for(let i=0;i<91;i++){
  const d=rand(i+7)*.68,a=i*2.398;
  l.box(i%3?'#a78553':'#866548',courierSeat[0]+Math.cos(a)*d,.004+rand(i)*.009,-courierSeat[1]-.042+Math.sin(a)*d,.047,.024,.251+rand(i+42)*.322,a);
 }
 // The old rings flank a run of tally marks. Scrit brought water.
 for(const x of [-1.687,1.476]){
  l.box(iron,x,1.228,-5.022,.146,.207,.056);
  l.stem('#95683c',x,1.242,-4.979,.042,.098,Math.PI/2);
  l.put('ring',iron,[x,1.127,-4.953,.116,.116,.116,.18],'metal');
  for(let i=0;i<5;i++)l.put('ring',iron,[x,.98-.091*i,-4.936,.033,.058,.08,i%2?.588:-.588],'metal');
 }
 const plane=-5.153+blockDepth(4,2)/2+.002;
 for(let i=0;i<6;i++){
  const x=-.963+.045*i+(i>3?.071:0),y=1.01+.032*rand(i+74);
  l.rod('#d6c7a6',[x,y,plane],[x+.018,y+.139,plane],.006);
 }
 l.rod('#d6c7a6',[-.98,1.049,plane],[-.784,1.163,plane],.007);
 l.stem('#8a442d',.401,.088,-3.493,.105,.169);
 l.stem('#d39552',.401,.165,-3.493,.112,.022);
 l.stem('#405357',.401,.174,-3.493,.093,.008);
 l.put('ring','#b7653a',[.502,.093,-3.493,.048,.055,.131,0]);
 lamp(l,-1.447,.003,-3.745,1.212);
});
const frameKit=arrange(l=>{
 for(const x of [-1.353,1.353]){
  l.box('#5b5b54',x,1.417,0,.47,2.836,.631);
  for(const y of [.172,2.603])l.box('#736e5f',x,y,0,.54,.341,.765);
 }
 l.box('#897a66',0,2.879,0,3.271,.417,.721);
});
function CourierGate({open,reduced}:{open:boolean;reduced:boolean}){
 const door=useRef<THREE.Group>(null),initial=useRef(open);
 useFrame((_,dt)=>{
  const hinge=door.current;
  if(hinge)hinge.rotation.y+=((open?1.592:0)-hinge.rotation.y)*(reduced?1:1-Math.exp(-dt*6.44));
 });
 return <group position={[0,0,-2.359]}>
  <group scale-x={1.165}>
   <StudioProp slot="prison-gate-surround" height={3.318} position={[0,0,0]} rotation={-1.576}>
    <SetPieces layout={frameKit}/>
   </StudioProp>
  </group>
  {/* The baked mesh is skewed by .406 radians. Move the origin onto its two right hinges. */}
  <group position={[hingeX,0,.233]} rotation-y={initial.current?1.592:0} ref={door}>
   <StudioProp slot="prison-gate-leaf" fit={fitCellDoor} height={2.668} position={[-1.086,.073,-.021]} rotation={-1.977}>
    <group position={[-hingeX,0,0]}>
     <Instances parts={gateBars} geometry={geo.cyl} color="#69736c" roughness={.5} metalness={.6}/>
     {[sill,1.96].map(y=><mesh key={y} position={[0,y,0]} material={mat(iron)} castShadow><boxGeometry args={[2.157,.129,.087]}/></mesh>)}
     <mesh position={[-.913,1.3,.084]} material={mat(brass,.43,.5)}><boxGeometry args={[.27,.354,.128]}/></mesh>
    </group>
   </StudioProp>
  </group>
 </group>;
}
function PrisonAlcove({gateOpen,reduced}:{gateOpen:boolean;reduced:boolean}){
 return <>
  <group userData={{blocksLabels:true}}>
   <StoneSlabs parts={prisonSlabs} color="#5a5f5b" jitter={.2}/><StoneSlabs parts={prisonWalls} color="#4a4f4c"/>
   <Prop file="Bed_Twin1.gltf" position={[-3.9,0,-4.1]} height={.7} rotation={Math.PI/2}/><Prop file="Bucket_83obI9bNun.glb" position={[-2.9,0,-2.9]} height={.4}/>
   <Prop file="Cage_Small.gltf" position={[4.4,0,-4.4]} height={1.2}/><Prop file="Chain_Coil.gltf" position={[3.4,0,-3.2]} height={.2}/>
   <SetPieces layout={relayCell}/>
   <Prop file="Chair_zMmKNm8w4a.glb" position={[-3.171,0,.739]} height={1} rotation={2.38}/>
   <CourierGate open={gateOpen} reduced={reduced}/>
   <Sconce x={3.877} y={1.33} z={-4.931} reduced={reduced}/>
   <pointLight position={[.157,1.274,-2.429]} color="#ffe5c5" intensity={4.237} distance={5.7}/>
   <Halo at={[-1.447,.366,-3.745]} size={2.914}/><pointLight position={[-1.307,.638,-3.605]} intensity={3.154} distance={3.7} color="#ffb971"/>
   <pointLight position={[-2.785,1.37,.096]} intensity={4.96} distance={4.5} color="#ffbc6f"/>
   <WallTorch position={[-5.2,0,-.9]} reduced={reduced}/>
  </group>
  <group>
   <Instances parts={prisonBars} geometry={geo.cyl} color="#5c6661" roughness={.5} metalness={.6}/>
   <Instances parts={straw} color="#8d7a45" material={decal('#8a7743')} shadow={false}/>
   {[-3.9,3.9].map(x=><mesh key={x} position={[x,1.6,-5.17]}><torusGeometry args={[.16,.04,5,10]}/><meshStandardMaterial color="#59625d" metalness={.6}/></mesh>)}
   <Flame position={[-2.461,1.12,.074]} size={.292} reduced={reduced}/><Halo at={[-2.461,1.148,.074]} size={1.073}/>
  </group>
 </>;
}

// The same bell, walls and brass inlay survive the standoff. The broken yoke,
// silent wheels and open stair change only when the seal has been lifted.
function vaultFloor(withStair:boolean){
 const disc=new THREE.Shape();
 disc.absarc(0,0,8.698,0,Math.PI*2,false);
 if(withStair){
  const hole=new THREE.Path();
  hole.moveTo(-1.277,4.273);hole.lineTo(-1.277,7.156);hole.lineTo(1.277,7.156);hole.lineTo(1.277,4.273);hole.closePath();
  disc.holes.push(hole);
 }
 const floor=new THREE.ShapeGeometry(disc,48),uv=floor.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/17.4,.5+uv.getY(i)/17.4);
 return floor.rotateX(-Math.PI/2);
}
const vaultFloors=[vaultFloor(false),vaultFloor(true)];
const vault=arrange(l=>{
 for(let i=0;i<52;i++){
  const a=i*Math.PI/26,c=Math.sin(a),s=-Math.cos(a);
  const high=s<-.18||c<-.83;
  const height=high?7.518:.718;
  const shade=rand(i)>.55?'#344058':'#39445a';
  for(let j=0;j<(high?6:1);j++){
   const y=high?.636+j*1.267:.24;
   l.box(shade,c*8.843,y,s*8.843,1.088,high?1.249:.65,.788,-a);
  }
  for(const y of [.129,height])l.box('#676a70',c*8.719,y,s*8.719,1.1,.231,1.007,-a);
  if(high){
   for(const y of [1.401,4.678,5.061])l.box('#85725b',c*8.402,y,s*8.402,1.074,.126,.21,-a);
   if(i%4===2){
    l.box('#4c5260',c*8.043,3.66,s*8.043,.55,7.811,.726,-a);
    for(const y of [.211,.624,3.815,5.06,6.24])l.box('#87765f',c*8.042,y,s*8.042,.771,.164,.91,-a);
    l.box('#504d57',c*7.867,1.444,s*7.867,.919,2.852,.821,-a);
    l.box('#ae783b',c*7.377,1.816,s*7.377,.173,2.123,.09,-a);
   }
  }
  if(!high||i%4!==0)continue;
  for(let j=-1;j<2;j++){
   const r=8.348,x=c*r+j*.198*Math.cos(a),z=s*r+j*.198*Math.sin(a);
   l.box('#101f34',x,3.129,z,.142,2.596,.099,-a);
   l.glass('#52bec5',x-c*.057,3.11,z-s*.057,.046,1.839-Math.abs(j)*.545,.02,-a);
  }
 }
 // Concentric plates, hour marks and the six bronze sockets.
 for(let i=0;i<108;i++){
  const a=i*Math.PI/54,x=Math.sin(a),z=-Math.cos(a);
  if(z<-.88)continue;
  for(const r of [3.866,4.29,6.698])l.box('#9c7546',x*r,.005,z*r,r*.058,.015,.041,-a);
  l.box(i%3?'#6a5d54':'#d1964d',x*4.08,.007,z*4.08,.042,.021,i%3?.134:.362,-a);
 }
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3,x=Math.sin(a),z=-Math.cos(a);
  for(const r of [3.073,5.437])l.box('#7a603f',x*r,.008,z*r,.041,.022,r<4?1.55:2.311,-a);
  l.ring(brass,x*4.093,.014,z*4.093,.328,true);
  l.ring('#c79867',x*4.093,.015,z*4.093,.44,true);
  l.stem('#493d34',x*4.093,.021,z*4.093,.267,.024);
  l.glass('#8fece4',x*4.093,.044,z*4.093,.13,.012,.13,-a+.785);
 }
 archway(l,0,-.07,-7.691,3.265,4.816,'#64656b',.814);
 archway(l,0,.015,-7.29,2.929,4.352,'#96806b',.272);
 for(const s of [-1,1]){
  const x=s*3.096,z=-5.971;
  l.box('#414455',x,3.43,z,.682,6.971,.701);
  for(const y of [.233,.652,1.112,4.619,6.087,6.721]){
   l.box('#756862',x,y,z,.914,.209,.91);
   l.box(brass,x,y+.107,z,.917,.054,.935);
  }
  l.rod('#905931',[x,4.187,z],[s*.811,6.364,-4.784],.174);
  l.rod('#4a3830',[x,6.33,z],[x,6.33,-4.412],.246);
  for(let i=0;i<3;i++)l.box('#7e5331',x+s*(.748+.199*i),2.525,z-.1,.166,4.049,.229);
  lamp(l,x,.812,z+.631,1.522,'#ffbe5b',.606);
  l.box('#695649',x,.488,z+.58,.59,.969,.696);
  l.box('#141d2a',s*1.788,.811,-6.651,.451,1.591,.518);
  lamp(l,s*1.788,1.61,-6.651,.942,'#71d9f8');
 }
 l.box(timber,0,6.378,-4.619,7.134,.498,.509);
 for(const x of [-3.1,-1.17,0,1.17,3.1])l.box(brass,x,6.382,-4.619,.185,.54,.563);
 for(const s of [-1,1])l.rod(iron,[s*1.173,6.21,-4.617],[0,5.577,-4.617],.061);
 // Service wall, complete with the same chain and paired dials as the hall.
 for(const x of [-7.083,-6.917,-6.697]){
  for(const y of [1.183,1.656,2.129])l.rod(brass,[x,y,1.397],[x,y,-4.131],.044);
 }
 for(let i=0;i<7;i++){
  const z=.766-i*.756;
  l.box('#394254',-7.068,1.596,z,.366,3.18,.718);
  l.rod(iron,[-6.62,-.12,z],[-6.62,3.238,z],.071);
  l.box('#a9774a',-6.632,2.66,z,.231,.198,.251);
 }
});
const seat=arrange(l=>{
 for(const [r,y,h,t] of [[.918,.069,.139,'#535563'],[.827,.211,.156,'#6b747b'],[.622,.347,.108,'#ac783a'],[.558,.598,.448,'#474f5b'],[.65,.873,.136,'#665e58'],[.574,.996,.111,'#af824a']] as const)
  l.stem(t,0,y,-4,r,h);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  l.glass('#87faea',.527*Math.sin(a),.601,-4-.527*Math.cos(a),.037,.345,.083,-a);
 }
});
const stair=arrange(l=>{
 // Each tread actually descends through a cut-out in the slab.
 for(let i=0;i<10;i++){
  l.box(i%2?'#424754':'#3f4a5d',0,-.174-i*.218,-4.415-.289*i,2.554,.27,.293);
  l.box('#84664f',0,-.037-i*.218,-4.296-.289*i,2.554,.015,.061);
 }
 for(const s of [-1,1]){
  for(let i=0;i<5;i++){
   const z=-4.441-i*.585;
   l.box('#384355',s*1.429,-1.137,z,.314,2.489,.575);
   l.box('#7e7771',s*1.431,.136,z,.346,.144,.581);
  }
  lamp(l,s*1.43,.215,-4.477,1.31,'#7cebf1');
 }
 l.box('#0e1e2e',0,-1.505,-7.2,2.793,3.111,.182);
});
const lowerDoor=arrange(l=>{
 for(let i=-6;i<=6;i++){
  const x=i*.217,h=2.836+Math.sqrt(1.437**2-x**2);
  l.box(i%2?'#513c32':'#46322b',x,h*.5,-7.52,.211,h,.187);
 }
 for(const h of [.282,1.187,2.87,3.485])l.box('#785836',0,h,-7.388,2.901,.098,.113);
 l.ring(brass,0,2.091,-7.322,.719);
 l.ring(brass,0,2.091,-7.319,.539);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3;
  l.glass('#6ddbd8',Math.cos(a)*.614,2.091+Math.sin(a)*.614,-7.275,.081,.081,.081,0,0,a);
 }
});
const hungChain=chain(0,-4.615,4.843,6.353);
const quietChain=chain(0,-4.615,5.592,6.355);
const bellMouth=arrange(l=>{
 for(let i=0;i<6;i++){
  const t=i/6;
  l.ring(brass,0,.104+t*1.918,0,1.074-.442*Math.pow(t,.414),true);
 }
 l.stem('#694430',0,1.921,0,.62,.302);
 l.ring(brass,0,2.218,0,.169);
 l.stem('#34251f',0,.762,0,.083,1.467);
 l.stem('#493427',0,.182,0,.171,.276);
});
function RelayBell({down,reduced}:{down:boolean;reduced:boolean}){
 const hinge=useRef<THREE.Group>(null);
 useFrame(({clock})=>{if(hinge.current&&!down)hinge.current.rotation.z=reduced?0:Math.sin(clock.elapsedTime*2.16)*.044;});
 return <group ref={hinge} position={down?[-5.17,2.554,-3.565]:[0,4.886,-4.615]} rotation-z={down?.606:0}>
  <group position-y={-2.411}>
   <StudioProp slot="briarwatch-bell" position={[0,0,0]} height={2.411} rotation={.34}>
    <mesh position={[0,1.058,0]} rotation-y={.317} castShadow>
     <cylinderGeometry args={[.593,1.038,1.884,24,1,true]}/>
     <meshStandardMaterial color="#ad8045" metalness={.54} roughness={.464} side={THREE.DoubleSide}/>
    </mesh><SetPieces layout={bellMouth}/>
   </StudioProp>
  </group>
 </group>;
}
function BellChamber({reduced,after=false,combat=false}:{reduced:boolean;after?:boolean;combat?:boolean}){
 const still=after||reduced;
 return <>
  <Water y={-3.927} reduced={reduced} color="#0b384a"/>
  <mesh geometry={vaultFloors[after?1:0]} receiveShadow raycast={noRaycast}>
   <GroundPaint paint="vaultfloor" color={after?'#c4b2a4':'#9fabc5'} fallback="#454658"/>
  </mesh>
  <SetPieces layout={vault}/>
  {!after&&!combat&&<SetPieces layout={seat}/>}
  {after&&<SetPieces layout={stair}/>}
  <SetPieces layout={lowerDoor}/>
  <group userData={{blocksLabels:true}}>
   <RelayBell down={after} reduced={reduced}/>
   <Instances parts={after?quietChain:hungChain} geometry={geo.link} color="#b28451" roughness={.49} metalness={.57}/>
   <group position={[-6.33,1.338,-1.155]} rotation-y={Math.PI/2}>
    <Flywheel position={[-.63,.088,0]} radius={.93} reduced={still} color="#c68b4d" rate={.153}/>
    <Flywheel position={[1.031,.257,.051]} radius={.617} reduced={still} color="#a26236" rate={-.23} teeth={16}/>
   </group>
   {[1,-1].map(k=><group key={k}>
    <Flywheel position={[k*3.097,3.358,-5.481]} radius={.891} reduced={still} rate={k*.126}/>
    <Halo at={[k*3.096,1.809,-5.108]} size={4.737} color="#ff9c4b"/>
    <pointLight position={[k*3.096,1.86,-4.576]} distance={6.17} intensity={11.488} color="#ffb365"/>
   </group>)}
   <Sconce x={-5.616} y={1.481} z={-4.971} reduced={reduced} yaw={.819}/>
   <Prop file="Chain_Coil.gltf" position={[-5.566,0,.472]} height={.25}/>
   {after&&<>
    <Prop file="Chain_Coil.gltf" position={[-3.817,0,-2.592]} height={.235} rotation={1.713}/>
    <StudioProp slot="slate-scree-apron" position={[-4.808,-.167,-4.103]} height={.729} rotation={1.665}/>
    <pointLight position={[0,-.327,-5.409]} intensity={6.581} distance={4} color="#67d8eb"/>
    <Halo at={[0,.126,-5.211]} color="#3dd6ff" size={5.027}/>
   </>}
  </group>
  <Halo at={[0,after?.756:1.682,after?-1.114:-3.996]} size={after?2.986:5.516} color={after?'#ffe693':'#55e7df'}/>
  <pointLight position={[.55,after?2.489:2.027,after?-.613:-3.128]} distance={6.713} intensity={after?8:9.56} color={after?'#ffe7be':'#7ce9ed'}/>
  <pointLight position={[-5.591,2.701,-.553]} color="#ffb468" intensity={9.603} distance={7.5}/>
  {!reduced&&<Sparkles count={48} scale={[5.211,5.743,4.021]} speed={.176} size={2.133} position={[0,2.343,-3.614]} color={after?'#ffca7b':'#83f1f5'}/>}
 </>;
}

export default function ChapterOneRoom({scene,gateOpen=false,mealShared=false,reduced=false,combat=false}:{scene:string;gateOpen?:boolean;mealShared?:boolean;reduced?:boolean;combat?:boolean}){
 return <>{scene==='approach'?<BrokenApproach reduced={reduced}/>:scene==='hall'?<CounterweightHall reduced={reduced}/>:scene==='cookfire'?<GoblinCookfire reduced={reduced} combat={combat} open={gateOpen} mealShared={mealShared}/>:scene==='prison'?<PrisonAlcove gateOpen={gateOpen} reduced={reduced}/>:scene==='bell'?<BellChamber reduced={reduced} combat={combat}/>:<BellChamber reduced={reduced} after/>}</>;
}

// Local to the tilted mouth of the studio bell. Leave one split between the
// numbered plates, with the loose end still caught on its last rivet.
const bellRim=arrange(l=>{
 const numbers=['I','II','III','IV','V','VI','VII'];
 for(let i=-3;i<=3;i++){
  const a=.286*i-.13,drop=i===0?-.027:0;
  function stamp(tone:string,t:number,y:number,r:number,w:number,h:number,d:number,roll=0){
   const x=.031+Math.sin(a)*r+Math.cos(a)*t,z=Math.cos(a)*r-Math.sin(a)*t;
   l.put('box',tone,[x,.27+y+drop,z,w,h,d,a,0,roll],'distant');
  }
  stamp('#855331',0,0,.813,.232,.131,.095,i===0?-.13:0);
  stamp('#c98a40',0,.06,.842,.23,.018,.046,i===0?-.13:0);
  stamp('#dfa550',0,-.061,.842,.229,.016,.044,i===0?-.13:0);
  stamp('#553323',-.095,0,.86,.019,.019,.017,.785);
  const n=numbers[i+3];
  for(let j=0;j<n.length;j++){
   const x=(j-(n.length-1)/2)*.046;
   if(n[j]==='V')for(const side of [-1,1])stamp('#f5c476',x+.014*side,0,.862,.014,.079,.012,-.38*side);
   else stamp('#f5c476',x,0,.862,.016,.073,.012);
  }
 }
});
const bellChain=chain(0,0,.128,1.056);
const belfryLoft=arrange(l=>{
 const stone='#665f60';
 for(const i of [-1,1]){
  archway(l,i*1.76-.46,0,-4.72,2.85,4.91,stone,.88);
  for(let j=0;j<6;j++)l.box(stone,i*3.76,.27+j*.53,-2.92,.76,.524,.81);
  l.box(timber,i*2.16-.54,1.9,-2.97,.29,3.8,.34);
  l.box(brass,i*2.16-.54,.24,-2.97,.35,.34,.417);
  const x=i*2.16-.54;
  for(const y of [.111,.392,2.425,2.634,3.239]){
   l.box('#393039',x,y,-2.97,.367,.091,.439);
   l.stem(brass,x,y,-2.741,.034,.035,Math.PI/2);
  }
  for(let j=0;j<5;j++)l.box(j%2?'#573627':'#382328',x-.107+j*.053,1.421,-2.799,.008,1.03+rand(i+j)*.85,.005,0,0,.013*Math.sin(j));
  for(const y of [.28,2.82,3.14])l.box('#484652',i*3.76,y,-2.92,.889,.132,.953);
  l.rod(oak,[i*2.16-.54,2.43,-2.96],[i*1.18-.54,3.73,-2.96],.119);
  lamp(l,i*3.76,3.183,-2.92,1.31);
  for(let j=0;j<5;j++)l.box(stone,i*3.76,.23,.5-j*.69,.54,.46,.683);
 }
 // The snapped ends don't meet. The bell and the loose line share a single pin.
 l.box(timber,-1.33,3.68,-2.97,3.96,.32,.38,0,0,-.06);
 l.box(timber,1.39,3.66,-3.01,1.26,.32,.38,0,0,.17);
 l.stem(brass,-.77,3.65,-2.77,.102,.51,Math.PI/2);
 l.box(iron,-.77,3.65,-2.977,.283,.398,.426,0,0,-.06);
 for(let j=0;j<6;j++)l.box(j%2?oak:'#865237',.608,3.442+j*.039,-2.847+rand(j)*.143,.131+rand(7+j)*.17,.033,.054,0,0,-.271+rand(11+j)*.43);
 l.rod('#b69368',[-.71,3.56,-2.78],[.72,3.13,-2.84],.036);
 // Broken end of the beam. Its underside meets Kes's two animated palms.
 l.rod('#b69368',[.72,3.13,-2.84],[.761,2.797,-2.37],.031);
 l.box(oak,.747,2.797,-2.403,1.207,.087,.097,.47);
 l.box(brass,.722,2.801,-2.39,.086,.108,.113,.47);
 l.rod(oak,[1.27,2.799,-2.68],[1.53,3.573,-2.97],.082);
 l.rod('#b69368',[.226,2.796,-2.138],[.127,2.892,-2.373],.018);
 // Each line of the catch net ends on a rope stretcher. Four short cleats
 // hold the corners above the wet floor, with the middle hanging lower.
 for(const x of [-.06,1.38])for(const z of [-3.86,-1.78]){
  l.box(timber,x,.193,z,.118,.386,.118);l.box(iron,x,.059,z,.159,.079,.159);
  l.stem('#ad8754',x,.348,z,.092,.064);
 }
 for(let i=0;i<=12;i++){
  const x=-.06+i*.12,z=-3.86+2.08*i/12,edge=i===0||i===12;
  const y=.17+.174*Math.abs(i-6)/6,w=edge?.037:.015;
  for(const s of [-1,1]){
   l.rod(edge?'#765133':'#ac845c',[x,y,-2.82],[x,.344,-2.82+s*1.04],w);
   l.rod(edge?'#765133':'#946841',[.66,y,z],[.66+s*.72,.344,z],w);
  }
 }
 for(let i=0;i<7;i++){
  const x=-1.35+.26*i,z=-1.72+rand(290+i)*.38,a=rand(150+i)*5;
  l.box('#995628',x,.021,z,.15,.041,.086,a);
  l.box('#f3c66b',x,.044,z,.062,.011,.016,a+.35);
 }
});
const sorting=arrange(l=>{
 l.box('#533629',-.701,.123,-4.45,7.89,.241,.71);
 l.box('#6a4132',-.701,3.568,-4.47,7.941,.176,.865);
 l.box('#9f703d',-.701,3.49,-4.054,7.902,.069,.062);
 l.box(timber,3.147,1.79,-4.47,.058,3.54,.43);
 for(let col=-6;col<=4;col++){
  const x=col*.701;
  l.box('#372934',x,1.75,-4.8,.71,3.5,.452);
  l.box(timber,x-.344,1.79,-4.47,.044,3.54,.43);
  for(let row=0;row<=6;row++){
   const y=.27+row*.505;
   l.box(oak,x,y,-4.44,.69,.048,.54);
   l.box('#533329',x,y-.046,-4.166,.694,.096,.092);
   l.box(brass,x,y-.04,-4.11,.218,.076,.028);
   l.box('#dac591',x,y-.04,-4.092,.146,.039,.011);
   for(let m=0;m<Math.floor(rand(55+col*8+row)*6);m++)letter(l,x,y+.025+m*.041,-4.28,rand(9+col*7+m)-.5,1.22);
  }
 }
 woodTable(l,-.94,-2.84,3.67,1.16,.63);
 for(const j of [-1,1])l.box(timber,-.94+j*.99,1.23,-2.97,.166,1.64,.22);
 for(let i=0;i<11;i++){
  const x=-2.07+rand(i+1)*2.77,z=-2.17+rand(i+12)*.91;
  letter(l,x,0,z,rand(i+8)*3);
  if(i%4===0)letter(l,x+.034,.041,z-.039,rand(i+42)*3);
 }
 // The council order lies on the lip of the desk underneath the spill.
 l.box('#ead6a6',-2.19,.642,-2.348,.703,.019,.389,.073);
 for(let i=0;i<4;i++)l.box('#714333',-2.134,.653,-2.393+i*.049,.218+rand(89+i)*.22,.006,.009,.073);
 l.stem('#a02024',-1.966,.656,-2.261,.051,.014);
 l.stem(brass,-2.31,.721,-2.57,.311,.175);l.stem('#b62322',-2.31,.821,-2.57,.271,.046);
 l.rod('#bb2425',[-2.31,.823,-2.344],[-2.289,.808,-2.244],.039);
 l.rod('#ad2024',[-2.289,.808,-2.244],[-2.281,.672,-2.237],.023);
 l.put('stone','#9f191f',[-2.28,.664,-2.245,.096,.019,.052]);
 l.rod(iron,[.62,.65,-2.74],[1.1,1.23,-2.42],.038);
 l.put('stone','#cf3432',[1.1,1.23,-2.42,.107,.107,.107]);
 lamp(l,1.97,0,-1.49,1.14,'#ffcb60',1.66);
});
const pinBoard=arrange(l=>{
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,x=Math.cos(a)*.77,y=Math.sin(a)*.77;
  l.box('#e8d5a6',x,y,.12,.36,.24,.045,0,0,a);
  l.stem('#ac3021',x,y,.163,.051,.055,Math.PI/2);
 }
});
/** A bell hung between the two beams, or a sorting table with a geared drive. */
// The night clerk's left cuff is held by a fraying fold at the wheel.
const caught=arrange(l=>{
 for(let i=-1;i<=1;i++){
  l.rod(i?'#cb9c66':'#efd09d',[-2.095,1.236+i*.026,-2.04],[-1.859+i*.018,1.494,-2.421],.026);
  l.rod('#b9875c',[-1.859+i*.018,1.494,-2.421],[-1.721+i*.015,1.558+i*.03,-2.566],.022);
 }
});
export function WatchCrossing({journey:{location,stage},reduced}:{journey:Journey;reduced:boolean}){
 const stopped=stage==='result'||reduced;
 if(!location)return <><Overlook reduced={reduced}/><Rain reduced={reduced}/></>;
 if(location==='post')return <>
  <CrossingFloor chapter={1} boards/><Arcade chapter={1}/><SetPieces layout={sorting}/>
  <StudioProp slot="letter-wheel" position={[-.84,.632,-2.83]} height={2.34} rotation={.34}>
   <group position={[-.95,1.79,-2.88]} rotation-y={.34}>
    <Flywheel position={[0,0,0]} radius={.985} reduced={stopped}/>
    <SetPieces layout={pinBoard}/>
   </group>
  </StudioProp>
  {stage!=='result'&&<SetPieces layout={caught}/>}
  <Flywheel position={[.389,1.09,-2.65]} radius={.395} color="#996136" rate={-.32} reduced={stopped}/>
  <Candlelight at={[-2.85,0,-.61]} reduced={reduced}/>
  <pointLight position={[-1.96,2.33,-1.55]} color="#ff9958" intensity={5.12} distance={4.4}/>
  <Halo at={[1.97,1.93,-1.49]} size={1.84}/>
 </>;
 return <>
  <Roofline reduced={reduced}/><Rain reduced={reduced}/><CrossingFloor/><Balustrade/>
  <SetPieces layout={belfryLoft}/>
  <group position={[-1.151,2.867,-2.656]} rotation={[-.143,0,-.453]}>
   <Instances parts={bellChain} geometry={geo.link} color="#705033" metalness={.38} roughness={.43}/>
  </group>
  <group position={[-.77,1.14,-2.91]} rotation-y={.59}>
   <StudioProp slot="briarwatch-bell" position={[0,0,0]} height={1.84}>
    <group rotation-z={.29}>
     <mesh position={[0,.951,0]} geometry={geo.bell} scale={.9} castShadow><meshStandardMaterial color="#c29350" metalness={.42} roughness={.35} side={THREE.DoubleSide}/></mesh>
     <mesh position={[0,.316,0]} rotation-x={Math.PI/2}><torusGeometry args={[.821,.078,7,24]}/><meshStandardMaterial color="#d29242" metalness={.3}/></mesh>
     <mesh position={[0,1.636,0]} geometry={geo.link} material={mat('#956536')}/>
    </group>
   </StudioProp>
   <group rotation-z={.29}><SetPieces layout={bellRim}/></group>
  </group>
  <Candlelight at={[-1.92,.01,-1.13]} reduced={reduced}/>
  <pointLight position={[-.59,1.61,-1.46]} color="#ffb951" intensity={5.54} distance={5}/>
 </>;
}
