import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {narrationFor} from '../client/session.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import type {PresentationFrame} from '../shared/types.js';

/** NAU-468 / STORY_BIBLE A-2: after a won bell fight, someone still standing takes the brace's weight on the story page before the aftermath. */
const mid=(n:number)=>Math.ceil(n/2),high=(n:number)=>n;
function atBell(prep:(s:Save)=>void=()=>{}){
 let s=createSave({name:'Ash',classId:'guardian',backgroundId:'delver',appearanceId:'moon'});
 for(const a of ['enter','ledge','fight'])s=applyAction(s,a,mid);
 for(let t=0;s.mode==='combat'&&t<200;t++){const a=legalActions(s);s=applyAction(s,(a.find(x=>x.id.startsWith('attack:'))??a.find(x=>x.id==='end_turn')??a.find(x=>x.id==='continue'))!.id,mid);}
 for(const a of ['prison','unlock','ledger','bell'])s=applyAction(s,a,mid);
 assert.equal(s.sceneId,'bell');prep(s);return s;
}
/** The fight is already decided except for the last blows: every enemy left has 1 HP. Returns the turn that ends it. */
function lastBlow(s:Save,setup:(s:Save)=>void){
 s=structuredClone(s);setup(s);
 for(let t=0;t<50;t++){
  const before=s,a=legalActions(s),pick=a.find(x=>x.id.startsWith('attack:'))??a.find(x=>x.id==='continue')??a.find(x=>x.id==='end_turn');
  assert.ok(pick,'the fight offers an action');s=applyAction(s,pick.id,high);
  if(s.mode!=='combat')return {before:publicSave(before),after:publicSave(s)};
 }
 throw Error('the fight never ended');
}
const handoff=(frames:PresentationFrame[])=>frames.filter(f=>/brace/.test(f.log.text)&&/weight/.test(f.log.text));

for(const [route,prep,dice] of [
 ['a direct fight',(s:Save)=>{},mid],
 ['the maintenance entrance',(s:Save)=>{s.flags.maintenance=true;},mid],
 ['a failed parley',(s:Save)=>{s.flags.sealKnowledge=true;},()=>1],
] as const)test(`after ${route}, the last step before the aftermath shows you taking the brace's weight`,()=>{
 const id=route==='a direct fight'?'fight':route==='a failed parley'?'negotiate':'maintenance';
 const fight=applyAction(atBell(prep),id,dice);
 assert.equal(fight.mode,'combat',`${route} starts the fight`);
 const {after}=lastBlow(fight,s=>s.enemies.forEach(e=>{e.hp=Math.min(e.hp,1);}));
 assert.equal(after.scene.id,'aftermath');
 const frames=after.presentation!,last=frames.at(-1)!;
 assert.equal(handoff(frames).length,1,'one handoff beat');
 assert.equal(last,handoff(frames)[0],'the handoff is the final playback step');
 assert.equal(last.sceneId,'bell','it plays in the bell chamber, before the aftermath page');
 assert.equal(last.actorId,'hero');
 assert.match(last.log.text,/You set both hands on the brace and take its weight\./);
 assert.doesNotMatch(last.log.text,/\b(dies|dead|killed|yields|keeper)\b/i,'Vark\'s fate and the keeper stay undecided');
 assert.match(frames.at(-2)!.log.text,/attacks/,'the final blow plays first');
 assert.equal(narrationFor(after),after.scene.description,'the aftermath page does not replay the fight or the handoff');
 assert.deepEqual(after.actions.map(a=>a.id).filter(id=>id==='secure'||id==='entrust'),['secure'],'Scrit was fought, so only securing the seal is offered');
});

test('when the hero and Oren are down, Mira, still standing, takes the weight, and the text never says you did',()=>{
 const {after}=lastBlow(applyAction(atBell(),'fight',mid),s=>{for(const a of s.party)a.hp=a.id==='mira'?a.maxHp:0;for(const e of s.enemies)e.hp=e.id==='vark'?1:0;});
 const [beat]=handoff(after.presentation!);
 assert.ok(beat,'the handoff is shown');
 const holder=after.party.find(a=>a.id===beat.actorId);
 assert.equal(holder?.id,'mira','the one member still standing holds the brace');assert.ok(holder.hp>0);
 assert.match(beat.log.text,new RegExp(`${holder.name} sets both hands on the brace and takes its weight\\.`));
 assert.doesNotMatch(beat.log.text,/\byou\b/i);
});

test('when a sentry falls last, the handoff does not claim Vark is falling now',()=>{
 const {after}=lastBlow(applyAction(atBell(),'fight',mid),s=>{for(const e of s.enemies)e.hp=e.id==='vark'?0:1;});
 const frames=after.presentation!,[beat]=handoff(frames);
 assert.ok(beat,'the handoff is shown');
 assert.match(frames.at(-2)!.log.text,/Sentry|sentry/,'a sentry took the last blow');
 assert.doesNotMatch(beat.log.text,/Vark/);
 assert.ok(!after.logs.some(l=>/Vark falls/.test(l.text)),'no journal line says Vark falls after the sentry');
});

test('a successful parley keeps its own transfer and offers both guardians, with no combat handoff',()=>{
 const s=applyAction(atBell(s=>{s.flags.sealKnowledge=true;s.flags.fed=true;}),'negotiate',high),p=publicSave(s);
 assert.equal(p.scene.id,'aftermath');
 assert.equal(handoff(p.presentation!).length,0);
 assert.ok(p.presentation!.some(f=>/transfer the seal without breaking its ward/.test(f.log.prose??f.log.text)));
 assert.deepEqual(p.actions.map(a=>a.id).filter(id=>id==='secure'||id==='entrust'),['secure','entrust']);
});

for(const rules of ['echo-v1',CURATED_RULES_VERSION] as const)test(`the aggressive ${rules==='echo-v1'?'Echo':'Curated'} run shows the handoff once, right before the aftermath`,()=>{
 let shown:PresentationFrame[]|undefined;
 runProfile('aggressive',rules,'guardian',s=>{if(s.sceneId==='aftermath'&&s.mode==='explore'&&!shown)shown=publicSave(s).presentation;});
 assert.ok(shown,'the run reached the aftermath');
 assert.equal(handoff(shown).length,1);
 assert.equal(shown.at(-1)!.sceneId,'bell');
});
