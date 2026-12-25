import {spawn,type ChildProcess} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {delimiter,join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import type {AddressInfo} from 'node:net';
import {build} from 'esbuild';
import {buildApp} from '../../server/app.js';
import {publicSave} from '../../server/game.js';
import {Storage} from '../../server/storage.js';
import {registry,sceneSaves} from '../scene-audit/fixtures.js';
import {connect} from './cdp.js';
import {browserArgs,DEFAULT_SIZES,judge,parseSizes,rendererFlags,shotName,type Look} from './plan.js';

// Captures seeded scenes from the built game with one local server and one headless browser at a time, one shot after another. See docs/VERIFICATION.md.
const {values:o}=parseArgs({options:{scenes:{type:'string',default:'cookfire,fork-market-1,orchard'},sizes:{type:'string',default:DEFAULT_SIZES},reduced:{type:'boolean',default:false},renderer:{type:'string',default:'swiftshader'},browser:{type:'string'},out:{type:'string',default:'artifacts/capture'},timeout:{type:'string',default:'240'}}});
const sizes=parseSizes(o.sizes!),reduced=o.reduced!,limit=Number(o.timeout)*1000,out=resolve(o.out!),client=resolve('dist/client/index.html');
rendererFlags(o.renderer!);
const known=[...registry.rooms,...registry.forks,...registry.sites],scenes=o.scenes!.split(',').map(s=>s.trim()).filter(Boolean),unknown=scenes.filter(s=>!known.includes(s));
if(unknown.length)throw Error(`No scene is called ${unknown.join(', ')}. Choose from: ${known.join(', ')}.`);
if(!existsSync(client))throw Error('Run npm run build first.');
const onPath=(names:string[])=>{for(const dir of (process.env.PATH??'').split(delimiter))for(const n of names)if(dir&&existsSync(join(dir,n)))return join(dir,n);};
const executable=o.browser??process.env.CHROME_PATH??onPath(['chromium','chromium-browser','google-chrome','google-chrome-stable']);
if(!executable)throw Error('No Chromium found. Pass --browser /path/to/chrome or set CHROME_PATH. This command never downloads a browser.');

const temp=mkdtempSync(join(tmpdir(),'echoes-capture-')),database=join(temp,'saves.sqlite'),places=sceneSaves();
const cases=scenes.map(scene=>{const save={...structuredClone(places.get(scene)!),id:randomUUID()};return {scene,save,title:publicSave(save).scene.title};});
const store=new Storage(database);store.transaction(()=>cases.forEach(c=>store.put(c.save)));store.db.close();
const app=await buildApp({database,ai:false,dice:n=>n});
const boot=(await build({entryPoints:[join(import.meta.dirname,'boot.ts')],bundle:true,write:false,format:'iife',target:'es2022'})).outputFiles[0].text;
const html=readFileSync(client,'utf8').replace('<head>','<head><base href="/"><script src="/__capture/boot.js"></script>');
const missing:string[]=[];
const server=createServer((req,res)=>{
 const path=new URL(req.url!,'http://127.0.0.1').pathname;
 if(path==='/__capture/boot.js')return void res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(boot);
 if(path==='/__capture/game')return void res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end(html);
 // The game answers unknown paths with its own page, so a missing model still arrives as 200.
 res.on('finish',()=>{if(res.statusCode>=400||path.startsWith('/assets/')&&String(res.getHeader('content-type')).includes('text/html'))missing.push(`${res.statusCode} ${path}`);});
 app.routing(req,res);
});
let browser:ChildProcess|undefined,ending=false;
/** Stops this run's browser by PID and waits for it to go. */
async function close(){
 const b=browser;browser=undefined;
 if(!b||b.exitCode!==null||b.signalCode!==null)return;
 const gone=new Promise(r=>b.once('exit',r));b.kill('SIGTERM');
 if(!await Promise.race([gone.then(()=>true),new Promise(r=>setTimeout(()=>r(false),5000))])){b.kill('SIGKILL');await gone;}
}
/** Stops only what this run started: its browser, its server, its temporary saves and profiles. */
async function finish(code:number,why?:string){
 if(ending)return;ending=true;if(why)console.error(why);
 await close();server.close();server.closeAllConnections();await app.close();rmSync(temp,{recursive:true,force:true});
 process.exit(code);
}
for(const signal of ['SIGINT','SIGTERM'] as const)process.on(signal,()=>void finish(130,`Stopped by ${signal}. Nothing is left running; rerun with --scenes to finish the rest.`));
const within=<T>(work:Promise<T>,what:string)=>Promise.race([work,new Promise<never>((_,fail)=>setTimeout(()=>fail(Error(`${what} took longer than ${o.timeout} seconds`)),limit))]);
/** A fresh browser per shot, never two at once. Measured on a small machine, a reused tab or browser grew by each scene's WebGL memory and drew no faster. */
async function open(shot:number){
 const b=browser=spawn(executable!,browserArgs(join(temp,'profile-'+shot),o.renderer!),{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let log='';b.stderr!.on('data',d=>{log=(log+d).slice(-2000);});
 await new Promise<void>((done,fail)=>{b.once('spawn',done);b.once('error',fail);});
 const {send}=connect(b);
 const {targetId}=await within(send('Target.createTarget',{url:'about:blank'}),'Starting the browser').catch(e=>{throw Error(`${e.message}\n${log.trim()}`);});
 const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 const page=(method:string,params:object={})=>send(method,params,sessionId);
 await page('Page.enable');await page('Runtime.enable');
 return page;
}
try{
 // Port 0: the system picks a free port, so a stale server can never answer for this run.
 await new Promise<void>((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done);});
 const origin=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 mkdirSync(out,{recursive:true});
 const report:{scene:string;size:string;file?:string;seconds:number;gpu?:string;problems:string[]}[]=[];
 for(const c of cases)for(const size of sizes){
  const began=Date.now(),page=await open(report.length);let look:Look|undefined,problems:string[];
  try{
   await page('Emulation.setDeviceMetricsOverride',{width:size.width,height:size.height,deviceScaleFactor:1,mobile:false});
   await page('Page.navigate',{url:`${origin}/__capture/game?scene=audit&save=${c.save.id}&motion=${reduced?'reduced':'full'}`});
   const result=await within(page('Runtime.evaluate',{expression:`new Promise(r=>{const go=()=>window.__capture?window.__capture(${JSON.stringify(c.title)}).then(r):setTimeout(go,100);go();})`,awaitPromise:true,returnByValue:true}),`${c.scene} at ${size.name}`);
   look=result.exceptionDetails?{title:'',gpu:'',shades:0,lost:true,failure:false,sideways:false,reduced,errors:[result.exceptionDetails.exception?.description??result.exceptionDetails.text]}:result.result.value;
   problems=judge(look,{title:c.title,reduced});
  }catch(e){problems=[e instanceof Error?e.message:String(e)];}
  const file=shotName(c.scene,size,reduced);
  if(look){const {data}=await within(page('Page.captureScreenshot',{format:'png'}),'The screenshot');writeFileSync(join(out,file),Buffer.from(data,'base64'));}
  await close();rmSync(join(temp,'profile-'+report.length),{recursive:true,force:true});
  const seconds=Math.round((Date.now()-began)/100)/10;
  report.push({scene:c.scene,size:size.name,file:look?file:undefined,seconds,gpu:look?.gpu,problems});
  console.log(`${problems.length?'FAIL':'ok  '} ${file} ${seconds}s${problems.map(p=>'\n     '+p).join('')}`);
 }
 const failed=report.filter(r=>r.problems.length).length+(missing.length?1:0);
 for(const m of new Set(missing))console.log(`FAIL request ${m}`);
 writeFileSync(join(out,'report.json'),JSON.stringify({renderer:o.renderer,reduced,shots:report,missing:[...new Set(missing)]},null,1));
 console.log(`\n${report.length} shots, ${failed} failed. Captures: ${out}`);
 await finish(failed?1:0);
}catch(e){await finish(1,`Capture stopped: ${e instanceof Error?e.message:e}`);}
