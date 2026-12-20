import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,legalActions,type Save} from '../server/game.js';
import {previewSave} from '../server/dev-preview.js';
import {passageTakes} from '../client/recording-cues.js';
// NAU-515: help that prepares the same check overlaps; only the strongest counts. Offers, results and the DC must agree in either order.
const win=(n:number)=>n,lose=()=>1;
const legal=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id);
const go=(s:Save,...ids:string[])=>ids.reduce((s,id)=>{assert.ok(legal(s,id),`${id} should be legal in ${s.sceneId}`);return applyAction(s,id,win);},s);
const desc=(s:Save,id:string)=>legal(s,id)?.description??'';
const dc=(s:Save)=>legal(s,'exp_choice:0')!.check!.dc;
const journal=(s:Save,id:string)=>s.facts.find(f=>f.id===id)?.text??'';
/** Walk the curated route from Chapter II through legal actions: `steps` run in a room before its main choice, `choices` pick that choice (default 1). */
function walk(target:string,steps:Record<string,string[]>={},choices:Record<string,0|1>={}){
 let s=previewSave('archive-1','curated');s.party[0].rations=Math.max(2,s.party[0].rations);
 while(s.sceneId!==target){s=go(s,...steps[s.sceneId]??[],`exp_choice:${choices[s.sceneId]??1}`,'exp_next');}
 return go(s,...steps[target]??[]);
}
const SERA={'archive-5':['side:borrowed-memory:accept'],'archive-6':['side:borrowed-memory:investigate']};
const LODGE='side:borrowed-memory:choose-1',APPRENTICE='exp_ally:apprentice-testimony';
const sel=()=>walk('archive-7',SERA,{'archive-2':0});
const ONE_REDUCTION=/^Complete this optional request\. Your preparation reduces the related check by 3\.$/;
const OVERLAP=/Earlier help already reduces (the related|this room’s) check by 3; this adds support but no further reduction\./;

test('Sel: the first help eases the contract check; the second says it adds support but no further reduction, in either order',async()=>{
 const base=dc(walk('archive-7',SERA));
 // Apprentice first, then Sera.
 let a=sel();
 assert.doesNotMatch(desc(a,APPRENTICE),/no further reduction|No check is left/,'the first help makes no overlap claim');
 a=go(a,APPRENTICE);
 assert.match(journal(a,'consequence:apprentice-testimony'),/The contract check is 3 points easier\.$/);
 assert.equal(dc(a),base-3);
 assert.match(desc(a,LODGE),OVERLAP);assert.doesNotMatch(desc(a,LODGE),/reduces the related check by 3\.$/);
 a=go(a,LODGE);
 assert.equal(dc(a),base-3,'the second help does not lower the DC further');
 assert.doesNotMatch(journal(a,'side:borrowed-memory:outcome'),/contract challenge is easier/);
 assert.match(journal(a,'side:borrowed-memory:outcome'),/Earlier help had already made Sel’s contract challenge easier; this joins it without making it easier still\./);
 assert.match(journal(a,'side:borrowed-memory:outcome'),/Sera retains the right to reclaim the recording/,'testimony credit is kept');
 // Sera first, then the apprentice.
 let b=sel();
 assert.match(desc(b,LODGE),ONE_REDUCTION);
 b=go(b,LODGE);
 assert.match(journal(b,'side:borrowed-memory:outcome'),/His contract challenge is easier\./);
 assert.equal(dc(b),base-3);
 assert.match(desc(b,APPRENTICE),OVERLAP);
 b=go(b,APPRENTICE);
 assert.equal(dc(b),base-3);
 assert.ok(b.flags['aid:apprentice-testimony'],'the apprentice still testifies');
 assert.doesNotMatch(journal(b,'consequence:apprentice-testimony'),/3 points easier/);
 assert.match(journal(b,'consequence:apprentice-testimony'),/^The apprentice produces an unaltered copy.*Your earlier kindness becomes testimony\. Earlier help had already made Sel’s contract challenge easier; this joins it without making it easier still\.$/);
 // The recorded narration still plays its true sentences, and never claims the reduction that did not happen.
 const pages=(s:Save)=>s.logs.filter(l=>/apprentice produces|easier/.test(l.text)).map(l=>l.text);
 const voiced=async(t:string)=>(await passageTakes({text:t})).length;
 const story=pages(b).find(t=>t.startsWith('The apprentice produces'))!;
 assert.doesNotMatch(story,/easier/);assert.equal(await voiced(story),1);
 assert.equal(await voiced(pages(b).find(t=>t.startsWith('Earlier help'))!),0);
 assert.equal(await voiced(pages(a).find(t=>t.startsWith('The apprentice produces'))!),2,'the first help keeps both recorded takes');
});

test('Sel (#249): after a missed check, testimony is lodged without claiming an easier challenge, and the false history still pays',()=>{
 let s=applyAction(sel(),'exp_choice:0',lose);
 assert.ok(s.flags['archive-7:tried']&&!s.flags['archive-7:resolved']);
 assert.doesNotMatch(desc(s,LODGE),/reduces/);
 assert.match(desc(s,APPRENTICE),/Sel’s contract challenge is already behind you; this help cannot ease it\./);assert.doesNotMatch(desc(s,APPRENTICE),/reduces|No check/);
 const reading=legal(s,'exp_evidence')!.check!.dc;
 s=go(s,LODGE);
 assert.equal(legal(s,'exp_evidence')!.check!.dc,reading-3,'the evidence reading is still ahead, so the first help still eases it');
 s=go(s,APPRENTICE);
 for(const id of ['side:borrowed-memory:outcome','consequence:apprentice-testimony']){
  assert.doesNotMatch(journal(s,id),/is easier|3 points easier|easier still/,id);
  assert.match(journal(s,id),/Sel’s contract challenge is already behind you; this cannot make it easier\.$/,id);
 }
 assert.match(journal(s,'side:borrowed-memory:outcome'),/The service stamp proves that Sel altered his contracts/);
 s=go(s,'exp_choice:1');
 assert.ok(s.flags['archive-7:resolved']&&s.flags['side:borrowed-memory:choice:1']);
 assert.doesNotMatch(s.facts.map(f=>f.text).join(' '),/contract challenge is easier/);
});

const ELIAN={'archive-1':['side:water-names:accept'],'archive-2':['side:water-names:investigate'],'archive-3':['side:water-names:choose-1']};
const NIMA={'market-1':['side:water-tally:accept'],'market-2':['side:water-tally:investigate']};
const JOSS={'market-5':['side:stolen-play:accept'],'market-6':['side:stolen-play:investigate']};
const READING='side:stolen-play:choose-0',MESSENGER='exp_ally:librarian-record';
test('Council: Elian’s authentication eases the accounting; Nima, Joss and Ilyra’s messenger say they add support only',()=>{
 const base=dc(walk('market-7',{...NIMA,...JOSS}));
 let s=walk('market-3',{...ELIAN,...NIMA});
 assert.match(journal(s,'side:water-names:outcome'),/Presenting the public accounting in the Ash Market will be easier\.$/);
 assert.match(desc(s,'side:water-tally:choose-1'),OVERLAP);
 assert.match(desc(s,'side:water-tally:choose-0'),/^Complete this optional request\. Spend 1 shared ration\. (Receive 3 shared healing potions|Your packs are full)/,'the reward Nima offers instead is unchanged');assert.doesNotMatch(desc(s,'side:water-tally:choose-0'),/reduc/);
 s=go(s,'side:water-tally:choose-1');
 assert.match(journal(s,'side:water-tally:outcome'),/^Nima keeps the cart and signs her testimony\. Earlier help had already made the public accounting easier; this joins it without making it easier still\.$/);
 s=walk2(s,'market-7',JOSS);
 assert.equal(dc(s),base-3);
 assert.match(desc(s,READING),OVERLAP);
 s=go(s,READING);assert.equal(dc(s),base-3);
});
function walk2(s:Save,target:string,steps:Record<string,string[]>){while(s.sceneId!==target)s=go(s,...steps[s.sceneId]??[],'exp_choice:1','exp_next');return go(s,...steps[target]??[]);}

test('Council: Ilyra’s messenger and the workers’ reading agree on one reduction in either order',()=>{
 const base=dc(walk('market-7',JOSS));
 const council=()=>walk('market-7',JOSS,{'archive-3':0});
 let a=council();
 assert.doesNotMatch(desc(a,MESSENGER),/no further reduction|No check is left/,'the first help makes no overlap claim');
 a=go(a,MESSENGER);
 assert.match(journal(a,'consequence:librarian-record'),/The public-accounting check is 3 points easier\.$/);
 assert.match(desc(a,READING),OVERLAP);
 a=go(a,READING);
 assert.doesNotMatch(journal(a,'side:stolen-play:outcome'),/making a public accounting easier/);
 assert.match(journal(a,'side:stolen-play:outcome'),/^Joss reads the original agreement with the workers beside him\. Earlier help/);
 let b=council();
 assert.match(desc(b,READING),ONE_REDUCTION);
 b=go(b,READING);
 assert.match(journal(b,'side:stolen-play:outcome'),/Their evidence joins the council inquiry, making a public accounting easier\.$/);
 assert.match(desc(b,MESSENGER),OVERLAP);
 b=go(b,MESSENGER);
 assert.doesNotMatch(journal(b,'consequence:librarian-record'),/3 points easier/);
 assert.equal(dc(a),base-3);assert.equal(dc(b),base-3);
});
