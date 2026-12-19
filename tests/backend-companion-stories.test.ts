import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {COMPANION_STORIES} from '../shared/companion-stories.js';
import {narrativeContext,dialogueParticipants} from '../shared/ai-context.js';
const dice=()=>15;
const newSave=()=>createSave({name:'Aria',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon'});
test('companion stories require both trust and witnessed facts',()=>{const s=newSave();assert.ok(!legalActions(s).some(a=>a.id.startsWith('bond_')));s.relationships.mira=8;assert.ok(legalActions(s).some(a=>a.id==='bond_begin:mira-distance'));assert.ok(!legalActions(s).some(a=>a.id==='bond_begin:mira-home'));s.facts.push({id:'decision:roots-8',text:'The prisoners reached the lift.'});assert.ok(legalActions(s).some(a=>a.id==='bond_begin:mira-home'));s.party[1]!.hp=0;assert.ok(!legalActions(s).some(a=>a.id==='bond_begin:mira-home'));});
test('each response persists across reload, grants its reward once and cannot skip its story gate',()=>{for(const story of COMPANION_STORIES)for(const choice of [0,1]){let s=newSave();s.relationships[story.speaker]=story.threshold;if(story.fact)s.facts.push({id:story.fact,text:'Witnessed event.'});const stat=story.speaker==='mira'?'maxHp':'maxFocus';const before=s.party.find(a=>a.id===story.speaker)![stat];s=applyAction(s,'bond_begin:'+story.id,dice);s=JSON.parse(JSON.stringify(s));assert.equal(s.companionStoryId,story.id);assert.deepEqual(legalActions(s).map(a=>a.id),['bond_reply:0','bond_reply:1']);assert.throws(()=>applyAction(s,'enter',dice));assert.throws(()=>applyAction(s,'bond_reply:2',dice));s=applyAction(s,'bond_reply:'+choice,dice);assert.equal(s.companionStoryId,null);assert.equal(s.party.find(a=>a.id===story.speaker)![stat],before+(story.speaker==='mira'?2:1));assert.equal(s.facts.find(f=>f.id==='bond:'+story.id)!.text,story.memory[choice].replace(/\bthe hero\b/g,'Aria'));assert.ok(!legalActions(s).some(a=>a.id==='bond_begin:'+story.id));assert.throws(()=>applyAction(s,'bond_reply:'+choice,dice));}});
test('bond memories remain in narrator context after many later discoveries',()=>{let s=newSave();s.relationships.mira=1;s=applyAction(s,'bond_begin:mira-distance',dice);s=applyAction(s,'bond_reply:1',dice);for(let i=0;i<50;i++)s.facts.push({id:'later-'+i,text:'Later discovery.'});const context=narrativeContext(publicSave(s));assert.ok(context.facts.some(f=>f.id==='bond:mira-distance'));assert.ok(!('flags' in context));});

test('dialogue binds speaker and listener and clarifies legacy relationship memories without rewriting saves',()=>{const s=newSave();s.facts.push({id:'bond:mira-distance',text:'Mira trusts the hero to acknowledge fear without taking away her agency.'});const original=JSON.stringify(s);const input=dialogueParticipants(publicSave(s),'mira');assert.equal(input.replyFrom.id,'mira');assert.equal(input.replyTo.id,'hero');assert.equal(input.replyTo.name,'Aria');assert.match(input.confirmedRelationshipMemories[0]!.text,/Mira feels afraid/);assert.match(input.confirmedRelationshipMemories[0]!.text,/hero must not make Mira’s choices/);assert.equal(JSON.stringify(s),original);});

test('Mira’s first private conversation speaks only to events the player lived, whichever help first earned her trust',()=>{
 const take=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${s.sceneId} cannot take ${id}`);return JSON.parse(JSON.stringify(applyAction(s,id,n=>n))) as Save;};
 const classic=()=>createSave({name:'Aria',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});
 const chime=()=>createSave({name:'Aria',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',campaign:'seventh-chime'});
 const late=()=>{let s=classic();for(const id of ['enter','quick','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])s=take(s,id);assert.equal(s.relationships.mira,0);while(!legalActions(s).some(a=>a.id==='bond_begin:mira-distance')){s=take(s,legalActions(s).some(a=>a.id==='exp_choice:0')?'exp_choice:0':'exp_next');}assert.notEqual(s.sceneId.split('-')[0],'approach');return s;};
 const paths:Record<string,()=>Save>={
  'Pip’s drawing':()=>['chime:go:belfry','chime:people','chime:return','chime:meet:open','chime:meet:bond','chime:meet:return'].reduce(take,chime()),
  'Belfry guide':()=>['chime:go:belfry','chime:ask:mira','chime:people','chime:return','loot_cache'].reduce(take,chime()),
  'hall disarm':()=>['enter','inspect:hero','disarm:hero','quick','offer','prison','unlock'].reduce(take,classic()),
  'side ledge':()=>['enter','ledge','offer','prison','unlock'].reduce(take,classic()),
  'later trust':late,
 };
 for(const [path,reach] of Object.entries(paths)){
  const s=take(reach(),'bond_begin:mira-distance'),view=publicSave(s);
  const opening=view.logs.filter(l=>l.speaker==='mira').at(-1)!.text;
  assert.match(opening,/copper token/,path);
  assert.doesNotMatch(opening,/safer route|pointed out|warned|you listened|slow down and you/i,path);
  assert.deepEqual(view.actions.map(a=>a.label),['Time to make a better decision.','Someone to take your fear seriously.'],path);
 }
});

test('Mira’s first private conversation stages only her and the hero, so it stays true when Oren is down',()=>{
 let x=1;const dice=(n:number)=>1+Math.floor((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296*n);
 let s=createSave({name:'Aria',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',companions:{mira:{classId:'guardian',raceId:'elf',appearanceId:'moss'},oren:{classId:'scout',raceId:'dwarf',appearanceId:'ember'}}});
 const take=(id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','fight'])take(id);
 for(let i=0;i<7;i++){take('guard');take('end_turn');}
 assert.equal(s.party.find(a=>a.id==='oren')!.hp,0);
 take('bond_begin:mira-distance');
 const opening=publicSave(s).logs.filter(l=>l.speaker==='mira').at(-1)!.text;
 assert.match(opening,/close enough for only you to hear/);
 assert.doesNotMatch(opening.split('“')[0]!,/Oren|the others|packs|buckle/);
});
