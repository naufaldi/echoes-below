import {test} from 'node:test';
import {confirmationFor,splitCloses} from '../client/confirmation.js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {buildApp} from '../server/app.js';
import {createSave,applyAction,publicSave,legalActions,type Save} from '../server/game.js';
import {EXPEDITION} from '../shared/campaign.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import type {ClassId,CreateSaveRequest} from '../shared/types.js';

const high=(sides:number)=>sides,low=()=>1;
const input:CreateSaveRequest={name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon',campaign:'seventh-chime'};
const has=(s:Save,id:string)=>legalActions(s).some(a=>a.id===id);
const roundTrip=(s:Save):Save=>JSON.parse(JSON.stringify(s));
const go=(s:Save,id:string,dice=high)=>roundTrip(applyAction(s,id,dice));

test('the two roads are exclusive, store no unearned prose in the public save and resume inside a location',()=>{
 const start=createSave(input),fork=publicSave(start);
 assert.equal(fork.journey?.stage,'fork');
 assert.equal(fork.actions.filter(a=>a.id.startsWith('chime:go:')).length,2);
 assert.ok(fork.actions.every(a=>a.description.includes('Closes:')));
 assert.throws(()=>go(start,'enter'));
 const left=go(start,'chime:go:belfry'),right=go(start,'chime:go:post');
 assert.notEqual(publicSave(left).scene.title,publicSave(right).scene.title);
 assert.throws(()=>go(left,'chime:go:post'));
 assert.throws(()=>go(left,'chime:vow:door'));
 const missed=go(left,'chime:roll',low);
 assert.equal(publicSave(missed).journey?.stage,'setback');
 assert.throws(()=>go(missed,'chime:roll'));
 const done=go(missed,'chime:proof');
 assert.equal(done.party[0].rations,0);
 assert.equal(publicSave(done).journey?.proof,1);
 assert.throws(()=>go(done,'chime:people'));
 const road=go(done,'chime:return');
 assert.ok(has(road,'enter'));assert.equal(road.facts.filter(f=>f.id.startsWith('chime:')).length,1);
 assert.equal(legalActions(road).find(a=>a.id==='tracks:hero')?.check?.dc,8);
 assert.ok(!('chime' in fork));assert.ok(!JSON.stringify(fork).includes(publicSave(done).scene.description));
 const classic=createSave({...input,campaign:undefined});
 assert.ok(has(classic,'enter'));assert.throws(()=>go(classic,'chime:go:belfry'));
 assert.equal(publicSave(classic).journey,undefined);
});

test('every way out of the first crossing arrives at the cart, following the bell (with Nell after a detour)',()=>{
 const arrive=(site:'belfry'|'post'|null,how:'people'|'proof'|'both'|'lost'|null)=>{
  let s=createSave(input);
  if(!site)return go(s,'chime:pass');
  s=go(s,'chime:go:'+site);
  if(how==='both')s=go(s,'chime:roll',high);else if(how==='lost')s=go(go(s,'chime:roll',low),'chime:lost');else s=go(s,'chime:'+how);
  return go(s,'chime:return');
 };
 const pages=new Map<string,string>();
 for(const [site,how,own,other] of [
  ['belfry','people','lunch','Corin'],['belfry','proof','numbers','Corin'],['belfry','both','necklace','Corin'],['belfry','lost','net','Corin'],
  ['post','people','badge','Kes'],['post','proof','Return all mail unopened','Kes'],['post','both','teeth','Kes'],['post','lost','wax','Kes'],
  [null,null,'letter','Kes'],
 ] as const){
  const s=arrive(site,how),v=publicSave(s),page=v.scene.description;
  assert.equal(v.scene.title,'Broken Approach');
  assert.ok(page.includes(own),`${site} ${how}: ${page}`);
  for(const away of site==='belfry'?['Corin','Dead Letter Office']:site==='post'?['Kes','Rain Belfry']:['Kes','Corin','Rain Belfry','Dead Letter Office'])assert.ok(!page.includes(away),`${site} ${how} names ${away}, which the party never visited`);
  assert.ok(page.includes('bell')&&page.includes('Rain gathers in the ruts of a shattered supply cart.'),page);
  assert.equal(page.includes('Nell'),site!==null,`Nell leads only a party that took her detour: ${page}`);
  assert.ok(!page.includes('captives'));
  assert.equal(v.scene.objective,'Follow the bell into the abandoned relay.');
  assert.equal(s.logs.filter(l=>l.revision===s.revision&&l.speaker==='dm').at(-1)?.text,page);
  pages.set(`${site}:${how}`,page);
  const read=go(s,'tracks:hero',low);
  assert.ok(!publicSave(read).scene.description.includes('captives'));
 }
 assert.equal(new Set(pages.values()).size,9);
 for(const answer of ['leave','bond'] as const){
  let s=go(go(arrive('post','both'),'chime:meet:open'),'chime:meet:'+answer);
  if(answer==='bond')s=go(s,'chime:meet:return');
  const page=publicSave(s).scene.description;
  assert.ok(!page.includes('Corin')&&!page.includes('Before the last bell'),`after talking with Nell (${answer}) the departure repeats: ${page}`);
  assert.ok(page.includes('Nell'));
  if(answer==='bond')assert.equal(s.logs.at(-1)?.text,page);
 }
 assert.equal(legalActions(arrive('belfry','proof')).find(a=>a.id==='tracks:hero')?.check?.dc,8);
 assert.equal(arrive('belfry','people').party.reduce((n,a)=>n+a.rations,0),4);
 const classic=publicSave(createSave({...input,campaign:undefined}));
 assert.equal(classic.scene.description,'Rain gathers in the ruts of a shattered supply cart. Far beneath the hillside, a bell sounds once, though no wind reaches it. Mira kneels beside a trail of bootprints. Oren tends a sheltered campfire.');
 assert.equal(classic.scene.objective,'Find a way into the abandoned relay.');
});

test('command retry returns the same roll, stale intent and invalid story state are rejected',async t=>{
 let rolls=0;const app=await buildApp({database:':memory:',ai:false,dice:n=>{rolls++;return n;}});
 t.after(()=>app.close());
 const headers={'x-csrf-token':(await app.inject({url:'/api/session'})).json().csrfToken};
 const post=(url:string,payload:object)=>app.inject({method:'POST',url,headers,payload});
 assert.equal((await post('/api/saves',{...input,campaign:'invented'})).statusCode,400);
 assert.equal((await post('/api/saves',{...input,chime:{visits:[]}})).statusCode,400);
 const created=await post('/api/saves',input);assert.equal(created.statusCode,200);
 const url='/api/saves/'+created.json().id,command=(actionId:string,expectedRevision:number)=>({actionId,expectedRevision,commandId:randomUUID()});
 const act=(p:object)=>post(url+'/actions',p);
 assert.equal((await act(command('chime:go:belfry',0))).statusCode,200);
 assert.equal((await app.inject({url:'/api/saves'})).json().saves[0].sceneTitle,'The Seventh Chime · The Rain Belfry');
 assert.equal((await act(command('chime:go:post',0))).statusCode,409);
 assert.equal((await act(command('enter',1))).statusCode,422);
 const p=command('chime:roll',1),response=await act(p);
 assert.equal(response.statusCode,200);assert.deepEqual((await act(p)).json(),response.json());
 assert.equal(rolls,1);
 const loaded=(await app.inject({url})).json();
 assert.equal(loaded.journey.stage,'result');assert.equal(loaded.revision,2);assert.equal(loaded.journey.lanterns,1);assert.equal(loaded.journey.proof,1);
 assert.equal((await act(command('chime:roll',2))).statusCode,422);
});

import {travel} from './support/chime-route.js';
test('Mira shows how surveyors tie the Orchard knot without needing a letter or identifying who bound Jory',()=>{
 const fork=travel(input,{side:0,plan:'pass',until:'roots-1'}),orchard=go(fork,'chime:go:orchard');
 const guided=publicSave(go(orchard,'chime:ask:mira'));
 assert.match(guided.scene.description,/knot surveyors tie in their measuring lines/);
 assert.equal(guided.journey?.voice?.who,'Mira');
 assert.match(guided.journey!.voice!.text,/Tavin taught me this knot/);
 for(const other of [orchard,go(orchard,'chime:ask:oren'),go(go(fork,'chime:go:switch'),'chime:ask:mira'),go(fork,'chime:pass')]){
  const page=publicSave(other);
  assert.doesNotMatch(page.scene.description+' '+page.journey?.voice?.text,/measuring lines|Tavin taught me/);
 }
});
import {playstyleLedger} from '../server/playstyle.js';
import {recapRows} from '../client/ending-recap.js';
import {storyPages} from '../client/story-pages.js';

test('NAU-469: after any visit, leaving the Return Post shows the plea being sent before the stairs, once',()=>{
 const plea=/You write the plea.*One chime\..*smell rain.*twin of the key/,stairs='The oldest stairs are carved';
 const atPost=travel(input,{side:0,plan:'people',until:'depth-1'});
 assert.equal(publicSave(atPost).journey?.stage,'fork');
 const leave:Record<string,(s:Save)=>Save>={
  hearth:s=>go(go(s,'chime:go:hearth'),'chime:people'),foundry:s=>go(go(s,'chime:go:foundry'),'chime:proof'),
  lost:s=>go(go(go(s,'chime:go:hearth'),'chime:roll',low),'chime:lost'),pass:s=>s,
 };
 for(const [how,visit] of Object.entries(leave)){
  const at=visit(atPost),road=go(at,how==='pass'?'chime:pass':'chime:return'),pages=storyPages(publicSave(road),{readAloud:true}).map(p=>p.text);
  const sent=pages.findIndex(p=>plea.test(p)),arrived=pages.findIndex(p=>p.includes(stairs));
  assert.ok(sent>=0&&arrived>sent,`${how}: ${pages.join(' | ')}`);
  assert.equal(pages.filter(p=>p.includes('write the plea')).length,1,how);
  assert.deepEqual(storyPages(publicSave(roundTrip(road)),{readAloud:true}).map(p=>p.text),pages,how+' reload');
  const next=legalActions(road).find(a=>!a.id.startsWith('chime:'))!,later=go(road,next.id);
  assert.ok(!storyPages(publicSave(later)).some(p=>p.text.includes('write the plea')),how+' after '+next.id);
  assert.equal(publicSave(later).logs.filter(l=>l.text.includes('write the plea')).length,1,how+' backlog');
 }
 const passed=travel(input,{side:0,plan:'pass',until:'depth-1'}),road=go(passed,'chime:pass');
 assert.ok(!publicSave(road).logs.some(l=>l.text.includes('write the plea')));
 assert.ok(!storyPages(publicSave(road)).some(p=>p.text.includes('write the plea')));
});

test('six passes leave the letter blank before the stairs, but even one lost visit sends it',()=>{
 const blank='The letter stays blank. The brass key goes cold in your hand.';
 const read=(s:Save)=>storyPages(publicSave(s)).map(p=>p.text);
 const fork=travel(input,{side:0,plan:'pass',until:'depth-1'});
 assert.ok(!read(fork).join(' ').includes(blank));
 const road=go(fork,'chime:pass'),pages=read(road);
 assert.equal(pages[0],blank);
 assert.match(pages[1],/^The oldest stairs are carved/);
 assert.deepEqual(read(roundTrip(road)),pages);
 const later=go(road,legalActions(road).find(a=>!a.id.startsWith('chime:'))!.id);
 assert.ok(!read(later).join(' ').includes(blank));
 assert.equal(publicSave(later).logs.filter(l=>l.text.includes(blank)).length,1);
 const lost=go(go(go(fork,'chime:go:hearth'),'chime:roll',low),'chime:lost');
 const back=read(go(lost,'chime:return')).join(' ');
 assert.match(back,/walk back to the main road.*You write the plea.*The oldest stairs are carved/);
 assert.ok(!back.includes(blank));
});

test('Mira rolls twice, Oren saves a rescue, and a hero with no supplies can still leave',()=>{
 const s=go(createSave(input),'chime:go:post');
 s.party.forEach(a=>a.rations=0);
 const mira=go(s,'chime:ask:mira');
 assert.throws(()=>go(mira,'chime:ask:oren'));
 const dice=[1,18];const both=go(mira,'chime:roll',()=>dice.shift()!);
 assert.deepEqual(both.logs.at(-1)?.rolls[0].values,[1,18]);
 assert.equal(publicSave(both).journey?.history[0].result,'both');
 assert.equal(both.party.reduce((n,a)=>n+a.rations,0),1);
 const ready=go(go(s,'chime:ask:oren'),'chime:roll',low);
 assert.deepEqual(legalActions(ready).map(a=>a.id),['chime:people']);
 const rescued=go(ready,'chime:people');
 assert.equal(rescued.party.reduce((n,a)=>n+a.rations,0),0);
 assert.equal(rescued.relationships.oren,1);
 const failed=go(s,'chime:roll',low);
 assert.deepEqual(legalActions(failed).map(a=>a.id),['chime:lost']);
 assert.ok(has(go(go(failed,'chime:lost'),'chime:return'),'enter'));
 s.party[1].hp=0;assert.equal(has(s,'chime:ask:mira'),false);
 s.party[0].hp=0;assert.deepEqual(legalActions(s).map(a=>a.id),['chime:people','chime:proof']);
});

test('a different profession changes the move at every crossing, a background can improve its odds',()=>{
 const labels=new Set<string>();
 for(const classId of ['guardian','scout','adept','cleric'] as ClassId[]){
  const view=(backgroundId:'survivor'|'envoy')=>legalActions(go(createSave({...input,classId,backgroundId}),'chime:go:belfry')).find(a=>a.id==='chime:roll')!;
  const skilled=view('survivor'),other=view('envoy');labels.add(skilled.label);
  assert.equal(skilled.check!.modifier!,other.check!.modifier!+2);
 }
 assert.equal(labels.size,4);
});

for(const rulesVersion of ['echo-v1',CURATED_RULES_VERSION] as const)test(rulesVersion+' carries both routes through six chapters, gates the four futures and preserves the old exit',()=>{
 const seen=new Set(),endings=new Set();
 for(const [index,plan] of (['roll','proof','people','roll'] as const).entries()){
  const classId=(['guardian','cleric','scout','adept'] as const)[index],side=index%2 as 0|1,guide=side?'oren':'mira';
  const atEnd=travel({...input,classId,rulesVersion},{plan,side,guide,watch:index===3},s=>{
   const v=publicSave(s);
   assert.equal(v.journey!.stage,'site');assert.equal(v.recap,undefined);
   seen.add(v.scene.title);assert.ok(v.actions.find(a=>a.id==='chime:roll')?.check);
  });
  const pending=publicSave(atEnd);
  assert.equal(pending.journey?.stage,'vow');assert.equal(pending.journey?.history.length,6);
  assert.equal(has(atEnd,'chime:vow:lamps'),plan!=='proof');
  assert.equal(has(atEnd,'chime:vow:court'),plan!=='people');
  assert.equal(has(atEnd,'chime:vow:door'),index===0);
  assert.throws(()=>go(atEnd,'exp_next'));
  if(index>0)assert.throws(()=>go(atEnd,'chime:vow:door'));
  assert.equal(pending.recap,undefined);
  const vow=['door','court','lamps','house'][index];
  const finished=go(atEnd,'chime:vow:'+vow),view=publicSave(finished);
  assert.equal(view.mode,'complete');
  const id=['seventh-door','brass-verdict','street-of-lamps','wandering-house'][index];
  assert.equal(view.recap?.endingId,id);
  assert.equal(view.journey?.stage,'road');
  assert.equal(view.recap?.epilogues?.length,5);
  assert.equal(view.recap?.epilogues?.[0].who,'Wren');
  assert.equal(view.chapterRecaps?.filter(c=>c.choices[0]?.room.startsWith('chime:')).length,6);
  assert.equal(view.chapterRecaps?.[5]?.trust[guide],playstyleLedger(finished)[guide]);
  assert.equal(recapRows(view,view.recap!)[0].tag,'Choices · '+(4+6+EXPEDITION.length+1),'Chapter I, six crossings, every room and the vow (NAU-519)');
  assert.throws(()=>go(finished,'chime:vow:relay'));
  endings.add(view.recap!.endingId);
  const relay=publicSave(go(atEnd,'chime:vow:relay'));
  assert.equal(relay.recap?.endingId,'open-relay');
 }
 assert.equal(seen.size,12);assert.equal(endings.size,4);
 const skipped=publicSave(travel({...input,rulesVersion},{plan:'pass',side:0}));
 assert.equal(skipped.recap?.endingId,'open-relay');assert.equal(skipped.recap?.epilogues,undefined);
 assert.ok(skipped.journey?.history.every(v=>v.result==='passed'));
});

test('the night post remembers the address through six chapters and only counts sealed ballots',()=>{
 for(const [writer,mark,rulesVersion] of [['mira','wing','echo-v1'],['oren','hand',CURATED_RULES_VERSION],['home','key','echo-v1']] as const){
  const stops:string[]=[];
  const pending=travel({...input,rulesVersion},{side:0,plan:'roll',afterRoom:(s,take)=>{
   if(!has(s,'chime:mail:open'))return;
   const n=stops.length;
   stops.push(s.sceneId);
   assert.match(legalActions(s).find(a=>a.id==='exp_next')!.description,/Closes: Nell/);
   const open=go(s,'chime:mail:open'),j=publicSave(open);
   assert.equal(j.journey?.stage,'mail');
   assert.equal(j.journey?.chapter,2+n*2);
   assert.throws(()=>go(open,'exp_next'));assert.throws(()=>go(open,'chime:vow:post'));
   assert.equal(publicSave(go(open,'chime:mail:later')).journey?.stage,'road');
   const id='chime:mail:'+[writer,mark,'ballot'][n];
   const answer=go(open,id);
   assert.equal(publicSave(answer).journey?.stage,'sent');
   assert.equal(j.journey?.delivery,undefined);
   assert.deepEqual(publicSave(answer).journey?.delivery,[{mark},{mark,reply:'found'},{dispatch:'ballot'}][n]);
   assert.throws(()=>go(answer,id));
   if(n===0)assert.ok(publicSave(answer).journey!.letters![0].text.includes(mark+' door'));
   if(n===1){
    assert.equal(j.journey?.letters?.length,1);
    assert.equal(JSON.stringify(j).includes('The right door opens.'),false);
   }
   const back=go(answer,'chime:mail:return');assert.equal(has(back,'chime:mail:open'),false);
   assert.ok(!legalActions(back).find(a=>a.id==='exp_next')!.description.includes('Closes: Nell'));
   take('chime:mail:open');take(id);take('chime:mail:return');
  }});
  assert.deepEqual(stops,['archive-5','roots-4','depth-4']);
  assert.equal(publicSave(pending).journey?.letters?.length,3);
  assert.ok(!JSON.stringify(publicSave(pending)).includes('Sixty houses'));
  const end=publicSave(go(pending,'chime:vow:post'));
  assert.equal(end.recap?.endingId,'night-post');
  assert.match(end.ending!,/Sixty houses/);
  assert.equal(end.chapterRecaps!.flatMap(r=>r.choices.filter(c=>c.room.startsWith('chime:letter:'))).length,3);
 }
});

test('misdirected mail costs one ration unless earlier actions earned a redirection, and never stalls a run',()=>{
 for(const [side,writer,expected] of [[0,'mira',1],[1,'mira',0],[0,'home',0]] as const){
  const end=travel(input,{side,plan:'roll',afterRoom:(s,take)=>{
   if(s.sceneId==='archive-5'){
    take('chime:mail:open');take('chime:mail:'+writer);take('chime:mail:return');
   }
   if(s.sceneId==='roots-4'){
    const wrong=go(go(s,'chime:mail:open'),'chime:mail:hand');
    assert.equal(publicSave(wrong).journey?.stage,'mislaid');
    assert.equal(publicSave(wrong).journey?.delivery,undefined);
    for(const [action,reply] of [['correct','redirected'],['release','stranded']]){
     assert.deepEqual(publicSave(go(wrong,'chime:mail:'+action)).journey?.delivery,{mark:writer==='home'?'key':'wing',reply});
    }
    assert.throws(()=>go(wrong,'chime:mail:key'));
    const food=(v:Save)=>v.party.reduce((sum,a)=>sum+a.rations,0);
    assert.equal(food(wrong)-food(go(wrong,'chime:mail:correct')),expected);
    wrong.party.forEach(a=>a.rations=0);
    assert.equal(has(wrong,'chime:mail:correct'),!expected);
    assert.equal(has(wrong,'chime:mail:release'),true);
    take('chime:mail:open');take('chime:mail:hand');take('chime:mail:release');take('chime:mail:return');
   }
   if(s.sceneId==='depth-4'){
    const open=go(s,'chime:mail:open');
    assert.throws(()=>go(open,'chime:mail:ballot'));
    assert.equal(publicSave(open).journey?.twoSheets,true);
    for(const dispatch of ['invitation','record'])assert.deepEqual(publicSave(go(open,'chime:mail:'+dispatch)).journey?.delivery,{dispatch});
    assert.equal(publicSave(go(open,'chime:mail:record')).journey!.proof,7);
    take('chime:mail:open');take('chime:mail:invitation');take('chime:mail:return');
   }
  }});
  assert.equal(has(end,'chime:vow:post'),false);
  assert.equal(publicSave(end).journey?.lanterns,7);
  assert.equal(publicSave(go(end,'chime:vow:lamps')).mode,'complete');
 }
});

test('leaving the loft closes the post, including on a return to a previously settled room',()=>{
 let seen=0;
 const pending=travel(input,{side:0,plan:'proof',afterRoom:s=>{if(has(s,'chime:mail:open'))seen++;}});
 assert.equal(seen,1);
 assert.equal(has(pending,'chime:vow:post'),false);
 assert.equal(publicSave(pending).journey?.nextPost,undefined);
 const returned=roundTrip(pending);
 returned.sceneId='archive-5';
 assert.equal(has(returned,'chime:mail:open'),false);
});

test('resolving a room or winning a fight warns about an outstanding conversation but a miss keeps it open',()=>{
 let count=0;
 travel(input,{side:0,plan:'proof',beforeRoom:s=>{
  const open='chime:meet:open',offer=legalActions(s).find(a=>a.id===open);if(!offer)return;
  count++;
  const who=offer.label.replace(/^Speak with /,''),warning='chance to speak with '+who;
  for(const id of ['exp_choice:0','exp_choice:1','exp_fight']){
   const a=legalActions(s).find(o=>o.id===id)!;
   assert.equal(confirmationFor(a),'strong');
   const clause=splitCloses(a.description).closes??'';
   assert.ok(clause.includes(warning),id+' '+clause);
   if(id==='exp_fight')assert.match(clause,/Victory closes/);
   else if(a.check)assert.match(clause,/if the check succeeds/);
  }
  if(s.sceneId==='roots-4'){
   assert(has(go(s,'exp_choice:0',low),open));
   assert(!has(go(s,'exp_choice:1'),open));
  }
  const answered=go(go(go(s,open),'chime:meet:lesson'),'chime:meet:return');
  assert(!legalActions(answered).some(a=>a.description.includes(warning)));
 }});
 assert.equal(count,8);
});

test('a private conversation can be left, re-entered and resumed but only one answer earns a benefit',()=>{
 const rooms=new Map<string,Save>();
 const original=travel(input,{side:0,plan:'proof',beforeRoom:s=>{rooms.set(s.sceneId,s);}});
 const first=rooms.get('archive-1')!;
 const open='chime:meet:open',bond='chime:meet:bond',lesson='chime:meet:lesson',back='chime:meet:return';
 assert.equal(publicSave(first).scene.entities.filter(e=>e.name==='The ferryman').length,1);
 assert.throws(()=>go(first,bond));assert.throws(()=>go(first,lesson));
 const left=go(go(first,open),'chime:meet:leave');
 assert(has(left,open));assert.equal(left.chime?.promises,undefined);
 const asking=go(left,open);
 assert.equal(publicSave(asking).journey?.stage,'question');
 assert(!JSON.stringify(publicSave(asking)).includes('prow turns towards'));
 assert.throws(()=>go(asking,'exp_choice:0'));assert.throws(()=>go(asking,back));
 const said=go(asking,bond);
 assert.equal(publicSave(said).journey?.stage,'reply');assert.equal(publicSave(said).journey?.guest?.name,'The ferryman');
 assert.equal(playstyleLedger(said).oren,playstyleLedger(first).oren+1);
 assert.equal(playstyleLedger(said,'archive-1').oren,playstyleLedger(first,'archive-1').oren);
 assert.throws(()=>go(said,lesson));assert.throws(()=>go(go(said,back),open));
 const down=roundTrip(asking);down.party[2].hp=0;assert(!has(down,bond));assert(has(down,lesson));
 assert.throws(()=>go(go(first,'exp_choice:1'),open));
 const dc=(s:Save)=>legalActions(s).find(a=>a.id==='exp_choice:0')!.check?.dc;
 let meetings=0,reduced=0;
 const lessons=travel(input,{side:0,plan:'proof',beforeRoom:(s,take)=>{
  if(dc(s)!==dc(rooms.get(s.sceneId)!)){assert.equal(dc(s)!+2,dc(rooms.get(s.sceneId)!));reduced++;}
  if(!has(s,open))return;
  take(open);take(lesson);take(back);meetings++;
 }});
 assert.equal(meetings,8);assert.equal(reduced,8);assert.equal(publicSave(lessons).journey?.meetings?.length,8);
 assert.equal(playstyleLedger(lessons).oren,playstyleLedger(original).oren);
 const final=publicSave(go(lessons,'chime:vow:court'));
 assert.equal(final.chapterRecaps?.flatMap(r=>r.choices).filter(c=>c.room.startsWith('chime:meet:')).length,8);
 assert(!JSON.stringify(final).includes('Oren tucks the sleeves'));
});
