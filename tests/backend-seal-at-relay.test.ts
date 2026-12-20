import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CHAPTER_PAGES,chapterPrologue} from '../shared/chapter-pages.js';
import {storyPages,type StoryPage} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';
import {recapRows} from '../client/ending-recap.js';

/** NAU-525 (owner decision NAU-470): Entrust leaves the first stone seated at Briarwatch. Its note reaches the party, its weight stays behind. Secure means the party carries it, and keeps today's words and recordings. */
type Campaign='classic'|'seventh-chime';type Seal='secure'|'entrust';
const certain=(sides:number)=>sides;
const voiced=async(p:StoryPage)=>(await passageTakes({text:p.text,role:p.name??''})).length>0;
const read=(pages:StoryPage[])=>pages.map(p=>p.text).join(' ');
interface Seen {entry:Record<string,StoryPage[]>;objective:Record<string,string>;description:Record<string,string>;s:Save}
function walk(campaign:Campaign,seal:Seal):Seen{
 let s=createSave({name:'Seal keeper',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1',...(campaign==='seventh-chime'?{campaign}:{})});
 const ids=()=>legalActions(s).map(a=>a.id);
 const take=(id:string)=>{assert.ok(ids().includes(id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
 const pass=()=>{if(ids().includes('chime:pass'))take('chime:pass');};
 const entry:Seen['entry']={},objective:Seen['objective']={},description:Seen['description']={};
 pass();
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate',seal,'continue_campaign'])take(id);
 for(const room of EXPEDITION){
  assert.equal(s.sceneId,room.id);pass();
  for(let n=0;n<12;n++){const a=ids().find(id=>id.startsWith('advance:'));if(!a)break;take(a);}
  const view=publicSave(s);entry[room.id]=storyPages(view);objective[room.id]=view.scene.objective;description[room.id]=view.scene.description;
  take(ids().includes('exp_choice:0')?'exp_choice:0':'exp_choice:1');
  if(room.id!=='depth-8'||campaign==='classic')take('exp_next');
 }
 return {entry,objective,description,s};
}
const runs=(['classic','seventh-chime'] as const).flatMap(campaign=>(['secure','entrust'] as const).map(seal=>({campaign,seal,seen:walk(campaign,seal)})));

for(const {campaign,seal,seen} of runs)test(`NAU-525: ${campaign}, ${seal}: the first stone is where the party left it, from the Sluice Stair to the Heart Below`,async()=>{
 const relay=seal==='entrust';
 // The Sluice Stair: the seal's weight only tips the boat when the party carries it. Here the ferryman meets a mercy party.
 const sluice=read(seen.entry['archive-1']!);
 assert.match(sluice,/\bholds a lantern high for you\b/,'the mercy ferryman');
 if(relay){
  assert.doesNotMatch(sluice,/\bseal\b/i,`no seal weighs on the boat: ${sluice}`);
  assert.match(sluice,/\bcurrent still tips his boat\b/);
  assert.match(sluice,/\bchain hums back toward the bell far above\b/);
 }else{
  assert.match(sluice,/\bThe seal still makes his boat list\b/);
  for(const page of seen.entry['archive-1']!.filter(p=>/Black water|boat list/.test(p.text)))assert.ok(await voiced(page),`the carried-seal Sluice keeps its recording: ${page.text}`);
 }
 if(campaign==='seventh-chime')assert.equal(seen.objective['archive-1'],relay?'Get three people across the black water.':'Get three people and a heavy seal across the black water.');
 // The Ferry of Names: the recorded description plays on both; on Entrust a companion names where the answer comes from.
 const ferry=seen.entry['archive-8']!,described=ferry.filter(p=>p.voice==='narrator'&&/sky painted on wet stone|warm air smells/.test(p.text));
 assert.ok(described.length>0,'the landing is described');
 for(const page of described)assert.ok(await voiced(page),`the landing keeps its recording: ${page.text}`);
 const distance=ferry.find(p=>p.voice==='character'&&/\bBriarwatch\b/.test(p.text));
 if(relay){assert.ok(distance,`a companion says the answer comes from Briarwatch: ${read(ferry)}`);assert.equal(distance!.name,'Mira','Mira is standing, so she says it');assert.match(distance!.text,/\bScrit\b/);}
 else assert.equal(distance,undefined,'the carried seal is right there; nobody points at Briarwatch');
 // The last door: four answer from the pack, the fifth from Briarwatch.
 const door=read(seen.entry['choir-8']!);
 if(relay){assert.match(door,/\bFour stones answer from your pack\. The fifth note comes from Briarwatch\. The final key fits\./);assert.doesNotMatch(door,/\bFive stones answer\b/);}
 else{assert.match(door,/\bFive stones answer from your pack and the final key fits\./);assert.ok(await voiced(seen.entry['choir-8']!.find(p=>/Five stones/.test(p.text))!),'the carried-seal door keeps its recording');}
 // The Heart Below: five stones here and the sixth answering from the relay, or all six together.
 const heart=seen.description['depth-7']!;
 if(relay){assert.match(heart,/^Five stones surround a hollow\b/);assert.match(heart,/\bThe sixth answers from Briarwatch\b/);assert.doesNotMatch(heart,/\bAll six stones\b/);}
 else assert.match(heart,/^All six stones surround a hollow\b/);
 assert.ok(heart.includes('though the complete circuit is ready'),'the circuit is complete either way');
});
test('NAU-525: the Chapter VI title page counts four in the pack and the fifth from Briarwatch when Scrit kept the seal',async()=>{
 const page=CHAPTER_PAGES.find(p=>p.chapter===6)!;
 assert.deepEqual(chapterPrologue(page,false),['Four stones answer from your pack. The fifth note comes from Briarwatch. The final key fits.','The oldest stairs are carved from a single piece of black stone.']);
 assert.match(chapterPrologue(page,true)[0]!,/^Five stones answer from your pack and the final key fits\.$/);
 assert.ok((await passageTakes({text:chapterPrologue(page,true).join(' ')})).length>0,'the carried-seal title keeps its recording');
});
test('NAU-525: either way the run ends at the same ending, and on Entrust the ending page lets Scrit put the watch down',()=>{
 const classic=runs.filter(r=>r.campaign==='classic');
 const [secure,entrust]=[classic.find(r=>r.seal==='secure')!.seen.s,classic.find(r=>r.seal==='entrust')!.seen.s];
 assert.equal(entrust.ending?.startsWith('The Open Relay'),true,`a mercy run that fed Scrit opens the relay: ${entrust.ending}`);
 assert.equal(secure.ending?.split('.')[0],entrust.ending?.split('.')[0],'the seal choice alone does not change the ending');
 const row=(s:Save)=>{const p=publicSave(s);return recapRows(p,p.recap!).find(r=>r.key==='scrit')!.line;};
 assert.match(row(entrust),/\bseal\b.*\bBriarwatch\b|\bBriarwatch\b.*\bseal\b/i);
 assert.match(row(entrust),/\bwatch can end\b/);
 assert.doesNotMatch(row(secure),/\bseal\b/i);
});
test('NAU-525 with NAU-488: when the ferryman lost his boat, the landing still plays its recording, says so, and then Mira names Briarwatch',async()=>{
 let s=createSave({name:'Seal keeper',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1'});
 const take=(id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${s.sceneId} cannot take ${id}`);s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign','exp_choice:1','exp_next'])take(id);
 while(s.sceneId!=='archive-8'){take(legalActions(s).some(a=>a.id==='exp_choice:0')?'exp_choice:0':'exp_choice:1');take('exp_next');}
 const pages=storyPages(publicSave(s)),boat=pages.findIndex(p=>/\bno boat\b/.test(p.text)),mira=pages.findIndex(p=>p.name==='Mira'&&/\bBriarwatch\b/.test(p.text));
 assert.ok(boat>=0,`the lost boat is remembered: ${read(pages)}`);
 assert.ok(mira>boat,'Mira speaks after the landing and the lost boat');
 for(const page of pages.filter(p=>p.voice==='narrator'&&/sky painted on wet stone|warm air smells/.test(p.text)))assert.ok(await voiced(page),`the landing keeps its recording: ${page.text}`);
});
test('NAU-525: an Entrust save that entered the Sluice, the door or the Heart before this change still opens on the room, in the relay words',async()=>{
 const {opensWithDescription}=await import('../client/story-pages.js');
 /** The room entry as main logged it for an entrusted seal before NAU-525. */
 const OLD:Record<string,string>={
  'archive-1':'Black water laps at the steps below Briarwatch. Word has come down from the relay that your party chose talk over steel wherever it could. The ferryman has already loosened his chain and holds a lantern high for you. The seal still makes his boat list.',
  'choir-8':'Five stones answer one another and the final key fits. The choir offers supplies for a descent none of them has dared to make.',
  'depth-7':'All six stones surround a hollow where the hungry force pushes against the world. The refuge built to outlast one war still offers safety in exchange for a new keeper, though the complete circuit is ready.',
 };
 let s=createSave({name:'Seal keeper',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:'echo-v1'});
 const take=(id:string)=>{s=JSON.parse(JSON.stringify(applyAction(s,id,certain)));};
 for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign'])take(id);
 for(const room of EXPEDITION){
  if(OLD[room.id]){
   const old:Save=JSON.parse(JSON.stringify(s)),entry=old.logs.find(l=>l.revision===old.revision&&l.speaker==='dm'&&l.source==='authored'&&l.text===publicSave(s).scene.description)!;
   assert.ok(entry,`${room.id} logged its entry`);entry.text=OLD[room.id]!;
   const view=publicSave(old),pages=storyPages(view);
   assert.ok(opensWithDescription(view),`${room.id}: the story box opens on the room`);
   assert.ok(pages[0]!.text.length>0,`${room.id}: the first page has words`);
   assert.doesNotMatch(read(pages),/\bseal still makes\b|\bAll six stones\b|\banswer one another\b/,`${room.id}: ${read(pages)}`);
   assert.equal(old.logs.find(l=>l.id===entry.id)!.text,OLD[room.id],'the save itself is not rewritten');
  }
  take(legalActions(s).some(a=>a.id==='exp_choice:0')?'exp_choice:0':'exp_choice:1');
  if(room.id==='depth-7')break;take('exp_next');
 }
});
