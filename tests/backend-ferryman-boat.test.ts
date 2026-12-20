import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';
import {previewSave} from '../server/dev-preview.js';

// NAU-488: what happens to the ferryman's boat at the Sluice Stair is remembered at the Ferry of Names and in The Long Way Home.
type Campaign='classic'|'chime';
const OPENING=['chime:pass','tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
const has=(s:Save,id:string)=>legalActions(s).some(a=>a.id===id);
const take=(s:Save,id:string)=>JSON.parse(JSON.stringify(applyAction(s,id,n=>n))) as Save;
const label=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id)?.label;
const potions=(s:Save)=>s.party.reduce((n,a)=>n+a.potions,0);
/** The Sluice Stair after a Chapter I that leaves Scrit a stranger. The force variant comes from a Chapter I fought through: guards and Vark both defeated. */
function sluice(campaign:Campaign,stance:'mercy'|'force'){
 let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',rulesVersion:CURATED_RULES_VERSION,...(campaign==='chime'?{campaign:'seventh-chime'}:{})});
 for(const id of OPENING)if(has(s,id))s=take(s,id);
 if(stance==='force'){s.flags.guardsDefeated=true;delete s.flags.negotiated;}
 if(has(s,'chime:pass'))s=take(s,'chime:pass');
 assert.equal(s.sceneId,'archive-1');
 assert.match(publicSave(s).scene.description,stance==='mercy'?/holds a lantern high/:/gaff hook/);
 return s;
}
/** Every room from here on takes its first option, once. Stops on arrival at `until`, or plays out the descent. */
function descend(s:Save,until?:string){
 for(const room of EXPEDITION.slice(EXPEDITION.findIndex(r=>r.id===s.sceneId))){
  if(has(s,'chime:pass'))s=take(s,'chime:pass');
  assert.equal(s.sceneId,room.id);
  if(room.id===until)return s;
  if(!s.flags[`${room.id}:resolved`]){if(has(s,'exp_evidence'))s=take(s,'exp_evidence');s=take(s,'exp_choice:0');}
  s=take(s,'exp_next');
 }
 return s;
}
/** What the story box reads on arrival: the room page, then anything said as the party steps ashore. */
const arrival=(s:Save)=>publicSave(s).logs.filter(l=>l.revision===s.revision).map(l=>l.prose??l.text).join(' ');
const ferryman=(s:Save)=>publicSave(s).scene.entities.filter(e=>e.name==='The ferryman');

for(const campaign of ['classic','chime'] as const)test(`${campaign}: after diverting the current, the landing and The Long Way Home both remember the lost boat`,()=>{
 let s=sluice(campaign,'mercy');
 assert.equal(label(s,'exp_choice:1'),'Divert the current through the empty crypt');
 s=descend(take(s,'exp_choice:1'),'archive-8');
 const landing=publicSave(s);
 assert.match(arrival(s),/has no boat now/);
 assert.equal(landing.scene.boatLost,true,'the landing is drawn without his boat');
 assert.equal(ferryman(s).length,1);
 assert.doesNotMatch(ferryman(s)[0]!.description,/holds the boat/);
 assert.ok(!has(s,'exp_ally:ferry-return'),'no supplies from a boat that is gone');
 const end=publicSave(descend(s));
 assert.equal(end.recap?.endingId,'long-way-home');
 assert.ok(end.ending!.includes('a ferryman with an oar and no boat'));
 assert.ok(!end.ending!.includes('with his boat'));
 assert.equal(end.recap?.boatLost,true,'the ending is staged without his boat');
});

for(const campaign of ['classic','chime'] as const)test(`${campaign}: forcing the current past a wary ferryman still leaves him without a boat at the landing`,()=>{
 let s=sluice(campaign,'force');
 assert.equal(label(s,'exp_choice:1'),'Force the current through the empty crypt');
 s=descend(take(s,'exp_choice:1'),'archive-8');
 assert.match(arrival(s),/has no boat now/);
 assert.doesNotMatch(ferryman(s)[0]!.description,/holds the boat/);
 assert.ok(!has(s,'exp_ally:ferry-return'));
});

for(const [campaign,stance] of [['classic','mercy'],['chime','force']] as const)test(`${campaign} ${stance}: saving the boat keeps the ferryman's supplies and his boat to the end`,()=>{
 let s=sluice(campaign,stance);
 s=descend(take(s,'exp_choice:0'),'archive-8');
 assert.match(publicSave(s).scene.description,/saved his boat/);
 assert.doesNotMatch(arrival(s),/no boat/);
 assert.equal(publicSave(s).scene.boatLost,undefined);
 s.party.forEach(a=>{a.potions=0;});s=take(s,'exp_ally:ferry-return');
 assert.equal(potions(s),3);
 assert.match(ferryman(s)[0]!.description,/holds the boat/);
 const end=publicSave(descend(s));
 assert.equal(end.recap?.endingId,'long-way-home');assert.ok(end.ending!.includes('a ferryman with his boat'));assert.equal(end.recap?.boatLost,undefined);
});

for(const stance of ['mercy','force'] as const)test(`chime ${stance}: putting Oren's coat on the bench settles neither the crossing nor the standoff`,()=>{
 const s=sluice('chime',stance),page=publicSave(s).scene.description,choices=[label(s,'exp_choice:0'),label(s,'exp_choice:1')];
 const reply=take(take(s,'chime:meet:open'),'chime:meet:bond');
 const said=publicSave(reply).scene.description;
 assert.match(said,/coat/);
 assert.doesNotMatch(said,/rows|landing|cross/);
 const back=take(reply,'chime:meet:return');
 assert.equal(publicSave(back).scene.description,page);
 assert.deepEqual([label(back,'exp_choice:0'),label(back,'exp_choice:1')],choices);
 assert.ok(!back.flags['archive-1:resolved']);
});

test('the landing still reads its recorded room page aloud when the boat is lost, and the new line stays silent',async()=>{
 const s=descend(take(sluice('classic','mercy'),'exp_choice:1'),'archive-8');
 const pages=storyPages(publicSave(s),{readAloud:true}),room=pages.filter(p=>p.readAloud),after=pages.filter(p=>!p.readAloud);
 assert.equal(room.map(p=>p.text).join(' '),'The ferryman waits beneath a sky painted on wet stone. The recovered stone hums in answer to the seal. Beyond the landing, warm air smells of coal and bread.');
 assert.ok((await Promise.all(room.map(p=>passageTakes({text:p.text})))).every(t=>t.length>0));
 assert.match(after.map(p=>p.text).join(' '),/has no boat now/);
 assert.deepEqual((await Promise.all(after.map(p=>passageTakes({text:p.text})))).flat(),[]);
});

test('retreating from a fight at the landing does not tell the lost boat twice',()=>{
 let s=previewSave('archive-8','echo',1);
 const told=(s:Save)=>s.logs.filter(l=>/has no boat now/.test(l.text)).length;
 assert.equal(told(s),1);
 s=take(s,'exp_fight');
 s=take(s,'move:exit');s.party.forEach(a=>{a.position=[a.position[0],-2];});
 s=take(s,'retreat');
 assert.equal(s.sceneId,'archive-8');assert.equal(s.mode,'explore');
 assert.equal(told(s),1);
 assert.equal(publicSave(s).scene.boatLost,true);
});

test('a descent finished before the fix reopens on an ending without his boat',()=>{
 const s=descend(take(sluice('classic','mercy'),'exp_choice:1'));
 s.ending=s.ending!.replace('a ferryman with an oar and no boat','a ferryman with his boat');
 const view=publicSave(JSON.parse(JSON.stringify(s)));
 assert.equal(view.recap?.endingId,'long-way-home');
 assert.ok(view.ending!.includes('a ferryman with an oar and no boat'));
 assert.ok(!view.ending!.includes('with his boat'));
});
