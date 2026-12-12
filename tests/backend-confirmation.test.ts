import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decisionNote,splitCloses,strongConfirmation,confirmationFor,freeAction} from '../client/confirmation.js';
import {closes,createSave,publicSave} from '../server/game.js';
import type {ActionOption} from '../shared/types.js';
const action=(description:string,dangerous?:boolean):ActionOption=>({id:'x',label:'X',description,kind:'interact',actorId:'hero',...(dangerous?{dangerous}:{})});
test('routine checks stay light',()=>{
 assert.equal(strongConfirmation(action('One attempt per character. Insight check, DC 10.')),false);
 assert.deepEqual(splitCloses('One attempt per character. Insight check, DC 10.'),{text:'One attempt per character. Insight check, DC 10.'});
});
test('dangerous actions keep the strong modal',()=>assert.equal(strongConfirmation(action('Begin combat.',true)),true));
test('branch closers keep the strong modal and split out the closed branches',()=>{
 const d=closes('Begin combat against two goblins. Scrit flees if the guards fall.',['the ration to Scrit','the seal negotiation']);
 assert.equal(strongConfirmation(action(d)),true);
 assert.deepEqual(splitCloses(d),{text:'Begin combat against two goblins. Scrit flees if the guards fall.',closes:'Closes: the ration to Scrit; the seal negotiation.'});
});
test('a conditional closer keeps its condition',()=>{
 const d=closes('Agility DC13. Success gains passage, but no supplies. Failure raises alarm.',['the ration to Scrit'],'Success');
 assert.equal(strongConfirmation(action(d)),true);
 assert.deepEqual(splitCloses(d),{text:'Agility DC13. Success gains passage, but no supplies. Failure raises alarm.',closes:'Success closes: the ration to Scrit.'});
});
test('a description that is only the closer has no leading text',()=>assert.deepEqual(splitCloses('Closes: the courier.'),{text:'',closes:'Closes: the courier.'}));
// #62, #96: free actions skip the confirmation entirely.
test('companion check-ins are free; checks stay light; costly or branch-closing actions stay strong',()=>{
 const s=publicSave(createSave({name:'Free',classId:'guardian',backgroundId:'delver',appearanceId:'moon'}));
 const checkIn=s.actions.find(a=>a.id==='checkin:mira')!;
 assert.equal(freeAction(checkIn),true);assert.equal(confirmationFor(checkIn),'none');
 assert.equal(confirmationFor(s.actions.find(a=>a.id==='tracks:hero')!),'light');
 assert.equal(confirmationFor({...action(closes('Consume one ration per character.',['the ration to Scrit'])),id:'rest',kind:'rest'}),'strong');
 assert.equal(confirmationFor({...action('Begin combat.',true),id:'fight',kind:'attack'}),'strong');
 // #96: a conversation and a chest search roll nothing, spend nothing and close nothing, so they commit directly too.
 assert.equal(confirmationFor({...action('A private conversation with Mira.'),id:'bond_begin:x'}),'none');
 assert.equal(confirmationFor({...action('Recover one healing potion.'),id:'loot_cache',kind:'inspect'}),'none');
});

test('first crossing explains the skipped road without suggesting a failed roll',()=>{
 const a=(id:string,lost:string[])=>({...action(closes('Follow the sound.',lost)),id});
 assert.deepEqual(decisionNote(a('chime:go:belfry',['The Dead Letter Office'])),{title:'One stop at this crossing',lines:['You’ll skip “The Dead Letter Office” on this journey.'],accept:'Take this road',back:'Go back'});
 assert.deepEqual(decisionNote(a('chime:pass',['The Rain Belfry','The Dead Letter Office']))?.lines,['You’ll skip “The Rain Belfry” and “The Dead Letter Office” on this journey.']);
 assert.equal(decisionNote(action('Go into the hall.')),undefined);
 const guide=decisionNote(a('chime:ask:oren',['Mira’s help here']))!;
 assert.equal(guide.accept,'Ask Oren');assert.match(guide.lines[0],/Mira will sit out this attempt/);
});

test('branch copy preserves every disclosed opportunity and the condition for losing it',()=>{
 const a=(id:string,lost:string[],when?:'Success'|'Victory')=>({...action(closes('Continue.',lost,when)),id});
 const q='the chance to finish More than enemies';
 const camp=decisionNote(a('enter',['the chance to ask Nell about her passenger','the chance to finish A trail worth following']))!;
 assert.deepEqual([camp.accept,camp.back],['Descend now','Stay in camp']);
 assert.match(camp.lines[0],/Nell is still at camp/);assert.match(camp.lines[1],/“A trail worth following”/);
 const prison=decisionNote(a('bell',['the courier’s testimony and any negotiated seal transfer with Vark',q]))!;
 assert.match(prison.lines[0],/courier’s testimony/);assert.match(prison.lines[1],/“More than enemies”/);
 const archive=decisionNote(a('exp_next',['Nell’s delivery at The pigeon loft','the chance to finish The cost of remembrance']))!;
 assert.deepEqual(archive.lines,['You’ll miss Nell’s delivery at The pigeon loft.','You won’t be able to finish “The cost of remembrance”.']);
 assert.equal(decisionNote(a('distract',[q],'Success'))?.title,'If the check succeeds');
 assert.equal(decisionNote(a('fight',[q],'Victory'))?.title,'If you win the fight');
});
