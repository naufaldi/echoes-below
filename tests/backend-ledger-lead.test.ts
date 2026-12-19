import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave,type Save} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
const win=(n:number)=>n;
/** NAU-475, STORY_BIBLE A-4 and checklist 2: the end of Chapter I only cites the ledger when the party read it, and still explains the way down when it did not. */
function finish(rules:'echo'|'curated',read:boolean,close:'secure'|'entrust'){
 let s:Save=createSave({name:'Ledger QA',classId:'guardian',backgroundId:'delver',appearanceId:'ember',...(rules==='curated'?{rulesVersion:CURATED_RULES_VERSION}:{})});
 for(const id of ['enter','ledge','offer','prison','unlock',...(read?['ledger']:[]),'bell','negotiate'])s=applyAction(s,id,win);
 assert.equal(s.sceneId,'aftermath');assert.equal(s.inventory.ledger,read);
 const door=publicSave(s).scene.entities.find(e=>e.id==='deeper-door')!.description,seen=s.logs.length;
 s=applyAction(s,close,win);
 return {door,closing:publicSave(s).logs.slice(seen).map(l=>l.text).join('\n'),s};
}
for(const rules of ['echo','curated'] as const)for(const close of ['secure','entrust'] as const){
 test(`${rules} ${close}: a party that skipped the ledger is pointed down the stairs, never told it read the ledger`,()=>{
  const {door,closing,s}=finish(rules,false,close);
  assert.equal(s.mode,'complete');
  for(const text of [door,closing]){assert.doesNotMatch(text,/ledger/i);assert.doesNotMatch(text,/Drowned Archive/);}
  assert.match(door,/steps|stairs/i);assert.match(closing,/deeper door|stairs|steps/i);
 });
 test(`${rules} ${close}: a party that read the ledger follows its last entry to the Drowned Archive`,()=>{
  const {door,closing,s}=finish(rules,true,close);
  assert.equal(s.mode,'complete');
  for(const text of [door,closing]){assert.match(text,/ledger/i);assert.match(text,/Drowned Archive/);}
  assert.equal(s.flags.sealKnowledge,true);
 });
}
