import {test} from 'node:test';
import assert from 'node:assert/strict';
import {characterPresentation} from '../client/character-preview.js';
import {portraitLook} from '../client/portrait-look.js';

test('legacy actors keep their stock fallback in the released world and portraits',t=>{
 // localCast enables the shipping roster only in a browser.
 if(!('window' in globalThis)){
  Object.defineProperty(globalThis,'window',{value:{},configurable:true});
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');});
 }
 const hero=Object.freeze({id:'hero',side:'party',classId:'scout',appearanceId:'moon'} as const);
 const guard=Object.freeze({id:'guard',side:'enemy',name:'Goblin Guard',classId:'goblin',appearanceId:'ember',assetId:'skeleton'} as const);
 for(const [actor,slot,stock] of [
  [hero,'human-rogue','/assets/kaykit/Rogue_Hooded.glb'],
  [guard,'goblin-guard','/assets/expansion/skeleton.glb'],
 ] as const){
  const {primary,baseline}=characterPresentation(actor),portrait=portraitLook(actor);
  assert.equal(primary.asset,'/assets/cast-v1/'+slot+'.glb');
  assert.equal(baseline.asset,stock);
  assert.equal(portrait.asset,primary.asset);
  assert.deepEqual(portrait.fallback,baseline);
 }
 assert.deepEqual(portraitLook({...hero,id:'mirror-hero'}),portraitLook({...hero,raceId:'human'}));
});
