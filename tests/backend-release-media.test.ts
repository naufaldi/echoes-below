import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {previewSlot,creditedModel} from '../client/character-preview.js';
import {releasedModel,releaseCast,CAST_ROOT,VOICE_ROOT,releaseCues} from '../client/release-media.js';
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
