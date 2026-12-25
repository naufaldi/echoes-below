import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,createSave,publicSave} from '../server/game.js';
import {panelRows,type ActionRow} from '../client/action-focus.js';
import {healthWord,oddsCell,rowChoices,rowNote,targetRow} from '../client/ledger-rows.js';
import type {ActionOption} from '../shared/types.js';

/** NAU-1214 Ledger rows. Expected values come from the ECHO-81 audit (Vark 55%, sentry 65% on the CFB:13 save) and the engine's public checks, never from the helpers under test. */
const high=(n:number)=>n;
function bell(){let s=createSave({name:'Clay',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});for(const id of ['enter','ledge','offer','prison','unlock','ledger','bell'])s=applyAction(s,id,high);return publicSave(s);}
const single=(rows:ActionRow[],id:string)=>{const r=rows.find(r=>r.kind==='single'&&r.action.id===id);assert.ok(r&&r.kind==='single',id+' is offered');return r.action;};
/** The CFB:13 attack options exactly as the engine published them on the audited save (ECHO-74 route, ECHO-81 target1280). */
const cfb13:ActionOption[]=[
 {id:'attack:vark',label:'Attack Commander Vark',description:'Attack against Defense 13. One action.',kind:'attack',targetId:'vark',check:{dc:13,attribute:'attack',modifier:3,parts:[{label:'Might',value:3}],critOn:20}},
 {id:'attack:sentry-2',label:'Attack Goblin sentry',description:'Attack against Defense 11. One action.',kind:'attack',targetId:'sentry-2',check:{dc:11,attribute:'attack',modifier:3,parts:[{label:'Might',value:3}],critOn:20}},
 {id:'guard',label:'Guard',description:'Gain +2 Defense until the start of your next turn.',kind:'guard'}];

test('each attack target carries its own public odds, and only the highest is Best',()=>{
 const rows=panelRows({actions:cfb13,mode:'combat',tactical:undefined,party:[{id:'hero',name:'Clay'}] as never,companionStoryId:undefined},'').ordered;
 const attack=rows.find(targetRow);assert.ok(attack&&attack.kind==='choices','attacks share one target list');
 const choices=rowChoices(attack);
 assert.deepEqual(choices.map(c=>[c.name,c.percent,c.best]),[['Commander Vark',55,false],['Goblin sentry',65,true]]);
 assert.equal(targetRow(rows.find(r=>r.kind==='single'&&r.action.id==='guard')!),false);
});
test('a single rolled option is never marked Best',()=>{
 const rows=panelRows({actions:cfb13.slice(0,1),mode:'combat',tactical:undefined,party:[] as never,companionStoryId:undefined},'').ordered;
 assert.equal(rows.some(targetRow),false,'one target stays a plain row');
});
test('the odds column prints the exact public chance and its parts, or No roll',()=>{
 assert.deepEqual(oddsCell(cfb13[0]!.check),{roll:true,percent:55,lines:['Attack +3','Defense 13']});
 const s=bell(),rows=panelRows(s,'').ordered,negotiate=single(rows,'negotiate');
 assert.deepEqual(oddsCell(negotiate.check),{roll:true,percent:40,lines:['Presence +3','DC 16']});
 assert.deepEqual(oddsCell(single(rows,'fight').check),{roll:false});
 assert.deepEqual(oddsCell({dc:12,attribute:'insight'}),{roll:true,percent:null,lines:['Insight','DC 12']},'an option without a modifier shows its DC only');
});
test('options the engine resolves with dice but no public check never claim No roll',()=>{
 /** Shapes as server/tactical.ts and server/exploration-healing.ts publish them: a party cleric's Sacred Flame carries no check because the foe makes the save, and healing rolls its dice. */
 const flame:ActionOption={id:'tactical:attack:vark',label:'Sacred Flame · Commander Vark',description:'Sacred Flame · Commander Vark',kind:'attack',actorId:'oren',targetId:'vark'};
 const heal:ActionOption={id:'recover:cure:oren:hero',label:'Cure Wounds',description:'Restore health.',kind:'heal',actorId:'oren',targetId:'hero'};
 assert.equal(oddsCell(flame.check,undefined,flame.kind),null);
 assert.equal(oddsCell(heal.check,undefined,heal.kind),null);
 assert.deepEqual(oddsCell(undefined,undefined,'guard'),{roll:false},'a deterministic option still reads No roll');
 assert.deepEqual(oddsCell(undefined,undefined,'turn'),{roll:false});
});
test('risk reads Risky with the disclosed consequence; quiet choices carry no warning',()=>{
 const rows=panelRows(bell(),'').ordered;
 assert.deepEqual(rowNote(single(rows,'fight')),{risky:true,text:'You won’t be able to negotiate with Vark for the seal.'});
 assert.deepEqual(rowNote(single(rows,'negotiate')),{risky:true,text:''});
 assert.equal(rowNote(single(rows,'checkin:mira')),null);
 assert.equal(rowNote(single(rows,'loot_cache')),null);
});
test('companion check-ins sit in the ledger under Talk',()=>{
 const groups=panelRows(bell(),'').groups;
 assert.deepEqual(groups.find(g=>g.verb==='Talk')!.rows.map(r=>r.kind==='single'?r.action.id:r.key),['negotiate','checkin:mira','checkin:oren']);
});
test('target health words follow public health',()=>{
 assert.deepEqual([{hp:7,maxHp:7},{hp:5,maxHp:7},{hp:3,maxHp:7},{hp:0,maxHp:7}].map(healthWord),['Unhurt','Wounded','Badly wounded','Downed']);
});
