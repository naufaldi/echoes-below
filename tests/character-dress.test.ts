import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dressCharacter} from '../client/character-dress';
import {characterPresentation} from '../client/character-preview';

test('authored portrait and world dressing retain PBR maps and only shade Accent',()=>{
 const root=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),['Body','Accent'].map(name=>{
  const m=new THREE.MeshStandardMaterial({color:'#af9877',map:new THREE.Texture(),normalMap:new THREE.Texture(),roughnessMap:new THREE.Texture()});m.name=name;return m;
 }));
 mesh.name='1H_Sword';root.add(mesh);
 const outfit=(appearanceId:string,authored=true)=>dressCharacter(root,{classId:'cleric',appearanceId},authored).children[0] as typeof mesh;
 const ember=outfit('ember'),moss=outfit('moss'),bronze=outfit('bronze');
 for(const result of [ember,moss,bronze]){
  assert.equal(result.visible,true);
  for(const [i,material] of result.material.entries()){
   assert.notEqual(material,mesh.material[i]);
   for(const map of ['map','normalMap','roughnessMap'] as const)assert.equal(material[map],mesh.material[i][map]);
  }
  assert.equal(result.material[0].color.getHex(),mesh.material[0].color.getHex());
 }
 assert.notEqual(ember.material[1].color.getHex(),moss.material[1].color.getHex());
 assert.notEqual(ember.material[1].color.getHex(),mesh.material[1].color.getHex());
 const stock=outfit('bronze',false);
 assert.equal(stock.visible,false);
 assert.equal(stock.material[0].map,null);
 assert.ok(mesh.material[0].map);
});

test('server render and absent opt-in select the same stock asset for both surfaces',()=>{
 const {primary,baseline}=characterPresentation({id:'index-librarian',classId:'goblin',side:'enemy'});
 assert.equal(primary,baseline);
 assert.equal(primary.preserveAsset,false);
 assert.ok(primary.asset.startsWith('/assets/'));
});

import {wardrobe,modelDimensions} from '../client/character-dress';
test('each dressed copy changes held props with its action and clears both hands at rest and during healing',()=>{
 const source=new THREE.Group();
 for(const name of ['Knife','1H_Crossbow','2H_Crossbow','Potion','Knife_Offhand','Fireglass','Hood']){
  const part=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());part.name=name;
  if(name!=='Hood')part.position.y=-3;
  source.add(part);
 }
 const actor=dressCharacter(source,{classId:'scout',appearanceId:'ember'}),wear=wardrobe(actor);
 const visible=()=>actor.children.filter(n=>n.visible).map(m=>m.name);
 wear('social');assert.deepEqual(visible(),['Hood']);
 wear('combat');assert.deepEqual(visible(),['Knife','Hood']);
 wear('ranged');assert.deepEqual(visible(),['1H_Crossbow','Hood']);
 wear('item');assert.deepEqual(visible(),['Potion','Hood']);
 wear('tea');assert.deepEqual(visible(),['Fireglass','Hood']);
 wear('social');assert.deepEqual(visible(),['Hood']);
 assert.ok(source.children.every(n=>n.visible));
 const dims=modelDimensions(source,[]);assert.equal(dims.min,-.5);assert.equal(dims.height,1);
 assert.equal(modelDimensions(source,[]),dims);
});
test('a creature without dodge can sidestep an attack without playing its damage clip or modifying the source',()=>{
 const source=new THREE.Group(),spine=new THREE.Bone();spine.name='spine';source.add(spine);
 const idle=new THREE.AnimationClip('Idle',1,[new THREE.QuaternionKeyframeTrack('spine.quaternion',[0,1],[0,0,0,1,0,0,0,1])]);
 const clips=[idle],dims=modelDimensions(source,clips);
 const dodge=dims.animations.find(a=>a.name==='Dodge')!;assert.ok(dodge);
 assert.equal(clips.length,1);
 const copy=source.clone(),mixer=new THREE.AnimationMixer(copy);mixer.clipAction(dodge).setLoop(THREE.LoopOnce,1).play();
 mixer.update(.22);assert.ok(copy.children[0].quaternion.angleTo(spine.quaternion)>.1);
 mixer.update(.55);assert.ok(copy.children[0].quaternion.angleTo(spine.quaternion)<.001);
});

import {raceBreadth} from '../client/character-dress';
test('race-specific models keep their sculpted proportions while the shared fallback still scales',()=>{
 const root='/__echoes_character_review/';
 assert.equal(raceBreadth('dwarf',root+'dwarf-cleric.glb'),1);
 assert.equal(raceBreadth('dwarf',root+'human-rogue.glb'),1.25);
 assert.equal(raceBreadth('elf',root+'rogue.glb'),1);
 assert.equal(raceBreadth('elf','/assets/cast-v1/rogue.glb'),1);
 assert.equal(raceBreadth('elf','/assets/cast-v1/fighter.glb'),1);
 assert.equal(raceBreadth('elf','/assets/rogue.glb'),.88);
});

test('a bundled elf headpiece follows the head and stays off the source and authored rig',()=>{
 const source=new THREE.Group(),head=new THREE.Bone(),face=new THREE.Object3D();
 head.name='head';face.name='Rogue_Head_Hooded';source.add(head,face);
 const hero={id:'hero',appearanceId:'moss',classId:'scout',raceId:'elf'} as const;
 const actor=dressCharacter(source,hero),piece=actor.getObjectByName('Detail_elf')!;
 assert.equal(piece.parent,actor.getObjectByName('head'));
 assert.equal(head.children.length,0);
 assert.equal(dressCharacter(source,hero,true).getObjectByName('Detail_elf'),undefined);
 assert.equal(dressCharacter(source,{...hero,raceId:'human'}).getObjectByName('Detail_elf'),undefined);
});

function joint(parent:THREE.Object3D,name:string,x=0,y=0){
 const b=new THREE.Bone();b.name=name;b.position.set(x,y,0);parent.add(b);return b;
}

test('a sideways spider turns on its clone and moves its whole skeleton clear of the floor on a miss',()=>{
 const source=new THREE.Group(),base=joint(source,'Root'),body=joint(base,'Thorax',0,.41);
 const leg=joint(body,'L1_Coxa',.19,-.41);joint(body,'Head',.4);joint(body,'Abdomen',-.44);
 const shell=new THREE.Mesh(new THREE.BoxGeometry(1,1,1));shell.position.y=.5;source.add(shell);
 const idle=new THREE.AnimationClip('Spider_Idle',1,[]),bounds=modelDimensions(source,[idle]);
 const actor=dressCharacter(source,{classId:'spider'},true),mixer=new THREE.AnimationMixer(actor);
 const position=(name:string)=>actor.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
 const before=position(leg.name);
 assert.ok(position('Head').z>.39);
 assert.equal(source.rotation.y,0);
 assert.ok(bounds.animations.some(a=>a.name==='Hit'));
 const action=mixer.clipAction(bounds.animations.find(a=>a.name==='Dodge')!);
 action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();
 mixer.update(.22);
 assert.ok(position(leg.name).y>.12);
 assert.ok(position(leg.name).x<before.x-.28);
 mixer.update(.46);
 assert.ok(position(leg.name).distanceTo(before)<.0001);
});

test('a slime compresses during a miss and never replaces an authored reaction',()=>{
 const source=new THREE.Group();joint(joint(source,'Ground'),'Gel');
 source.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1)));
 const idle=new THREE.AnimationClip('Idle',1,[]),hit=new THREE.AnimationClip('Hit',.42,[]);
 const {animations}=modelDimensions(source,[idle,hit]);
 const dodge=animations.find(a=>a.name==='Dodge')!;
 assert.equal(animations.find(a=>a.name==='Hit'),hit);
 assert.ok(dodge);
 const posed=source.clone(),gel=posed.getObjectByName('Gel')!,mixer=new THREE.AnimationMixer(posed);
 mixer.clipAction(dodge).play();mixer.update(.22);
 assert.ok(gel.position.x<-.28&&gel.scale.y<.8&&gel.scale.x>1);
 assert.ok(Math.abs(gel.scale.x*gel.scale.y*gel.scale.z-1)<.0001);
 assert.equal(gel.position.y,0);
 assert.equal(modelDimensions(source.clone(),[idle,dodge]).animations.length,2);
});
