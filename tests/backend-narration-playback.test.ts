import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
const win=(n:number)=>n===20?20:1,lose=()=>1;
const COOKFIRE='Two goblin guards rise as you enter.';
const classic=()=>createSave({name:'Playback QA',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});
const frames=(s:Save)=>(publicSave(s).presentation??[]).map(f=>({actor:f.actorId,rolled:f.log.rolls.length>0,text:f.log.prose??f.log.text}));
const pagesWith=(s:Save,words:string)=>storyPages(publicSave(s)).filter(p=>p.text.includes(words)).length;
const hall=()=>applyAction(classic(),'enter',win);
const cookfire=()=>applyAction(hall(),'ledge',win);

test('NAU-478: taking the ledge, the cookfire is established once by the story box, not replayed as an action',()=>{
 const s=cookfire();
 assert.equal(s.sceneId,'cookfire');
 assert.deepEqual(frames(s).filter(f=>f.text.startsWith(COOKFIRE)),[]);
 assert.equal(pagesWith(s,COOKFIRE),1);
});

test('NAU-478: a sprung plate still plays its damage, then the cookfire reads once on arrival',()=>{
 const s=applyAction(hall(),'quick',lose);
 assert.equal(s.sceneId,'cookfire');
 const shown=frames(s);
 assert.equal(shown.length,1);assert.equal(shown[0]!.rolled,true);assert.match(shown[0]!.text,/plate drops/);
 assert.equal(pagesWith(s,COOKFIRE),1);
});

for(const [id,prep,words] of [['distract',(s:Save)=>s,'knocks a pot into the fire'],['persuade',(s:Save)=>{s.flags.tracks=true;return s;},'The guards lower their spears']] as const)
 test(`NAU-478: a successful ${id} and its roll read as one event, and the history keeps the line`,()=>{
  const before=prep(cookfire()),s=applyAction(before,id,win);
  assert.equal(s.flags.passage,true);
  const shown=frames(s).filter(f=>f.text.includes(words));
  assert.equal(shown.length,1);assert.equal(shown[0]!.rolled,true);
  assert.equal(pagesWith(s,words),1);
  assert.ok(s.logs.filter(l=>l.revision===s.revision&&(l.prose??l.text).includes(words)).length>=2,'check and its line both stay in the history');
 });

test('NAU-478: real combat actions still play as their own steps',()=>{
 const fight=applyAction(cookfire(),'fight',win);
 assert.ok(frames(fight).filter(f=>/initiative/.test(f.text)).length>=4,'initiative');
 assert.ok(frames(fight).some(f=>f.rolled&&/blow/.test(f.text)),'damage');
 for(const [id,line] of [['guard',/guards \(\+2 Defense\)/],['run',/runs:/],['move:center',/moves to center/]] as const){
  const s=structuredClone(fight);s.turn!.actionRemaining=true;s.turn!.movementM=99;
  assert.ok(frames(applyAction(s,id,win)).some(f=>f.actor==='hero'&&line.test(f.text)),id);
 }
});

test('NAU-478: the guards falling still closes the fight on screen, and tactical moves still play',()=>{
 let s=applyAction(cookfire(),'fight',win);
 for(let i=0;i<40&&s.mode==='combat';i++){const a=legalActions(s).find(a=>a.id.startsWith('attack:'))??legalActions(s).find(a=>a.id==='end_turn')!;s=applyAction(s,a.id,win);}
 assert.equal(s.mode,'explore');
 assert.ok(frames(s).some(f=>/The guards fall/.test(f.text)));
 let t=createSave({name:'Playback QA',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION});
 for(const id of ['enter','ledge','fight'])t=applyAction(t,id,win);
 for(let i=0;i<20&&!legalActions(t).some(a=>a.id.startsWith('tactical:move:'));i++)t=applyAction(t,legalActions(t)[0]!.id,win);
 const move=legalActions(t).find(a=>a.id.startsWith('tactical:move:'));assert.ok(move,'hero gets a tactical move');
 assert.ok(frames(applyAction(t,move.id,win)).some(f=>/moves \d+ feet/.test(f.text)),'tactical move frame');
});
