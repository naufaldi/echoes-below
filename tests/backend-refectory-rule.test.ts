import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';

/** NAU-495: in the Silent Refectory the elders hold the silence rule; the room does not state it as fact. Whatever the party learned from the slate, laughing or asking for permission shows the machine unmoved, and the song's missing rest stays a different silence (STORY_BIBLE §3.2 rule 3). */
type Campaign='classic'|'seventh-chime';
type Reading='skipped'|'failed'|'read';
const high=(sides:number)=>sides,low=()=>1;
const voiced=async(text:string)=>(await passageTakes({text})).length>0;
function reach(campaign:Campaign,taught=true){
 let s=createSave({name:'Refectory guest',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string,dice:(sides:number)=>number=high)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,dice)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const advance=()=>{for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}};
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 while(s.sceneId!=='choir-3'){pass();advance();if(!s.flags[s.sceneId+':resolved'])take(s.sceneId==='choir-2'?`exp_choice:${taught?0:1}`:ids().includes('exp_choice:1')?'exp_choice:1':'exp_choice:0');take('exp_next');}
 pass();advance();
 return {s:()=>s,take};
}
const ROOM='The singers eat without speaking. Their elders teach that every spoken word feeds the machine. A child has written a joke on a slate and waits for someone to laugh.';
const OUTCOMES=['Laughter moves through the hall. Nothing breaks. The child asks whether you know another one.','The elders test a spoken word, then another. Permission arrives slowly, but it arrives for everyone.'] as const;
const LEADS=[/^Under the laughter, the stones in your pack lie still\./,/^Word follows word down the tables, and the stones in your pack lie still\./] as const;

for(const campaign of ['classic','seventh-chime'] as const)
test(`${campaign}: the Silent Refectory says the elders teach the silence rule, without the party reading the slate`,async()=>{
 const run=reach(campaign);
 const room=storyPages(publicSave(run.s()),{readAloud:true}).filter(p=>p.readAloud).map(p=>p.text).join(' ');
 assert.equal(room,ROOM);
 assert.doesNotMatch(room,/because every spoken word feeds the machine/,'the narrator no longer states the belief as fact');
 assert.ok(!run.s().flags['choir-3:evidence'],'no inspection was needed to learn who holds the rule');
});

for(const campaign of ['classic','seventh-chime'] as const)for(const taught of [true,false])for(const reading of ['skipped','failed','read'] as const)for(const choice of [0,1] as const)
test(`${campaign}, rest ${taught?'taught at the library':'never found'}, slate ${reading}, ${choice?'the elders lift the rule':'the child’s joke'}: the stones stay still and the song’s rest stays its own silence`,async()=>{
 const run=reach(campaign,taught);
 assert.ok(run.s().flags[`choir-2:choice:${taught?0:1}`]);
 if(reading!=='skipped')run.take('exp_evidence',reading==='read'?high:low);
 assert.equal(!!run.s().flags['choir-3:evidenceMissed'],reading==='failed');
 const before=run.s().logs.length;
 run.take(`exp_choice:${choice}`);
 assert.ok(run.s().flags[`choir-3:choice:${choice}`]);
 const after=run.s().logs.slice(before).map(l=>l.text).join(' ');
 const pages=storyPages(publicSave(run.s())).map(p=>p.text);
 assert.ok(pages.some(p=>p.includes(OUTCOMES[choice])),'the recorded outcome is shown');
 assert.ok(await voiced(OUTCOMES[choice]),'and keeps its recording');
 const page=pages.find(p=>LEADS[choice].test(p));
 assert.ok(!pages.some(p=>/^(This silence|The missing rest)/.test(p)),'the page reads whole, not split across pages');
 assert.ok(page,`a page opens with what the party sees: ${after}`);
 assert.ok(!pages.some(p=>LEADS[1-choice].test(p)),'not the other route’s page');
 assert.match(page!,/This silence is the elders’ caution, not the machine’s law\./,'the rule belongs to the elders');
 // NAU-496: the rest is the party's to name only once the Resonance Library showed it.
 if(taught)assert.match(page!,/The missing rest belongs to the song, for the whole choir to hold\./,'the song’s rest is not table talk');
 else assert.doesNotMatch(page!,/\brest\b/,'a party that never found the rest is not told about it');
 assert.ok(!(await voiced(page!)),'no recording claims the new page');
 assert.equal(run.s().logs.filter(l=>/stones in your pack lie still/.test(l.text)).length,1,'the party reads it once');
});

test('the slate’s clue and Oren’s line keep their recordings',async()=>{
 assert.ok(await voiced('The prohibition is a precaution, not a physical necessity. The machine responds only to the tuning stones.'));
 assert.ok(await voiced('The prohibition is a precaution, not a physical necessity. The rest will not come together.'));
 assert.ok((await passageTakes({text:'There should be room for a bad joke even at the end of the world.',role:'Oren'})).length>0);
});
