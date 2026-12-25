import '../scene-audit/boot.js';
import {readStage} from '../scene-audit/stage.js';
import {shades} from '../scene-audit/checks.js';
import type {Look} from './plan.js';
/** Counted in drawn frames, so a slow software renderer gets the same game time as a fast one. */
const PATIENCE=30,CALM=12;
const audit=(window as any).__audit;
const heading=()=>document.querySelector<HTMLElement>('.scene-heading h1,#chime-title');
const tick=(last:{at:number})=>new Promise<number>(done=>requestAnimationFrame(now=>{const dt=last.at?(now-last.at)/1000:0;last.at=now;done(dt);}));
/** Waits until the named scene is drawn, nobody moves and the heading holds still, then measures what is on screen. */
async function ready(title:string):Promise<Look>{
 const last={at:0};let spent=0,calm=0,before='',timeout:string|undefined;
 while(calm<CALM){
  const dt=await tick(last),stage=readStage(audit.roots),box=heading()?.getBoundingClientRect();
  const now=JSON.stringify([stage.cast,box&&[Math.round(box.left),Math.round(box.top)]]);
  calm=heading()?.textContent===title&&stage.cast.hero&&!stage.waiting&&now===before?calm+1:0;before=now;spent+=Math.min(dt,.1);
  if(document.querySelector('.scene-failure'))break;
  if(spent>PATIENCE){timeout=`${title} did not settle`;break;}
 }
 await document.fonts.ready;
 const state=readStage(audit.roots).root?.getState();let seen=0,lost=true,gpu='';
 if(state){
  state.gl.render(state.scene,state.camera);const gl=state.gl.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');lost=gl.isContextLost();gpu=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  const copy=document.createElement('canvas');copy.width=640;copy.height=400;
  const paper=copy.getContext('2d',{willReadFrequently:true})!;paper.drawImage(state.gl.domElement,0,0,640,400);seen=shades(paper.getImageData(0,0,640,400).data);
 }
 const app=document.querySelector('.app');
 return {title:heading()?.textContent??'',gpu,shades:seen,lost,failure:!!document.querySelector('.scene-failure'),sideways:!!app&&app.scrollWidth>innerWidth,reduced:!!app?.classList.contains('reduced'),errors:[...new Set<string>(audit.errors)],timeout};
}
Object.assign(window,{__capture:ready});
