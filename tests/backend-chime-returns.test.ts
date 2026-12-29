import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {passageTakes} from '../client/recording-cues.js';
import {EXPEDITION} from '../shared/campaign.js';
import {travel} from './support/chime-route.js';
import type {CreateSaveRequest} from '../shared/types.js';

const input:CreateSaveRequest={name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon',campaign:'seventh-chime'};
const go=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),`${s.sceneId} offers ${id}`);return JSON.parse(JSON.stringify(applyAction(s,id,n=>n))) as Save;};
const pages=(s:Save)=>storyPages(publicSave(s)).map(p=>p.text);
const read=(s:Save)=>pages(s).join(' ');
const opening=(id:string)=>EXPEDITION.find(r=>r.id===id)!.description.split('. ')[0];
const voiced=async(texts:string[])=>Promise.all(texts.map(async t=>(await passageTakes({text:t})).length>0));

const crossings=[['archive-1','barge','Midnight Barge'],['market-1','kiln','Window Kiln'],['roots-1','orchard','Key Orchard'],['choir-1','balcony','Listening Gallery'],['depth-1','hearth','Kitchen at Dusk']] as const;
test('after a stop at crossings II–VI the party walks back to the main road, then reads the room for the first time',async()=>{
 for(const [room,site,name] of crossings){
  const fork=travel(input,{side:0,plan:'people',until:room});
  const passed=go(fork,'chime:pass'),back=go(go(go(fork,'chime:go:'+site),'chime:people'),'chime:return');
  const [first,...rest]=pages(back),room_=pages(passed);
  assert.match(first,new RegExp(`^You leave the ${name} and walk back to the main road\\.$`),room);
  assert.ok(room_.join(' ').includes(opening(room)),`${room} pass reads the room: ${room_[0]}`);
  assert.ok(!room_.join(' ').includes('walk back to the main road'),`${room}: passing never left the road`);
  const after=rest.join(' ');
  assert.ok(after.includes(opening(room)),`${room} return reads the room after walking back: ${after}`);
  if(room!=='depth-1')assert.deepEqual(rest,room_,`${room}: the room pages are the same as on the main road`);
  else assert.deepEqual(await voiced(rest.slice(-room_.length)),await voiced(room_),`${room}: recorded room pages stay recorded`);
  assert.equal(publicSave(back).scene.objective,publicSave(passed).scene.objective);
  assert.equal(publicSave(back).journey?.history.at(-1)?.site,site);
 }
});

const guests=['archive-1','archive-7','market-2','market-7','roots-4','roots-6','choir-7','depth-4'];
test('answering a guest or stepping away resumes the room without its first description',()=>{
 const rooms=new Map<string,Save>();
 travel(input,{side:0,plan:'proof',beforeRoom:s=>{if(legalActions(s).some(a=>a.id==='chime:meet:open'))rooms.set(s.sceneId,s);}});
 assert.deepEqual([...rooms.keys()],guests);
 for(const [room,s] of rooms){
  const name=legalActions(s).find(a=>a.id==='chime:meet:open')!.label.replace(/^Speak with /,'');
  const choices=(x:Save)=>legalActions(x).filter(a=>a.id.startsWith('exp_choice:')).map(a=>a.id);
  const replied=go(go(go(s,'chime:meet:open'),'chime:meet:lesson'),'chime:meet:return');
  const away=go(go(s,'chime:meet:open'),'chime:meet:leave');
  for(const [how,x] of [['reply',replied],['step away',away]] as const){
   const text=read(x);
   assert.ok(!text.includes(opening(room)),`${room} ${how} replays the room: ${text}`);
   assert.ok(text.includes(name),`${room} ${how} names who you leave: ${text}`);
   assert.deepEqual(choices(x),choices(s),`${room} ${how} keeps the room's choices`);
   assert.equal(publicSave(x).scene.objective,publicSave(s).scene.objective);
  }
  assert.ok(legalActions(away).some(a=>a.id==='chime:meet:open'),room+' talk can resume');
  assert.equal(publicSave(replied).journey?.meetings?.at(-1)?.title.replace(/^The /,'the '),name);
 }
});

const pre={'archive-5':'asks to be broken','roots-4':'Tavin sits at the desk','depth-4':'Keeper Neris waits'} as const;
test('coming back from Nell’s post resumes the room after its decision, including Tavin’s evacuation',()=>{
 const at=new Map<string,Save>();
 const answers:Record<string,string>={'archive-5':'mira','roots-4':'wing','depth-4':'ballot'};
 travel(input,{side:0,plan:'people',beforeRoom:s=>{if(s.sceneId==='roots-4')at.set('roots-4:before',s);},afterRoom:(s,take)=>{
  if(!legalActions(s).some(a=>a.id==='chime:mail:open'))return;
  at.set(s.sceneId,s);take('chime:mail:open');take('chime:mail:'+answers[s.sceneId]);take('chime:mail:return');
 }});
 let evac=at.get('roots-4:before')!;if(legalActions(evac).some(a=>a.id==='exp_evidence'))evac=go(evac,'exp_evidence');
 evac=go(evac,'exp_choice:1');assert.ok(evac.flags['roots-4:choice:1']);
 const stops:[string,Save][]=[...(['archive-5','roots-4','depth-4'] as const).map(id=>[id,at.get(id)!] as [string,Save]),['roots-4 evacuation',evac]];
 for(const [label,s] of stops){
  const room=s.sceneId as keyof typeof pre,objective=publicSave(s).scene.objective;
  const sent=go(go(go(s,'chime:mail:open'),'chime:mail:'+answers[room]),'chime:mail:return');
  const later=go(go(s,'chime:mail:open'),'chime:mail:later');
  for(const [how,x] of [['return',sent],['later',later]] as const){
   const text=read(x);
   assert.ok(!text.includes(pre[room]),`${label} ${how} undoes the decision: ${text}`);
   assert.ok(!text.includes(opening(room)),`${label} ${how} replays the room: ${text}`);
   assert.ok(text.length>0&&text.length<=200,`${label} ${how} is a short return line: ${text}`);
  }
  assert.ok(legalActions(later).some(a=>a.id==='chime:mail:open'),label+' post can be reopened');
  assert.equal(publicSave(later).scene.objective,objective);
  assert.ok(legalActions(sent).some(a=>a.id==='exp_next'),label+' the road goes on');
 }
});
