import test from 'node:test';
import {companionScene,questSpeaker} from '../client/companion-scene.js';
import {SIDE_ADVENTURES} from '../server/side-adventures.js';
import {portraitKey,portraitLook} from '../client/portrait-look.js';
import assert from 'node:assert/strict';
import {characterSlot,CHARACTER_PREVIEW_SLOTS,previewCharacterUrl,previewSlot} from '../client/character-preview';
import {animationClip} from '../shared/animation-cues';
import type {Actor} from '../shared/types';
import {encounterEnemies} from '../server/encounters.js';
import {previewSave} from '../server/dev-preview.js';
import {applyAction,publicSave} from '../server/game.js';
import {npcModelClass,portraitSubjectFor,privateStoryPortraitUrl,resolveOverride} from '../client/portrait-look';
const actor=(overrides:Partial<Actor>={})=>({id:'hero',name:'Adventurer',side:'party',classId:'guardian',...overrides} as const);
test('each player class has a slot and player-chosen labels do not override it',()=>{
 assert.equal(characterSlot(actor({name:'Commander Vark'})),'fighter');
 assert.equal(characterSlot(actor({classId:'scout'})),'rogue');
 assert.equal(characterSlot(actor({classId:'adept'})),'wizard');
 assert.equal(characterSlot(actor({classId:'cleric'})),'cleric');
});
test('named actors and roles stay distinct even when they share a stock placeholder',()=>{
 assert.equal(characterSlot(actor({id:'scrit',side:'enemy',classId:'goblin'})),'scrit');
 assert.equal(characterSlot(actor({id:'index-librarian',side:'enemy'})),'ilyra');
 assert.equal(characterSlot(actor({id:'guard-extra',side:'enemy',classId:'goblin'})),'goblin-guard');
 assert.equal(characterSlot(actor({id:'g2',name:'Goblin guard 2',side:'enemy',classId:'goblin'})),'goblin-guard');
 assert.equal(characterSlot(actor({side:'enemy',classId:'goblin',enemyRole:'goblin_scout'})),'goblin-scout');
 assert.equal(characterSlot(actor({side:'enemy',classId:'vark',enemyRole:'core_colossus',name:'Commander Vark'})),'core-colossus');
 assert.equal(characterSlot(actor({side:'enemy',name:'Commander Vark',classId:'vark'})),'commander-vark');
 assert.equal(characterSlot(actor({side:'enemy',classId:'goblin',name:'Unknown imp'})),undefined);
 assert.equal(new Set(CHARACTER_PREVIEW_SLOTS).size,CHARACTER_PREVIEW_SLOTS.length);
});
test('server-side or deployed resolution has no private URL',()=>assert.equal(previewCharacterUrl(actor()),undefined));
test('spell presentation accepts the contract name and preserves stock compatibility',()=>{
 assert.equal(animationClip(['Spellcast_Shoot','Cast_Spell'],'spell',actor({classId:'adept'})),'Cast_Spell');
 assert.equal(animationClip(['Spellcast_Shoot'],'spell',actor({classId:'adept'})),'Spellcast_Shoot');
});

test('Mira’s optional performance only changes her own Elf Rogue model',()=>{
 const options=['mira-pathfinder','rogue','human-rogue','cleric'];
 const elf=actor({id:'mira',classId:'scout',raceId:'elf'});
 assert.equal(previewSlot(elf,options),'mira-pathfinder');
 assert.equal(previewSlot(elf,['rogue']),'rogue');
 assert.equal(previewSlot({...elf,id:'hero',name:'Mira'},options),'rogue');
 assert.equal(previewSlot({...elf,raceId:'human'},options),'human-rogue');
 assert.equal(previewSlot({...elf,classId:'cleric'},options),'cleric');
});

test('named boss slots are assigned only at their precise encounter positions',()=>{
 for(const [id,enemyRole,slot] of [
  ['vark','hobgoblin_commander','commander-vark'],['archive-7-foe-1','bone_warden','archivist-sel'],
  ['market-7-foe-1','hobgoblin_commander','council-marshal-rusk'],['choir-7-foe-1','resonant_adept','conductor-aras'],['depth-7-foe-1','core_colossus','heart-custodian'],
 ] as const){
  assert.equal(characterSlot(actor({id,enemyRole,side:'enemy'})),slot);
  assert.equal(characterSlot(actor({id:id+'-unrelated',enemyRole,side:'enemy'})),enemyRole.replaceAll('_','-'));
 }
 assert.equal(characterSlot(actor({id:'archive-7-foe-1',name:'Archivist Sel',side:'enemy'})),'archivist-sel');
 assert.equal(characterSlot(actor({id:'bystander',name:'Keeper Neris',side:'enemy'})),'keeper-neris');
});

test('Rootbound Warden, living Warden Ys and field medic use different visual slots',()=>{
 const npc=actor({side:'enemy',classId:'skeleton'}) as Actor;
 assert.equal(characterSlot(encounterEnemies('roots-6',npc,0,false)[0]),'rootbound-warden');
 assert.equal(characterSlot(encounterEnemies('depth-1',npc,0,false)[0]),'bone-warden');
 assert.equal(characterSlot(actor({id:'warden-ys',name:'Warden Ys',side:'enemy'})),'warden-ys');
 assert.equal(characterSlot(actor({id:'field-medic',name:'Rescued field medic',side:'enemy',classId:'cleric'})),'field-medic');
});
test('human alternates are independent explicit options and never replace Elf previews',()=>{
 const options=['human-fighter','fighter','human-rogue','rogue'];
 assert.equal(previewSlot(actor({raceId:'human'}),options),'human-fighter');
 assert.equal(previewSlot(actor({raceId:'elf'}),options),'fighter');
 assert.equal(previewSlot(actor({id:'mira',classId:'scout',raceId:'elf'}),options),'rogue');
 assert.equal(previewSlot(actor({classId:'scout'}),options),'human-rogue');
 assert.equal(previewSlot(actor({raceId:'dwarf'}),['human-fighter']),undefined);
 assert.equal(previewSlot(actor({id:'field-medic',side:'enemy',classId:'cleric'}),['cleric']),undefined);
});

test('Curated Ink Garden world, authored dialogue and Bell Index resolve the same Ilyra identity',()=>{
 const garden=previewSave('archive-2','curated');
 const afterAsk=applyAction(garden,'ink:ask',sides=>sides);
 const scene=publicSave(afterAsk);
 const speaker=afterAsk.logs.at(-1)!.speaker;
 assert.equal(speaker,'apprentice');
 const world=portraitSubjectFor('ink-apprentice',scene);
 const dialogue=portraitSubjectFor(speaker,scene);
 assert.ok(world);
 assert.deepEqual(dialogue,world);
 assert.equal(previewSlot(world,['ilyra']),'ilyra');
 const bellIndex=publicSave(previewSave('archive-3','curated'));
 const librarian=portraitSubjectFor('index-librarian',bellIndex);
 assert.ok(librarian);
 assert.equal(previewSlot(librarian,['ilyra']),'ilyra');
 for(const id of ['ink-apprentice',speaker,'index-librarian'])assert.equal(resolveOverride(id,'neutral',['ilyra-neutral.png']),'/assets/portraits/ilyra-neutral.png');
 assert.equal(portraitSubjectFor(speaker,bellIndex),null,'do not attach dialogue to an unrelated or off-scene entity');
});

test('Each speaking resident has a released rig, an isolated portrait key and one farewell',()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window');
 // Release cast is active in a browser. Avoid enabling any private review route.
 Object.defineProperty(globalThis,'window',{value:{},configurable:true});
 try{
  const looks=new Set<string>();
  for(const adventure of SIDE_ADVENTURES){
   const {name,start}=adventure,id='side:'+adventure.id;
   let state=previewSave(start,'curated',0);
   const act=(action:string)=>state=applyAction(state,action,n=>n);
   const view=publicSave(state),npc=portraitSubjectFor(id,view)!;
   const look=portraitLook(npc),key=portraitKey(look);
   assert.match(look.asset,/^\/assets\/cast-v1\/[a-z-]+\.glb$/);
   assert.notEqual(characterSlot(npc),'cleric',name);
   assert.notEqual(characterSlot({...npc,name:'Someone else'}),characterSlot(npc));
   assert.notEqual(characterSlot({...npc,entityKind:undefined}),characterSlot(npc));
   assert.notEqual(plainHero(name),characterSlot(npc));
   assert.equal(looks.has(key),false,name);looks.add(key);
   assert.deepEqual(portraitSubjectFor(name,view),npc);
   act(id+':accept');
   const startView=publicSave(state);
   assert.equal(questSpeaker(startView)?.id,id);
   act('exp_choice:0');act('exp_next');
   const clue=publicSave(state);assert.equal(portraitSubjectFor(name,clue),null);assert.equal(portraitSubjectFor(id,clue),null);
   act(id+':investigate');assert.equal(questSpeaker(publicSave(state),clue),undefined);
   act('exp_choice:0');act('exp_next');
   const before=publicSave(state);act(id+':choose-0');
   const farewell=publicSave(state),original=JSON.stringify(farewell);
   assert.equal(questSpeaker(farewell),undefined);
   assert.equal(questSpeaker(farewell,{...before,id:'other'}),undefined);
   assert.equal(questSpeaker(farewell,{...before,revision:before.revision-1}),undefined);
   const guest=questSpeaker(farewell,before)!;assert.equal(guest.id,id);
   for(const [width,height] of [[1440,900],[390,844]]){
    const stage=companionScene(farewell,guest,width,height)!;
    assert.ok(stage.face.has('npc:'+id)&&stage.face.has('hero'));
    assert.ok(stage.shot.eye.every(Number.isFinite));
    assert.equal(stage.farewell?.id,id);
    assert.notDeepEqual(stage.farewell?.position,guest.position);
    assert.equal(companionScene(startView,questSpeaker(startView)!,width,height)!.farewell,undefined);
   }
   assert.equal(JSON.stringify(farewell),original);
   assert.equal(portraitSubjectFor(id,farewell),null);
   assert.equal(portraitKey(portraitLook(portraitSubjectFor(name,farewell)!)),key,name);
   assert.equal(portraitSubjectFor(name,{...farewell,revision:farewell.revision+1}),null);
   assert.equal(portraitSubjectFor(name,{...farewell,logs:farewell.logs.map(l=>({...l,source:'ai' as const}))}),null);
  }
 }finally{
  if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window');
 }
 function plainHero(name:string){return characterSlot(actor({name,classId:'cleric'}));}
});

test('Archive side character override uses current NPC kind and exact identity, never the clue or player',()=>{
 for(const [id,start,inspect,end,npc,name] of [
  ['side:water-names','archive-1','archive-2','archive-3','elian','Elian, the ferry clerk'],
  ['side:borrowed-memory','archive-5','archive-6','archive-7','sera','Sera, the witness keeper'],
 ] as const){
  for(const branch of [0,1] as const){
   let state=previewSave(start,'curated',branch); const roll=(sides:number)=>sides;
   const act=(key:string)=>state=applyAction(state,key,roll);
   const advance=()=>{act('exp_choice:'+branch);act('exp_next');};
   const checkNpc=()=>{const view=publicSave(state);const e=view.scene.entities.find(x=>x.id===id);assert.equal(e?.kind,'npc');const subject=portraitSubjectFor(id,view);assert.equal(subject?.name,name);assert.equal(previewSlot(subject!,[npc]),npc);assert.equal(previewSlot(subject!,[]),undefined);assert.equal(portraitSubjectFor(name,view),null,'no authored-name alias without loopback DEV opt-in');assert.equal(privateStoryPortraitUrl(subject),undefined,'no private image without explicit loopback opt-in');};
   checkNpc();act(id+':accept');assert.equal(state.logs.at(-1)?.speaker,name);advance();
   assert.equal(state.sceneId,inspect);const view=publicSave(state);assert.equal(view.scene.entities.find(e=>e.id===id)?.kind,'clue');assert.equal(portraitSubjectFor(id,view),null);act(id+':investigate');assert.equal(state.logs.at(-1)?.speaker,'dm');advance();
   assert.equal(state.sceneId,end);checkNpc();const before=state.logs.length;act(id+':choose-'+branch);assert.ok(state.logs.slice(before).some(l=>l.speaker===name));assert.equal(portraitSubjectFor(id,publicSave(state)),null);
  }
  assert.equal(portraitSubjectFor(id,publicSave(previewSave(start,'echo'))),null);
  assert.equal(previewSlot(actor({id,name,classId:'cleric'}),[npc]),undefined);
  assert.equal(previewSlot(actor({name,classId:'cleric'}),[npc]),undefined);
 }
});

test('curated returning NPCs retain exact asset identity without replacing stock counterparts',()=>{
 for(const [scene,id,slot,classId] of [
  ['archive-8','ally:ferry-return','ferryman','scout'],
  ['roots-3','ally:medic-return','field-medic','cleric'],
  ['archive-4','field-medic','field-medic','cleric'],
 ] as const){
  const save=publicSave(previewSave(scene,'curated',0));
  const subject=portraitSubjectFor(id,save);
  assert.ok(subject,id);
  assert.equal(previewSlot(subject,['ferryman','field-medic']),slot);
  assert.notEqual(previewSlot(subject,['cleric','rogue']),classId==='cleric'?'cleric':'rogue');
  assert.equal(previewSlot(actor({id:id+'-other',classId,side:'enemy'}),['ferryman','field-medic']),undefined);
 }
 const unhelped=publicSave(previewSave('archive-8','curated',1));
 assert.equal(portraitSubjectFor('ally:ferry-return',unhelped),null);
});

test('local cast selects sixteen race and class models and keeps named companions distinct',()=>{
 const seen=new Set<string>();
 for(const raceId of ['human','elf','dwarf','halfling'] as const){
  for(const classId of ['guardian','scout','adept','cleric'] as const){
   const hero=actor({raceId,classId,name:'Oren'});
   const file=previewSlot(hero,CHARACTER_PREVIEW_SLOTS);
   assert.ok(file);
   seen.add(file);
   assert.equal(previewSlot(hero,[]),undefined);
   assert.equal(previewSlot({...hero,side:'enemy'},CHARACTER_PREVIEW_SLOTS),undefined);
  }
 }
 assert.equal(seen.size,16);
 assert.equal(previewSlot(actor({id:'oren',raceId:'dwarf'}),CHARACTER_PREVIEW_SLOTS),'oren-watch');
 assert.equal(previewSlot(actor({raceId:'dwarf'}),['dwarf-fighter','human-fighter']),'dwarf-fighter');
 assert.equal(previewSlot(actor({raceId:'elf',classId:'cleric'}),['cleric']),'cleric');
 assert.equal(previewSlot(actor({raceId:'halfling'}),['halfling-guard']),'halfling-guard');
});

test('the glassblower has a private craft rig with a legacy slot fallback, never selected by a player name',()=>{
 const artisan=actor({id:'encounter',name:'The glassblower',side:'enemy',classId:'cleric'});
 assert.equal(characterSlot(artisan),'glassblower');
 assert.equal(previewSlot(artisan,['cleric','glassblower']),'glassblower');
 assert.equal(previewSlot(artisan,['cleric']),'cleric');
 assert.equal(previewSlot(artisan,[]),undefined);
 assert.equal(previewSlot(actor({name:artisan.name}),['glassblower']),undefined);
});

test('the glass returns the chosen company and both goblin guides keep their identity',()=>{
 for(const person of [
  actor({id:'mira',classId:'scout',raceId:'elf'}),
  actor({id:'oren',raceId:'dwarf'}),
  actor({id:'oren',raceId:'halfling',classId:'adept'}),
  actor({id:'mira',raceId:'human',classId:'cleric'}),
  actor({raceId:'dwarf',classId:'cleric'}),
 ]){
  const mirror={...person,id:'mirror-'+person.id};
  assert.ok(previewSlot(person,CHARACTER_PREVIEW_SLOTS));
  assert.equal(previewSlot(mirror,CHARACTER_PREVIEW_SLOTS),previewSlot(person,CHARACTER_PREVIEW_SLOTS));
 }
 for(const name of ['Scrit’s runner','Scrit’s cousin']){
  const id='fork-ally',classId=npcModelClass({name,id,modelClassId:'scout'});
  assert.equal(classId,'goblin');
  assert.equal(previewSlot(actor({name,id,classId,side:'enemy'}),CHARACTER_PREVIEW_SLOTS),'goblin-scout');
  assert.equal(npcModelClass({name,id:'encounter',modelClassId:'scout'}),'scout');
 }
});
