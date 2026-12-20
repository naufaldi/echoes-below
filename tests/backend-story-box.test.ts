import {confirmationCopy} from '../client/confirmation.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave,legalActions,type Save} from '../server/game.js';
import {restoreCheckpoint} from '../server/restore-checkpoint.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import type {GameLog,OutcomeCheck,PublicSave} from '../shared/types.js';
import {PAGE_CHARS,checkTag,combatLines,paginate,splitText,storyLines,storyPages,tagText,type StoryLine} from '../client/story-pages.js';

const make=()=>createSave({name:'Aria',classId:'scout',backgroundId:'envoy',appearanceId:'moon',raceId:'elf'});
const view=(s:Save)=>publicSave(s);
const line=(text:string,extra:Partial<StoryLine>={}):StoryLine=>({key:text.slice(0,8),voice:'narrator',speakerId:null,name:null,text,tag:null,...extra});
/** An older save: the same logs before #56 added prose and check. */
const legacy=(s:Save)=>{const v=view(s);return {...v,logs:v.logs.map(({prose:_p,check:_c,...l})=>l as GameLog)};};

test('pagination keeps sentences whole, breaks an overlong sentence between words, and never exceeds the page',()=>{
 const sentence='The bell answers from somewhere below the stair.';
 const pages=splitText(Array(9).fill(sentence).join(' '));
 assert.ok(pages.length>1);for(const p of pages){assert.ok(p.length<=PAGE_CHARS,p);assert.ok(p.endsWith('stair.'),p);}
 assert.equal(pages.join(' '),Array(9).fill(sentence).join(' '));
 const long='word '.repeat(80).trim()+'.';const split=splitText(long,60);
 assert.ok(split.length>1&&split.every(p=>p.length<=60));assert.equal(split.join(' '),long);
 assert.deepEqual(splitText('Short. Two lines.'),['Short. Two lines.']);
 assert.deepEqual(splitText(''),[]);
});
test('pages group one speaker, put each tag on the page where its line ends, and give the read-aloud room its own page',()=>{
 const tag=[{text:'Insight'},{text:'12 vs DC 10'}];
 const pages=paginate([line('A cold room.'),line('Mira looks up.',{tag}),line('',{tag:[{text:'+35 XP'}]}),line('Stay close.',{voice:'character',speakerId:'mira',name:'Mira'})]);
 assert.equal(pages.length,2);
 assert.equal(pages[0]!.text,'A cold room. Mira looks up.');assert.deepEqual(pages[0]!.tags.map(tagText),['Insight · 12 vs DC 10','+35 XP']);
 assert.deepEqual({voice:pages[1]!.voice,name:pages[1]!.name,text:pages[1]!.text},{voice:'character',name:'Mira',text:'Stay close.'});
 // A checked outcome is its own page: what follows it does not run on into its prose.
 assert.deepEqual(paginate([line('The lock jams.',{tag}),line('The attempt costs you.')]).map(p=>[p.text,p.tags.length]),[['The lock jams.',1],['The attempt costs you.',0]]);
 const boxed=paginate([line('A cold room.'),line('Mira looks up.')],{readAloud:true});
 assert.deepEqual(boxed.map(p=>[p.text,!!p.readAloud]),[['A cold room.',true],['Mira looks up.',false]]);
 const longTagged=paginate([line('One sentence here. '.repeat(20).trim(),{tag})],{budget:80});
 assert.ok(longTagged.length>1);assert.deepEqual(longTagged.map(p=>p.tags.length),[...Array(longTagged.length-1).fill(0),1]);
});
test('Mira’s natural 20 reads as story with a separate tag, shown once (ROADMAP §2)',()=>{
 const s=make(),mira=s.party.find(a=>a.id==='mira')!,next=applyAction(s,'tracks:mira',n=>n===20?20:1);
 const pages=storyPages(view(next));
 assert.equal(pages.length,1);
 assert.equal(pages[0]!.text,'One set of bootprints falters between two steady trails. It looks like the guards marched a prisoner into the relay.');
 assert.equal(pages[0]!.voice,'narrator');
 assert.deepEqual(pages[0]!.tags.map(tagText),[`Mira · Insight · ${20+mira.attributes.insight} vs DC 10 · Natural 20 · +35 XP`]);
 assert.equal(pages[0]!.tags[0]!.find(p=>p.mark)?.mark,'high');
 assert.doesNotMatch(pages.map(p=>p.text).join(' '),/succeeded|vs DC|XP/);
});
test('the check prose and the clue line after it show once, and check.xp absorbs every XP line it sums',()=>{
 const room=EXPEDITION.find(r=>r.id==='market-3')!;const s=make();s.sceneId=room.id;
 const next=applyAction(s,'exp_choice:0',()=>20),logs=view(next).logs.filter(l=>l.revision===next.revision);
 const check=logs.find(l=>l.check)!;assert.ok(check.prose);assert.equal(logs[logs.indexOf(check)+1]!.text,check.prose,'#56 caveat: the next entry repeats the prose');
 assert.ok(logs.filter(l=>/^The party gains \d+ XP\.$/.test(l.text)).length>1);
 const lines=storyLines(logs,view(next));
 assert.equal(lines.filter(l=>l.text===check.prose).length,1);
 assert.ok(!lines.some(l=>/XP/.test(l.text)));assert.ok(!lines.some(l=>!l.text&&/XP/.test(tagText(l.tag!))),'every XP line is counted in the tag');
 assert.ok(tagText(lines[0]!.tag!).endsWith(`+${check.check!.xp} XP`));
 // Without a check, XP lines stay visible as tags rather than narrator text.
 const plain=storyLines([{id:'x',revision:1,speaker:'dm',source:'rules',text:'The party gains 35 XP.',rolls:[]}],view(next));
 assert.deepEqual(plain.map(l=>[l.text,tagText(l.tag!)]),[['','+35 XP']]);
});
test('old saves without prose or check fall back to text, with nothing dropped',()=>{
 const next=applyAction(make(),'tracks:mira',()=>20),old=legacy(next);
 const pages=storyPages(old),text=pages.map(p=>p.text).join(' ');
 assert.match(text,/^Mira: Read the tracks succeeded \(\d+ vs DC 10\)\. One set of bootprints falters between two steady trails\. It looks like the guards marched a prisoner into the relay\.$/);
 assert.deepEqual(pages.flatMap(p=>p.tags).map(tagText),['+35 XP']);
});
test('a failed check keeps its prose and marks a natural 1; authored companion lines get a plate',()=>{
 const s=make();s.sceneId='prison';const next=applyAction(s,'pick',()=>1),[page]=storyPages(view(next));
 assert.equal(page!.text,'The lock jams. You can still break the gate.');
 assert.match(tagText(page!.tags[0]!),/^Aria · Agility · \d+ vs DC 13 · Natural 1$/);assert.equal(page!.tags[0]!.find(p=>p.mark)?.mark,'low');
 const talk=storyPages(view(applyAction(make(),'checkin:mira',()=>1)));
 assert.deepEqual([talk[0]!.voice,talk[0]!.speakerId,talk[0]!.name],['character','mira','Mira']);
});
test('the quiet way into the cell is shown only on a missed pick with the recovered key',()=>{
 for(const key of [false,true]){
  let s=make();
  for(const action of ['enter','ledge',key?'offer':'distract','prison'])s=applyAction(s,action,n=>n);
  const choice=legalActions(s).find(a=>a.id==='pick')!;
  assert.equal(confirmationCopy(choice,view(s).actions).text.includes('guard key'),key);
  const miss=applyAction(s,'pick',()=>1),current=view(miss);
  const log=current.presentation![0]!.log;
  const line=tagText(checkTag(log.check!,log.rolls,current,{detail:true}));
  assert.equal(line.includes('Guard key still works'),key);
  const page=storyPages(view(JSON.parse(JSON.stringify(miss))))[0]!;
  assert.equal(page.text,'The lock jams. You can still break the gate.');
  assert.equal(tagText(page.tags[0]!).includes('Guard key still works'),key);
  assert.equal(current.actions.some(a=>a.id==='unlock'),key);
  assert.ok(!current.actions.some(a=>a.id==='pick'));
  assert.equal(miss.ticks,s.ticks+1);
  if(key){
   const free=applyAction(miss,'unlock',()=>{throw Error('The key needs no roll');});
   assert.ok(free.flags.rescued&&!free.flags.alarm);
  }
  const success=view(applyAction(s,'pick',n=>n));
  assert.ok(!storyPages(success).flatMap(p=>p.tags).some(t=>tagText(t).includes('Guard key')));
 }
});
test('breaking the gate shows the crash, then the alarm, then the courier and Oren; the key and the pick stay quiet (STORY_BIBLE §6)',()=>{
 const crash='The gate breaks with a ringing crash.',alarm='The bell chamber is alerted.',courier='The rescued courier testifies that Vark is containing a dangerous force, not ringing the bell to summon an army.',oren='Oren trusts you more.';
 const reach=(route:string[])=>route.reduce((s,a)=>applyAction(s,a,a==='disarm:hero'?()=>1:n=>n),make());
 const told=(s:Save)=>storyPages(view(s)).map(p=>p.text).join(' ');
 const quiet=reach(['enter','ledge','offer','prison']);assert.ok(!quiet.flags.alarm);
 assert.equal(told(applyAction(quiet,'force',n=>n)),[crash,alarm,courier,oren].join(' '));
 for(const id of ['unlock','pick']){const text=told(applyAction(quiet,id,n=>n));assert.ok(text.startsWith(courier),text);assert.doesNotMatch(text,/crash|alerted/);}
 const loud=reach(['enter','inspect:hero','disarm:hero','quick','offer','prison']);assert.ok(loud.flags.alarm);
 assert.equal(told(applyAction(loud,'force',n=>n)),[crash,courier,oren].join(' '));
});
for(const campaign of [undefined,'seventh-chime'] as const)for(const rulesVersion of ['echo-v1',CURATED_RULES_VERSION] as const){
 const go=(s:Save,...ids:string[])=>ids.reduce((state,id)=>applyAction(state,id,['persuade','distract','disarm:hero','cautious'].includes(id)?()=>1:n=>n),s);
 const hall=()=>go(createSave({name:'Aria',classId:'scout',backgroundId:'envoy',appearanceId:'moon',campaign,rulesVersion}),...campaign?['chime:go:post','chime:people','chime:return']:[],'tracks:hero','enter');
 const told=(s:Save)=>storyPages(view(s),{readAloud:true}).map(p=>p.text).join(' ');
 const signal=(s:Save,count=1)=>assert.equal(told(s).match(/whistle/gi)?.length??0,count,told(s));
 const chamber=(prison:Save,reinforced:boolean)=>{
  const bell=go(prison,'bell');
  assert.equal(/second .*alarm/i.test(told(bell)),reinforced,told(bell));
  assert.equal(view(go(bell,'fight')).enemies.length,reinforced?3:2);
  assert.equal(view(go(bell,'negotiate')).scene.id,'aftermath');
 };
 test(`${campaign??'classic'} ${rulesVersion}: the watch answers once, and only a live alarm brings another sentry`,()=>{
  const start=hall(),quiet=go(start,'ledge');
  chamber(go(quiet,'offer','prison','unlock'),false);
  signal(go(quiet,'persuade'));signal(go(quiet,'distract'));
  const refused=go(quiet,'persuade','distract');signal(refused,0);
  chamber(go(refused,'offer','prison','force'),true);
  for(const route of [['quick'],['cautious'],['inspect:hero','disarm:hero']])signal(go(start,...route));
  const chain=go(start,'counterweight:read','counterweight:pin');signal(chain);signal(go(chain,'quick'),0);
  if(rulesVersion===CURATED_RULES_VERSION){
   const recalled=go(quiet,'distract','offer','scrit-talk','scrit:captive','scrit:standdown','prison');
   chamber(go(recalled,'unlock'),false);
   const forced=go(recalled,'force');assert.match(told(forced),/crash.*alerted.*courier.*Oren/);chamber(forced,true);
  }
 });
}
test('retreating from Vark keeps the extra sentry but he only reports once, even if the gate broke on a return trip',()=>{
 const go=(s:Save,...ids:string[])=>ids.reduce((state,id)=>applyAction(state,id,id==='fight'?()=>1:n=>n),s);
 const prison=go(make(),'enter','ledge','offer','prison');
 for(const start of [prison,go(prison,'bell','fight','retreat')]){
  const first=go(start,'force','bell');
  assert.match(storyPages(view(first)).map(p=>p.text).join(' '),/second sentry/);
  const back=go(first,'fight','retreat','bell');
  assert.doesNotMatch(storyPages(view(back)).map(p=>p.text).join(' '),/second sentry/);
  assert.equal(view(go(back,'fight')).enemies.length,3);
 }
});
test('entering a room opens with its description, marked for the read-aloud page only when asked',()=>{
 const entered=view(applyAction(make(),'enter',()=>10));
 assert.equal(storyPages(entered,{readAloud:true})[0]!.text.length>0&&storyPages(entered,{readAloud:true})[0]!.readAloud,true);
 assert.ok(storyPages(entered,{readAloud:true})[0]!.text.startsWith(entered.scene.description.slice(0,40)));
 assert.ok(!storyPages(entered).some(p=>p.readAloud));
 // A new adventure has no entries yet: its first room is still a first entry.
 const fresh=view(make()),opening=storyPages(fresh,{readAloud:true}),room=opening.filter(p=>p.readAloud);assert.equal(room.map(p=>p.text).join(' '),fresh.scene.description);assert.deepEqual(opening.slice(room.length).map(p=>[p.name,!!p.readAloud]),[['Mira',false],['Oren',false]]);
 const talk=view(applyAction(make(),'checkin:mira',()=>1));assert.ok(!storyPages(talk,{readAloud:true}).some(p=>p.readAloud));
});
test('NAU-466: the party hears Mira\'s search and Oren\'s promise once at the cart, before any callback, in both campaigns',()=>{
 const brother='My brother travelled with these caravans',promise='We bring back everyone we can';
 const read=(v:PublicSave)=>storyPages(v,{readAloud:true});
 const said=(v:PublicSave,text:string)=>read(v).filter(p=>p.text.includes(text)).map(p=>p.name);
 const opening=(name:string,v:PublicSave)=>{
  const text=read(v).map(p=>p.text).join(' ');
  assert.ok(text.includes('Mira kneels beside a trail of bootprints. Oren tends a sheltered campfire.'),`${name}: ${text}`);
  assert.ok(text.indexOf('Oren tends')<text.indexOf(brother)&&text.indexOf(brother)<text.indexOf(promise),`${name}: ${text}`);
  assert.deepEqual(said(v,brother),['Mira'],name);assert.deepEqual(said(v,promise),['Oren'],name);
  assert.deepEqual(read(JSON.parse(JSON.stringify(v))),read(v),`${name} reload`);
 };
 const classic=make();opening('classic',view(classic));
 assert.ok(!read(view(classic)).some(p=>p.text.includes('Nell')));
 assert.ok(!legalActions(classic).some(a=>a.id==='bond_begin:oren-promise'));
 const next=view(applyAction(classic,'rest',()=>10));assert.equal(said(next,brother).length+said(next,promise).length,0,'classic next revision');
 const chime={name:'Wren',classId:'scout' as const,raceId:'elf' as const,backgroundId:'delver' as const,appearanceId:'moon' as const,campaign:'seventh-chime' as const};
 const go=(s:Save,id:string,n=20)=>applyAction(s,id,()=>n);
 const arrivals:[string,Save][]=[
  ['pass',go(createSave(chime),'chime:pass')],
  ['oren guide',go(go(go(go(createSave(chime),'chime:go:belfry'),'chime:ask:oren'),'chime:roll'),'chime:return')],
  ['post proof',go(go(go(createSave(chime),'chime:go:post'),'chime:proof'),'chime:return')],
 ];
 for(const [name,s] of arrivals){
  assert.ok(!s.logs.some(l=>l.revision<s.revision&&(l.text.includes(brother)||l.text.includes(promise))),`${name}: said before the cart`);
  opening(name,view(s));
 }
 const oren=arrivals[1]![1];
 assert.ok(!legalActions(oren).some(a=>a.id.startsWith('bond_begin:')),'no callback can replace the promise before it is read');
 const later=go(oren,'loot_cache');assert.ok(legalActions(later).some(a=>a.id==='bond_begin:oren-promise'),'early trust unlocks the callback once the promise has been heard');
 assert.equal(said(view(later),promise).length,0);
 const meet=legalActions(oren).find(a=>a.id.startsWith('chime:meet:'));assert.ok(meet,'a guest waits at the first camp');
 const back=view(go(oren,meet!.id));assert.equal(said(back,brother).length+said(back,promise).length,0,'guest return');
 assert.equal(oren.logs.filter(l=>l.text.includes(promise)).length,1);
 const old=createSave(chime);old.logs.unshift(...classic.logs.map(l=>({...l,id:l.id+'-old'})));
 const arrived=go(old,'chime:pass');opening('pre-change chime save',view(arrived));
 assert.deepEqual(arrived.logs.filter(l=>l.text.includes(brother)||l.text.includes(promise)).map(l=>[l.speaker,l.revision]),[['mira',1],['oren',1]],'the journal holds one pair');
 const played=applyAction(applyAction(make(),'checkin:mira',()=>10),'enter',()=>10),restored=view(restoreCheckpoint(JSON.stringify(played),{id:played.id}));
 assert.equal(said(restored,brother).length+said(restored,promise).length,0,'a restored checkpoint does not replay the opening');
});
test('NAU-489: before the Witness Vault names Tavin\'s mask, Mira has named him as her brother, without talks or the Ink Garden clue, in both campaigns',()=>{
 const opening=['chime:pass','tracks:hero','enter','ledge','scrit-talk','scrit:supplies','scrit:captive','scrit:ward','persuade','prison','unlock','ledger','bell','negotiate','secure','continue_campaign'];
 for(const campaign of ['classic','seventh-chime'] as const){
  let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',rulesVersion:CURATED_RULES_VERSION,...(campaign==='seventh-chime'?{campaign}:{})});
  const read=[...storyPages(view(s),{readAloud:true})],go=(id:string,n=20)=>{s=applyAction(s,id,()=>n);read.push(...storyPages(view(s),{readAloud:true}));};
  for(const id of opening)if(legalActions(s).some(a=>a.id===id))go(id);
  while(s.sceneId!=='archive-5'){
   const ids=legalActions(s).map(a=>a.id);
   if(s.sceneId==='archive-2'&&ids.includes('exp_evidence'))go('exp_evidence',1);
   else go(ids.find(id=>id.startsWith('exp_choice'))??ids.find(id=>id==='exp_next'||id==='chime:pass')!);
  }
  assert.ok(s.flags['archive-2:evidenceMissed']&&!Object.keys(s.flags).some(k=>k.endsWith(':talk')||k.startsWith('bond')),campaign);
  const vault=read.findIndex(p=>p.text.includes('Tavin’s mask')),first=read.findIndex(p=>p.text.includes('Tavin'));
  assert.ok(vault>0,campaign);
  assert.ok(first<vault,`${campaign}: first named at the vault`);
  assert.equal(read[first]!.name,'Mira',campaign);assert.match(read[first]!.text,/brother/,campaign);
  assert.doesNotMatch(read[first]!.text,/alive|dead|lost|found|prison/i,campaign);
 }
 const chime=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moon',backgroundId:'delver',campaign:'seventh-chime'});
 chime.logs.unshift({...make().logs[0]!,id:'old',text:'“My brother travelled with these caravans,” Mira says. “I would like to find more than his footprints.”'});
 const arrived=applyAction(chime,'chime:pass',()=>20),said=arrived.logs.filter(l=>l.speaker==='mira'&&l.text.includes('My brother'));
 assert.equal(said.length,1,'an older Chime save keeps one cart line');assert.match(said[0]!.text,/Tavin/);
});
test('attack tags name the AC, the damage and a critical; combat lines carry the prose',()=>{
 const cast=view(make()),check:OutcomeCheck={kind:'attack',actorId:'mira',targetId:'x',skill:'attack',sides:20,natural:20,modifier:5,total:25,dc:13,success:true,critical:true};
 assert.equal(tagText(checkTag(check,[{sides:20,values:[20],kept:20,modifier:5,total:25,purpose:'Attack'} as never,{sides:8,values:[6],kept:6,modifier:3,total:9,purpose:'Damage'} as never],cast)),'Mira · Attack · 25 vs AC 13 · Critical · 9 damage');
 assert.equal(tagText(checkTag(check,[],cast,{named:false})),'Attack · 25 vs AC 13 · Critical');
 assert.equal(tagText(checkTag(check,[{sides:8,values:[6],kept:6,modifier:3,total:9,purpose:'Damage'} as never],cast,{named:false,short:true})),'Attack · 25 vs AC 13 · Critical · 9 dmg');
 let s=make();s.sceneId='cookfire';s=applyAction(s,'fight',()=>10);s.enemies.forEach(e=>{e.hp=e.maxHp=200;});s.party.forEach(a=>{a.hp=a.maxHp=200;});
 assert.equal(s.turn!.actorId,'hero');const target=s.enemies.find(e=>legalActions(s).some(a=>a.id===`attack:${e.id}`))!;
 s=applyAction(s,`attack:${target.id}`,()=>20);
 const lines=combatLines(view(s));
 assert.ok(lines.length<=2&&lines.length>0);
 const hit=lines.find(l=>l.text===`You land a blow on ${target.name}.`);assert.ok(hit,JSON.stringify(lines));
 // The hero's line speaks to "you", so the combat tag drops the name and keeps roll, target, the natural 20 and damage (#98).
 assert.match(tagText(hit!.tag!),new RegExp(`^Attack · \\d+ vs AC \\d+ · Critical · \\d+ dmg$`));
});
