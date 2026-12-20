import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {endingParagraphs} from '../client/ending-recap.js';
import {passageTakes} from '../client/recording-cues.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {travel} from './support/chime-route.js';

/** NAU-507: the ending page says what the Heart Below settled, between the ending and the First Morning, unless the ending already says it. */
const FREED='The circuit closes. Neris steps free, and the hungry force recedes behind a boundary that needs no living prisoner.';
const WATCH='The core is sealed under a rotating, voluntary watch with the completed circuit bearing its weight. No one is bound to remain.';
const HOME='Mira visits her brother. Oren returns the names of the dead. Your party walks into morning with work still worth doing, and no dungeon demanding it.';
const BELOW='Your party helps rebuild the routes below. Doors remain open, watches have endings, and the story of the descent becomes a warning against easy sacrifices.';
const input={name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy'} as const;
const page=(s:Save)=>{const v=publicSave(s);assert.equal(v.mode,'complete');return {id:v.recap!.endingId,paragraphs:endingParagraphs(v,v.recap!.title),letters:v.recap!.epilogues};};
const voiced=async(paragraphs:string[])=>(await Promise.all(paragraphs.map(text=>passageTakes({text})))).every(t=>t.length>0);
const go=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),s.sceneId+' offers '+id);return applyAction(s,id,n=>n);};

/** The Long Way Home: Scrit heard but never fed, every crossing passed, so the ledger alone decides. Curated rules, Chapter I as in #174. */
function longWay(heart:0|1,morning:0|1){
 let s=createSave({...input,campaign:'seventh-chime',rulesVersion:CURATED_RULES_VERSION});
 for(const id of ['chime:pass','tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])s=applyAction(s,id,n=>n);
 for(const room of EXPEDITION){
  if(legalActions(s).some(a=>a.id==='chime:pass'))s=go(s,'chime:pass');
  if(legalActions(s).some(a=>a.id==='exp_evidence'))s=go(s,'exp_evidence');
  s=go(s,`exp_choice:${room.id==='depth-7'?heart:room.id==='depth-8'?morning:0}`);
  if(!s.flags[room.id+':resolved'])s=go(s,'exp_choice:1');
  s=go(s,'exp_next');
 }
 return s;
}

test('NAU-507 both mercy endings carry the Heart Below, then the First Morning, for every pairing of the two choices',async()=>{
 const shown=new Set<string>();
 for(const heart of [0,1] as const)for(const morning of [0,1] as const){
  const runs={'open-relay':travel(input,{plan:'pass',side:0,...(heart?{watch:true}:{}),...(morning?{morning:1}:{})}),'long-way-home':longWay(heart,morning)};
  for(const [id,s] of Object.entries(runs)){
   const end=page(s);
   assert.equal(end.id,id);
   assert.deepEqual(end.paragraphs.slice(1),[heart?WATCH:FREED,morning?BELOW:HOME],`${id} after heart ${heart}, morning ${morning}`);
   assert.ok(await voiced(end.paragraphs),'every paragraph keeps its narration');
   shown.add(end.paragraphs.join('\n'));
  }
 }
 assert.equal(shown.size,8,'each ending, Heart and morning reads differently');
});

test('NAU-507 a vow ending that leaves the core unsaid tells the Heart Below whatever Oren’s letter says',async()=>{
 for(const [guide,heart] of [['mira',0],['mira',1],['oren',0],['oren',1]] as const){
  const atEnd=travel(input,{plan:'roll',side:0,guide,...(heart?{watch:true}:{})});
  for(const vow of ['house','lamps','court']){
   const end=page(go(atEnd,'chime:vow:'+vow)),oren=end.letters!.find(l=>l.who==='Oren')!.text;
   assert.equal(end.id,{house:'wandering-house',lamps:'street-of-lamps',court:'brass-verdict'}[vow]);
   assert.deepEqual(end.paragraphs.slice(1),[heart?WATCH:FREED,HOME],`${vow} with ${guide} guiding`);
   assert.ok(await voiced(end.paragraphs));
   assert.equal(oren.startsWith('Oren turns the first landing into a rescue station.'),guide==='oren','Oren’s own letter keeps his override');
  }
 }
});

test('NAU-507 the Broken Chain, the Iron Watch and the Seventh Door already settle the Heart and are not told it twice',()=>{
 const door=page(go(travel(input,{plan:'roll',side:0}),'chime:vow:door'));
 assert.equal(door.id,'seventh-door');
 for(const end of [door,...(['aggressive','breaker'] as const).map(p=>page(runProfile(p,'echo-v1').save))]){
  assert.equal(end.paragraphs.length,2,end.id);
  assert.ok(!end.paragraphs.includes(FREED)&&!end.paragraphs.includes(WATCH),end.id);
 }
});
