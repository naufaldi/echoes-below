import * as THREE from 'three';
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
/** Clones a character model with the actor's props and palette. The world and the portrait studio share this, so a portrait always matches the in-game look. Geometry and textures stay shared with the loaded asset; only materials are cloned. */
export function dressCharacter(scene:THREE.Object3D,actor:Pick<Actor,'appearanceId'|'classId'>,preserveAsset=false){
 const o=clone(scene),{appearanceId:look,classId:role}=actor,cleric=role==='cleric',post=look==='saffron';
 const tint=look==='moon'?'#b0cbe2':look==='moss'?'#bdd3ac':look==='ash'?'#8a8580':'#eed0b0';
 const guest=look==='cedar'?'#b86445':look==='harbour'?'#379caa':look==='lilac'?'#9978d5':'';
 const cloth=guest||(post?'#ffb123':look==='moon'?'#5d9ced':look==='moss'?'#68ab71':cleric?'#f9dd91':'#cc4838');
 o.traverse(n=>{
  const m=n as THREE.Mesh;
  if(!m.isMesh)return;
  m.castShadow=true;m.receiveShadow=true;
  if(!preserveAsset){
   if(OPTIONAL.includes(n.name))m.visible=false;
   if(cleric&&n.name==='Round_Shield')m.visible=true;
   if(cleric&&['1H_Sword','Badge_Shield','Knight_Helmet'].includes(n.name))m.visible=false;
   if(post&&n.name==='Knife'||(guest||look==='bronze')&&/Sword|Shield|Wand|Crossbow|Knife|Throwable|Spellbook/i.test(n.name))m.visible=false;
  }
  const originals=Array.isArray(m.material)?m.material:[m.material];
  const materials=originals.map(original=>{
   const material=original.clone(),paint=material as THREE.MeshStandardMaterial;
   if(!paint.color||preserveAsset&&original.name!=='Accent')return material;
   if(look==='bronze'&&!preserveAsset){
    paint.map=null;paint.color.set('#ad8752');paint.metalness=.65;paint.roughness=.45;
   }else if(look==='ash'){
    paint.color.multiply(new THREE.Color(tint));desaturate(material);
   }else if(preserveAsset){
    paint.color.multiply(new THREE.Color(tint));
    if(guest||look==='moss'||look==='moon')dye(material,cloth,'cloth');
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
 return o;
}
/** Race is drawn as breadth on the shared human models until race variants exist (CHARACTERS.md §2, Phase B). */
export const raceBreadth=(raceId?:Actor['raceId'],url='')=>url.endsWith('/dwarf-fighter.glb')?1:raceId==='dwarf'?1.25:raceId==='elf'?.88:1;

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
