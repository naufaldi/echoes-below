import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import type {SceneId} from '../shared/types.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
const win=(n:number)=>n,lose=()=>1;
function echoAt(scene:SceneId){const s=createSave({name:'Vark QA',classId:'guardian',backgroundId:'delver',appearanceId:'ember'});s.sceneId=scene;return s;}
const act=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id);
const story=(s:Save)=>publicSave(s).logs.map(l=>l.text).join('\n');
for(const campaign of [undefined,'seventh-chime'] as const)for(const tracks of ['read','missed','skipped'])for(const askScrit of [false,true]){
 test(`${campaign??'classic'}, tracks ${tracks}, ${askScrit?'question Scrit':'bypass Scrit'}: the courier accounts for the caravans before the gate choice`,()=>{
  let s=createSave({name:'Wren',classId:'scout',appearanceId:'moon',backgroundId:'envoy',campaign,rulesVersion:askScrit?CURATED_RULES_VERSION:'echo-v1'});
  const take=(id:string,dice=win)=>{s=applyAction(s,id,dice);};
  const pages=()=>storyPages(publicSave(s),{readAloud:true}).map(p=>p.text).join(' ');
  if(campaign)take('chime:pass');
  if(tracks!=='skipped')take('tracks:mira',tracks==='missed'?lose:win);
  if(tracks==='read')assert.match(pages(),/looks like .*a prisoner/);
  else assert.doesNotMatch(pages(),/prisoner|captive/i);
  take('enter');take('ledge');
  assert.equal(!!act(s,'persuade'),tracks==='read');
  if(askScrit){take('scrit-talk');take('scrit:supplies');take('offer');}
  else take(tracks==='read'?'persuade':'distract');
  take('prison');
  assert.match(pages(),/locked gate.*drivers refused to cross the ridge.*road started humming.*Vark took .*for the watch/i);
  assert.doesNotMatch(pages(),/refugees|captives|rescued/i);
  assert.ok(act(s,'force'));
  const left=applyAction(s,'bell',win);
  assert.ok(!publicSave(left).facts.some(f=>f.text.includes('courier testifies')));
  assert.ok(!act(left,'negotiate'));
  take('force');
  assert.match(pages(),/rescued courier testifies/);
  take('bell');
  assert.equal(!!act(s,'negotiate'),askScrit);
 });
}
/** NAU-474, STORY_BIBLE A-4: an Echo party that slips past the guards, picks the gate and reads the ledger still learns why Vark must be confronted. */
function quietEchoRoute(){let s=echoAt('cookfire');s=applyAction(s,'distract',win);s=applyAction(s,'prison',win);return s;}
test('the prison tells every party that Vark locked the courier away to silence the accusation',()=>{
 const s=quietEchoRoute();assert.equal(s.flags.fed,undefined);assert.equal(s.flags.rescued,undefined);
 assert.match(publicSave(s).scene.description,/thought Vark was stocking up for a raid/);assert.match(publicSave(s).scene.description,/locked me in/);assert.match(publicSave(s).scene.description,/Briarwatch/);
});
test('the ledger says where the missing supplies went before it points to the Archive, without proving what the seal holds',()=>{
 let s=quietEchoRoute();s=applyAction(s,'ledger',win);
 const page=publicSave(s).facts.find(f=>f.id==='ledger')!.text;
 assert.match(page,/supplies|stores/i);assert.match(page,/Vark/);assert.ok(page.indexOf('Vark')<page.indexOf('Drowned Archive'));
 assert.equal(s.flags.sealKnowledge,undefined);
});
test('a rescued courier without proof of the seal is not presented as enough to bargain',()=>{
 let s=quietEchoRoute();s=applyAction(s,'ledger',win);s=applyAction(s,'pick',win);assert.equal(s.flags.rescued,true);
 assert.doesNotMatch(act(s,'bell')!.description,/Take the courier’s testimony to Vark\.$/);assert.match(act(s,'bell')!.description,/seal/);
 s=applyAction(s,'bell',win);
 const view=publicSave(s);assert.match(view.scene.description,/Turn back/);
 assert.equal(act(s,'negotiate'),undefined);
 assert.match(act(s,'fight')!.description,/what the seal holds/);assert.doesNotMatch(act(s,'fight')!.description,/courier’s word/);
});
test('a party that left the courier behind hears that Vark has no reason to bargain with them',()=>{
 let s=quietEchoRoute();s=applyAction(s,'bell',win);
 assert.match(publicSave(s).scene.description,/Turn back/);assert.equal(act(s,'negotiate'),undefined);
 assert.match(act(s,'fight')!.description,/courier’s word/);
});
test('once the party has drawn on Vark, the fight choice no longer hints that missing proof could reopen the talks',()=>{
 let s=quietEchoRoute();s=applyAction(s,'bell',win);assert.match(act(s,'fight')!.description,/will not hear terms/);
 s=applyAction(s,'fight',lose);s=applyAction(s,'retreat',win);s=applyAction(s,'bell',win);
 assert.equal(s.mode,'explore');assert.equal(act(s,'negotiate'),undefined);assert.doesNotMatch(act(s,'fight')!.description,/will not hear terms/);
});
test('feeding Scrit and freeing the courier still offers both negotiation outcomes at DC16',()=>{
 let s=echoAt('cookfire');s=applyAction(s,'offer',win);s=applyAction(s,'prison',win);s=applyAction(s,'unlock',win);
 assert.equal(act(s,'bell')!.description,'Take the courier’s testimony to Vark.');s=applyAction(s,'bell',win);
 assert.equal(act(s,'negotiate')!.check!.dc,16);assert.doesNotMatch(act(s,'fight')!.description,/what the seal holds|courier’s word/);
 const won=applyAction(s,'negotiate',win);assert.equal(won.sceneId,'aftermath');assert.equal(won.flags.negotiated,true);
 const lost=applyAction(s,'negotiate',lose);assert.equal(lost.mode,'combat');assert.equal(lost.flags.negotiated,undefined);
});
test('Curated evidence still lowers the bargain to DC13',()=>{
 let s=createSave({name:'Vark QA',classId:'guardian',backgroundId:'delver',appearanceId:'ember',rulesVersion:CURATED_RULES_VERSION});s.sceneId='prison';
 for(const id of ['courier:account','courier:ward','ledger','force','courier:corroborate','bell','parley:prisoner','parley:ward','parley:evidence'])s=applyAction(s,id,win);
 assert.equal(act(s,'negotiate')!.check!.dc,13);
});
test('choosing rules discloses the Curated-only conversations and ten side adventures',async()=>{
 const picker='../client/RulesPicker.tsx',{default:RulesPicker}=await import(picker);
 const html=renderToStaticMarkup(createElement(RulesPicker,{value:'echo-v1',onChange:()=>{}}));
 assert.match(html,/Scrit/);assert.match(html,/courier/);assert.match(html,/Vark/);assert.match(html,/ten side adventures/i);
 assert.doesNotMatch(html,/The full campaign/);
});
