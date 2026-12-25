import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runCli} from './support/golden-review.js';
import type {GoldenCase} from './support/golden-routes.js';
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
const NEW='The singers fit their halves of the key together in your palm. Neither says a word.',OLD='They turn their keys together. The door opens without requiring either person to pretend the harm is gone.';
const recap=['The singers fit their halves of the key together in your palm.','They turn their keys together.'];
const before={
 'echo/choir-6/1':'"echo/choir-6/1":["bf80573f3ba883229218400ff7f477db825f0c831fed6f540d9ccb05b3c506f3","4bdd2025acaf79668858760a7de4ccc12bb0430e5b8f727cd9976e7e2fac2662"],',
 'curated/depth-8/1':'"curated/depth-8/1":["08a9c5ecb7b42445afdd05a82c5d639346fc89b8ee61abc2b3a134fc83d4eb6a","9c458d2febf3510148585d871eead7324e7b6da8e795af570369479474a9cc40"],',
};
const after={
 'echo/choir-6/1':'"echo/choir-6/1":["bf80573f3ba883229218400ff7f477db825f0c831fed6f540d9ccb05b3c506f3","0b6b865757449c0c320370dbe556c4aef889436401b0a522c8b5a0afb5778d29"],',
 'curated/depth-8/1':'"curated/depth-8/1":["134d5615ad0dd169505c7504df768371ebc60f33f12b1dd1a80474e246fc757d","5b010bae3ba6a132953c96f5564bd1bbdb99fe700d8cc092c3217a4d82e7b6d5"],',
};
const golden=readFileSync('tests/backend-golden-routes.test.ts','utf8');
function workspace(source:string,rules?:unknown){const dir=mkdtempSync(join(tmpdir(),'golden-review-'));writeFileSync(join(dir,'golden.ts'),source);if(rules!==undefined)writeFileSync(join(dir,'rules.json'),typeof rules==='string'?rules:JSON.stringify(rules));return dir;}
function cli(dir:string,args:string[],cases?:GoldenCase[]){const logs:string[]=[];const code=runCli(['--golden',join(dir,'golden.ts'),'--out',join(dir,'out'),...args],line=>logs.push(line),cases);const read=(f:string)=>existsSync(join(dir,'out',f))?readFileSync(join(dir,'out',f),'utf8'):undefined;return{code,logs,report:read('report.md'),patch:read('candidate.patch'),source:readFileSync(join(dir,'golden.ts'),'utf8')};}
const historical=()=>{let source=golden;for(const name of Object.keys(after) as (keyof typeof after)[]){assert.ok(source.includes(after[name]+'\n'));source=source.replace(after[name],before[name]);}return source;};
const only=['--only','echo/choir-6/1','--only','curated/depth-8/1'];
const fake=(json:Record<string,string[]>)=>(Object.entries(json).map(([name,steps])=>({name,title:name,replay:()=>steps.map((text,i)=>({step:i?'act':'initial',json:text,hash:sha(text)}))})));
const table=(rows:Record<string,string[]>)=>'const expected:Record<string,string[]>={\n'+Object.entries(rows).map(([n,h])=>JSON.stringify(n)+':'+JSON.stringify(h)).join(',\n')+'\n};\n';

test('golden review: the Unfinished Duet copy change (b60e412b) yields its committed hashes as a read-only candidate patch',()=>{
 const source=historical(),dir=workspace(source,[[NEW,OLD],recap]);const r=cli(dir,['--revert',join(dir,'rules.json'),...only]);
 assert.equal(r.code,0,r.logs.join('\n'));
 assert.equal(r.source,source);
 assert.match(r.report!,/Unchanged: 0, explained: 2, unexplained: 0, missing: 0, extra: 0, failed: 0/);
 assert.match(r.report!,/skipped by --only: 205/);
 const changes=r.patch!.split('\n').filter(l=>/^[-+]"/.test(l)).sort();
 assert.deepEqual(changes,['+'+after['curated/depth-8/1'],'+'+after['echo/choir-6/1'],'-'+before['curated/depth-8/1'],'-'+before['echo/choir-6/1']]);
});

test('golden review: a copy explanation that misses a derived recap line leaves that route unexplained and writes no patch',()=>{
 const dir=workspace(historical(),[[NEW,OLD]]);const r=cli(dir,['--revert',join(dir,'rules.json'),...only]);
 assert.equal(r.code,1);assert.equal(r.patch,undefined);
 assert.match(r.report!,/### echo\/choir-6\/1 \(explained\)/);
 assert.match(r.report!,/### curated\/depth-8\/1 \(unexplained\)/);
});

test('golden review: gameplay drift is not explained by reverting copy, and only an explicit flag writes its candidate',()=>{
 const base={'r/a':['{"hp":10,"text":"old line"}','{"hp":4,"text":"old line"}']},now={'r/a':['{"hp":10,"text":"new line"}','{"hp":3,"text":"new line"}']};
 const dir=workspace(table(Object.fromEntries(Object.entries(base).map(([n,s])=>[n,s.map(sha)]))),[['new line','old line']]);
 writeFileSync(join(dir,'base.jsonl'),base['r/a'].map((json,index)=>JSON.stringify({name:'r/a',index,step:index?'act':'initial',json})).join('\n'));
 const strict=cli(dir,['--revert',join(dir,'rules.json'),'--baseline',join(dir,'base.jsonl')],fake(now));
 assert.equal(strict.code,1);assert.equal(strict.patch,undefined);
 assert.match(strict.report!,/- step 0 initial: explained by rule 1/);
 assert.match(strict.report!,/- step 1 act: unexplained by rule 1\n  - hp: 4 -> 3\n  - text: "old line" -> "new line"/);
 const accepted=cli(dir,['--revert',join(dir,'rules.json'),'--accept-unexplained'],fake(now));
 assert.equal(accepted.code,0);assert.match(accepted.report!,/accepted by --accept-unexplained/);
 assert.ok(accepted.patch!.includes('+"r/a":'+JSON.stringify(now['r/a'].map(sha))));
});

test('golden review: missing, extra and failing routes block a candidate even with --accept-unexplained',()=>{
 const dir=workspace(table({'r/kept':[sha('{}')],'r/gone':[sha('{}')],'r/broken':[sha('{}')]}));
 const cases=[...fake({'r/kept':['{}'],'r/new':['{}']}),{name:'r/broken',title:'r/broken',replay:()=>{throw new Error('r/broken: prison/hero: unlock');}}];
 const r=cli(dir,['--accept-unexplained'],cases);
 assert.equal(r.code,1);assert.equal(r.patch,undefined);
 assert.match(r.report!,/Unchanged: 1, explained: 0, unexplained: 0, missing: 1, extra: 1, failed: 1/);
 assert.ok(r.logs.includes('r/broken: failed (r/broken: prison/hero: unlock)'));
});

test('golden review: stale or malformed inputs are refused without a candidate',()=>{
 const unused=workspace(historical(),[[NEW,OLD],recap,['Never in any route','x']]);const stale=cli(unused,['--revert',join(unused,'rules.json'),...only]);
 assert.equal(stale.code,1);assert.equal(stale.patch,undefined);assert.match(stale.report!,/revert rule 3 explained no changed snapshot/);
 const rows={'r/a':[sha('{"a":1}')]};
 for(const rules of ['{not json',[],[['same','same']],[['','old']],[['a','b'],['a','c']],[['a']]]){const dir=workspace(table(rows),rules);const r=cli(dir,['--revert',join(dir,'rules.json')],fake({'r/a':['{"a":1}']}));assert.equal(r.code,2,JSON.stringify(rules));assert.equal(r.report,undefined);}
 const old=workspace(table(rows));writeFileSync(join(old,'base.jsonl'),JSON.stringify({name:'r/a',index:0,step:'initial',json:'{"a":2}'}));
 const baseline=cli(old,['--baseline',join(old,'base.jsonl')],fake({'r/a':['{"a":1}']}));assert.equal(baseline.code,2);assert.match(baseline.logs[0]!,/baseline is stale: r\/a step 0/);
 assert.equal(cli(workspace('export {};\n'),[],fake({})).code,2);
 assert.equal(cli(workspace(table(rows)),['--only','nothing'],fake({'r/a':['{"a":1}']})).code,2);
 assert.equal(cli(workspace(table(rows)),['--bogus'],fake({'r/a':['{"a":1}']})).code,2);
 assert.equal(cli(workspace(table({'r/a':['not-a-hash']})),[],fake({'r/a':['{"a":1}']})).code,2);
});

test('golden review: no drift exits cleanly and writes no patch',()=>{
 const dir=workspace(golden);const r=cli(dir,['--only','echo/tracksPass']);
 assert.equal(r.code,0);assert.equal(r.patch,undefined);assert.match(r.report!,/Unchanged: 1, explained: 0/);
});
