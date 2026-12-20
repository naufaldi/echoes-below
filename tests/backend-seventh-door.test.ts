import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import type {CreateSaveRequest} from '../shared/types.js';
import {travel} from './support/chime-route.js';

// NAU-506: with three lanterns and three testimonies only a closed circuit keeps the Seventh Door. The player learns which Heart choice keeps it before committing, after a miss, after a won fight and after choosing the watch.
const input:CreateSaveRequest={name:'Wren',classId:'guardian',raceId:'human',backgroundId:'envoy',appearanceId:'moon',campaign:'seventh-chime'};
const high=(n:number)=>n,low=()=>1;
const act=(s:Save,id:string,dice=high)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${id} offered in ${s.sceneId}: ${legalActions(s).map(a=>a.id)}`);return JSON.parse(JSON.stringify(applyAction(s,id,dice))) as Save;};
const option=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.description??'';
const heart=(plan:'roll'|'people',rulesVersion?:CreateSaveRequest['rulesVersion'])=>{const s=travel({...input,...(rulesVersion?{rulesVersion}:{})},{side:0,plan,until:'depth-7'});assert.equal(s.sceneId,'depth-7');return s;};
const DOORWAY=/doorway/i;
/** Logs are capped, so a new line is one the earlier save did not hold. */
const said=(before:Save,after:Save)=>{const old=new Set(before.logs.map(l=>l.id));return after.logs.filter(l=>!old.has(l.id)).map(l=>l.text);};
/** On to the last bell through the First Morning, as a player would. */
const lastBell=(s:Save)=>{let t=act(s,'exp_next');t=act(t,'exp_choice:1');return t;};

for(const rules of ['echo-v1',CURATED_RULES_VERSION] as const)test(`${rules}: a party holding both tallies learns at the Heart which choice keeps the Row’s doorway`,()=>{
 const s=heart('roll',rules);
 const close=option(s,'exp_choice:0'),watch=option(s,'exp_choice:1');
 assert.match(close,/only a closed circuit lets the Row choose its doorway at the last bell/);
 assert.match(watch,/The completed circuit carries the weight while the watch stands, but it is never closed\./);
 assert.match(watch.split('Closes:')[1]??'',/the Row’s doorway at the last bell, which needs a closed circuit/,'the watch names the doorway it gives up');
 assert.doesNotMatch(option(s,'exp_fight'),DOORWAY,'before any miss the fight promises nothing extra');
});

test('closing the circuit at the Heart keeps the doorway, unchanged: the vow page offers it',()=>{
 const closed=lastBell(act(heart('roll'),'exp_choice:0'));
 assert.ok(legalActions(closed).some(a=>a.id==='chime:vow:door'));
});

test('a missed check says the watch leaves the doorway shut and a won fight can still close the circuit, then keeps its word',()=>{
 const s=heart('roll'),missed=act(s,'exp_choice:0',low);
 const told=said(s,missed).join(' ');
 assert.match(told,/The watch would leave the circuit unclosed and the Row’s doorway shut\. Defeat the defenders, and closing the circuit is still yours to choose\./);
 assert.doesNotMatch(told,/door will open|opens the door/i,'never promises the door');
 assert.ok(!legalActions(missed).some(a=>a.id==='exp_choice:0'));
 assert.match(option(missed,'exp_fight'),/Win, and you can still close the circuit\./);
 assert.match(option(missed,'exp_choice:1'),/which needs a closed circuit/);
 let f=act(missed,'exp_fight');
 f.enemies.forEach(e=>{e.hp=1;});f.party.forEach(a=>{a.hp=999;a.maxHp=999;});
 for(let i=0;i<200&&f.mode==='combat';i++){const hit=legalActions(f).find(a=>a.kind==='attack')??legalActions(f).find(a=>a.id==='end_turn')!;f=act(f,hit.id);}
 assert.equal(f.mode,'explore');
 assert.match(option(f,'exp_choice:0'),/without another check/);
 assert.ok(legalActions(lastBell(act(f,'exp_choice:0'))).some(a=>a.id==='chime:vow:door'),'the won fight really kept the doorway');
});

test('choosing the watch with both tallies says on its own page that the doorway stays shut, and the other answers remain',()=>{
 const s=heart('roll'),watched=act(s,'exp_choice:1');
 const fresh=said(s,watched);
 assert.ok(fresh.some(t=>t.includes('The core is sealed under a rotating, voluntary watch')),'the recorded watch outcome still plays');
 const page=fresh.find(t=>/doorway/.test(t))??'';
 assert.match(page,/The circuit works, but it is not closed\. The doorway your lanterns and testimony were opening stays shut\./);
 assert.ok(fresh.indexOf(page)>fresh.findIndex(t=>t.includes('voluntary watch')),'after the recorded outcome');
 const vow=lastBell(watched),ids=legalActions(vow).map(a=>a.id);
 assert.ok(!ids.includes('chime:vow:door'));
 for(const id of ['chime:vow:lamps','chime:vow:court','chime:vow:house','chime:vow:relay'])assert.ok(ids.includes(id),id);
});

test('without both tallies, and in Classic, the Heart never mentions a doorway',()=>{
 for(const s of [heart('people'),previewSave('depth-7','echo')]){
  for(const id of ['exp_choice:0','exp_choice:1','exp_fight'])assert.doesNotMatch(option(s,id),DOORWAY,id);
  const missed=act(s,'exp_choice:0',low);
  assert.doesNotMatch(said(s,missed).join(' '),DOORWAY);
  assert.doesNotMatch(option(missed,'exp_fight'),/still close the circuit/);
  const watched=act(s,'exp_choice:1');
  assert.doesNotMatch(said(s,watched).join(' '),DOORWAY);
 }
});
