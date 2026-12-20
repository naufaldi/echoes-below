import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {EXPEDITION} from '../shared/campaign.js';
// NAU-516: a Classic room names its real decision, then where the road goes once it is made.
const GENERIC='Investigate this place, hear your companions, and choose how to continue.';
const noDice=()=>{assert.fail('An alternative never rolls');return 1;};
const at=(sceneId:string,chime=false)=>{const s=createSave({name:'Aim QA',classId:'guardian',backgroundId:'delver',appearanceId:'ember',...(chime?{campaign:'seventh-chime' as const}:{})});s.sceneId=sceneId as Save['sceneId'];return s;};
const aim=(s:Save)=>publicSave(s).scene.objective;
const ROW=/Nell|Larkspur|\bRow\b|pigeon|\bpost\b|chime/i;
const AUCTION='Decide whether to break the soldier’s binding or buy his service record as proof.';

test('Classic: every expedition room names its own decision on arrival, never the generic prompt or the Row',()=>{
 const seen=new Set<string>();
 for(const r of EXPEDITION){const now=aim(at(r.id));assert.notEqual(now,GENERIC,r.id);assert.doesNotMatch(now,ROW,r.id);seen.add(now);}
 assert.equal(seen.size,EXPEDITION.length);
 assert.equal(aim(at('archive-1')),'Get three people and a heavy seal across the black water.');
 assert.equal(aim(at('roots-4')),'Help Mira’s brother choose between the channel and the road.');
 assert.equal(aim(at('depth-7')),'Decide who, if anyone, should keep the watch.');
});

test('Classic: with the seal entrusted to Scrit, the Sluice Stair asks only for people to cross',()=>{
 const s=at('archive-1');s.flags.entrusted=true;s.flags.fed=true;s.inventory.seal=false;
 assert.equal(aim(s),'Get three people across the black water.');
});

test('The Bone Auction asks the choice both outcomes answer, in both campaigns',()=>{
 for(const chime of [false,true]){
  const s=at('market-3',chime);assert.equal(aim(s),AUCTION);assert.doesNotMatch(aim(s),/who put|consent/i);
 }
});

test('Classic: after the choice, the objective names the next room, the next chapter or the morning',()=>{
 const done=(id:string)=>applyAction(at(id),'exp_choice:1',noDice);
 assert.equal(aim(done('archive-1')),'Take the road to the Ink Garden.');
 assert.equal(aim(done('market-3')),'Take the road to the Well Under the Forge.');
 assert.equal(aim(done('roots-3')),'Take the road to Tavin’s Survey Camp.');
 const end=done('archive-8');assert.equal(aim(end),'Make camp or set out for the next chapter.');
 assert.equal(aim(applyAction(end,'exp_rest',noDice)),'Set out for the next chapter.');
 assert.equal(aim(done('depth-8')),'Walk out into the morning.');
 for(const r of EXPEDITION){const now=aim(done(r.id));assert.notEqual(now,GENERIC,r.id);assert.doesNotMatch(now,ROW,r.id);}
});

test('Curated: at a chapter’s end the objective offers camp only while a camp is still possible',()=>{
 let s=applyAction(previewSave('archive-8','curated'),'exp_choice:1',noDice);
 assert.equal(aim(s),'Make camp or set out for the next chapter.');
 s=applyAction(s,'camp:short',()=>1);
 if(legalActions(s).some(a=>a.id==='camp:long'))s=applyAction(s,'camp:long',()=>1);
 assert.ok(!legalActions(s).some(a=>a.id.startsWith('camp:short')||a.id==='camp:long'));
 assert.equal(aim(s),'Set out for the next chapter.');
});

test('Classic: a fight in a room keeps the room’s decision in view',()=>{
 const s=at('archive-3');s.mode='combat';
 assert.equal(aim(s),'Decide whether the bronze librarian should wake.');
});

test('Chime keeps its letter reminder at a resolved post stop after a visit',()=>{
 let s=at('archive-5',true);s.chime!.visits=[{site:'belfry',result:'people'} as never];
 assert.equal(aim(s),'Answer the request of a voice that sounds like Tavin.');
 s=applyAction(s,'exp_choice:1',noDice);
 assert.equal(aim(s),'Nell has a letter here. Collect it before you leave.');
});
