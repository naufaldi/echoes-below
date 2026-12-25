import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,chmodSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {browserArgs,judge,parseSizes,rendererFlags,shotName,type Look} from '../scripts/capture/plan.js';

const settled:Look={title:'Goblin Cookfire',gpu:'SwiftShader',shades:400,lost:false,failure:false,sideways:false,reduced:false,errors:[]};
const want={title:'Goblin Cookfire',reduced:false};
test('capture sizes default to desktop and narrow, and a typo is refused',()=>{
 assert.deepEqual(parseSizes('1280x800,390x844'),[{name:'1280x800',width:1280,height:800},{name:'390x844',width:390,height:844}]);
 for(const bad of ['','1280','1280x800,1280x800','wide'])assert.throws(()=>parseSizes(bad),bad);
 assert.equal(shotName('cookfire',parseSizes('390x844')[0],true),'cookfire-390x844-reduced.png');
});
test('capture runs one headless browser through its pipe with a named renderer',()=>{
 const args=browserArgs('/tmp/p','swiftshader');
 assert.ok(args.includes('--headless=new')&&args.includes('--remote-debugging-pipe')&&args.includes('--user-data-dir=/tmp/p'));
 assert.ok(!args.some(a=>a.startsWith('--remote-debugging-port')));
 assert.deepEqual(rendererFlags('llvmpipe'),['--use-angle=gl','--ignore-gpu-blocklist']);
 assert.throws(()=>rendererFlags('gpu'),/swiftshader or llvmpipe/);
});
test('a capture counts only a settled, drawn scene with the asked title and motion',()=>{
 assert.deepEqual(judge(settled,want),[]);
 assert.deepEqual(judge(undefined,want),['the page never reported']);
 assert.deepEqual(judge({...settled,shades:3},want),['the scene was blank']);
 assert.deepEqual(judge({...settled,lost:true},want),['the scene was blank']);
 assert.deepEqual(judge({...settled,title:'Main menu'},want),['the heading read "Main menu", not "Goblin Cookfire"']);
 assert.deepEqual(judge({...settled,failure:true},want),['the 3D scene could not load']);
 assert.deepEqual(judge(settled,{...want,reduced:true}),['the motion choice was ignored']);
 assert.deepEqual(judge({...settled,timeout:'Goblin Cookfire did not settle',errors:['Could not load /a.glb']},want),['Goblin Cookfire did not settle','Could not load /a.glb']);
 assert.deepEqual(judge({...settled,sideways:true},want),['the page scrolls sideways']);
});
test('a browser that never answers fails the capture and leaves nothing running',{skip:!existsSync('dist/client/index.html')&&'needs npm run build'},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'echoes-capture-test-')),fake=join(dir,'browser'),pids=join(dir,'pid');
 writeFileSync(fake,`#!/bin/sh\necho $$ > ${pids}\nexec sleep 600\n`);chmodSync(fake,0o755);
 const run=spawn(process.execPath,['--import','tsx','scripts/capture/run.ts','--scenes','cookfire','--sizes','390x844','--browser',fake,'--timeout','3','--out',join(dir,'out')],{stdio:['ignore','pipe','pipe']});
 let text='';run.stdout.on('data',b=>{text+=b;});run.stderr.on('data',b=>{text+=b;});
 const code=await new Promise<number|null>(done=>run.on('exit',done));
 const pid=Number(readFileSync(pids,'utf8'));let alive=true;try{process.kill(pid,0);}catch{alive=false;}
 rmSync(dir,{recursive:true,force:true});
 assert.equal(code,1);assert.match(text,/Capture stopped: Starting the browser took longer than 3 seconds/);assert.equal(alive,false);
});
