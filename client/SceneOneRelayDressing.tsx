import {useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {Instances, geo, mat, noRaycast, rand, type Part, type Vec3} from './rooms/kit';
import {KitProp, KitRepeats, type ModelPlacement} from './SceneOnePrivatePreview';
import {sceneOneFinished} from './SceneOnePreviewLook';

type Height = (x: number, z: number) => number;
type PineSpot = [number, number, number];

const foregroundRocks: [number, number, number, number][] = [
  [-6.5,4.1,1.15,.6], [-5.7,5.3,.9,1.4], [-4.9,6.6,1.23,.6], [-3.8,7.66,1.16,-.38],
  [3.62,7.2,.98,1.94], [4.65,6.66,1.12,-1.2], [5.55,5.86,1.28,-.55], [6.32,4.87,1.08,.68],
];
const outcrops: [number, number, number, number, number][] = [
  [-5.18,-6.25,1.65,.43,1.28], [-4.10,-6.78,2.26,1.07,1.14], [-2.68,-7.04,2.16,-.60,1.02],
  [-1.97,-8.05,2.54,.22,1.25], [-.13,-8.45,2.76,.57,1.32], [1.66,-7.90,2.69,-.38,1.27],
  [2.42,-6.53,2.03,-.97,1.13], [3.85,-6.56,2.54,.71,1.22], [5.37,-6.54,2.63,-.44,1.09],
  [6.66,-6.82,2.36,-.06,1.23], [4.89,-8.81,2.35,.75,1.29], [-3.65,-8.74,1.92,-.45,1.18],
  [3.31,-7.63,2.13,1.28,1.21], [5.32,-7.69,2.44,-.57,1.34], [-3.18,-7.57,1.83,-.29,1.07],

];
const shelfBoulders: [number, number, number, number][] = [
  [-4.65,-5.81,.7,1.3], [-5.83,-5.33,.89,.1], [4.51,-5.39,1.04,-.63],
  [5.92,-5.67,.72,2.1], [2.85,-8.5,.83,.5], [-1.91,-9.31,.57,1.2], [.5,-9.66,.74,-2.8],
 [-8.41,-4.33,.64,-.57], [-8.05,-6.43,.82,.35], [-6.95,-6.02,1.04,-.59],

];

const shelfBrush = [
  [-6.0,-5.0,.33],[-5.4,-6.9,.46],[-4.03,-7.94,.32],[-2.51,-9.57,.39],
  [.82,-9.31,.41],[3.73,-7.88,.37],[4.42,-6.99,.36],[5.95,-7.29,.4],[6.7,-6.1,.43],
] as const;
const stone = mat('#49463e',.95);
const forestTrunk = mat('#4b4030');
const plaster = mat('#262521',.94);
const passageTiles: Part[] = [-5.96,-6.34,-6.72,-7.10,-7.48].flatMap((z,row) =>
  [-.56,0,.56].map((x,column): Part=>[x,.059,z,.541,.021,.36,.013*(column-1)*(row%2?-1:1)]));
const glowGlass = new THREE.MeshBasicMaterial({color:'#ffb354',toneMapped:false});
const ember = new THREE.MeshBasicMaterial({color:'#ff6b22',toneMapped:false});
const flameCore = new THREE.MeshBasicMaterial({color:'#ffdf85',toneMapped:false});
const flameMantle = new THREE.MeshBasicMaterial({color:'#ffaa37',toneMapped:false});

function flameTongue() {
  const curve = new THREE.LatheGeometry([
    new THREE.Vector2(0,0),new THREE.Vector2(.24,.11),new THREE.Vector2(.19,.44),
    new THREE.Vector2(.12,.72),new THREE.Vector2(.055,.91),new THREE.Vector2(0,1),
  ], 9);
  const positions = curve.attributes.position;
  for (let i=0; i<positions.count; i++) {
    const y = positions.getY(i);
    positions.setX(i,positions.getX(i) + .21*y*y);
    positions.setZ(i,positions.getZ(i) - .09*y);
  }
  return curve;
}
const tongue = flameTongue();
const tongues = [
  {at:[-.08,0,.05] as Vec3, scale:[.69,.62,.72] as Vec3, yaw:2.7},
  {at:[.085,.015,-.015] as Vec3, scale:[.6,.43,.61] as Vec3, yaw:.5},
  {at:[-.005,.02,-.05] as Vec3, scale:[.78,.76,.78] as Vec3, yaw:4.45},
];

export function ApproachFlame({position,size,reduced}: {position: Vec3; size: number; reduced: boolean}) {
  const flame = useRef<THREE.Group>(null);
  useFrame(({clock}) => {
    if (!flame.current || reduced) return;
    const t = clock.elapsedTime;
    flame.current.scale.set(size*(1+.08*Math.sin(t*8)),size*(1+.13*Math.sin(t*11)),size);
    flame.current.rotation.y = .18*Math.sin(t*4);
  });
  return <group position={position} ref={flame} scale={size} name="approach-flame">
    {tongues.map(({at,scale,yaw},i) => <mesh key={i} geometry={tongue} material={i===1?ember:flameMantle}
      position={at} scale={scale} rotation={[0,yaw,0]} raycast={noRaycast}/>)}
    <mesh geometry={tongue} material={flameCore} position={[0,-.02,.07]} scale={[.6,.47,.64]}
      rotation={[0,.45,0]} raycast={noRaycast}/>
  </group>;
}

function archShell() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const frames = [-5.74,-6.18,-6.78,-7.32,-7.78];
  const ring: [number, number][] = [[-.83,.025],[-.83,1.13]];
  for(let i=1;i<=11;i++){
    const angle = Math.PI * (1-i/12);
    ring.push([.83*Math.cos(angle),1.13+.76*Math.sin(angle)]);
  }
  ring.push([.83,1.13],[.83,.025]);
  const color = new THREE.Color();
  for (const [k,z] of frames.entries()) for (const [j,[x,y]] of ring.entries()){
    positions.push(x,y,z);
    color.set(k===0?'#635746':k===1?'#4d463b':k===2?'#39352e':'#272621')
      .multiplyScalar(.85 + rand(j*7+k*19)*.23);
    colors.push(color.r,color.g,color.b);
    if (k && j) {
      const d = k*ring.length+j, b = d-ring.length;
      indices.push(b-1,d-1,d,b-1,d,b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const tunnel = archShell();
const tunnelMaterial = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.93});
const lanternPost = mat('#42392f',.6,.26);
const torchCup = new THREE.CylinderGeometry(.105,.063,.12,8);
const torchCollar = new THREE.CylinderGeometry(.095,.092,.032,8);

function SconceMount({side}: {side: number}) {
  const fallback = <>
    <mesh geometry={geo.box} material={lanternPost} position={[side*.112,-.16,0]} scale={[.079,.34,.13]} raycast={noRaycast}/>
    <mesh geometry={geo.box} material={lanternPost} position={[0,-.18,0]} scale={[.063,.36,.063]} rotation={[0,0,side*.39]} raycast={noRaycast}/>
    <mesh geometry={torchCup} material={lanternPost} raycast={noRaycast}/>
    <mesh geometry={torchCollar} material={lanternPost} position={[0,.055,0]} raycast={noRaycast}/>
  </>;
  // The exported cup projects along local +X, rotated slightly toward +Z.
  const yaw = .23 + (side > 0 ? Math.PI : 0);
  return sceneOneFinished
    ? <KitProp name="relay-sconce" position={[side*.073,-.31,0]} extent={[.31,.39,.23]}
        yaw={yaw} fallback={fallback}/>
    : fallback;
}

function Passage({reduced}: {reduced: boolean}) {
  return <group name="relay-stone-passage">
    <mesh geometry={tunnel} material={tunnelMaterial} raycast={noRaycast}/>
    <mesh geometry={geo.box} material={plaster} position={[0,.006,-6.75]} scale={[1.69,.085,2.16]} raycast={noRaycast}/>
    {sceneOneFinished&&<Instances parts={passageTiles} color="#3a342b" jitter={.28} roughness={.88} shadow={false}/>}
    <mesh geometry={geo.box} material={mat('#171914')} position={[0,.96,-7.84]} scale={[1.8,1.94,.18]} raycast={noRaycast}/>
    {[[-.62,1.04,-6.73],[.64,.89,-7.31]].map(([x,y,z],i) =>
      <group key={x} name="relay-passage-sconce" position={[x,y,z]}>
        <SconceMount side={Math.sign(x)}/>
        <ApproachFlame position={[0,.053,0]} size={.3-i*.035} reduced={reduced}/>
        <pointLight position={[0,.16,.035]} color={i?'#ff9e49':'#ffae5a'} intensity={i?1.15:2.2} distance={2.1} decay={2}/>
      </group>)}
  </group>;
}

export function LanternFallback() {
  return <group position={[0,.23,0]}>
    <mesh geometry={geo.box} material={lanternPost} position={[0,.27,-.115]} scale={[.16,.28,.065]} raycast={noRaycast}/>
    <mesh geometry={geo.link} material={lanternPost} position={[0,.265,0]} scale={.55} raycast={noRaycast}/>
    <mesh geometry={geo.box} material={glowGlass} scale={[.19,.29,.18]} raycast={noRaycast}/>
    {[.16,-.16].map(y=><mesh key={y} geometry={geo.box} material={lanternPost} scale={[.26,.055,.24]} position={[0,y,0]} raycast={noRaycast}/>)}
    {[-1,1].flatMap(x=>[-1,1].map(z=><mesh key={x+':'+z} geometry={geo.box} material={lanternPost}
      position={[x*.1,0,z*.098]} scale={[.032,.32,.032]} raycast={noRaycast}/>))}
  </group>;
}

function layeredFallback(placements: ModelPlacement[]) {
  const trunks: Part[] = [], boughs: Part[] = [];
  for (const {position:[x,y,z],height:h,yaw,width=1} of placements){
    trunks.push([x,y+h*.18,z,.047*h,h*.39,.046*h,yaw]);
    for(let tier=0;tier<5;tier++){
      const branch=(.24-tier*.037)*h*width;
      boughs.push([x,y+h*(.36+tier*.13),z,branch,h*.36,branch,yaw+tier*.44]);
    }
  }
  return <><Instances parts={trunks} geometry={geo.cyl} color="#554531" material={forestTrunk} shadow={false}/>
    <Instances parts={boughs} geometry={geo.cone} color="#3d5334" jitter={.34} flat shadow={false}/></>;
}

export function RelayDressing({height,pineSpots,reduced}: {height: Height; pineSpots: PineSpot[]; reduced: boolean}) {
  const {hero,forest,cliffs,rocks,brush,stoneFallback} = useMemo(() => {
    const [, ...others] = pineSpots;
    const forest: ModelPlacement[] = others.map(([x,z,s],i) => ({
      position:[x,height(x,z)-.1,z],height:(3.25+rand(i+94)*.67)*s,
      yaw:.57+i*2.39,width:.86+rand(i+236)*.31,
    }));
    const hero: Vec3 = [-7.4,height(-7.4,-2)-.07,-2];
    const cliffs: ModelPlacement[] = outcrops.map(([x,z,h,yaw,width]) => {
      // The GLB's long axis is Z (half-length .81 of native height).
      // Rotate its cleft faces along the contours, then seat the visible
      // lip using the rotated footprint, not the elevation at its pivot.
      const angle = Math.PI/2 + yaw*.37;
      const cos=Math.abs(Math.cos(angle)), sin=Math.abs(Math.sin(angle));
      const lateral=h*(.40*cos+.81*sin);
      const frontCourse=sceneOneFinished&&z>-7.55;
      const seatedWidth=frontCourse?Math.min(width,(Math.abs(x)-1.09)/lateral):width;
      const front = seatedWidth*h*(.81*cos+.40*sin);
      const lip = Math.min(height(x,z+front*.87),height(x-.32,z+front*.71),height(x+.32,z+front*.71))-.24;
      const spansPassage=sceneOneFinished&&z<=-7.55&&Math.abs(x)-seatedWidth*lateral<1.12&&z+front>-7.98;
      const floor=spansPassage?Math.max(2.19,lip):Math.abs(x)<1.4?Math.max(2.05,lip):lip;
      return {position:[x,floor,z],height:h,yaw:angle,width:seatedWidth};
    });
    const rocks: ModelPlacement[] = [...shelfBoulders,...foregroundRocks].map(([x,z,h,yaw]) => ({
      position:[x,Math.min(height(x,z)-h*.44,height(x,z+.26)-.06),z],height:h,yaw,width:.86+rand(x*7+z)*.32,
    }));
    const brush: ModelPlacement[] = shelfBrush.flatMap(([x,z,h],i) => {
      const y=height(x,z);
      const variations=[height(x-.25,z),height(x+.25,z),height(x,z-.25),height(x,z+.25)];
      if(sceneOneFinished&&variations.some(side=>Math.abs(side-y)>.28))return [];
      return [{position:[x,y-(sceneOneFinished?.14:.08),z],height:h,yaw:i*2.39}];
    });
    const stoneFallback: Part[] = [...cliffs,...rocks].map(({position:[x,y,z],height:h,yaw}) =>
      [x,y+h*.49,z,h*.59,h*.51,h*.43,yaw]);
    return {hero,forest,cliffs,rocks,brush,stoneFallback};
  },[height,pineSpots]);
  return <>
    <group name="approach-grounded-forest">
      <KitProp name="pine" position={hero} extent={[3.05,4.65,2.9]} yaw={.54}
        fallback={layeredFallback([{position:hero,height:4.65,yaw:.54}])}/>
      <KitRepeats name="pine" placements={forest} fallback={layeredFallback(forest)}/>
    </group>
    <group name="approach-stone-terraces">
      <KitRepeats name="cliff-module" placements={cliffs}
        fallback={<Instances parts={stoneFallback} geometry={geo.rock} color="#625f53" material={stone} shadow={false}/>}/>
      <KitRepeats name="boulder" placements={rocks} fallback={null}/>
      <KitRepeats name="grass-tuft" placements={brush} fallback={null}/>
    </group>
    <Passage reduced={reduced}/>
  </>;
}
