import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {guildWardrobe} from './guild-wardrobe.js';
import {workshopWardrobe} from './workshop-wardrobe.js';

type Joint='Head'|'Hips'|'Spine2'|'Spine1';
type Vec=THREE.Vector3Tuple;
export type Fit=(bone:Joint,colour:string,geometry:THREE.BufferGeometry,at:Vec,rotation?:Vec,scale?:Vec)=>void;
type Trim=[Joint,THREE.BufferGeometry];
const wardrobeCache=new WeakMap<THREE.Object3D,Map<string,Trim[]>>();

// Pieces are fitted in the body’s rest coordinates. Bake them into the wearing
// joint’s space once, then share one buffer per joint across portraits and play.
function tailor(root:THREE.Object3D,id:string){
 const pieces=new Map<Joint,THREE.BufferGeometry[]>();
 root.updateMatrixWorld(true);
 const add:Fit=(joint,colour,shape,at,rotation=[0,0,0],scale=[1,1,1])=>{
  const g=shape.index?shape.toNonIndexed():shape;
  if(!g.hasAttribute('normal'))g.computeVertexNormals();
  for(const key of Object.keys(g.attributes))if(key!=='normal'&&key!=='position')g.deleteAttribute(key);
  const tint=new THREE.Color(colour),rgb=new Float32Array(g.getAttribute('position').count*3);
  for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),new THREE.Vector3(...scale)));
  if(!pieces.has(joint))pieces.set(joint,[]);
  pieces.get(joint)!.push(g);
 };
 guildWardrobe(id,add);workshopWardrobe(id,add);
 const result:Trim[]=[];
 for(const [joint,parts] of pieces){
  const bone=root.getObjectByName(joint),batch=mergeGeometries(parts);
  if(!bone||!batch)continue;
  batch.applyMatrix4(bone.matrixWorld.clone().invert().multiply(root.matrixWorld));
  result.push([joint,batch]);
 }
 return result;
}
export function fitTrades(source:THREE.Object3D,root:THREE.Object3D,id:string){
 let cache=wardrobeCache.get(source);
 if(!cache){cache=new Map();wardrobeCache.set(source,cache);}
 let pieces=cache.get(id);
 if(!pieces){pieces=tailor(root,id);cache.set(id,pieces);}
 if(!pieces.length)return;
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.1});
 for(const [joint,geometry] of pieces){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Trade_'+joint;mesh.castShadow=true;mesh.receiveShadow=true;
  root.getObjectByName(joint)?.add(mesh);
 }
}

// The coat and face share a texture. Select the original cloth by pigment in
// rest space so the colouring stays fixed through every gesture and expression.
const cuts:Readonly<Record<string,[number,string]>>={
 'side:water-tally':[0,'#199394'],'side:stolen-play':[1,'#525eac'],
 'side:echo-child':[2,'#db6b3c'],'side:evacuation-list':[3,'#ffa52e'],
 'side:novice-name':[4,'#7352b4'],'side:unpaid-oath':[5,'#368c79'],
 'side:shelter-plan':[6,'#8855be'],'side:keeper-keepsake':[7,'#b33545'],
};
export function dyeTrade(id:string,material:THREE.Material){
 if(!Object.hasOwn(cuts,id))return;
 const [pattern,colour]=cuts[id];
 material.onBeforeCompile=shader=>{
  shader.uniforms.pigment={value:new THREE.Color(colour)};
  shader.uniforms.pattern={value:pattern};
  shader.vertexShader='varying vec3 clothPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPos=position;');
  shader.fragmentShader='varying vec3 clothPos; uniform vec3 pigment; uniform int pattern;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 baseTone=diffuseColor.rgb;
    vec3 tone=sqrt(max(baseTone,vec3(.0001)));
    float y=clothPos.y, x=abs(clothPos.x);
    float peak=max(max(baseTone.r,baseTone.g),baseTone.b);
    float level=0., strength=1.;
    float blueDye=smoothstep(-.002,.035,tone.b-min(tone.r,tone.g)*.99)*smoothstep(-.02,.034,tone.b-tone.r+.03);
    float wine=smoothstep(.005,.065,tone.b-tone.g+.01)*smoothstep(.015,.09,tone.r-tone.g);
    if(pattern==0 && y>.24)level=wine+blueDye*.38;
    if(pattern==1 && y>.51 && y<.79 && x<.123){level=(1.-smoothstep(.1,.18,tone.g-tone.b))*(1.-smoothstep(.48,.58,tone.r));strength=1.98;}
    if(pattern==2 && y>.46 && y<.755){level=smoothstep(-.032,.025,tone.b-tone.g)*smoothstep(.025,.125,tone.r-tone.g);strength=1.62;}
    if(pattern==3 && y>.51){level=blueDye;strength=3.65;}
    if(pattern==4 && y>.485 && y<.81){level=smoothstep(-.075,-.01,tone.g-tone.r)*smoothstep(.015,.05,tone.g-tone.b);strength=1.26;}
    if(pattern==5 && y>.32 && y<.81){level=smoothstep(.12,.19,tone.r-tone.g)*(1.-smoothstep(.025,.09,tone.g-tone.b));strength=1.64;}
    if(pattern==6 && y>.25 && y<.79){level=smoothstep(-.055,-.008,tone.b-tone.r)*(1.-smoothstep(.16,.26,peak));strength=3.6;}
    if(pattern==7 && y>.5){level=smoothstep(-.037,.015,tone.b-tone.g)*smoothstep(-.075,-.014,tone.b-tone.r);strength=2.25;}
    diffuseColor.rgb=mix(baseTone,pigment*(peak*strength+.012),clamp(level,0.,1.)*.935);`);
 };
 material.customProgramCacheKey=()=>'resident-cloth';
}
