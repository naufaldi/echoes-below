import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {previewSlot,creditedModel} from '../client/character-preview.js';
import {arrivalModels} from '../client/room-arrival.js';
import {reviewModels,releasedModel,releaseCast,CAST_ROOT,VOICE_ROOT,releaseCues} from '../client/release-media.js';
import {hasNarrator,hasEffect,RECORDING_ROOT,passageTakes} from '../client/recording-cues.js';

test('the release selects 16 distinct heroes and keeps the two default companions independent of names',()=>{
 const models=new Set<string>();
 for(const raceId of ['human','elf','halfling','dwarf'] as const)for(const classId of ['guardian','scout','adept','cleric'] as const){
  const slot=previewSlot({id:'hero',name:'Mira',raceId,classId,side:'party'},releaseCast);
  const url=releasedModel(slot!);
  assert.ok(slot&&url&&url.startsWith(CAST_ROOT));models.add(url);
  assert.ok(creditedModel(slot,url));assert.equal(creditedModel(slot,'/assets/kaykit/Knight.glb'),false);
 }
 assert.equal(models.size,16);
 for(const [id,classId,raceId,slot] of [['hero','scout','elf','rogue'],['mira','scout','elf','mira-pathfinder'],['oren','guardian','dwarf','oren-watch']] as const){
  assert.equal(previewSlot({id,classId,raceId,side:'party',name:'Alden'},releaseCast),slot);
 }
 for(const invalid of ['../fighter','user','__proto__','constructor','rogue/../rogue','file:rogue','rogue.glb','rogue?'])assert.equal(releasedModel(invalid),undefined);
 assert.equal(releaseCast.length,94);
});

test('local review covers every playable body, dedicated companion and other shipped model once',()=>{
 const legacy:string[]=JSON.parse(readFileSync('public/assets/audit-index.json','utf8'));
 const manifest=JSON.parse(readFileSync('public/assets/cast-v1/manifest.json','utf8'));
 const expected=new Set([...legacy,...manifest.files.map(({file}:{file:string})=>CAST_ROOT+file)]);
 const files=reviewModels(legacy);
 assert.deepEqual(new Set(files),expected);
 assert.equal(files.length,expected.size);
 assert.equal(reviewModels([...legacy,legacy[0],CAST_ROOT+'fighter.glb']).length,expected.size);
 for(const raceId of ['human','elf','halfling','dwarf'] as const)for(const classId of ['guardian','scout','adept','cleric'] as const){
  const slot=previewSlot({id:'hero',raceId,classId,side:'party'},releaseCast);
  assert.ok(slot&&files.includes(CAST_ROOT+slot+'.glb'),raceId+' '+classId);
 }
 for(const slot of ['mira-pathfinder','oren-watch','dwarf-fighter'])assert.ok(files.includes(CAST_ROOT+slot+'.glb'),slot);
});

test('only fixed neighbouring rooms prepare local files, respecting data saver and slow links',()=>{
 for(const scene of ['title','gallery','bell','archive-4','__proto__','hall/../archive-2','https://example.com'])assert.deepEqual(arrivalModels(scene),[]);
 for(const connection of [{saveData:true},{effectiveType:'slow-2g'},{effectiveType:'2g'},{effectiveType:'3g'}])assert.deepEqual(arrivalModels('hall',connection),[]);
 const camp=arrivalModels('hall',{effectiveType:'4g'});
 assert.deepEqual(camp.filter(file=>file.startsWith(CAST_ROOT)),['goblin-guard','scrit','goblin-scout','goblin-cookpot'].map(releasedModel));
 for(const scene of ['approach','hall','cookfire','prison','archive-1','archive-2','archive-3']){
  const files=arrivalModels(scene);
  assert.ok(files.length&&files.length<=8);assert.equal(new Set(files).size,files.length);
  for(const url of files){
   assert.match(url,/^\/assets\/(cast-v1|expansion)\/[a-z0-9_-]+\.(glb|gltf)$/i);
   assert.ok(statSync('public'+url).size);
  }
 }
});

test('released sound matches only a visible passage and its speaker and ships no script index',async()=>{
 assert.equal(RECORDING_ROOT,VOICE_ROOT);assert.ok(hasNarrator&&hasEffect('toll')&&hasEffect('evade'));
 const manifest=JSON.parse(readFileSync('public/assets/voices-v1/manifest.json','utf8'));
 assert.equal(manifest.files.length,releaseCues.length);
 assert.equal(new Set(releaseCues).size,releaseCues.length);
 for(const e of manifest.files)assert.deepEqual(Object.keys(e).sort(),['bytes','file','sha256']);
 const text='Pip dips one wing into the water. Somewhere on the far bank, a dog barks.';
 const takes=await passageTakes({text});assert.equal(takes.length,1);
 assert.ok(manifest.files.some((e:{file:string})=>e.file===takes[0].slot+'.mp3'));
 assert.deepEqual(await passageTakes({text,role:'Mira'}),[]);
 assert.deepEqual(await passageTakes({text:text+' Another sentence.'}),[]);
});
