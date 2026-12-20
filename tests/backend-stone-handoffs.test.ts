import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,type Save} from '../server/game.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CHAPTER_PAGES} from '../shared/chapter-pages.js';

/** NAU-487: every way through the stone rooms shows the party taking that stone, so the count at the last door is earned. Expected stones follow STORY_BIBLE §3.2 rule 2. Where the first seal stays is NAU-470's, so the count never says what the pack holds. */
const STONES:Record<string,string>={'archive-7':'second','market-7':'third','roots-5':'fourth','choir-4':'fifth'};
type Campaign='classic'|'seventh-chime';
const certain=(sides:number)=>sides;
/** What the story pages show: each line's prose where it has one, else its text. \`after\` is the id of the last line already read (the log keeps only its newest lines). */
const logText=(s:Save,after?:string)=>s.logs.slice(after?s.logs.findIndex(l=>l.id===after)+1:0).map(l=>l.prose??l.text).join('\n');
const mark=(s:Save)=>s.logs.at(-1)?.id;
/** Chapter I with the seal entrusted to Scrit, then every room resolved with `choice` (the other option only when it is not offered). Records what each room showed on entry and after its decision. */
function walk(campaign:Campaign,choice:0|1){
 let s=createSave({name:'Stone bearer',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const entry:Record<string,string>={},outcome:Record<string,string>={},clue:Record<string,string>={};
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
 for(const room of EXPEDITION){
  assert.equal(s.sceneId,room.id);pass();
  for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}
  entry[room.id]=logText(s);
  if(room.id==='choir-7'){const at=mark(s);take('exp_evidence');clue[room.id]=logText(s,at);}
  const at=mark(s);
  take(ids().includes(`exp_choice:${choice}`)?`exp_choice:${choice}`:`exp_choice:${1-choice}`);
  if(!s.flags[room.id+':resolved'])take(`exp_choice:${1-choice}`);
  assert.ok(s.flags[`${room.id}:choice:${choice}`],`${room.id} resolved with option ${choice}`);
  outcome[room.id]=logText(s,at);
  if(room.id!=='depth-8'||campaign==='classic')take('exp_next');
 }
 return {entry,outcome,clue};
}
/** The party is handed or takes that stone in the same sentence: surrendered, handed over, traded for, lifted or pulled free. */
const taken=(text:string,ordinal:string)=>new RegExp(`\\b(surrender|hand|trade|lift|pull)\\w*\\b[^.]*\\b${ordinal} stone\\b`,'i').test(text);
const runs=(['classic','seventh-chime'] as const).flatMap(campaign=>([0,1] as const).map(choice=>({campaign,choice,seen:walk(campaign,choice)})));

for(const {campaign,choice,seen} of runs)test(`NAU-487: ${campaign}, option ${choice} in every room, the party takes stones two to five and the door counts them without the pack`,()=>{
 for(const [room,ordinal] of Object.entries(STONES))assert.ok(taken(seen.outcome[room]!,ordinal),`${room} option ${choice} shows the ${ordinal} stone changing hands: ${seen.outcome[room]}`);
 // The Last Conductor: the fifth stone already left its circle at the Choir of Stone, so neither release still has to remove it.
 assert.doesNotMatch(seen.outcome['choir-7']!,/\bremov\w* the (tuning|fifth) stone\b/i);
 assert.match(seen.outcome['choir-7']!,/\bfifth stone\b/i,'the release says the fifth stone is already gone');
 assert.match(seen.outcome['choir-7']!,/\bAras\b[^.]*\bfree/i);
 // The later count names answers, not what the pack holds: in these runs the seal was entrusted to Scrit.
 const door=seen.entry['choir-8']!.split('\n').at(-1)!;
 assert.match(door,/\bFive stones answer\b/);
 assert.doesNotMatch(door,/\bpack\b/i);
});
test('NAU-487: a successful reading at the Last Conductor agrees the fifth stone is already out of its circle',()=>{
 const read=runs.find(r=>r.choice===0)!.seen.clue['choir-7']!;
 assert.match(read,/\bfifth stone\b/i);
 assert.doesNotMatch(read,/\bRemoving the tuning stone will free him\b/);
});
test('NAU-487: the Chapter VI title page counts five stones answering, not five in the pack',()=>{
 const line=CHAPTER_PAGES.find(p=>p.chapter===6)!.prologue[0];
 assert.match(line,/\bFive stones answer\b/);
 assert.doesNotMatch(line,/\bpack\b/i);
});
test('NAU-487: after fighting through the force choir, either option still hands the party the fifth stone',()=>{
 let before:Save|undefined;
 runProfile('aggressive','echo-v1','guardian',s=>{if(s.sceneId==='choir-4'&&s.mode==='explore'&&s.flags['choir-4:defendersDefeated']&&!s.flags['choir-4:resolved'])before=JSON.parse(JSON.stringify(s));});
 assert.ok(before,'the aggressive run fought the choir guardians');
 for(const choice of [0,1] as const){
  const at=mark(before),after=applyAction(JSON.parse(JSON.stringify(before)),`exp_choice:${choice}`,certain);
  assert.ok(after.flags['choir-4:resolved']);
  const shown=logText(after,at);
  assert.match(logText(before),/\bweapons raised\b/,'the force variant of the Choir of Stone was shown');
  assert.ok(taken(shown,'fifth'),`force option ${choice} takes the fifth stone: ${shown}`);
 }
});
