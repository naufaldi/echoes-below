import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave,checkPhrase} from '../server/game.js';
import {COMPANION_STORIES} from '../shared/companion-stories.js';

const echo=()=>createSave({name:'Aria',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});
test('#64 U2: a check takes "an" before a vowel and a capitalised skill',()=>{
 assert.equal(checkPhrase('insight'),'An Insight check');assert.equal(checkPhrase('agility'),'An Agility check');
 assert.equal(checkPhrase('might'),'A Might check');assert.equal(checkPhrase('presence'),'A Presence check');
});
test('#64 U4: an Echo level-up is its own line with the gains, and the outcome before it stays clean',()=>{
 let s=echo();s.xp=290;s=applyAction(s,'tracks:hero',()=>20);
 const i=s.logs.findIndex(l=>l.levelUp);assert.ok(i>0);const l=s.logs[i]!;
 assert.deepEqual(l.levelUp,{level:2,maxHp:6,focus:1});assert.deepEqual(publicSave(s).logs.find(x=>x.id===l.id)?.levelUp,l.levelUp,'the client view keeps it');assert.equal(l.speaker,'dm');assert.match(l.text,/^Level 2!/);
 assert.ok(s.logs.slice(0,i).every(x=>!/Level 2/.test(x.text)&&!/Level 2/.test(x.prose??'')));
});
test('#64 U7: a companion memory in the journal uses the hero’s name; older facts are left as they were',()=>{
 for(const story of COMPANION_STORIES)for(const choice of [0,1] as const){
  let s=createSave({name:'Aria',classId:'cleric',raceId:'elf',backgroundId:'envoy',appearanceId:'moon'});s.relationships[story.speaker]=story.threshold;if(story.fact)s.facts.push({id:story.fact,text:'Witnessed event.'});
  s=applyAction(applyAction(s,`bond_begin:${story.id}`,()=>15),`bond_reply:${choice}`,()=>15);
  const fact=s.facts.find(f=>f.id===`bond:${story.id}`)!;assert.doesNotMatch(fact.text,/\bthe hero\b/i,fact.text);
  if(/\bthe hero\b/.test(story.memory[choice]))assert.match(fact.text,/Aria/);
 }
 const old=echo();old.facts.push({id:'bond:oren-promise',text:'Oren and the hero agree to admit limits honestly without using them as excuses.'});
 assert.equal(publicSave(old).facts.at(-1)!.text,'Oren and the hero agree to admit limits honestly without using them as excuses.');
});
