import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createSave,applyAction,publicSave,type Save} from '../server/game.js';
import {choiceSlots,helperJustChosen,keyedChoice,HELPER_COPY} from '../client/chime-choices.js';
import {confirmationFor} from '../client/confirmation.js';
import {endsBelow} from '../client/more-below.js';

const input={name:'Aria',classId:'scout',backgroundId:'envoy',appearanceId:'moon',raceId:'elf',campaign:'seventh-chime'} as const;
const post=(rulesVersion:'echo-v1'|'curated-srd-5.2.1-v1'='echo-v1')=>applyAction(createSave({...input,rulesVersion}),'chime:go:post',()=>10);
const view=(s:Save)=>{const save=publicSave(s);return {save,slots:choiceSlots(save,save.journey!)};};
const html=async(s:Save)=>{const {save,slots}=view(s),page='../client/ChimeChoices.tsx',{default:ChimeChoices}=await import(page);return renderToStaticMarkup(createElement(ChimeChoices,{slots,party:save.party,busy:false,onChoose:()=>{}}));};

for(const rules of ['echo-v1','curated-srd-5.2.1-v1'] as const)for(const helper of ['mira','oren'] as const)test(`Dead Letter Office, ${rules}: choosing ${helper} leaves every other choice on its number (#278)`,()=>{
 const open=post(rules),before=view(open),chosen=applyAction(open,'chime:ask:'+helper,()=>10),after=view(chosen);
 assert.deepEqual(before.slots.map((_,i)=>keyedChoice(before.slots,String(i+1))?.id),['chime:roll','chime:ask:mira','chime:ask:oren','chime:people','chime:proof']);
 assert.deepEqual(after.slots.map((_,i)=>keyedChoice(after.slots,String(i+1))?.id),['chime:roll',undefined,undefined,'chime:people','chime:proof']);
 assert.deepEqual(after.slots.flatMap(s=>s.kind==='helper'&&s.chosen?[s.member.id]:[]),[helper]);
 // The choices still ask first, exactly as before the helper was chosen.
 for(const id of ['chime:roll','chime:people','chime:proof'])assert.equal(confirmationFor(after.save.actions.find(a=>a.id===id)!),confirmationFor(before.save.actions.find(a=>a.id===id)!),id);
 // A reload reads the same page from the stored save.
 assert.deepEqual(view(JSON.parse(JSON.stringify(chosen))).slots,after.slots);
});
test('the chosen helper shows as status, not a control, and the shortcuts read 1, 4 and 5 (#278)',async()=>{
 const page=await html(applyAction(post(),'chime:ask:mira',()=>10));
 assert.match(page,/Mira is guiding you/);assert.match(page,/Oren sits this out/);
 assert.deepEqual([...page.matchAll(/data-choice="([^"]+)"/g)].map(m=>m[1]),['chime:roll','chime:people','chime:proof']);
 assert.deepEqual([...page.matchAll(/aria-keyshortcuts="(\d)"/g)].map(m=>m[1]),['1','4','5']);
 assert.equal(page.match(/data-chosen="true"/g)?.length,1);
});
test('a settled card keeps the words of the offer it answered, so it stays as tall (#278)',()=>{
 const {save}=view(post());
 for(const id of ['mira','oren'] as const){const a=save.actions.find(x=>x.id==='chime:ask:'+id)!;assert.deepEqual([a.label,a.description.slice(0,HELPER_COPY[id].offer[1].length)],HELPER_COPY[id].offer);}
});
test('a fallen companion never had a place, so none appears (#278)',()=>{
 const s=post();s.party.find(a=>a.id==='mira')!.hp=0;
 const before=view(s),after=view(applyAction(s,'chime:ask:oren',()=>10));
 assert.equal(before.slots.length,4);assert.equal(after.slots.length,4);
 assert.equal(keyedChoice(after.slots,'2'),undefined);assert.equal(keyedChoice(after.slots,'3')?.id,'chime:people');
});
test('after a miss the page lists only what it offers (#278)',()=>{
 const {save,slots}=view(applyAction(applyAction(post(),'chime:ask:oren',()=>10),'chime:roll',()=>1));
 assert.equal(save.journey!.stage,'setback');assert.deepEqual(slots.map(s=>s.kind==='action'&&s.action.id),save.actions.map(a=>a.id));
});
test('only the moment a helper is chosen keeps the reading place; other steps open at the heading (#278)',()=>{
 const open=post(),mira=applyAction(open,'chime:ask:mira',()=>10),[a,b,c]=[open,mira,applyAction(mira,'chime:roll',()=>1)].map(publicSave);
 assert.equal(helperJustChosen(a,b),true);
 assert.equal(helperJustChosen(undefined,b),false,'a reload');
 assert.equal(helperJustChosen(b,c),false,'a roll');
 assert.equal(helperJustChosen(b,a),false,'a restored checkpoint');
 assert.equal(helperJustChosen({...a,id:'another'},b),false,'another adventure');
});
test('the cue shows only while the end of a visible panel is below its edge (#279)',()=>{
 const box=(top:number,height=1)=>({top,height,bottom:top+height}),root={top:100,height:400,bottom:500};
 assert.equal(endsBelow({isIntersecting:false,boundingClientRect:box(620),rootBounds:root}),true);
 assert.equal(endsBelow({isIntersecting:true,boundingClientRect:box(499),rootBounds:root}),false,'everything fits, or scrolled to the end');
 assert.equal(endsBelow({isIntersecting:false,boundingClientRect:box(0,0),rootBounds:box(0,0)}),false,'a closed drawer');
});
