import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,publicSave} from '../server/game.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {questCue} from '../client/quest-cue.js';
import {companionScene,companionSpeaker} from '../client/companion-scene.js';
import {tableView} from '../client/echo-formation.js';
import {panelRows} from '../client/action-focus.js';
import {storyPages,tagText} from '../client/story-pages.js';

const fresh=()=>createSave({name:'Rowan',classId:'guardian',appearanceId:'ember',backgroundId:'delver',campaign:'seventh-chime',rulesVersion:CURATED_RULES_VERSION});
const take=(save:ReturnType<typeof fresh>,action:string)=>applyAction(save,action,n=>Math.min(18,n));
for(const who of ['mira','oren'] as const)test(who+' keeps the floor across an orbit, a reload and the reply without moving a tactical cell',()=>{
 let s=fresh();
 for(const id of ['chime:go:belfry','chime:ask:'+who,'chime:people','chime:return','loot_cache'])s=take(s,id);
 const entry=publicSave(s).actions.find(a=>a.id.startsWith('bond_begin:'+who))!;
 s=take(s,entry.id);
 const save=publicSave(JSON.parse(JSON.stringify(s)));
 assert.equal(companionSpeaker(save),who);
 assert.equal(panelRows(save,'camp').ordered.length,2);
 assert.equal(panelRows(save,who==='mira'?'oren':'mira').ordered.length,2);
 assert.equal(questCue(save),undefined);
 const view=tableView(save)!,original=JSON.stringify(view);
 for(const [w,h] of [[1440,900],[390,844]]){
  const p=companionScene(view,who,w,h)!;
  const [x,z]=p.party.find(a=>a.id===who)!.position,[a,b]=p.party[0].position;
  const gap=Math.hypot(x-a,z-b);assert.ok(gap>1.4&&gap<1.9);
  assert.ok(p.face.has('hero')&&p.face.has(who));
  assert.equal(JSON.stringify(view),original);
 }
 const reply=take(s,'bond_reply:0');
 assert.equal(companionSpeaker(publicSave(reply)),who);
 assert.equal(companionSpeaker(publicSave(take(reply,'enter'))),undefined);
});

test('a journal cue uses the next visible step, marks a reward once and stays quiet on reload',()=>{
 let s=take(fresh(),'chime:pass');
 let current=publicSave(s);
 assert.equal(questCue(current)?.detail,'Read the captive tracks outside');
 const first=current;s=take(s,'tracks:hero');current=publicSave(s);
 assert.equal(questCue(current,first)?.detail,'Study the relay maintenance diagram');
 s=take(s,'enter');const hall=publicSave(s);
 s=take(s,'chain:hero');const done=publicSave(s);
 assert.equal(questCue(done,hall)?.detail,'+2 camp rations');
 assert.equal(questCue(done,hall)?.status,'Quest complete');
 for(const old of [undefined,{...hall,id:'another-save'},first]){
  assert.notEqual(questCue(done,old)?.status,'Quest complete');
 }
 const pages=storyPages(done);
 assert(!pages.some(p=>p.text.includes('Quest complete:')));
 assert.ok(pages.flatMap(p=>p.tags).some(t=>tagText(t)==='Complete · A trail worth following · +2 rations'));
 const declined=publicSave(take(take(fresh(),'chime:pass'),'quest:decline:relay-trail'));
 assert.equal(questCue(declined)?.id,'relay-road');
 assert.equal(questCue({...done,mode:'combat'},hall),undefined);
});
