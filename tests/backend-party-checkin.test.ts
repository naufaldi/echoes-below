import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
const fresh=()=>createSave({name:'Party QA',classId:'adept',backgroundId:'delver',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION});
test('authored check-in records a readable speaker without spending resources, dice or granting rewards',()=>{
 const before=fresh();const after=applyAction(before,'checkin:mira',()=>{throw Error('Conversation must not roll dice');});
 assert.deepEqual(after.party,before.party);assert.equal(after.xp,before.xp);assert.deepEqual(after.relationships,before.relationships);
 assert.equal(after.logs.at(-1)!.source,'authored');assert.equal(after.logs.at(-1)!.speakerName,'Mira');
 assert.ok(publicSave(after).logs.at(-1)!.text.includes('Before we go down'));
 assert.ok(legalActions(before).some(a=>a.id==='checkin:mira'));
 assert.throws(()=>applyAction(JSON.parse(JSON.stringify(after)),'checkin:mira',()=>1));
 assert.ok(legalActions(after).some(a=>a.id==='checkin:oren'));
});
test('chapter reflections cannot repeat in every room and resume only in a new chapter',()=>{
 let s=fresh();s.sceneId='archive-1';s=applyAction(s,'checkin:oren',()=>1);s.sceneId='archive-2';
 assert.ok(!legalActions(s).some(a=>a.id==='checkin:oren'));
 s.sceneId='market-1';assert.ok(legalActions(s).some(a=>a.id==='checkin:oren'));
});
test('downed companions, combat, defeat and unfinished bond conversations cannot start a check-in',()=>{
 const s=fresh();s.party[1].hp=0;assert.throws(()=>applyAction(s,'checkin:mira',()=>1));
 for(const mode of ['combat','defeat','complete'] as const){const copy=fresh();copy.mode=mode;assert.throws(()=>applyAction(copy,'checkin:oren',()=>1));}
 const bond=fresh();bond.companionStoryId='mira-1';assert.throws(()=>applyAction(bond,'checkin:oren',()=>1));
});
import {previewSave} from '../server/dev-preview.js';
import {EXPEDITION} from '../shared/campaign.js';
import {passageTakes} from '../client/recording-cues.js';
import type {Save} from '../server/game.js';
const high=(n:number)=>n;
const make=(rules:'echo'|'curated')=>createSave({name:'Party QA',classId:'adept',backgroundId:'delver',appearanceId:'moon',rulesVersion:rules==='curated'?CURATED_RULES_VERSION:'echo-v1'});
const play=(ids:readonly (string|[string,typeof high])[],s:Save)=>{for(const step of ids){const [id,dice]=typeof step==='string'?[step,high]:step;assert.ok(legalActions(s).some(a=>a.id===id),`${s.sceneId}: ${id}`);s=applyAction(s,id,dice);}return s;};
const hear=(s:Save,who:'mira'|'oren')=>{const after=applyAction(s,'checkin:'+who,()=>{throw Error('Conversation must not roll dice');});
 assert.deepEqual(after.party,s.party);assert.equal(after.xp,s.xp);assert.deepEqual(after.relationships,s.relationships);assert.deepEqual(after.inventory,s.inventory);
 assert.ok(!legalActions(after).some(a=>a.id==='checkin:'+who),'one use per room');return publicSave(after).logs.at(-1)!.text;};
const win=(s:Save)=>{for(let i=0;i<300&&s.mode==='combat';i++){const o=legalActions(s);const next=s.tactical&&s.turn!.actorId!=='hero'?o.find(a=>a.id==='tactical:auto'):o.find(a=>a.id.startsWith('tactical:missile:'))??o.find(a=>a.kind==='attack')??o.find(a=>['continue','end_turn','tactical:end','tactical:death'].includes(a.id));assert.ok(next,'a combat action');s=applyAction(s,next.id,high);}return s;};
const gate=['enter','ledge','offer','prison'];
for(const rules of ['echo','curated'] as const){
const at=(ids:readonly (string|[string,typeof high])[])=>play(ids,make(rules));
test(`${rules}: at the courier’s gate Oren weighs the lock, and once it opens nobody talks about a locked gate again`,()=>{
 assert.match(hear(at(gate),'oren'),/locked gate/);
 for(const [route,how] of [[[...gate,'unlock'],/key/],[['enter','ledge','distract','prison','pick'],/quiet|no noise/i],[[...gate,'force'],/heard/]] as const){
  const freed=at(route);
  for(const who of ['mira','oren'] as const){const line=hear(freed,who);assert.doesNotMatch(line,/locked gate|tools we actually have/,route.at(-1)+' '+who);assert.match(line,/courier/,route.at(-1)+' '+who);}
  assert.match(hear(freed,'mira'),how,route.at(-1)!);
 }
});
test(`${rules}: after the guards fall and Scrit flees, no one proposes listening to him`,()=>{
 const s=win(at(['enter','ledge','fight']));
 assert.equal(s.mode,'explore');assert.equal(s.sceneId,'cookfire');
 for(const who of ['mira','oren'] as const){const line=hear(s,who);assert.doesNotMatch(line,/listen|understand someone|Your call/,who);}
 assert.match(hear(s,'mira'),/Scrit/);
});
test(`${rules}: hearing Scrit out before the fight is not erased, and an older save still knows the guards fell`,()=>{
 const talked=win(at(['enter','ledge','scrit-talk','fight']));
 for(const who of ['mira','oren'] as const)assert.doesNotMatch(hear(talked,who),/before anyone|listen before|before fighting/,who);
 const legacy=structuredClone(win(at(['enter','ledge','fight'])));delete legacy.flags.guardsDefeated;
 for(const who of ['mira','oren'] as const){const line=hear(legacy,who);assert.doesNotMatch(line,/on our word|walked past his pot|spilled pot|listen before|not with their blessing/,who);assert.match(line,/guards|Scrit/,who);}
});
test(`${rules}: after Vark refuses the courier’s account, no one suggests taking it back to see who listens`,()=>{
 let s=at(['enter','ledge','offer','prison','unlock','bell',['negotiate',()=>1]]);assert.equal(s.mode,'combat');
 for(let i=0;i<40&&s.mode==='combat'&&!legalActions(s).some(a=>a.id==='retreat');i++){const o=legalActions(s);const step=o.find(a=>a.id.startsWith('move:exit'))??o.find(a=>a.id==='regroup')??o.find(a=>['continue','end_turn','tactical:end','tactical:death'].includes(a.id));if(!step)break;s=applyAction(s,step.id,high);}
 if(!legalActions(s).some(a=>a.id==='retreat')){assert.equal(rules,'curated','Echo can always reach the exit');return;}
 s=play(['retreat'],s);assert.equal(s.sceneId,'prison');
 for(const who of ['mira','oren'] as const)assert.doesNotMatch(hear(s,who),/see who listens|carry their account/,who);
 const back=play(['bell'],s);for(const who of ['mira','oren'] as const)assert.doesNotMatch(hear(back,who),/Before committing|make it your decision/,who);
});
test(`${rules}: passage without a meal is not mistaken for friendship with Scrit`,()=>{
 for(const route of [['tracks:hero','enter','ledge','persuade'],['enter','ledge','distract']]){const s=at(route);
  for(const who of ['mira','oren'] as const)assert.doesNotMatch(hear(s,who),/listen before|before fighting|shared|trusted us/,route.at(-1)+' '+who);}
 for(const who of ['mira','oren'] as const)assert.doesNotMatch(hear(at(['enter','ledge','offer']),who),/listen before|before fighting/,who);
});
test(`${rules}: beside the quiet seal the companions talk about the seal, and name Scrit only when he can take it`,()=>{
 const opening=['enter','ledge','offer','prison','unlock','ledger','bell','negotiate'];
 const fed=at(opening);assert.equal(fed.sceneId,'aftermath');
 for(const who of ['mira','oren'] as const){const line=hear(fed,who);assert.doesNotMatch(line,/Before we go down|dark doorway/,who);assert.match(line,/seal|it with us|carry it/i,who);}
 assert.match(hear(fed,'oren')+hear(fed,'mira'),/Scrit/);
 const unfed=at(['tracks:hero','enter','ledge','persuade','prison','unlock','ledger','bell','fight']);
 const s=win(unfed);
 assert.equal(s.sceneId,'aftermath');
 for(const who of ['mira','oren'] as const){const line=hear(s,who);assert.doesNotMatch(line,/Scrit|Before we go down/,who);assert.doesNotMatch(line,/Vark (dies|is dead|lives)/,who);}
});
test(`${rules}: in Chapters II–VI a settled room is not argued again, while an open one still invites reflection`,()=>{
 const first=new Map<string,string>();for(const r of EXPEDITION){const ch=r.id.split('-')[0];if(!first.has(ch))first.set(ch,r.id);}
 assert.equal(first.size,5);
 for(const [ch,room] of first){const open=previewSave(room,rules,0);const settled=play(['exp_choice:1'],open);
  for(const who of ['mira','oren'] as const){const before=hear(open,who),after=hear(settled,who);
   assert.notEqual(after,before,ch+' '+who);assert.doesNotMatch(after,/before (deciding|choosing|committing|we agree)|another question before|compare what we learn|ask that question/i,ch+' '+who);}}
});
}
test('unchanged moments keep their recorded voices; new reactions are not dubbed with old takes',async()=>{
 assert.ok((await passageTakes({text:hear(play(gate,make('echo')),'oren'),role:'Oren'})).length>0);
 assert.deepEqual(await passageTakes({text:hear(play([...gate,'unlock'],make('echo')),'oren'),role:'Oren'}),[]);
});
