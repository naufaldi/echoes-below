import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {surveySeat,tableView,spaceMiniatures} from '../client/echo-formation.js';
import {performance,performanceClip,witnessActivity} from '../client/character-performance.js';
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

test('the first camp puts the companions by the tracks and hearth until an approach action',()=>{
 for(const rulesVersion of ['echo-v1','curated-srd-5.2.1-v1'] as const){
  const s=createSave({rulesVersion,name:'Lina',classId:'guardian',raceId:'human',appearanceId:'moon',backgroundId:'envoy'}),v=publicSave(s),before=structuredClone(v),view=tableView(v)!;
  for(const [person,place] of [['mira','tracks'],['oren','camp']]){
   const a=view.party.find(x=>x.id===person)!.position,b=v.scene.entities.find(x=>x.id===place)!.position;
   assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1.15);
  }
  assert.deepEqual(v,before);
  const moved=publicSave(applyAction(s,'tracks:hero',n=>n));
  const original=structuredClone(moved),placed=tableView(moved)!;
  assert.deepEqual(moved,original);
  if(moved.tactical)assert.deepEqual(placed.party,moved.party);
  else{
   assert.deepEqual(placed.party[0].position,moved.party[0].position);
   assertClear(placed.party);
  }
 }
});

test('switching the active explorer leaves room to pass at the tracks, hall, cookfire and cell',()=>{
 const start=createSave({name:'Sola',classId:'cleric',raceId:'dwarf',appearanceId:'moss',backgroundId:'delver'});
 const paths=[
  ['tracks:mira','tracks:hero','tracks:oren'],
  ['enter','inspect:oren','inspect:mira','inspect:hero'],
  ['enter','chain:mira','chain:oren'],
  ['enter','ledge','distract','offer','prison','pick','unlock','ledger']
 ];
 for(const path of paths){
  let state=structuredClone(start);
  for(const id of path){
   const save=publicSave(state),a=tableView(save)!;
   state=applyAction(state,id,()=>1);
   const update=publicSave(state),original=structuredClone(update),b=tableView(update)!;
   assert.deepEqual(update,original);
   assert.equal(b.actions,update.actions);
   if(a.scene.id!==b.scene.id)continue;
   // The three miniatures walk independently at the same speed, stopping
   // on arrival. Checking only the endpoints misses two actors swapping.
   const at=(i:number,d:number)=>{
    const [x,y]=a.party[i].position,[u,v]=b.party[i].position;
    const t=Math.min(1,d/(Math.hypot(u-x,v-y)||1));
    return [x+t*(u-x),y+t*(v-y)];
   };
   for(let d=0;d<=7;d+=.04)for(let i=1;i<3;i++)for(let j=0;j<i;j++){
    const [x,y]=at(i,d),[u,v]=at(j,d);
    assert.ok(Math.hypot(x-u,y-v)>1,`${id} crosses ${b.party[i].id} and ${b.party[j].id}`);
   }
  }
 }
});

function assertClear(party:Actor[]){
 for(const a of party)for(const b of party)if(a!==b)assert.ok(Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1])>=1.48,a.name+' overlaps '+b.name);
}

test('the shared meal, prison release and bell standoff have room for every actor without changing the save',()=>{
 let s=createSave({name:'Lina',classId:'scout',raceId:'elf',appearanceId:'moon',backgroundId:'envoy'});
 for(const action of ['enter','ledge','offer','prison','unlock','ledger','bell']){
  s=applyAction(s,action,n=>n);
  const save=publicSave(s),old=structuredClone(save),view=tableView(save)!;
  assert.deepEqual(old,save);
  assert.equal(view.actions,save.actions);
  assertClear(view.party);
  const at=(id:string)=>view.scene.entities.find(e=>e.id===id)!;
  if(action==='offer')assert.equal(at('passage').open,true);
  if(action==='prison')assert.ok(at('courier').position[1]>at('gate').position[1]+1);
  if(action==='unlock'){
   assert.ok(at('courier').position[1]<at('gate').position[1]);
   assert.ok(view.party.every(a=>a.position[1]<-.75));
  }
  if(action==='bell')assert.ok(Math.abs(at('seal').position[1]-at('vark').position[1])<.3);
 }
});

test('Archive scenes follow the chosen outcome in Echo without importing Curated preparation actions',()=>{
 for(const room of [1,2,3,4,5,6,7,8]){
  const saved=previewSave(('archive-'+room) as Parameters<typeof previewSave>[0],'echo');
  const untouched=structuredClone(saved),before=publicSave(saved);
  assert.equal(before.scene.resolution,undefined);
  assert.ok(!before.actions.some(a=>/^(ink|infirmary|index):/.test(a.id)));
  const at=(id:string)=>before.scene.entities.filter(e=>e.id===id);
  if(room===2)assert.equal(at('ink-apprentice').length,1);
  if(room===3)assert.equal(at('index-sentinel').length,1);
  if(room===4)assert.equal(witnessActivity(at('field-medic')[0],before.scene),'tap');
  if(room===8)assert.equal(at('archive-boatman').length,1);
  for(const choice of [0,1]){
   const {scene}=publicSave(applyAction(saved,'exp_choice:'+choice,n=>n));
   assert.equal(scene.resolution,choice);
   if(room===2){
    assert.equal(scene.inkGarden?.departed,true);
    assert.equal(scene.inkGarden?.lanternTaken,choice===0);
    assert.equal(scene.entities.some(e=>e.id==='ink-apprentice'),false);
   }
   if(room===3)assert.ok(!scene.entities.some(e=>e.id==='index-sentinel'));
   if(room===4){
    const medic=scene.entities.find(e=>e.id==='field-medic')!;
    assert.equal(medic.elevation,0);
    assert.equal(witnessActivity(medic,scene),undefined);
    assert.equal(!!scene.infirmary?.spilled,choice===0);
   }
  }
  if(before.actions.some(a=>a.id==='exp_choice:0'&&a.check)){
   const miss=publicSave(applyAction(saved,'exp_choice:0',()=>1));
   assert.equal(miss.scene.resolution,undefined);
   if(room===4)assert.equal(miss.scene.infirmary?.drained,false);
  }
  assert.deepEqual(saved,untouched);
 }
});

test('survey and choir put speakers on their seats and dais without moving doors or combat targets',()=>{
 const visited:string[]=[];
 travel({name:'Lina',classId:'scout',raceId:'elf',appearanceId:'moon',backgroundId:'envoy'},{side:0,plan:'people',beforeRoom:s=>{
  if(s.sceneId!=='roots-4'&&s.sceneId!=='choir-7')return;
  const save=publicSave(s),copy=structuredClone(save),view=tableView(save)!;
  const witness=view.scene.entities.find(e=>e.id==='encounter')!;
  assert.equal(witness.kind,'npc');
  if(s.sceneId==='roots-4'){
   assert.deepEqual(witness.position,surveySeat);
   const actor={...view.party[0],id:witness.id};
   const activity=witnessActivity(witness,view.scene),motion=performance(actor,{combat:false,activity,talking:true,moving:false});
   assert.equal(motion,'seated');
   assert.equal(performanceClip(['Talk','Sit_Chair_Idle'],motion,actor),'Sit_Chair_Idle');
   assert.equal(performanceClip(['Rest','Talk'],motion,actor),'Rest');
  }else{
   assert.deepEqual(witness.position,[0,7.4]);
   assert.equal(witness.elevation,.512);
  }
  assert.deepEqual(save,copy);
  assert.equal(view.actions,save.actions);
  const combat=publicSave(applyAction(s,'exp_fight',n=>n));
  assert.equal(combat.mode,'combat');
  assert.equal(tableView(combat)!.scene,combat.scene);
  const legacy=publicSave(previewSave(s.sceneId,'echo'));
  const door=legacy.scene.entities.find(e=>e.id==='encounter')!;
  assert.equal(door.kind,'door');
  assert.deepEqual(tableView(legacy)!.scene.entities.find(e=>e.id===door.id),door);
  visited.push(s.sceneId);
 }});
 assert.deepEqual(visited,['roots-4','choir-7']);
});
