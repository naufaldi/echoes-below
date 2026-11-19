import {useMemo} from 'react';
import * as THREE from 'three';
import {Flame, Instances, Prop, geo, mat, noRaycast, rand, type Part} from './rooms/kit';
import {KitProp,KitRepeats,type ModelPlacement} from './SceneOnePrivatePreview';
import {fireReflection, valleyMist} from './SceneOneSurfaces';
import {ApproachFlame, LanternFallback, RelayDressing} from './SceneOneRelayDressing';
import {sceneOneFinished,sceneOnePolished} from './SceneOnePreviewLook';
import {SceneOneGroundDressing} from './SceneOneGroundDressing';
import {SceneOneCache} from './SceneOneCache';

type TerrainHeight = (x: number, z: number) => number;
type Point = [number, number];

function geometry(vertices: number[], indices: number[]) {
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

// Three real ridgelines recede diagonally behind the playable hill. Their colors
// approximate the amount of haze at each distance, including beyond the room fog.
const ridgeBands = [
  {x: -22, z: -36, y: -4, stone: '#687985', forest: '#637482'},
  {x: -17, z: -28, y: -5, stone: '#5d7079', forest: '#526971'},
  {x: -12, z: -20, y: -5.4, stone: '#53646a', forest: '#485d61'},
];

// Tileable erosion marks on the actual 3D ridges. The base colors still carry
// the distance haze, so the texture never competes with the playable trail.
function makeRidgeTexture() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = 2 * Math.PI * x / size, v = 2 * Math.PI * y / size;
    const strata = Math.sin(5*v + 1.3*Math.sin(2*u-v));
    const flecks = Math.sin(11*u+19*v) * Math.sin(17*u-9*v);
    const scree = Math.sin(3*u+2*v) * Math.cos(u-4*v);
    const tone = Math.round(229 + 7*strata + 8*scree + 6*flecks);
    const j = 4 * (y*size+x);
    data[j] = tone; data[j+1] = tone; data[j+2] = tone; data[j+3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
const ridgeTexture = makeRidgeTexture();

// An entire tiered conifer in one instance, with 45 triangles. The jagged
// skirt and shorter limbs keep the distant forest from reading as cones.
const ridgeConifer = (() => {
  const vertices: number[] = [], indices: number[] = [];
  const sides = 5;
  for (let tier = 0; tier < 3; tier++) {
    const base = vertices.length / 3;
    const radius = .31 - tier*.065;
    const height = tier*.245;
    for (let side = 0; side < sides; side++) {
      const angle = side * Math.PI*2/sides + tier*.35;
      const branch = .82 + rand(side+17*tier)*.31;
      const x = Math.cos(angle)*radius*branch, z = Math.sin(angle)*radius*branch;
      vertices.push(x,height+rand(side+11*tier)*.09,z);
      vertices.push(x*.72,height+.11,z*.72);
    }
    const tip = vertices.length/3;
    vertices.push(0,height+.48,0);
    for (let side = 0; side < sides; side++) {
      const a = base + 2*side, b = base + 2*((side+1)%sides);
      indices.push(a,a+1,b,a+1,b+1,b,a+1,tip,b+1);
    }
  }
  return geometry(vertices,indices);
})();

const ridges = ridgeBands.map((band, layer) => {
  const vertices: number[] = [], indices: number[] = [], uv: number[] = [], pines: Part[] = [], conifers: Part[] = [];
  for (let i = 0; i < 67; i++) {
    const along = (i - 33) * 1.35;
    const x = band.x + .83 * along;
    const z = band.z - .56 * along;
    const crest = band.y + 1.9 * Math.sin(i * .22 + layer * 1.7) + 1.2 * Math.cos(i * .36 - layer) + rand(i + layer * 71) * .9;
    vertices.push(x + 5, -13, z + 5, x + 2, crest - 3.5, z + 2,
      x, crest, z, x - 4, crest - 1.2, z - 4, x - 7, -13, z - 7);
    for (let row=0; row<5; row++) uv.push(along/13, row*.62);
    if (i > 0) {
      for (let row = 0; row < 4; row++) {
        const j = (i - 1) * 5 + row;
        indices.push(j, j + 1, j + 5, j + 1, j + 6, j + 5);
      }
    }
    const size = 1.2 + rand(i * 3 + layer) * (layer === 2 ? 3 : 2.2);
    conifers.push([x,crest-.15,z,size,size,size,rand(i+layer*93)*6.28]);
    for (let tier = 0; tier < 3; tier++) {
      const width = size * (.32 - .07 * tier);
      pines.push([x, crest + size * (.18 + .21 * tier), z, width, size * .63, width, i]);
    }
  }
  const mesh = geometry(vertices, indices);
  mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  return {
    mesh, pines, conifers,
    texturedStone: new THREE.MeshBasicMaterial({color: band.stone, map: ridgeTexture, fog: false, side: THREE.DoubleSide}),
    stone: new THREE.MeshBasicMaterial({color: band.stone, fog: false, side: THREE.DoubleSide}),
    forest: new THREE.MeshBasicMaterial({color: band.forest, fog: false, side: THREE.DoubleSide}),
  };
});

function treeBelt(height: TerrainHeight) {
  const pines: Part[] = [], trunks: Part[] = [];
  for(let i=0;i<78;i++){
    const row=Math.floor(i/13), column=i%13;
    const x=-18.4+column*1.08+(rand(i+414)-.5)*1.4;
    const z=-5.75-row*2.03+(rand(i+86)-.5)*1.7;
    if(x>-10.3&&z>-10.9)continue;
    const y=height(x,z)-.08, h=1.37+rand(i+233)*1.9, width=.83+rand(i+825)*.3;
    trunks.push([x,y+h*.22,z,h*.026,h*.48,h*.026,i*2.4]);
    pines.push([x,y+h*.22,z,h*width,h,h*width,i*2.4]);
  }
  return {pines,trunks};
}

const farCanopy = new THREE.MeshStandardMaterial({color:'#46564a',roughness:1,side:THREE.DoubleSide});
const mistMaterial = new THREE.MeshBasicMaterial({
  map: valleyMist(), color: '#b0bcc4', fog: false, transparent: true,
  opacity: .14, depthWrite: false, side: THREE.DoubleSide,
});
const mistCard = new THREE.PlaneGeometry(1,1);
const reflectionPlane = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const reflection = new THREE.MeshBasicMaterial({
  map:fireReflection(),color:'#ffbc6c',transparent:true,opacity:.91,depthWrite:false,blending:THREE.AdditiveBlending,
  polygonOffset:true,polygonOffsetFactor:-4,toneMapped:false,
});
const reflections: [number, number, number, number, number][] = [
  [.54,-4.08,.64,1.83,-.25],[-.73,-4.19,.48,1.49,.19],
  [1.98,1.64,.49,.95,-.16],[1.75,2.27,.4,.63,-.18],
];

const grassBlade = geometry([
  -.03,0,0, .03,0,0, .08,.2,0,
  -.08,0,.03, -.025,0,.035, -.13,.16,.06,
  0,0,-.015, .036,0,-.015, .05,.14,-.11,
], [0,1,2,3,4,5,6,7,8]);
const grassMaterial = new THREE.MeshStandardMaterial({color: '#7a7940', roughness: 1, side: THREE.DoubleSide});
const blueTread = new THREE.MeshStandardMaterial({color: '#847d6b', roughness: .72});
const amberGlass = new THREE.MeshStandardMaterial({color: '#ffd28e', emissive: '#ffa94e', emissiveIntensity: 2.2});
const iron = new THREE.MeshStandardMaterial({color: '#292724', roughness: .8});
const dampCanvas = new THREE.MeshStandardMaterial({color: '#797247', roughness: .94, side: THREE.DoubleSide});
const wetStone = new THREE.MeshStandardMaterial({color: '#626457', roughness: .73, flatShading: true});

function Lamp({x}: {x: number}) {
  return <group position={[x, 1.36, -5.35]}>
    <mesh geometry={geo.box} material={iron} scale={[.24,.055,.22]} position={[0,.17,0]} raycast={noRaycast}/>
    <mesh geometry={geo.box} material={iron} scale={[.19,.05,.18]} position={[0,-.15,0]} raycast={noRaycast}/>
    <mesh geometry={geo.box} material={amberGlass} scale={[.155,.29,.14]} raycast={noRaycast}/>
    {[-1,1].map(side => <mesh key={side} geometry={geo.box} material={iron} position={[side*.071,0,.074]} scale={[.023,.29,.022]} raycast={noRaycast}/>)}
  </group>;
}

const shelterCloth = (() => {
  const vertices: number[] = [], indices: number[] = [];
  for (let across = 0; across <= 7; across++) {
    const t = across / 7;
    for (let length = 0; length <= 8; length++) {
      const u = length / 8;
      const sag = Math.sin(t * Math.PI) * (.11 + .09 * Math.sin(u * Math.PI));
      vertices.push(2.93 + 1.13 * t, 1.48 - 1.27 * t - sag + .034 * Math.cos(length * 1.6), .45 + 1.52 * u + (u-.5)*.18*t);
      if (across && length) {
        const a = across * 9 + length;
        indices.push(a-10,a-9,a,a-10,a,a-1);
      }
    }
  }
  return geometry(vertices, indices);
})();

const campStones: Part[] = Array.from({length: 10}, (_, i) => {
  const angle = i * Math.PI / 5;
  return [2 + Math.cos(angle)*.44,.09,1 + Math.sin(angle)*.44,.155,.12,.127,angle];
});
const firewood: Part[] = [
  [2,.08,.96,.47,.13,.11,.5], [2,.12,1.04,.42,.12,.1,2.1], [1.96,.14,1,.36,.1,.1,1.2],

];
const loosePlanks: Part[] = [[-4.2,.028,1.23,.46,.05,.13,-.56],[-4.5,.035,1.05,.52,.06,.17,.13]];
const mossSprigs: Part[] = [[-1.39,2.77,-5.81,.22,.11,.14],[1.38,2.66,-5.76,.22,.11,.15],[1.54,2.43,-5.73,.16,.13,.13]];

const roadPebbleSpots: Point[] = [[-1.4,4.3],[-2,2.1],[-2.5,-.1],[-1.55,-2.3],[-.52,-3.4],[1.2,3.5],[-.6,5.3],[1.4,1.8]];
const brushSpots: Point[] = [[-5.2,.2],[-5.9,2.7],[-4.6,5.9],[-7.5,-3.9],[4.9,3.1],[5.3,4.8],[6.5,1.8],[-4.1,-5.5],[4.6,-4.95],[2.8,-7.9],[-3.4,-8.8]];
const ledgeSpots: Point[] = [[-6.1,3.6],[-5.3,5.5],[-4.8,6.4],[-3.5,7.7],[2.7,7.7],[4.1,7.4],[5.2,6.65],[6.2,5.7],[6.7,3.5],[-4.6,-6.2],[-5.45,-6.9],[4.5,-6.45],[5.6,-7.3]];

export default function SceneOneLandscapePreview({height, reduced, kit, pineSpots}: {
  height: TerrainHeight; reduced: boolean; kit: boolean; pineSpots: [number,number,number][];
}) {
  const valleyTrees=useMemo(()=>sceneOneFinished?treeBelt(height):null,[height]);
  const {ledges, moss, grass, shrubs, shrubModels, grit, scree, bluff} = useMemo(() => {
    const ledges: Part[] = [], moss: Part[] = [], grass: Part[] = [], shrubs: Part[] = [], grit: Part[] = [], scree: Part[] = [];
    const shrubModels: ModelPlacement[] = [];
    const bluff: ModelPlacement[] = Array.from({length:9},(_,i)=>{
      const x=-5.8+1.4*i, z=8.27+.52*Math.sin(x*.45);
      const h=1.48+rand(i+821)*.67;
      return {position:[x,height(x,z+.33)-h*.91,z],height:h,yaw:Math.PI/2+(rand(i+125)-.5)*.5,width:.97+rand(i+80)*.37};
    });
    for (const [i,[x,z]] of ledgeSpots.entries()) {
      const y = height(x,z);
      ledges.push([x,y-.12,z,.56+rand(i+9)*.5,.6+rand(i+4)*.44,.55+rand(i+1)*.3,i*.7,.15,-.3]);
      moss.push([x-.13,y+.32,z+.19,.48,.14,.33,i*.7,.16,-.24]);
    }
    for (const [i,[cx,cz]] of brushSpots.entries()) {
      for (let j=0; j<16; j++) {
        const k = i*17+j;
        const x = cx+(rand(k+900)-.5)*2.5, z = cz+(rand(k+546)-.5)*1.7;
        if (Math.abs(x)<3.9 && z>-5.9 && z<5.5) continue;
        const s = .55 + rand(k+3)*.77;
        grass.push([x,height(x,z),z,s,s,s,k*2.4]);
      }
      shrubModels.push({position:[cx,height(cx,cz)-.034,cz],height:.26+rand(i+245)*.21,yaw:i*2.399});
      for(let j=0; j<5; j++){
        const angle=j*2.4, r=.13+rand(i+j)*.16;
        const x=cx+Math.cos(angle)*r, z=cz+Math.sin(angle)*r;
        shrubs.push([x,height(x,z)+.22+rand(j+i*5)*.15,z,.17,.13,.17,angle]);
      }
    }
    for (const [i,[cx,cz]] of roadPebbleSpots.entries()) {
      for(let j=0; j<12; j++){
        const k=i*12+j, x = cx + (rand(k+351)-.5)*1.43, z = cz+(rand(k+633)-.5)*1.4;
        const s=.025+rand(k+985)*.066;
        grit.push([x,height(x,z)+s*.24,z,s*1.4,s*.6,s,k]);
      }
    }
    for (let i=0;i<28;i++){
      const side=i%2?1:-1, x=side*(3.3+rand(i+390)*3), z=-5.5-rand(i+735)*3.8, s=.13+rand(i+10)*.37;
      scree.push([x,height(x,z)+s*.26,z,s*1.24,s,s*.86,i,.3,.2]);
    }
    return {ledges,moss,grass,shrubs,shrubModels,grit,scree,bluff};
  },[height]);
  const ring = <Instances parts={campStones} geometry={geo.rock} color={kit?"#74685a":"#86756a"} flat shadow={false}/>;
  const campfireFallback = <>{ring}{kit&&<Instances parts={firewood} color="#634731" shadow={false}/>}
    {sceneOnePolished?<ApproachFlame position={[2,.19,1]} size={.83} reduced={reduced}/>
      :<Flame position={[2,.23,1]} size={.7} reduced={reduced}/>}</>;
  const cloth = <mesh geometry={shelterCloth} material={dampCanvas} raycast={noRaycast} receiveShadow castShadow/>;
  const shelter = <>{cloth}{[.5,1.9].map(z=><mesh key={z} position={[3,.75,z]} material={mat('#5f4a33')} castShadow>
    <cylinderGeometry args={[.05,.06,1.5,6]}/>
  </mesh>)}</>;
  const groundMat = <mesh geometry={geo.box} position={[3.53,.012,1.28]} scale={[.65,.025,1.23]} rotation={[0,.08,0]} raycast={noRaycast}>
    <meshStandardMaterial color="#907c4b" roughness={1}/>
  </mesh>;
  return <>
    {ridges.map((ridge,i) => <group key={i}>
      <mesh geometry={ridge.mesh} material={kit?ridge.texturedStone:ridge.stone} raycast={noRaycast}/>
      <Instances parts={kit?ridge.conifers:ridge.pines} geometry={kit?ridgeConifer:geo.cone} color="#536570" material={ridge.forest} shadow={false}/>
    </group>)}
    {valleyTrees&&<group name="approach-valley-tree-belt">
      <Instances parts={valleyTrees.trunks} geometry={geo.cyl} color="#554d3d" jitter={.23} shadow={false}/>
      <Instances parts={valleyTrees.pines} geometry={ridgeConifer} color="#46564a" material={farCanopy} shadow={false}/>
    </group>}
    {kit&&<group name="broken-approach-valley-mist">
      <mesh geometry={mistCard} material={mistMaterial} position={[-15,-4.5,-17]} scale={[19,3,1]}
        rotation={[0,.48,0]} raycast={noRaycast}/>
      <mesh geometry={mistCard} material={mistMaterial} position={[-23,-5,-26]} scale={[24,3.7,1]}
        rotation={[0,.53,0]} raycast={noRaycast}/>
    </group>}
    {sceneOnePolished&&<RelayDressing height={height} pineSpots={pineSpots} reduced={reduced}/>}
    {sceneOneFinished&&<>
      <SceneOneGroundDressing height={height}/>
      <SceneOneCache/>
      <group name="approach-fractured-verge">
        <KitRepeats name="cliff-module" placements={bluff}
          fallback={<Instances parts={ledges.slice(1,10)} geometry={geo.rock} color="#6e6e64" flat shadow={false}/>}/>
      </group>
    </>}
    {!sceneOnePolished&&<Instances parts={kit?ledges.filter((_,i)=>i!==0&&i!==8):ledges} geometry={geo.rock} color="#6e6e64" flat shadow={false}/>}
    {kit&&<KitProp name="boulder" position={[-6.1,height(-6.1,3.6)-.12,3.6]} extent={[1.62,1.15,1.25]} yaw={.16}
      fallback={<Instances parts={[ledges[0]]} geometry={geo.rock} color="#6e6e64" flat shadow={false}/>}/>}
    {kit&&<KitProp name="cliff-module" position={[6,height(6,3.4)-.15,3.4]} extent={[1.1,1.04,1.95]} yaw={-.32}
      fallback={<Instances parts={[ledges[8]]} geometry={geo.rock} color="#6e6e64" flat shadow={false}/>}/>}
    {!sceneOnePolished&&<Instances parts={moss} geometry={geo.rock} color="#777641" flat shadow={false}/>}
    <Instances parts={sceneOnePolished?[]:kit?scree.slice(1):scree} geometry={geo.rock} color="#777466" flat shadow={false}/>
    {kit&&<KitProp name="stone-rubble" position={[scree[0][0],height(scree[0][0],scree[0][2]),scree[0][2]]} extent={[.85,.35,.7]}
      fallback={<Instances parts={[scree[0]]} geometry={geo.rock} color="#777466" flat shadow={false}/>}/>}
    {!sceneOneFinished&&<Instances parts={grit} geometry={geo.rock} color="#787161" flat shadow={false}/>}
    {sceneOneFinished
      ? <group name="approach-grounded-scrub"><KitRepeats name="rust-shrub" placements={shrubModels}
          fallback={<Instances parts={shrubs} geometry={geo.rock} color="#874d34" flat shadow={false}/>}/></group>
      : <Instances parts={shrubs} geometry={geo.rock} color="#874d34" flat shadow={false}/>}
    <Instances parts={grass} geometry={grassBlade} color="#7a7940" material={grassMaterial} shadow={false}/>
    {kit&&<>
      <KitProp name="grass-tuft" position={[-4.9,height(-4.9,2.25),2.25]} extent={[.72,.43,.69]} yaw={.38} fallback={null}/>
      <KitProp name="rust-shrub" position={[4.95,height(4.95,3.37),3.37]} extent={[.92,.68,.84]} yaw={-.48} fallback={null}/>
    </>}
    {!kit&&<Instances parts={firewood.concat(loosePlanks)} color="#634731" shadow={false}/>}
    {kit&&<KitProp name="broken-plank" position={[-4.31,0,1.17]} extent={[.73,.1,.32]} yaw={-.28}
      fallback={<Instances parts={loosePlanks} color="#634731" shadow={false}/>}/>}
    <KitProp name="campfire-base" position={[2,sceneOnePolished?-.14:0,1]} extent={[1.39,.59,1.39]} fallback={campfireFallback}
      fittedDetail={sceneOnePolished?<ApproachFlame position={[0,.47,0]} size={.88} reduced={reduced}/>
        :<Flame position={[0,.58,0]} size={.73} reduced={reduced}/>}/>
    {kit?<KitProp name="tarp-shelter" position={[3.5,.01,1.21]} extent={sceneOnePolished?[1.88,1.78,1.83]:[1.30,1.53,1.65]} yaw={sceneOnePolished?.4:0} fallback={shelter}/>:cloth}
    <KitProp name="woven-ground-mat" position={[3.53,0,1.28]} extent={[.65,.10,1.23]} yaw={.08} fallback={groundMat}/>
    {!sceneOneFinished&&<>
      <mesh geometry={geo.box} position={[0,.062,-4.86]} scale={[2.27,.007,.105]} material={blueTread} raycast={noRaycast}/>
      <mesh geometry={geo.box} position={[0,.043,-5.31]} scale={[2.07,.007,.095]} material={blueTread} raycast={noRaycast}/>
    </>}
    {sceneOnePolished ? [-1.20,1.20].map(x=>
      <group name="relay-wall-lantern" key={x} position={[x,1.0,-5.13]}>
        <KitProp name="wall-lantern" extent={[.37,.62,.40]} yaw={x<0?.12:-.12} fallback={<LanternFallback/>}/>
        <pointLight position={[0,.28,.31]} color="#ffc078" intensity={5.2} distance={4.2} decay={2}/>
      </group>)
      :[-1.08,1.08].map(x=><KitProp key={x} name="wall-lantern" position={[x,1.18,-5.17]} extent={[.24,.41,.23]}
        fallback={<Lamp x={x}/>}/>)}
    {kit&&<KitProp name="hanging-ivy" position={[1.37,2.27,-5.78]} extent={[.41,.72,.22]}
      fallback={<Instances parts={mossSprigs} geometry={geo.rock} color="#62673c" shadow={false}/>}/>}
    {!sceneOnePolished&&<pointLight position={[.15,1.25,-5.25]} color={kit?"#ffb475":"#ffab63"} intensity={kit?9.5:12} distance={4.5} decay={2}/>}
    <pointLight position={[1.94,sceneOnePolished?.83:.5,1.12]} color="#ffb869" intensity={sceneOnePolished?7:kit?5:8} distance={3.4} decay={2}/>
    {sceneOnePolished&&<group name="approach-wet-reflections">
      {reflections.map(([x,z,sx,sz,yaw])=><mesh key={x} geometry={reflectionPlane} material={reflection}
        position={[x,.024,z]} rotation={[0,yaw,0]} scale={[sx,1,sz]} raycast={noRaycast}/>)}
    </group>}
    {sceneOneFinished?<group name="approach-ruined-crest">
      <KitProp name="stone-arch" position={[-3.7,height(-3.7,-8.68)-.22,-8.68]} extent={[1.72,1.8,.84]} yaw={-.13}
        fallback={<Prop file="Arch_QwWdOcNIMh.glb" position={[-3.7,height(-3.7,-8.45)-.28,-8.45]} height={1.6} rotation={.1}/>}/>
    </group>:<Prop file="Arch_QwWdOcNIMh.glb" position={[-3.7,height(-3.7,-8.45)-.28,-8.45]} height={1.6} rotation={.1}/>}
    <KitProp name="ruined-column" position={[3.15,height(3.15,-8.25)-.2,-8.25]} extent={[.48,1.38,.48]} yaw={-.18}
      fallback={<Prop file="Column_6y1EFzpRI9.glb" position={[3.15,height(3.15,-8.25)-.2,-8.25]} height={1.38}/>}/>
    {!sceneOnePolished&&<Instances parts={[[-4.55,height(-4.55,-11)+.22,-11,1.8,.64,.56,.31],[2.4,height(2.4,-11)+.2,-11,1.22,.6,.48,-.34]]} color="#777363" material={wetStone} shadow={false}/>}
  </>;
}
