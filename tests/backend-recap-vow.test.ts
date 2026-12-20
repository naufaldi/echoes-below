import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {recapRows} from '../client/ending-recap.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {EXPEDITION} from '../shared/campaign.js';
import {travel} from './support/chime-route.js';

/** NAU-519: the last bell's answer and Nell's letters are retold where the player gave them, and the ending counts what the story lists. */
const input={name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy'} as const;
const go=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),s.sceneId+' offers '+id);return applyAction(s,id,n=>n);};
const ballot=(s:Save,take:(id:string)=>void)=>{if(!legalActions(s).some(a=>a.id==='chime:mail:open'))return;take('chime:mail:open');const p=s.chime!.post;take('chime:mail:'+(!p?.recipient?'mira':!p.reply?'wing':'ballot'));take('chime:mail:return');};
const firstSentence=(text:string)=>text.match(/^.*?[.!?](?=\s|$)/)?.[0]??text;
/** Every crossing kept both rewards and every letter reached the Row, so all six answers are offered at the last bell. */
const atBell=travel(input,{plan:'roll',side:0,afterRoom:ballot});
const offered=legalActions(atBell).filter(a=>a.id.startsWith('chime:vow:'));

test('NAU-519 each of the six answers at the last bell is retold as the final choice of Chapter VI',()=>{
 assert.deepEqual(offered.map(a=>a.id).sort(),['chime:vow:court','chime:vow:door','chime:vow:house','chime:vow:lamps','chime:vow:post','chime:vow:relay']);
 const told=new Set<string>();
 for(const vow of offered){
  const view=publicSave(go(atBell,vow.id)),six=view.chapterRecaps!.find(r=>r.chapter===6)!;
  const last=six.choices.at(-1)!;
  assert.equal(last.choice,vow.label,vow.id);
  assert.equal(last.title,'The last delivery');
  assert.equal(six.choices.at(-2)!.room,'depth-8','the First Morning is told before the answer, and stays its own entry');
  assert.equal(six.choices.filter(c=>c.choice===vow.label).length,1);
  told.add(last.choice);
 }
 assert.equal(told.size,6,'no two answers read alike');
 assert.ok(told.has('Leave the chime silent'));
});

test('NAU-519 a mailed ballot the Row never voted on reads as a letter, not as the vote',()=>{
 const view=publicSave(go(atBell,'chime:vow:relay')),six=view.chapterRecaps!.find(r=>r.chapter===6)!;
 assert.ok(six.choices.some(c=>c.choice==='Give every house a vote'),'the ballot letter is still told');
 assert.ok(!view.chapterRecaps!.some(r=>r.choices.some(c=>c.choice==='Count the replies')),'no vote was counted');
 assert.equal(six.choices.at(-1)!.choice,'Leave the chime silent');
});

test('NAU-519 Nell’s letters sit right after the room where the post was answered',()=>{
 const view=publicSave(go(atBell,'chime:vow:post'));
 for(const [chapter,room,next] of [[2,'archive-5','archive-6'],[4,'roots-4','roots-5'],[6,'depth-4','depth-5']] as const){
  const r=view.chapterRecaps!.find(x=>x.chapter===chapter)!,rooms=r.choices.map(c=>c.room);
  assert.deepEqual(rooms.slice(rooms.indexOf(room),rooms.indexOf(room)+3),[room,'chime:letter:'+chapter,next],`Chapter ${chapter}`);
  const letter=view.journey!.letters!.find(l=>l.chapter===chapter)!;
  const at=(text:string)=>r.changes.indexOf(firstSentence(text));
  const decided=(id:string)=>atBell.facts.find(f=>f.id==='decision:'+id)!.text;
  assert.ok(at(decided(room))>=0&&at(letter.text)>at(decided(room))&&at(letter.text)<at(decided(next)),`Chapter ${chapter} changes follow the order played`);
 }
});

test('NAU-519 the ending counts every choice the story retells, including Chapter I and the answer at the last bell',()=>{
 const view=publicSave(go(atBell,'chime:vow:relay')),listed=view.chapterRecaps!.reduce((n,r)=>n+r.choices.length,0);
 assert.equal(listed,4+6+EXPEDITION.length+3+1,'Chapter I, six crossings, every room, three letters and the vow');
 const row=recapRows(view,view.recap!).find(r=>r.key==='choices')!;
 assert.equal(row.tag,`Choices · ${listed}`);
 assert.equal(row.line,'Each one is retold in your story, chapter by chapter.');
 const classic=publicSave(runProfile('diplomatic','echo-v1').save);
 assert.equal(recapRows(classic,classic.recap!).find(r=>r.key==='choices')!.tag,`Choices · ${4+EXPEDITION.length}`);
});

test('NAU-519 Classic and a run that passed every crossing invent no answer at the last bell',()=>{
 const classic=publicSave(runProfile('diplomatic','echo-v1').save);
 const passed=publicSave(travel(input,{plan:'pass',side:0}));
 for(const view of [classic,passed]){
  assert.equal(view.mode,'complete');
  assert.ok(!view.chapterRecaps!.some(r=>r.choices.some(c=>c.title==='The last delivery'||offered.some(a=>a.label===c.choice))));
 }
 assert.equal(passed.recap!.endingId,'open-relay');
});

test('NAU-519 a save that cannot retell every chapter keeps its journal count',()=>{
 const s=structuredClone(go(atBell,'chime:vow:relay'));delete s.flags['archive-3:choice:0'];delete s.flags['archive-3:choice:1'];
 const view=publicSave(s);assert.equal(view.chapterRecaps!.length,5);
 const row=recapRows(view,view.recap!).find(r=>r.key==='choices')!;
 assert.equal(row.tag,`Choices · ${s.facts.filter(f=>f.id.startsWith('decision:')||f.id.startsWith('chime:')).length}`);
 assert.equal(row.line,'Each one is written in your journal.');
});
