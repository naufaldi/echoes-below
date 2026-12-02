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
