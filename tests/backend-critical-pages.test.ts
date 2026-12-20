import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,legalActions,publicSave,type Save} from '../server/game.js';
import {storyPages} from '../client/story-pages.js';
import {guardsArrival,waitsForPage} from '../client/action-focus.js';
import {drawerToggle} from '../client/narrow-layout.js';
import type {PublicSave} from '../shared/types.js';

/** NAU-477 / STORY_BIBLE A-7: Vark's first warning and the page after the seal changes hands are read, or skipped on purpose, before any choice replaces them. */
const high=(n:number)=>n,mid=(n:number)=>Math.ceil(n/2),low=()=>1;
const make=()=>createSave({name:'Ash',classId:'guardian',backgroundId:'delver',appearanceId:'moon'});
function toPrison(route:string[]=['enter','ledge','offer','prison','unlock','ledger']){let s=make();for(const id of route)s=applyAction(s,id,high);assert.equal(s.sceneId,'prison');return s;}
/** What the player can do on the new page, while it is unread and once it is read: the same rule the panel, number keys, journal and world use. */
const held=(after:PublicSave,arrival:boolean)=>after.actions.filter(a=>waitsForPage(a,{reply:false,arrival})).map(a=>a.id);
const step=(s:Save,id:string,dice=high)=>{const before=publicSave(s),next=applyAction(s,id,dice);return {before,after:publicSave(next),next};};

test('entering the bell chamber holds every choice until Vark’s warning, on the passage’s last page, is read',()=>{
 const {before,after}=step(toPrison(),'bell');
 assert.equal(after.scene.id,'bell');
 const pages=storyPages(after,{readAloud:true});
 assert.ok(pages.length>1,'the arrival spans more than one page');
 assert.doesNotMatch(pages[0]!.text,/This brace passes only/,'the first page alone does not carry the warning');
 assert.match(pages.at(-1)!.text,/one more step, and all of us hear what is underneath/i,'the warning ends the passage');
 assert.equal(guardsArrival(before,after),true);
 for(const id of ['fight','negotiate','checkin:mira','checkin:oren'])assert.ok(held(after,true).includes(id),id+' waits for the page');
 assert.deepEqual(held(after,false),[],'once the page is read or skipped, nothing waits');
});

test('the maintenance flank waits on the same first warning, and still plays its west-wall approach once chosen',()=>{
 const {before,after,next}=step(toPrison(['enter','chain:hero','ledge','offer','prison','unlock']),'bell');
 const flank=after.actions.find(a=>a.id==='maintenance');
 assert.ok(flank,'the relay diagram opens the flank');assert.match(flank.description,/threshold.*west wall/i);
 assert.equal(guardsArrival(before,after),true);assert.ok(held(after,true).includes('maintenance'));
 const fight=step(next,'maintenance',mid);
 assert.equal(fight.after.mode,'combat');assert.equal(guardsArrival(fight.before,fight.after),false,'the fight it starts is not held');
 assert.match(fight.after.presentation![0]!.log.text,/west wall.*flank/i);
});

for(const [route,id,dice] of [['a negotiated transfer','negotiate',high],['a won fight','fight',mid]] as const)
 test(`after ${route}, the freed seal’s page holds the ending choice until it is read`,()=>{
  let s=applyAction(toPrison(),'bell',high);
  let {before,after}=step(s,id,dice);
  if(route==='a won fight'){
   s=applyAction(s,id,dice);for(const e of s.enemies)e.hp=1;
   for(let t=0;s.mode==='combat'&&t<60;t++){before=publicSave(s);const a=legalActions(s);s=applyAction(s,(a.find(x=>x.id.startsWith('attack:'))??a.find(x=>x.id==='continue')??a.find(x=>x.id==='end_turn'))!.id,high);}
   after=publicSave(s);
  }
  assert.equal(after.scene.id,'aftermath');
  const beat=after.presentation!.find(f=>route==='a won fight'?/take its weight/.test(f.log.text):/transfer the seal/.test(f.log.prose??f.log.text));
  assert.ok(beat,'the transfer plays before the page, while the choices are hidden');
  assert.equal(guardsArrival(before,after),true);
  assert.ok(held(after,true).includes('secure'),'securing the seal waits for the page');
  assert.deepEqual(held(after,false),[]);
 });

test('routine choices, a failed parley and other rooms add no wait',()=>{
 const prison=toPrison(['enter','ledge','offer','prison']);
 const loot=step(prison,'unlock');assert.equal(guardsArrival(loot.before,loot.after),false,'a check inside a room');
 const hall=step(make(),'enter');assert.equal(hall.after.scene.id,'hall');assert.equal(guardsArrival(hall.before,hall.after),false,'arriving anywhere else');
 const bell=applyAction(toPrison(),'bell',high);
 const failed=step(bell,'negotiate',low);assert.equal(failed.after.mode,'combat');assert.equal(guardsArrival(failed.before,failed.after),false,'a failed parley turns straight to the fight');
 const look=step(bell,'checkin:mira');assert.equal(guardsArrival(look.before,look.after),false,'a second passage in the bell chamber');
});

test('on a narrow window the choices drawer stays shut over a held page and says why, then opens as usual once read',()=>{
 const held=drawerToggle({open:true,held:true,reply:false});
 assert.equal(held.open,false,'the story box keeps the whole page even if the drawer was asked open');
 assert.equal(held.disabled,true);assert.equal(held.label,'Read on to choose');
 assert.deepEqual(drawerToggle({open:true,held:false,reply:false}),{open:true,label:'What will you do?',disabled:false});
 assert.deepEqual(drawerToggle({open:false,held:false,reply:true}),{open:false,label:'Your reply',disabled:false});
});
