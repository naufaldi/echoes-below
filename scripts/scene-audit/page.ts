import {continuity,layout,played,reopened,shades,type Frame,type Look,type Point,type Shortcuts} from './checks.js';
import {readStage} from './stage.js';
import type {AuditCase} from './fixtures.js';

/** Counted in drawn frames, so a covered tab pauses the audit instead of failing it. */
const PATIENCE=30,CALM=12,SIZE=[1280,800];
const status=document.querySelector('p')!,lanes=document.querySelector('main')!;
const post=(path:string,body:unknown)=>fetch('/__scene-audit/'+path,{method:'POST',body:JSON.stringify(body)});
const near=(a:Point,b:Point,by:number)=>Math.hypot(a[0]-b[0],a[1]-b[1])<by;

async function inspect(c:AuditCase,lane:HTMLElement){
 const frame=document.createElement('iframe');
 frame.width=String(SIZE[0]);frame.height=String(SIZE[1]);
 frame.src=`/__scene-audit/game?scene=audit&save=${c.saveId}&motion=${c.reduced?'reduced':'full'}`;
 lane.replaceChildren(frame);await new Promise(done=>{frame.onload=done;});
 const win=frame.contentWindow as any,doc=frame.contentDocument!,audit=win.__audit,problems:string[]=[];
 const find=(q:string)=>doc.querySelector<HTMLElement>(q),stage=()=>readStage(audit.roots);
 const heading=()=>find('.scene-heading h1,#chime-title'),choice=(id:string)=>find(`[data-choice="${id}"]`);
 let last=0,seen:Look={};
 const tick=()=>new Promise<number>(done=>win.requestAnimationFrame((now:number)=>{const dt=last?(now-last)/1000:0;last=now;done(dt);}));
 const measure=(dt:number):Frame=>{const box=heading()?.getBoundingClientRect();const {cast,marks,root}=stage(),look:Look={root,clock:root?.getState().clock.elapsedTime},since=played(seen,look,dt);seen=look;return {dt:since,cast,marks,heading:box&&[box.left,box.top]};};
 /** Record every frame until `ready` holds and nobody has moved for a moment. */
 async function settle(what:string,ready:()=>boolean){
  const frames=[measure(0)];let spent=0,calm=0;
  while(calm<CALM){
   const dt=await tick(),now=measure(dt),before=frames.at(-1)!,{waiting}=stage();
   frames.push(now);spent+=Math.min(dt,.1);
   const still=c.cast.every(id=>{const at=now.cast[id]?.[0],was=before.cast[id]?.[0];return !at&&!was||at&&was&&near(at,was,.001)&&near(at,now.marks![id],.2);});
   calm=ready()&&!waiting&&still&&now.heading&&before.heading&&near(now.heading,before.heading,.5)?calm+1:0;
   if(spent>PATIENCE)throw Error(`${what} did not settle`);
  }
  return frames;
 }
 const wait=async(ok:()=>unknown,seconds:number)=>{for(let spent=0;!ok();spent+=Math.min(await tick(),.1))if(spent>seconds)return false;return true;};
 const shortcuts=():Shortcuts=>Object.fromEntries([...doc.querySelectorAll<HTMLElement>('[data-choice]')].map(b=>[b.dataset.choice!,b.getAttribute('aria-keyshortcuts')??'']));
 const asking=(id:string)=>find('#confirm-title')?.textContent===choice(id)?.querySelector('strong')?.textContent;
 async function accept(id:string){
  if(!await wait(()=>asking(id),2))throw Error(`${id} asked for no confirmation`);
  find(':is(.confirm,.confirm-pop) .modal-actions .primary')!.click();
 }
 const picture=()=>{
  const state=stage().root?.getState();if(!state)return;
  state.gl.render(state.scene,state.camera);
  const copy=document.createElement('canvas');copy.width=640;copy.height=400;
  const paper=copy.getContext('2d',{willReadFrequently:true})!;paper.drawImage(state.gl.domElement,0,0,640,400);
  return {shades:shades(paper.getImageData(0,0,640,400).data),lost:state.gl.getContext().isContextLost(),url:copy.toDataURL('image/jpeg',.72)};
 };
 try{
  const entry=await settle('the scene',()=>heading()?.textContent===c.title&&!!stage().cast.hero);
  await doc.fonts.ready;
  if(c.kind==='choose'){
   const ask='chime:ask:'+c.helper,before=shortcuts(),keeps=before['chime:people'];
   const opening=await settle('the question',()=>!!choice(ask));
   choice(ask)!.click();
   const answer=settle('the answer',()=>!choice(ask)&&!find('#confirm-title')&&!!choice('chime:people'));
   answer.catch(()=>{});await accept(ask);const frames=[opening.at(-1)!,...await answer];
   problems.push(...continuity(frames,{cast:c.cast,anchored:c.cast.filter(id=>id!==c.helper),walker:c.helper,reduced:c.reduced}),...layout(frames,before,shortcuts()));
   // The number read before asking must still open the same choice.
   doc.body.dispatchEvent(new win.KeyboardEvent('keydown',{key:keeps,bubbles:true,cancelable:true}));
   if(!await wait(()=>asking('chime:people'),1)){problems.push(`${keeps} no longer opens chime:people`);find('.modal-actions button')?.click();await wait(()=>!find('#confirm-title'),2);choice('chime:people')!.click();}
   const outcome=settle('the outcome',()=>find('.chime-page')?.dataset.stage==='result'&&!find('#confirm-title'));
   outcome.catch(()=>{});await accept('chime:people');
   problems.push(...continuity(await outcome,{cast:c.cast,reduced:c.reduced}).map(p=>'outcome: '+p));
  }else problems.push(...c.kind==='reload'?reopened(entry,c.cast):continuity(entry.slice(-1),{cast:c.cast}));
  if(find('.app')!.classList.contains('reduced')!==c.reduced)problems.push('the motion choice was ignored');
  if(find('.app')!.scrollWidth>win.innerWidth)problems.push('the page scrolls sideways');
 }catch(e){problems.push(e instanceof Error?e.message:String(e));}
 const shot=picture();
 if(find('.scene-failure'))problems.push('the 3D scene could not load');
 if(!shot||shot.lost||shot.shades<24)problems.push('the scene was blank');
 problems.push(...audit.errors);
 await post('result',{id:c.id,problems:[...new Set(problems)],shot:shot?.url});
 // Browsers cap live contexts across the page. Free this one before the next scene.
 for(const gl of audit.contexts)gl.getExtension('WEBGL_lose_context')?.loseContext();
 frame.remove();
 return problems.length;
}
const queue:AuditCase[]=await (await fetch('/__scene-audit/cases')).json(),total=queue.length;
let done=0,failed=0;
const count=Number(new URLSearchParams(location.search).get('lanes')??3);
await Promise.all(Array.from({length:Math.min(count,total)},async()=>{
 const lane=document.createElement('div');lane.style.setProperty('--w',String(innerWidth/count/SIZE[0]));lanes.append(lane);
 for(let c=queue.shift();c;c=queue.shift()){if(await inspect(c,lane))failed++;status.textContent=`${++done} of ${total} checked, ${failed} with problems`;}
}));
status.textContent+='. Finished.';
