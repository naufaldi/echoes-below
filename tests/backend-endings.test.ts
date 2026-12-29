import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {resolve,relative,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {ENDINGS} from '../server/playstyle.js';
import {ENDING_IDS} from '../shared/endings.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {runProfile} from '../scripts/playstyle-profiles.js';
import {ENDINGS_FOUND_KEY,endingSlots,readFound,recordFound} from '../client/endings-found.js';
import {endingParagraphs,recapRows} from '../client/ending-recap.js';
import {CREDITS,SRD_NOTICE} from '../client/asset-credits-data.js';
import {authorName,buildCredits,licenceLabel} from '../client/asset-credits.js';
import {FREED,WATCH} from './support/heart-paragraphs.js';
import {go,input,LEAD,silent} from './support/silent-vow.js';
import {travel} from './support/chime-route.js';

/** One run per profile; echo-v1 is the published campaign. */
const hearts=new Map<string,Save>();
const runs=(['diplomatic','reserved','aggressive','breaker'] as const).map(p=>runProfile(p,'echo-v1','guardian',s=>{
 if(p!=='diplomatic'&&!hearts.has(p)&&s.sceneId==='depth-8'&&!s.flags['depth-8:resolved'])hearts.set(p,structuredClone(s));
}));
test('#69 the four playstyle profiles reach the four endings, and each finished save carries its recap',()=>{
 assert.deepEqual(runs.map(r=>r.endingId),['open-relay','long-way-home','iron-watch','broken-chain']);
 for(const run of runs){
  const view=publicSave(run.save),recap=view.recap!;
  assert.equal(view.mode,'complete');assert.equal(recap.endingId,run.endingId);assert.equal(recap.title,ENDINGS[run.endingId as keyof typeof ENDINGS].title);
  assert.ok(view.ending!.startsWith(recap.title+'. '));
  assert.deepEqual({stance:recap.stance,spared:recap.spared,fought:recap.fought,companion:recap.companion,mira:recap.mira,oren:recap.oren,scrit:recap.scrit},{stance:run.finalLedger.stance,spared:run.finalLedger.mercy,fought:run.finalLedger.force,companion:run.finalLedger.companion,mira:run.finalLedger.mira,oren:run.finalLedger.oren,scrit:run.finalLedger.scrit});
  const [ending,...closing]=endingParagraphs(view,recap.title),last=closing.at(-1)!;
  assert.equal(ending,ENDINGS[recap.endingId].text);assert.ok(EXPEDITION.at(-1)!.outcomes.includes(last),'the final room closes the page');
  assert.equal(closing.length,recap.stance==='mercy'?2:1,'only a mercy ending adds the Heart Below before the morning (NAU-507)');
  if(run.profile==='aggressive'||run.profile==='breaker')assert.ok(![ending,...closing].some(p=>p===FREED||p===WATCH),run.endingId);
  if(run.profile==='diplomatic'||run.profile==='aggressive'){assert.doesNotMatch(view.ending!,/Larkspur|the Row|chime/i,run.profile);assert.equal(recap.row,undefined);}
  const rows=Object.fromEntries(recapRows(view,recap).map(r=>[r.key,r]));
  assert.equal(rows.rooms.tag,'Rooms cleared · 46 of 46');assert.equal(rows.choices.tag,`Choices · ${4+EXPEDITION.length}`,'Chapter I’s four decisions and every room (NAU-519)');
 }
 assert.deepEqual(runs.map(r=>publicSave(r.save).recap!.scrit),['guardian','stranger','scattered','scattered']);
});

test('NAU-508 every ledger title stays reachable with the Row paragraph',()=>{
 const titles=new Set<string>();
 const mercy=travel(input,{plan:'people',side:0,stops:[{side:0,plan:'people'},'pass','pass','pass','pass','pass']});
 titles.add(silent(mercy).id);
 for(const profile of ['reserved','aggressive','breaker'] as const){
  const s=structuredClone(hearts.get(profile)!);s.chime={visits:[{site:'belfry',result:'people'},null,null,null,null,null]};
  let at=go(s,'exp_choice:0');if(!at.flags['depth-8:resolved'])at=go(at,'exp_choice:1');
  const end=silent(at);titles.add(end.id);
  assert.equal(end.paragraphs.at(-1),LEAD+' Nell keeps a list of everyone you saw go free: Kes. Everyone else on the Row is still looking for a way out.',profile);
 }
 assert.deepEqual([...titles].sort(),['broken-chain','iron-watch','long-way-home','open-relay']);
});

test('#174 The Long Way Home remembers hearing Scrit without making him an ally',()=>{
 let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',campaign:'seventh-chime',rulesVersion:CURATED_RULES_VERSION});
 const take=(id:string)=>{s=applyAction(s,id,n=>n);};
 for(const id of ['chime:pass','tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'])take(id);
 assert.equal(publicSave(s).recap,undefined);
 for(const room of EXPEDITION){
  assert.equal(s.sceneId,room.id);
  if(legalActions(s).some(a=>a.id==='chime:pass'))take('chime:pass');
  if(legalActions(s).some(a=>a.id==='exp_evidence'))take('exp_evidence');
  take('exp_choice:0');take('exp_next');
 }
 const view=publicSave(s),recap=view.recap!,rows=recapRows(view,recap);
 assert.deepEqual(view.facts.filter(f=>f.id.startsWith('scrit:')).map(f=>f.id),['scrit:supplies','scrit:captive','scrit:ward']);
 assert.equal(recap.endingId,'long-way-home');
 assert.equal(recap.scrit,'stranger');
 assert.equal(rows.find(r=>r.key==='rooms')?.tag,'Rooms cleared · 46 of 46');
 assert.equal(rows.find(r=>r.key==='scrit')?.line,'You remember Scrit’s voice by the fire. “I just want my people to eat.”');
 assert.equal(recap.heardScrit,true);
});

test('#174 an unheard stranger, a friend, a guardian and a fleeing Scrit keep their own lines',()=>{
 const stranger=publicSave(runs[1].save);
 assert.equal(stranger.recap!.heardScrit,undefined);
 assert.equal(recapRows(stranger,stranger.recap!).find(r=>r.key==='scrit')?.line,'Scrit never learned your names, and you never learned his side.');
 for(const fate of ['friend','guardian','scattered'] as const){
  const s=structuredClone(runs[fate==='scattered'?2:0].save);
  if(fate==='friend')s.inventory.seal=true;
  const before=publicSave(s);
  s.flags.scritTalk=true;
  const after=publicSave(s);
  assert.equal(after.recap!.scrit,fate);
  assert.equal(after.recap!.heardScrit,undefined);
  assert.deepEqual(recapRows(after,after.recap!),recapRows(before,before.recap!));
 }
});

test('#69 the recap stays private until the descent is over',()=>{
 const run=runs[0],mid=structuredClone(run.save) as Save;mid.mode='explore';mid.ending=null;
 assert.equal(publicSave(mid).recap,undefined,'standing in the final room');
 const legacy=structuredClone(run.save) as Save;legacy.ending=EXPEDITION.at(-1)!.outcomes[0];
 assert.equal(publicSave(legacy).recap,undefined,'a Release 1 ending without a title keeps its old page');
 const fresh=createSave({name:'Aria',classId:'cleric',backgroundId:'envoy',appearanceId:'moon'});fresh.mode='complete';fresh.sceneId='aftermath';fresh.ending='A Promise Shared';
 assert.equal(publicSave(fresh).recap,undefined,'Chapter I’s close is not the campaign’s');
});

/** A localStorage stand-in; two readers over one backing map are a page before and after a reload. */
const backing=()=>{const map=new Map<string,string>();return {map,store:{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}}};};
test('#69 endings found survive a reload, in a fixed order, without naming locked endings',()=>{
 const {map,store}=backing();
 assert.deepEqual(readFound(store),[]);
 recordFound(store,{id:'iron-watch',title:'The Iron Watch'});recordFound(store,{id:'open-relay',title:'The Open Relay'});recordFound(store,{id:'iron-watch',title:'The Iron Watch'});
 const reloaded={getItem:(k:string)=>new Map(map).get(k)??null,setItem:()=>{}};
 assert.deepEqual(readFound(reloaded),[{id:'open-relay',title:'The Open Relay'},{id:'iron-watch',title:'The Iron Watch'}]);
 const slots=endingSlots(readFound(reloaded));
 assert.deepEqual(slots.map(s=>s.found),[true,false,false,true,...Array(ENDING_IDS.length-4).fill(false)]);
 assert.deepEqual(slots.filter(s=>!s.found),Array.from({length:ENDING_IDS.length-2},()=>({found:false})),'a locked slot carries no id or title');
 map.set(ENDINGS_FOUND_KEY,'{not json');assert.deepEqual(readFound(store),[]);
 map.set(ENDINGS_FOUND_KEY,JSON.stringify([{id:'secret-ending',title:'?'},{id:'broken-chain'},{id:'long-way-home',title:'The Long Way Home'}]));
 assert.deepEqual(readFound(store),[{id:'long-way-home',title:'The Long Way Home'}],'unknown and untitled entries are dropped');
 const refusing={getItem:()=>null,setItem:()=>{throw Error('QuotaExceededError');}};
 assert.deepEqual(recordFound(refusing,{id:'broken-chain',title:'The Broken Chain'}),[{id:'broken-chain',title:'The Broken Chain'}],'storage that refuses still shows this ending');
});

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),pub=resolve(root,'public');
const walk=(dir:string):string[]=>readdirSync(dir).flatMap(n=>{const p=resolve(dir,n);return statSync(p).isDirectory()?walk(p):[p];});
const shipped=walk(resolve(pub,'assets')).map(p=>relative(pub,p).split(sep).join('/'));
const manifests=shipped.filter(p=>p.endsWith('/manifest.json')).map(path=>({path,json:JSON.parse(readFileSync(resolve(pub,path),'utf8'))}));
type Entry=Record<string,string|undefined>;
test('#69 credits name the author and licence of every file in every manifest',()=>{
 assert.ok(manifests.length>=11,'every manifest under public/assets is read');
 let checked=0;
 for(const {path,json} of manifests){
  const dir=path.replace(/\/manifest\.json$/,''),m=(Array.isArray(json)?{}:json) as Entry,entries=(Array.isArray(json)?json:json.files) as Entry[];
  for(const e of entries){
   const file=`${dir}/${e.file??e.path!.split('/').pop()}`,author=e.author??e.creator??m.author,licence=e.licence??e.license??m.licence;
   assert.ok(author&&licence,`${file} names an author and licence`);
   const credit=CREDITS.find(c=>c.files.includes(file));
   assert.ok(credit,`${file} is credited`);assert.equal(credit.author,authorName(author!),file);assert.equal(credit.licence,licenceLabel(licence!),file);
   if(e.credit)assert.equal(credit.credit,e.credit,`${file} keeps its attribution line verbatim`);
   for(const part of (e as {includes?:Entry[]}).includes??[])assert.ok(CREDITS.some(c=>c.files.includes(file)&&c.work===part.work&&c.author===authorName(part.author!)&&c.licence===licenceLabel(part.licence!)),`${file} also credits ${part.work}`);
   checked++;
  }
 }
 assert.ok(checked>100);
 assert.deepEqual(CREDITS,buildCredits(manifests),'client/asset-credits-data.ts is current: run node scripts/generate-credits.mjs');
 assert.ok(CREDITS.some(c=>c.section==='Music'&&c.work==='In Darkness'&&c.licence==='CC BY 4.0'&&c.credit?.includes('Of Far Different Nature')));
});
test('#69 every shipped asset is credited from its manifest, and each bundled licence text names its author',()=>{
 const credited=new Set(CREDITS.flatMap(c=>c.files)),paperwork=/(\/manifest\.json|\.txt|\/audit-[^/]+\.json|^assets\/audit-index\.json)$/;
 assert.deepEqual(shipped.filter(p=>!paperwork.test(p)&&!credited.has(p)),[]);
 // #91 The licence texts shipped beside models are named by the manifest that relies on them.
 const named=manifests.flatMap(({path,json})=>{const dir=path.replace(/\/manifest\.json$/,''),m=(Array.isArray(json)?{}:json) as Entry&{files?:(Entry&{includes?:Entry[]})[]};return [m,...(m.files??[]).flatMap(e=>[e,...(e.includes??[])])].filter(x=>x.licenceFile).map(x=>({file:`${dir}/${x.licenceFile}`,author:authorName((x.author??m.author)!)}));});
 assert.deepEqual([...new Set(named.map(n=>n.file))].sort(),shipped.filter(p=>/\/[^/]*licen[cs]e[^/]*\.txt$/i.test(p)).sort(),'every bundled licence text is named by a manifest');
 for(const {file,author} of named)assert.ok(readFileSync(resolve(pub,file),'utf8').includes(author),`${file} names ${author}`);
 assert.equal(SRD_NOTICE,readFileSync(resolve(pub,'SRD-NOTICE.txt'),'utf8').split(/\n\s*\n/)[0].trim());
 assert.match(SRD_NOTICE,/SRD 5\.2\.1.*Creative Commons Attribution 4\.0/s);
});
