import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {playbackSteps} from '../client/playback-steps.js';
import {playbackStartSave,playbackRevealSave} from '../client/playback-save.js';
import type {ActionOption,PublicSave} from '../shared/types.js';

/** #94: the guards' fight ends on the narrator's line with no turn. Every save shown during playback must name only a combatant, or the tactical controls read a missing actor and the page goes blank. */
test('a Curated fight played back to its closing narration never names a non-combatant turn',()=>{
 let rng=733;const dice=(sides:number)=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return 1+Math.floor(rng/4294967296*sides);};
 let s:Save=createSave({name:'Playback audit',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION});
 let closing=0,checked=0;
 const check=(save:PublicSave,where:string)=>{checked++;if(!save.turn)return;
  assert.ok(save.tactical?.actors[save.turn.actorId],`${where}: turn names ${save.turn.actorId}, who has no tactical record`);
  assert.ok([...save.party,...save.enemies].some(a=>a.id===save.turn!.actorId),`${where}: turn names ${save.turn.actorId}, who is not in the fight`);};
 const act=(id:string)=>{const before=publicSave(s);s=JSON.parse(JSON.stringify(applyAction(s,id,dice))) as Save;const after=publicSave(s),frames=after.presentation??[];
  for(const [index,last] of playbackSteps(frames)){check(playbackStartSave(before,after,frames,index),`${id} step ${index} start`);check(playbackRevealSave(before,after,frames,index,last),`${id} step ${index}-${last} reveal`);}
  closing+=frames.filter(f=>f.actorId==='dm'&&!f.turn&&f.tactical).length;};
 for(const id of ['enter','counterweight:read','counterweight:pawl','counterweight:weight','counterweight:pin','quick','fight'])act(id);
 assert.equal(s.mode,'combat');
 for(let step=0;step<400&&s.mode==='combat';step++){
  const options=legalActions(s),t=s.tactical!,foes=s.enemies.filter(e=>e.hp>0);
  let choice:ActionOption|undefined=options.find(a=>a.id==='tactical:auto')??options.find(a=>a.id==='tactical:death')??options.filter(a=>a.kind==='attack').sort((a,b)=>t.actors[a.targetId!].hp-t.actors[b.targetId!].hp)[0];
  if(!choice&&t.actors.hero.economy.action){const distance=(id:string)=>{const [x,y]=id.split(':')[2].split(',').map(Number);return Math.min(...foes.map(e=>Math.max(Math.abs(x-t.cells[e.id][0]),Math.abs(y-t.cells[e.id][1]))));};choice=options.filter(a=>a.kind==='move').sort((a,b)=>distance(a.id)-distance(b.id))[0];}
  choice??=options.find(a=>a.id==='tactical:end');
  assert.ok(choice,`no legal combat progress at step ${step}`);act(choice.id);
 }
 assert.equal(s.mode,'explore','the guards fall and the party walks on');
 assert.ok(closing>0,'the fight closes on a narrator line with no turn, the frame that blanked the page');
 assert.ok(checked>10);
});

test('Cookfire attack playback keeps Guard HP before the first impact, then reveals nonfatal and fatal damage',()=>{
 for(const fatal of [false,true]){
  const dice=(n:number)=>n===20?15:fatal?n:Math.min(n,2);
  let s=createSave({name:'Guard impact audit',classId:'guardian',backgroundId:'delver',appearanceId:'ember',rulesVersion:CURATED_RULES_VERSION});
  const act=(id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),id);s=applyAction(s,id,dice);};
  for(const id of ['enter','ledge'])act(id);
  const previousEmpty=publicSave(s);act('fight');
  const opening=publicSave(s);
  const initiative=opening.presentation??[];
  assert.ok(initiative.length);
  assert.ok(playbackStartSave(previousEmpty,opening,initiative,0).enemies.some(a=>a.id==='guard-1'),'show newly spawned combatant during initiative');
  for(let i=0;i<12&&s.turn?.actorId!=='hero';i++)act('tactical:auto');
  const before=publicSave(s);
  act('tactical:attack:guard-1');
  const after=publicSave(s),frames=after.presentation??[];
  assert.equal(frames.length,1,'regression occurs on the first attack frame');
  const hp=(view:PublicSave,id:string)=>view.enemies.find(x=>x.id===id)?.hp;
  assert.equal(hp(playbackStartSave(before,after,frames,0),'guard-1'),8,'damage must not change the Guard while the die is in the air');
  assert.equal(hp(playbackRevealSave(before,after,frames,0,0),'guard-1'),fatal?0:3);
  assert.equal(hp(playbackRevealSave(before,after,frames,0,0),'guard-2'),hp(before,'guard-2'));
 }
});

test('Echo starts the approach during a roll while reserving damage and the falling pose for impact',()=>{
 let s=createSave({name:'Lane',classId:'scout',raceId:'elf',backgroundId:'survivor',appearanceId:'moon',campaign:'seventh-chime'});
 for(const id of ['chime:pass','enter','ledge','fight'])s=applyAction(s,id,n=>n);
 const before=publicSave(s),after=publicSave(applyAction(s,'end_turn',n=>n===20?18:1)),frames=after.presentation!;
 const k=frames.findIndex(f=>f.actorId==='guard-1');
 assert.ok(k>0);
 const start=playbackStartSave(before,after,frames,k),reveal=playbackRevealSave(before,after,frames,k,k);
 assert.notDeepEqual(start.enemies[0].position,frames[k-1].enemies[0].position);
 assert.deepEqual(start.enemies[0].position,reveal.enemies[0].position);
 assert.equal(start.party[0].hp,before.party[0].hp);assert.ok(reveal.party[0].hp<start.party[0].hp);
});
