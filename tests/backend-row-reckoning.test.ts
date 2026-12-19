import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave,legalActions,type Save} from '../server/game.js';
import {travel} from './support/chime-route.js';
import type {CreateSaveRequest} from '../shared/types.js';

/** NAU-502: whatever detours a Chime party took, the last bell shows what it saw of the Row and, apart from that, what it adds up to. */
const input:CreateSaveRequest={name:'Wren',classId:'scout',raceId:'elf',backgroundId:'delver',appearanceId:'moon',campaign:'seventh-chime'};
const pass='pass' as const;
const only=(chapter:number,side:0|1,plan:'people'|'proof')=>Array.from({length:6},(_,i)=>i===chapter-1?{side,plan}:pass);
const atVow=(stops:ReturnType<typeof only>,extra={})=>{const s=travel(input,{side:0,plan:'people',stops,...extra}),v=publicSave(s);assert.equal(v.journey?.stage,'vow');return {s,v};};
const trade=(who:string)=>`Side by side, it looks like a trade. While a keeper had to stand in the gap below to keep Briarwatch safe, ${who} made a whole street disappear: one street for another year of safety.`;
const page=(v:ReturnType<typeof publicSave>)=>[v.scene.description,...v.journey!.reckoning!.seen.map(i=>i.text),v.journey!.reckoning!.inferred].join(' ');

test('a single detour, a kitchen, a mould or a passed last crossing each reach a vow that says what the Row was traded for',()=>{
 const routes={
  'one gallery visit':{stops:only(5,0,'people'),seen:/Little Nell kept singing the Row’s last evening/,who:'someone in Briarwatch',kept:[false],absent:['Harl','Ione','Neris','plaster']},
  'kitchen only':{stops:only(6,0,'people'),seen:/council’s first bargain written into the plaster/,who:'the council',kept:[false],absent:['Ione','Neris','Little Nell']},
  'mould only':{stops:only(6,1,'proof'),seen:/since the council came to collect a keeper/,who:'the council',kept:[true],absent:['Harl','plaster','Neris']},
  'last crossing passed':{stops:only(1,1,'people'),seen:/council order that sent every letter back, even the ones from the clerks’ own houses/,who:'the council',kept:[false],absent:['Harl','Ione','Neris','Kes','unopened']},
  'kiln only':{stops:only(3,0,'people'),seen:/Harl still behind the glass/,who:'someone in Briarwatch',kept:[false],absent:['Ione','Neris','council kiln']},
 };
 for(const [name,r] of Object.entries(routes)){
  const {v}=atVow(r.stops),k=v.journey!.reckoning!;
  assert.equal(k.seen[0].text,'A tax map with a whole street scraped away, and the contents of Larkspur Row sold by the pound.',name);
  assert.equal(k.seen.length,2,name);assert.match(k.seen[1].text,r.seen,name);
  assert.deepEqual(k.seen.slice(1).map(i=>i.kept),r.kept,name+': only testimony the party chose to carry is marked as kept');
  assert.equal(k.inferred,trade(r.who),name);
  assert.match(k.inferred,/^Side by side, it looks like/,name+': the reading is marked as a reading from its first words, even read aloud');
  assert.doesNotMatch(k.inferred,/has to stand|must stand/,name+': after the Heart Below nobody has to remain, so the keeper’s watch is told in the past');
  for(const away of r.absent)assert.ok(!page(v).includes(away),`${name} names ${away}, whom the party never met`);
  assert.doesNotMatch(page(v),/\b(engine|presentation|saved|server|authored|recorded)\b/i);
 }
});

test('knowing why the Row vanished earns nothing: lanterns, testimony and the offered vows stay as the detours left them',()=>{
 const vows=(s:Save)=>legalActions(s).map(a=>a.id).sort();
 const gallery=atVow(only(5,0,'people'));
 assert.deepEqual([gallery.v.journey!.lanterns,gallery.v.journey!.proof],[1,0]);
 assert.deepEqual(vows(gallery.s),['chime:vow:house','chime:vow:relay']);
 const mould=atVow(only(6,1,'proof'));
 assert.deepEqual([mould.v.journey!.lanterns,mould.v.journey!.proof],[0,1]);
 assert.deepEqual(vows(mould.s),['chime:vow:house','chime:vow:relay']);
 const end=publicSave(applyAction(gallery.s,'chime:vow:house',n=>n));
 assert.equal(end.recap?.endingId,'wandering-house');assert.equal(end.journey?.reckoning,undefined);
});

test('Neris joins what you saw only after the party answers her, and the account waits for the last bell',()=>{
 const heard=atVow(only(4,0,'people'),{beforeRoom:(s:Save,take:(id:string)=>void)=>{if(s.sceneId==='depth-4'){take('chime:meet:open');take('chime:meet:bond');take('chime:meet:return');}}});
 assert.ok(heard.v.journey!.reckoning!.seen.some(i=>i.text.startsWith('Keeper Neris, deep below, remembers a little street up there')));
 const unheard=atVow(only(4,0,'people'));
 assert.ok(!page(unheard.v).includes('Neris'));
 const before=travel(input,{side:0,plan:'people',stops:only(4,0,'people'),until:'depth-8'});
 assert.equal(publicSave(before).journey?.reckoning,undefined);
 assert.equal(publicSave(createSave(input)).journey?.reckoning,undefined);
});

test('six passes still never reach the vow, and Classic has no Row to account for',()=>{
 const silent=publicSave(travel(input,{side:0,plan:'pass'}));
 assert.equal(silent.mode,'complete');assert.equal(silent.journey?.reckoning,undefined);
 assert.ok(!JSON.stringify(silent).includes('year of safety'));
 assert.equal(publicSave(createSave({...input,campaign:undefined})).journey,undefined);
});
