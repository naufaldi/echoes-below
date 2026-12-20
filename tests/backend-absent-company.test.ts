import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewSave} from '../server/dev-preview.js';
import {applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {passageTakes} from '../client/recording-cues.js';

const act=(s:Save,id:string)=>JSON.parse(JSON.stringify(applyAction(s,id,n=>n))) as Save;
function fallen(room:string,id:'mira'|'oren',dead:boolean,choice:0|1=1){
 const s=previewSave(room,'curated',choice);
 s.party[0].rations++;
 s.party.find(a=>a.id===id)!.hp=s.tactical!.actors[id].hp=0;
 s.tactical!.actors[id].dead=dead;
 return s;
}
const offered=(s:Save,id:string)=>publicSave(s).actions.some(a=>a.id===id);
const decision=(s:Save,room=s.sceneId)=>publicSave(s).facts.find(f=>f.id==='decision:'+room)!.text;

test('After a causeway fight, the party can cross without Mira, then hear her after rest',()=>{
 let s=previewSave('archive-6','curated'),seed=11;
 s.party[0].rations++;
 s.party[1].hp=s.tactical!.actors.mira.hp=1;
 const dice=(n:number)=>1+((seed=seed*16807%2147483647)%n);
 s=applyAction(s,'exp_fight',dice);
 for(let i=0;i<90&&s.mode==='combat';i++){
  const a=legalActions(s);
  const pick=a.find(x=>x.id==='tactical:auto')??a.find(x=>x.id==='tactical:death')??a.find(x=>x.kind==='attack')??a.find(x=>x.id==='tactical:end')!;
  s=applyAction(s,pick.id,dice);
 }
 assert.equal(s.mode,'explore');assert.equal(s.party[1].hp,0);
 assert.equal(offered(s,'exp_talk'),false);
 assert.throws(()=>act(s,'exp_talk'));
 assert.doesNotMatch(publicSave(s).actions.find(a=>a.id==='exp_choice:0')!.label,/Mira/);
 s=act(s,'exp_choice:0');
 assert.doesNotMatch(decision(s),/Mira/);
 s=act(s,'camp:long');
 assert.ok(s.party[1].hp>0);
 assert.match(act(s,'exp_talk').logs.at(-1)!.text,/I can cross/);
});
test('Recovering after the survey does not move the map back in time or cost Mira her reunion',()=>{
 let s=fallen('roots-4','mira',false,0);
 s=act(s,'exp_choice:1');
 assert.doesNotMatch(s.logs.slice(-3).map(l=>l.text).join(' '),/into Mira’s hands|Mira walks/);
 s=act(s,'camp:long');
 while(s.sceneId!=='roots-8'){s=act(s,'exp_next');if(s.sceneId!=='roots-8')s=act(s,'exp_choice:1');}
 assert.match(publicSave(s).scene.description,/map is still with you/);
 assert.match(decision(act(s,'exp_choice:0')),/Mira and Tavin share/);
});
for(const dead of [false,true])test(`Mira ${dead?'dead':'unconscious'}: no anchor guidance, even in warnings, until healed`,()=>{
 const s=fallen('depth-5','mira',dead,0);
 const v=publicSave(s);
 assert.doesNotMatch(JSON.stringify([v.actions,v.scene]),/Mira studies|help from Mira|Let Mira lead/);
 assert.throws(()=>act(s,'exp_ally:chosen-trust'));
 const rested=act(act(s,'exp_choice:1'),'camp:long');
 assert.equal(offered(rested,'exp_talk'),!dead);
 if(!dead)assert.ok(offered(previewSave('depth-5','curated',0),'exp_ally:chosen-trust'));
});
for(const lead of [0,1] as const)test(`Survey camp and departure, route ${lead}: Tavin can leave without his sister`,async()=>{
 let s=fallen('roots-4','mira',true,lead);
 assert.doesNotMatch(publicSave(s).scene.description,/Mira (reaches|stops)/);
 s=act(s,'exp_choice:1');
 assert.doesNotMatch(decision(s),/Mira/);
 assert.match(s.logs.map(l=>l.text).join(' '),/Tavin rides up|He rides up/);
 while(s.sceneId!=='roots-8'){s=act(s,'exp_next');if(s.sceneId!=='roots-8')s=act(s,'exp_choice:1');}
 assert.match(publicSave(s).scene.description,/map is still with you/);
 const meal=act(s,'exp_choice:0');
 assert.doesNotMatch(decision(meal),/Mira and Tavin/);
 assert.equal((await passageTakes({text:decision(meal)})).length,0);
 assert.doesNotMatch(decision(act(s,'exp_choice:1')),/Mira keeps/);
});
test('A lost Oren cannot make the plan or read names even when the ledger favours him',()=>{
 const s=fallen('roots-4','oren',true);
 assert.doesNotMatch(publicSave(s).scene.description,/Oren/);
 for(const choice of [0,1])assert.doesNotMatch(decision(act(s,`exp_choice:${choice}`)),/Oren/);
 const stair=fallen('choir-5','oren',true);
 assert.doesNotMatch(publicSave(stair).scene.description,/Oren recognises/);
 assert.doesNotMatch(decision(act(stair,'exp_choice:0')),/Oren reads/);
});
test('Chime: the last letter has only a living signer, and the first morning honours the dead',()=>{
 let s=fallen('depth-8','mira',true);
 s.chime={visits:[{site:'belfry',result:'both',guide:'mira'},null,null,null,null,null],promises:[{at:'approach',topic:'bond'}]};
 s=act(s,'exp_choice:0');
 const v=publicSave(act(s,'chime:vow:relay')),letters=v.recap!.epilogues!;
 assert.doesNotMatch(v.ending!,/Mira visits/);
 assert.ok(letters.some(e=>e.who==='Oren'));
 assert.ok(!letters.some(e=>e.who==='Mira'));
 assert.doesNotMatch(JSON.stringify(letters),/Mira measures|Mira encloses|They sign|two familiar hands/);
 assert.match(letters.at(-1)!.text,/Oren/);
});
test('One companion is dead, the other unconscious: nobody signs, and neither is mistaken for the other',()=>{
 const s=fallen('depth-8','oren',true);
 s.party[1].hp=s.tactical!.actors.mira.hp=0;
 s.chime={visits:[{site:'belfry',result:'both'},null,null,null,null,null]};
 const end=publicSave(act(act(s,'exp_choice:0'),'chime:vow:relay'));
 assert.match(end.ending!,/bed for Mira/);
 assert.match(end.ending!,/Oren’s name home/);
 assert.doesNotMatch(JSON.stringify(end.recap!.epilogues),/Mira|Oren|two familiar hands|sign the letter/);
});
for(const campaign of ['classic','chime'])test(`${campaign}: Oren can still make his promise without asking a fallen Mira to take watch`,()=>{
 const s=fallen('archive-6','mira',campaign==='classic');
 if(campaign==='chime')s.chime={visits:[null,null]};
 const tea=act(act(s,'exp_choice:1'),'bond_begin:oren-promise');
 for(const i of [0,1]){
  const end=publicSave(act(tea,`bond_reply:${i}`));
  const reply=end.logs.find(l=>l.revision===end.revision&&l.speaker==='oren'&&l.source==='authored')!;
  assert.doesNotMatch(reply.text,/asking Mira|leaves the third for Mira/);
  assert.ok(end.facts.some(f=>f.id==='bond:oren-promise'));
  assert.equal(end.party[2].maxFocus,tea.party[2].maxFocus+1);
 }
});
test('Mira can choose her own future after missing both meetings with Tavin',()=>{
 let s=fallen('roots-4','mira',false,0);
 while(s.sceneId!=='roots-8')s=act(act(s,'exp_choice:0'),'exp_next');
 s=act(act(s,'exp_choice:0'),'camp:long');
 const talk=publicSave(act(s,'bond_begin:mira-home'));
 assert.doesNotMatch(talk.logs.at(-1)!.text,/He asked whether I was coming home/);
 assert.doesNotMatch(talk.scene.description,/into Mira’s hands/);
});
