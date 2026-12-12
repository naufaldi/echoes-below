import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,publicSave} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {tableView,spaceMiniatures} from '../client/echo-formation.js';
import {travel} from './support/chime-route.js';
import type {Actor} from '../shared/types.js';

test('Echo separates a crowd for display, retaining every stored position and the exact Curated grid',()=>{
 const v=publicSave(previewSave('archive-1','echo'));
 const close=v.party.map((a):Actor=>({...a,position:[0,0]})),cluster=[...close,...close.map((a,i):Actor=>({...a,id:'exp-'+i,side:'enemy'}))];
 const original=structuredClone(cluster),shown=spaceMiniatures(cluster);
 assert.deepEqual(cluster,original);
 assert.deepEqual(spaceMiniatures(cluster),shown);
 for(const a of shown)for(const b of shown)if(a.id!==b.id)assert(Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1])>1.25);
 const grid=publicSave(applyAction(previewSave('archive-1','curated'),'exp_fight',n=>n));
 assert.equal(grid.mode,'combat');assert.equal(tableView(grid),grid);
});

test('the named defenders retain Echo stats, command ids and distance checks even when they have a different model',()=>{
 const leaders:Record<string,string>={'archive-7':'Archivist Sel','market-7':'Council Marshal Rusk','roots-6':'The Rootbound Warden','choir-7':'Conductor Aras','depth-7':'The Heart’s Custodian'};
 let seen=0;
 travel({name:'Lina',classId:'guardian',raceId:'human',appearanceId:'moon',backgroundId:'envoy'},{side:1,plan:'people',beforeRoom:s=>{
  if(!leaders[s.sceneId])return;
  const launch=(chime?:typeof s.chime)=>publicSave(applyAction({...s,chime},'exp_fight',n=>n));
  const fight=launch(s.chime),base=launch(),before=structuredClone(fight),view=tableView(fight)!;
  assert.equal(fight.mode,'combat');assert.equal(fight.enemies[0].name,leaders[s.sceneId]);
  assert.equal(fight.actions,view.actions);assert.deepEqual(fight,before);
  assert.deepEqual(fight.actions.map(a=>[a.id,a.check]),base.actions.map(a=>[a.id,a.check]));
  for(const [i,e] of fight.enemies.entries()){
   const other=base.enemies[i];
   assert.deepEqual([e.id,e.position,e.hp,e.classId,e.attributes,e.defense],[other.id,other.position,other.hp,other.classId,other.attributes,other.defense]);
  }
  seen++;
 }});
 assert.equal(seen,Object.keys(leaders).length);
});
