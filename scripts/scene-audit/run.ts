import {createServer} from 'node:http';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {build} from 'esbuild';
import {buildApp} from '../../server/app.js';
import {Storage} from '../../server/storage.js';
import {readResult} from './checks.js';
import {auditCases} from './fixtures.js';

// Serves the built game with ready-made saves and a page that visits each one. Open the printed link in one visible browser tab.
const {values:o}=parseArgs({options:{only:{type:'string'},port:{type:'string',default:'4327'},idle:{type:'string',default:'180'}}});
const client=resolve('dist/client/index.html'),out=resolve('artifacts/scene-audit');
if(!existsSync(client))throw Error('Run npm run build first.');
const temp=mkdtempSync(join(tmpdir(),'echoes-scene-audit-')),database=join(temp,'saves.sqlite');
const all=auditCases(),wanted=o.only?new RegExp(o.only):/./,cases=all.cases.filter(c=>wanted.test(c.id)),open=new Set(cases.map(c=>c.id));
if(!cases.length)throw Error('No case matches '+o.only);
const store=new Storage(database);store.transaction(()=>all.saves.forEach(s=>store.put(s)));store.db.close();
const app=await buildApp({database,ai:false,dice:n=>n});
const script=async(name:string,format:'iife'|'esm')=>(await build({entryPoints:[join(import.meta.dirname,name)],bundle:true,write:false,format,target:'es2022'})).outputFiles[0].text;
const [boot,page]=await Promise.all([script('boot.ts','iife'),script('page.ts','esm')]);
const html=readFileSync(client,'utf8').replace('<head>','<head><base href="/"><script src="/__scene-audit/boot.js"></script>');
const shell='<!doctype html><html lang="en"><meta charset="utf-8"><title>Scene audit</title><style>body{margin:0;background:#111;color:#eee;font:16px system-ui}p{margin:12px}main{display:flex}main div{width:calc(1280px*var(--w));height:calc(800px*var(--w));overflow:hidden}iframe{border:0;transform:scale(var(--w));transform-origin:0 0}</style><p role="status">Starting</p><main></main><script type="module" src="/__scene-audit/page.js"></script></html>';
const pages:Record<string,[string,string]>={'':['text/html',shell],game:['text/html',html],'boot.js':['text/javascript',boot],'page.js':['text/javascript',page],cases:['application/json',JSON.stringify(cases)]};
mkdirSync(out,{recursive:true});
const failures=new Map<string,string[]>(),fail=(id:string,problems:string[])=>failures.set(id,[...new Set([...failures.get(id)??[],...problems])]);
let idle:NodeJS.Timeout,ending=false;
const wait=()=>{clearTimeout(idle);idle=setTimeout(()=>{fail('audit',[`No result for ${o.idle} seconds. Keep the audit tab visible.`]);void finish();},Number(o.idle)*1000);};
const server=createServer((req,res)=>{
 const path=new URL(req.url!,'http://127.0.0.1').pathname,own=/^\/__scene-audit\/?(.*)$/.exec(path)?.[1];
 if(own===undefined){
  // The game answers unknown paths with its own page, so a missing model still arrives as 200.
  res.on('finish',()=>{if(res.statusCode>=400||path.startsWith('/assets/')&&String(res.getHeader('content-type')).includes('text/html'))fail('requests',[`${res.statusCode} ${path}`]);});
  app.routing(req,res);return;
 }
 if(req.method==='POST'&&own==='result'){
  const parts:Buffer[]=[];req.on('data',b=>parts.push(b));
  req.on('end',()=>{
   const result=readResult(Buffer.concat(parts).toString());res.writeHead(result?200:400).end();
   if(!result||!open.delete(result.id))return;
   const {id,problems,shot}=result;
   if(shot)writeFileSync(join(out,id.replaceAll(':','-')+'.jpg'),Buffer.from(shot.split(',')[1],'base64'));
   if(problems.length)fail(id,problems);
   console.log(`${problems.length?'FAIL':'ok  '} ${id}${problems.map(p=>'\n     '+p).join('')}`);
   if(open.size)wait();else void finish();
  });return;
 }
 const hit=pages[own];res.writeHead(hit?200:404,{'Content-Type':hit?.[0]??'text/plain','Cache-Control':'no-store'}).end(hit?.[1]);
});
async function finish(){
 if(ending)return;ending=true;clearTimeout(idle);
 writeFileSync(join(out,'report.json'),JSON.stringify({cases:cases.length,unfinished:[...open],failures:Object.fromEntries(failures)},null,1));
 for(const id of ['requests','audit'])for(const p of failures.get(id)??[])console.log(`FAIL ${id}: ${p}`);
 console.log(`\n${cases.length-open.size} of ${cases.length} cases ran. ${failures.size} failed. Captures: ${out}`);
 server.close();server.closeAllConnections();await app.close();rmSync(temp,{recursive:true,force:true});
 process.exit(failures.size||open.size?1:0);
}
process.on('SIGINT',()=>void finish());
server.on('error',e=>{fail('audit',[e.message]);void finish();});
wait();
server.listen(Number(o.port),'127.0.0.1',()=>console.log(`${cases.length} cases ready. Open http://127.0.0.1:${o.port}/__scene-audit/ in one visible tab.`));
