import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const expected='5b004f2ca1402d2122dfa223dee13471e3a7108d5227e8687584e35a69a9cc05';
const base='http://127.0.0.1:5199',root='/output/characters/wave78-elian-runtime/';
const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true,defaultViewport:{width:1350,height:920,deviceScaleFactor:1}});
const results={runner:'local Chromium software renderer, not Astra Persistent',checks:[],passed:false};
const save=()=>writeFileSync(new URL('./browser-results.json',import.meta.url),JSON.stringify(results,null,2));
try{
 for(const [tag,param,on,scene] of [['baseline','elian=off',false,'archive-1'],['elian','elian=on',true,'archive-1'],['clue','elian=on&stage=clue',false,'archive-2']]){
  const page=await browser.newPage(),row={tag,errors:[],failedResources:[],requests:[],console:[]};results.checks.push(row);
  page.on('pageerror',e=>row.errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error'||e.type()==='warn')row.console.push(e.text().slice(0,300));});
  page.on('response',async r=>{
   if(r.status()>=400)row.failedResources.push([r.status(),r.url().replace(base,'')]);
   if(r.url()===base+'/__w78_elian.glb')row.requests.push({status:r.status(),sha:createHash('sha256').update(await r.buffer()).digest('hex')});
  });
  await page.setRequestInterception(true);
  page.on('request',r=>void (r.url().startsWith(base+'/')||/^(data:|blob:)/.test(r.url())?r.continue():r.abort()).catch(()=>{}));
  await page.evaluateOnNewDocument(()=>{
   window.__w78=[];
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(t,...a){
    const gl=original.call(this,t,...a);
    if(t==='webgl2'&&gl&&!window.__w78.some(x=>x.canvas===this)){
     const ext=gl.getExtension('WEBGL_debug_renderer_info'),v={canvas:this,gl,draws:0,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
     for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const originalDraw=gl[n].bind(gl);gl[n]=(...args)=>{v.draws++;return originalDraw(...args);};
     }
     window.__w78.push(v);
    } return gl;
   };
  });
  try{
   await page.goto(base+root+'index.html?'+param,{waitUntil:'domcontentloaded',timeout:30000});
   await page.waitForNetworkIdle({idleTime:550,timeout:20000});
   await page.waitForFunction((on,scene)=>window.fixtureScene===scene&&window.__w78.some(v=>v.canvas.isConnected&&v.draws>200)&&(!on||window.inspectElian?.()?.actions.some(x=>x.name==='Idle'&&x.weight>.9)),{timeout:20000},on,scene);
   for(let i=0;i<2;i++){
    const state=await page.evaluate(()=>({scene:window.fixtureScene,animation:window.inspectElian?.(),gl:window.__w78.filter(v=>v.canvas.isConnected).map(v=>({renderer:v.renderer,draws:v.draws,lost:v.gl.isContextLost(),dimensions:[v.canvas.width,v.canvas.height]}))}));
    (row.samples??=[]).push(state);
    if(i===0)await page.screenshot({path:fileURLToPath(new URL('./'+tag+'.png',import.meta.url))});
   }
   assert.equal(row.errors.length,0);assert.equal(row.failedResources.length,0);assert.ok(row.samples[1].gl.some(v=>!v.lost&&v.draws>200));
   if(on){assert.deepEqual(row.requests,[{status:200,sha:expected}]);assert.notEqual(row.samples[0].animation.actions[0].time,row.samples[1].animation.actions[0].time);}
   else{assert.equal(row.requests.length,0);assert.equal(row.samples[1].animation,null);}
  } catch(e) {row.failure=String(e);throw e;} finally{save();await page.close();}
 }
 results.passed=true;save();console.log(JSON.stringify(results,null,2));
}finally{await browser.close();}
