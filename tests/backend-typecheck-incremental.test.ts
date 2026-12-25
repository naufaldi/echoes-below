import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {targets,buildInfo} from '../scripts/typecheck-incremental.js';
const root=new URL('../',import.meta.url);
test('incremental typecheck covers the same projects as the clean typecheck gates',()=>{
 const scripts=JSON.parse(readFileSync(new URL('package.json',root),'utf8')).scripts;
 assert.deepEqual(targets,{server:'tsconfig.server.json',client:'tsconfig.json',hosted:'tsconfig.hosted.json'});
 for(const [name,config] of Object.entries(targets))assert.equal(scripts[`typecheck:${name}`],`tsc -p ${config} --noEmit`);
 assert.equal(scripts['typecheck:incremental'],'node scripts/typecheck-incremental.ts');
});
test('incremental typecheck state stays out of source control and the release bundle',()=>{
 for(const name of Object.keys(targets) as (keyof typeof targets)[]){const file=buildInfo(name);assert.match(file,/^node_modules\/\.cache\/typecheck\/[a-z]+\.tsbuildinfo$/);execFileSync('git',['check-ignore','--no-index','-q',file],{cwd:root});}
});
