import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {endingParagraphs} from '../client/ending-recap.js';
import {passageTakes} from '../client/recording-cues.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {travel} from './support/chime-route.js';

/** NAU-508: leaving the chime silent is a choice, and the main ending page says what it meant for Larkspur Row without calling it a win or a loss. */
const input={name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy'} as const;
const LEAD='The chime stays silent. No one decides for Larkspur Row.';
const HOME='Mira visits her brother. Oren returns the names of the dead. Your party walks into morning with work still worth doing, and no dungeon demanding it.';
const go=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),s.sceneId+' offers '+id);return applyAction(s,id,n=>n);};
const page=(s:Save)=>{const v=publicSave(s);assert.equal(v.mode,'complete');return {id:v.recap!.endingId,ending:v.ending!,paragraphs:endingParagraphs(v,v.recap!.title,v.recap!.row)};};
const silent=(s:Save)=>page(go(s,'chime:vow:relay'));
const ballot=(s:Save,take:(id:string)=>void)=>{if(!legalActions(s).some(a=>a.id==='chime:mail:open'))return;take('chime:mail:open');const p=s.chime!.post;take('chime:mail:'+(!p?.recipient?'mira':!p.reply?'wing':'ballot'));take('chime:mail:return');};

test('NAU-508 a silent vow after rescues names who went free and leaves everyone else still looking',async()=>{
 const end=silent(travel(input,{plan:'people',side:0}));
 assert.equal(end.id,'open-relay');
 assert.equal(end.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Kes, Anja’s crew, Harl, Jory, the singers and the neighbours behind the kitchen wall. Everyone else on the Row is still looking for a way out.');
 assert.equal(end.paragraphs.at(-2),HOME,'the First Morning still closes the descent before the Row');
 assert.doesNotMatch(end.paragraphs.at(-1)!,/saved|rescued|lost|failed|ballot/i,'no verdict, and no ballots that were never sent');
 const takes=await Promise.all(end.paragraphs.map(text=>passageTakes({text})));
 assert.ok(takes.slice(0,-1).every(t=>t.length>0),'every paragraph from before keeps its narration');
 assert.deepEqual(takes.at(-1),[],'the new paragraph is never voiced by a recording of other words');
});

test('NAU-508 a silent vow after only proof or losses names no one, and the whole Row is still looking',()=>{
 for(const plan of ['proof','lost'] as const){
  const end=silent(travel(input,{plan,side:1}));
  assert.equal(end.paragraphs.at(-1),LEAD+' Nobody you met there was seen going free. The whole Row is still looking for a way out.',plan);
 }
 const one=silent(travel(input,{plan:'proof',side:0,stops:[{side:1,plan:'people'},'pass','pass','pass','pass','pass']}));
 assert.equal(one.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Corin. Everyone else on the Row is still looking for a way out.');
 const cage=silent(travel(input,{plan:'proof',side:0,stops:['pass','pass','pass',{side:1,plan:'people'},'pass','pass']}));
 assert.equal(cage.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Lieutenant Ren and the evacuees from the cage. Everyone else on the Row is still looking for a way out.','the Switch House rescue frees the whole cage, not only Ren');
});

test('NAU-508 sent ballots that the silence leaves uncounted are named; a run that never sent them is not',()=>{
 const sent=silent(travel(input,{plan:'roll',side:0,afterRoom:ballot}));
 assert.equal(sent.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Kes, Anja’s crew, Harl, Jory, the singers and the neighbours behind the kitchen wall. Everyone else on the Row is still looking for a way out. Their ballots go uncounted.');
 const unsent=silent(travel(input,{plan:'roll',side:0}));
 assert.doesNotMatch(unsent.paragraphs.at(-1)!,/ballot/);
});

test('NAU-508 every ledger title stays reachable with the Row paragraph',()=>{
 const titles=new Set<string>();
 const mercy=travel(input,{plan:'people',side:0,stops:[{side:0,plan:'people'},'pass','pass','pass','pass','pass']});
 titles.add(silent(mercy).id);
 for(const profile of ['reserved','aggressive','breaker'] as const){
  let atHeart:Save|undefined;
  runProfile(profile,'echo-v1','guardian',s=>{if(!atHeart&&s.sceneId==='depth-8'&&!s.flags['depth-8:resolved'])atHeart=structuredClone(s);});
  const s=atHeart!;s.chime={visits:[{site:'belfry',result:'people'},null,null,null,null,null]};
  let at=go(s,'exp_choice:0');if(!at.flags['depth-8:resolved'])at=go(at,'exp_choice:1');
  const end=silent(at);titles.add(end.id);
  assert.equal(end.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Kes. Everyone else on the Row is still looking for a way out.',profile);
 }
 assert.deepEqual([...titles].sort(),['broken-chain','iron-watch','long-way-home','open-relay']);
});

test('NAU-508 Classic, the other vows and a run that passed every crossing never mention the Row on the ending page',()=>{
 for(const profile of ['diplomatic','aggressive'] as const){const v=publicSave(runProfile(profile,'echo-v1').save);assert.doesNotMatch(v.ending!,/Larkspur|the Row|chime/i,profile);assert.equal(v.recap!.row,undefined);}
 const passed=publicSave(travel(input,{plan:'pass',side:0}));
 assert.doesNotMatch(passed.ending!,/Larkspur|the Row|chime stays/);assert.equal(passed.recap!.row,undefined);
 const house=page(go(travel(input,{plan:'people',side:0}),'chime:vow:house'));
 assert.ok(!house.paragraphs.some(p=>p.startsWith(LEAD)));
});
