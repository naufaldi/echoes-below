import * as THREE from 'three';
import {dyeTrade,fitTrades} from './costume-kit.js';
import {sideNpcSlot,stockDetail} from './character-preview.js';
import {creatureReactions,faceForward} from './creature-motion.js';
import {fitHeadpiece} from './stock-costume.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Actor} from '../shared/types.js';
const OPTIONAL=['1H_Sword_Offhand','Rectangle_Shield','Round_Shield','Spike_Shield','2H_Sword','Spellbook','Spellbook_open','1H_Wand','Knife_Offhand','1H_Crossbow','2H_Crossbow','Throwable'];
/** The `ash` palette (#98): an NPC on a party model loses most of its colour after the texture is applied, so a borrowed green hood reads grey-brown, not as Mira. A tint alone only darkens, it cannot change the hue. */
function desaturate(material:THREE.Material){material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),diffuseColor.rgb,.2);');};material.customProgramCacheKey=()=>'ash';}
/** Coloured cloth shares a packed texture with faces and hair on the stock cast.
 * Select only that dye after the texture lookup. Authored models opt in with Accent. */
function dye(material:THREE.Material,colour:string,region:'cloth'|'hood'|'cape'|'robe'){
 const key='dye-'+region;
 material.onBeforeCompile=shader=>{
  shader.uniforms.clothColour={value:new THREE.Color(colour)};
  const mask=region==='cloth'?'1.0':region==='hood'?'smoothstep(.003,.018,c.g-max(c.r,c.b))':region==='robe'?'smoothstep(.012,.065,c.b-c.g)':'smoothstep(.025,.14,c.r-max(c.g,c.b))';
  shader.fragmentShader='uniform vec3 clothColour;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 c=diffuseColor.rgb;
    float intensity=max(max(c.r,c.g),c.b);
    diffuseColor.rgb=mix(c,clothColour*(intensity*1.32+.008),${mask}*.88);`);
 };
 material.customProgramCacheKey=()=>key;
}
/** Clones a character model with the actor's props and palette. The world and the portrait studio share this, so a portrait always matches the in-game look. Only the world fits the head to the body (fitHead). Geometry and textures stay shared with the loaded asset; only materials are cloned. */
export function dressCharacter(scene:THREE.Object3D,actor:Pick<Actor,'appearanceId'|'classId'>&Partial<Pick<Actor,'id'|'side'|'name'|'raceId'|'enemyRole'>>&{entityKind?:'npc'},preserveAsset=false){
 const resident=preserveAsset&&sideNpcSlot(actor)?actor.id:undefined;
 const o=clone(scene),{appearanceId:look,classId:role}=actor,cleric=role==='cleric',post=look==='saffron';
 faceForward(o);
 const tint=look==='moon'?'#b0cbe2':look==='moss'?'#bdd3ac':look==='ash'?'#8a8580':'#eed0b0';
 const guest=look==='cedar'?'#b86445':look==='harbour'?'#379caa':look==='lilac'?'#9978d5':'';
 const cloth=guest||(post?'#ffb123':look==='moon'?'#5d9ced':look==='moss'?'#68ab71':cleric?'#f9dd91':'#cc4838');
 o.traverse(n=>{
  const m=n as THREE.Mesh;
  if(!m.isMesh)return;
  m.castShadow=true;m.receiveShadow=true;
  if(resident==='side:stolen-play'&&n.name==='Courier_Bandage')m.visible=false;
  if(!preserveAsset){
   if(OPTIONAL.includes(n.name))m.visible=false;
   if(actor.id==='scrit'&&(n.name==='Imp_Chains'||n.name==='Imp_SpikedCollar'))m.visible=false;
   if(cleric&&n.name==='Round_Shield')m.visible=true;
   if(cleric&&['1H_Sword','Badge_Shield','Knight_Helmet'].includes(n.name))m.visible=false;
   if(post&&n.name==='Knife'||(guest||look==='bronze')&&/Sword|Shield|Wand|Crossbow|Knife|Throwable|Spellbook/i.test(n.name))m.visible=false;
  }
  const originals=Array.isArray(m.material)?m.material:[m.material];
  const materials=originals.map(original=>{
   const material=original.clone(),paint=material as THREE.MeshStandardMaterial;
   if(!paint.color)return material;
   // The catalogue remembers Ilyra's face in bronze. Keep her engraved features.
   if(preserveAsset&&actor.id==='index-librarian'&&look==='bronze'){
    paint.metalness=.46;paint.roughness=.39;
    material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float value=dot(diffuseColor.rgb,vec3(.29,.59,.12));
     vec3 patina=mix(vec3(.032,.106,.087),vec3(.82,.427,.175),smoothstep(.015,.123,value));
     diffuseColor.rgb=patina*(.44+1.83*value);`);};
    material.customProgramCacheKey=()=>'bronze-keeper';
    return material;
   }
   if(resident&&n.name==='Body')dyeTrade(resident,material);
   if(preserveAsset&&original.name!=='Accent')return material;
   if(actor.id==='scrit'&&n.name==='Imp_Body'&&!preserveAsset){
    material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec3 skin=diffuseColor.rgb;
     diffuseColor.rgb=mix(skin,vec3(.72,1.,.35)*(skin.r*.91+.028),smoothstep(.009,.055,skin.r-max(skin.g,skin.b)));`);};
    material.customProgramCacheKey=()=>'scrit-cook';
   }else if(look==='bronze'&&!preserveAsset){
    paint.map=null;paint.color.set('#ad8752');paint.metalness=.65;paint.roughness=.45;
   }else if(look==='ash'){
    paint.color.multiply(new THREE.Color(tint));desaturate(material);
   }else if(preserveAsset){
    paint.color.multiply(new THREE.Color(tint));
    if(guest||look==='moss'||look==='moon'||look==='ember')dye(material,cloth,'cloth');
   }else if(role==='scout'&&(n.name.startsWith('Rogue_')||post))dye(material,cloth,'hood');
   else if(n.name==='Knight_Cape')dye(material,cloth,'cloth');
   else if(cleric&&/^Knight_(Arm|Body|Leg)|Round_Shield/.test(n.name)){
    paint.color.multiply(new THREE.Color(look==='ember'?'#ffdfa4':tint));paint.metalness=.23;paint.roughness=.57;
   }else if(n.name.startsWith('Mage_')&&!n.name.includes('Head'))dye(material,look==='ember'?'#bc4f5a':cloth,'robe');
   else if(role==='guardian'&&n.name!=='Knight_Head')paint.color.multiply(new THREE.Color(tint));
   return material;
  });
  m.material=Array.isArray(m.material)?materials:materials[0]!;
 });
 if(resident)fitTrades(scene,o,resident);
 if(!preserveAsset)fitHeadpiece(o,stockDetail(actor),role);
 return o;
}
/** Height still comes from the actor. Authored race models already have their own proportions. */
export function raceBreadth(raceId?:Actor['raceId'],url=''){
 if(/\/(?:dwarf-[a-z]+|oren-watch|elf-(?:wizard|cleric)|mira-pathfinder)\.glb$/.test(url))return 1;
 if(raceId==='elf'&&(/\/assets\/cast-v1\/(?:rogue|fighter)\.glb$/.test(url)||!import.meta.env?.PROD&&/^\/__echoes_character_review\/(?:rogue|fighter)\.glb$/.test(url)))return 1;
 return raceId==='dwarf'?1.25:raceId==='elf'?.88:1;
}

/** Only release the actor's copies. Cached GLTF geometry and textures belong to the loader. */
export function disposeOutfit(object:THREE.Object3D){
 const skeletons=new Set<THREE.Skeleton>();
 object.traverse(node=>{
  const mesh=node as THREE.SkinnedMesh;
  if(mesh.isMesh)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();
  if(mesh.isSkinnedMesh)skeletons.add(mesh.skeleton);
 });
 for(const skeleton of skeletons)skeleton.dispose();
}

const drawn=/^(?:1H_.+|2H_.+|Imp_Mace|.+_Shield|Shield|Shield_Grip|Heraldry|Knife(?:_Offhand)?|Throwable|Spellbook(?:_open)?|Weapon_.+|Arrow_Nocked.*|Bowstring.*|Bow_String_Draw|Scout_Native_Shortbow|Bone_Bow(?:_Native_String)?|Potion|Fireglass|Rusk_Command_Sabre|Sentinel_Guard_Blade|Vark_CommandBlade|Gear_CommandBlade_R|Adept_Focusing_Staff|(?:Rootbound|Warden)_Glaive)$/;
/** Capture original visibility once, on the dressed clone. Never turn the loader's optional gear back on. */
export function wardrobe(root:THREE.Object3D){
 const parts:{node:THREE.Object3D;visible:boolean}[]=[];
 root.traverse(n=>{if(drawn.test(n.name))parts.push({node:n,visible:n.visible});});
 const scout=parts.some(p=>p.node.name==='Knife'&&p.visible);
 return (outfit:'social'|'combat'|'ranged'|'item'|'tea')=>{
  for(const {node,visible} of parts){
   if(node.name==='Fireglass'||outfit==='tea')node.visible=node.name==='Fireglass'&&outfit==='tea'&&visible;
   else if(node.name==='Potion'||outfit==='item')node.visible=node.name==='Potion'&&outfit==='item'&&visible;
   else if(scout&&node.name==='1H_Crossbow')node.visible=outfit==='ranged';
   else node.visible=outfit!=='social'&&visible&&!(outfit==='ranged'&&node.name==='Knife');
  }
 };
}

// CHARACTERS.md §3 keeps a head within a third of the body. These three approved exports
// measure .438, .447 and .378 from chin to crown, so their heads need fitting in the world.
const HEADS:Readonly<Record<string,number>>={fighter:.642,rogue:.619,'mira-pathfinder':.823};
/** Scale the head joint on a clone. The file, its clips and the portrait keep the sculpted head,
 * and modelDimensions measures the same fit, so the race's height still holds. */
export function fitHead<T extends THREE.Object3D>(root:T,url:string){
 const slot=/^\/(?:assets\/cast-v1|__echoes_character_review)\/([a-z-]+)\.glb$/.exec(url)?.[1]??'';
 if(Object.hasOwn(HEADS,slot))root.getObjectByName('Head')?.scale.setScalar(HEADS[slot]);
 return root;
}

const dimensions=new WeakMap<THREE.Object3D,ReturnType<typeof measure>>();
function measure(source:THREE.Object3D,clips:THREE.AnimationClip[],url:string){
 const root=fitHead(clone(source),url),mixer=new THREE.AnimationMixer(root);
 const neutral=['Rest','Idle','Unarmed_Idle','Idle_Loop','Spider_Idle'].map(id=>clips.find(c=>c.name.split('|').includes(id))).find(Boolean);
 if(neutral){mixer.clipAction(neutral).play();mixer.update(0);}
 faceForward(root);
 wardrobe(root)('social');
 // Box3.setFromObject includes hidden props below the feet. Only the visible costume sets scale and floor.
 const box=new THREE.Box3(),local=new THREE.Box3();
 root.updateMatrixWorld(true);
 root.traverseVisible(node=>{
  const m=node as THREE.SkinnedMesh;
  if(!m.isMesh)return;
  if(m.isSkinnedMesh){m.computeBoundingBox();local.copy(m.boundingBox);}
  else{if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();local.copy(m.geometry.boundingBox!);}
  box.union(local.applyMatrix4(node.matrixWorld));
 });
 if(box.isEmpty())box.setFromObject(root);
 const size=box.getSize(new THREE.Vector3()),animations=creatureReactions(root,clips,neutral,size.y);
 mixer.stopAllAction();mixer.uncacheRoot(root);
 return {animations,height:size.y,size,min:box.min.y,center:box.getCenter(new THREE.Vector3())};
}
export function modelDimensions(source:THREE.Object3D,clips:THREE.AnimationClip[],url=''){
 let result=dimensions.get(source);if(!result){result=measure(source,clips,url);dimensions.set(source,result);}
 return result;
}
