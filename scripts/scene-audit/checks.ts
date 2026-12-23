/** Pure judgements on what the page measured, so tests can prove each regression is caught. */
export type Point=[number,number];
/** One rendered frame: seconds since the last, visible bodies and assigned marks per actor on the floor, and the heading's top-left corner in pixels. */
export interface Frame {dt:number;cast:Record<string,Point[]>;marks?:Record<string,Point>;heading?:Point}
export type Shortcuts=Record<string,string>;
const gap=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const list=(problems:Iterable<string>)=>[...new Set(problems)];
/** Exploration walks at 2.32 m/s and may cover a tenth of a second at once. Anything faster is a cut, whatever the frame rate. */
export const longestStep=(dt:number)=>.25+2.6*dt;
/** Seconds of play between two looks at the stage. The audit may look before or after the game draws, so a browser frame's own length can belong to the step before. `clock` is the time the game itself has moved through. */
export interface Look {root?:unknown;clock?:number}
export const played=(was:Look,now:Look,frame:number)=>now.root&&now.root===was.root&&now.clock!>=was.clock!?now.clock!-was.clock!:frame;
/** `cast` stays on stage throughout. `anchored` never moves. A walker crosses the floor in full motion and lands at once in reduced motion. */
export function continuity(frames:Frame[],{cast,anchored=[],walker,reduced=false}:{cast:string[];anchored?:string[];walker?:string;reduced?:boolean}){
 const problems:string[]=[],first=frames[0],last=frames.at(-1);
 if(!first||!last)return ['nothing was drawn'];
 for(const id of cast){
  if(!first.cast[id]?.length){problems.push(`${id} was not on stage at the start`);continue;}
  const start=first.cast[id][0],marks:Point[]=[start];
  let previous=start;
  for(const {dt,cast:now} of frames){
   const here=now[id]??[];
   if(!here.length){problems.push(`${id} left the stage`);continue;}
   if(here.length>1)problems.push(`${id} was drawn ${here.length} times`);
   if(!reduced&&gap(previous,here[0])>longestStep(dt))problems.push(`${id} jumped across the stage`);
   if(anchored.includes(id)&&gap(start,here[0])>.05)problems.push(`${id} moved`);
   if(!marks.some(m=>gap(m,here[0])<.02))marks.push(here[0]);
   previous=here[0];
  }
  if(reduced&&marks.length>2)problems.push(`${id} walked with reduced motion`);
  // Both ends plus two marks between. Fewer means a cut, or too few frames to tell.
  if(id===walker&&!reduced&&gap(start,previous)>.6&&marks.length<4)problems.push(`${id} was not seen walking`);
 }
 return list(problems);
}
/** A saved exchange opens in place. The title screen shares these actors, so count only frames drawn with the final mark. */
export function reopened(frames:Frame[],cast:string[]){
 const last=frames.at(-1);
 return list(cast.flatMap(id=>{
  const mark=last?.marks?.[id];
  return mark?continuity(frames.filter(f=>f.cast[id]?.length&&f.marks?.[id]&&gap(f.marks[id],mark)<.001),{cast:[id],anchored:[id]}):[`${id} was not on stage`];
 }));
}
/** The place a player is reading holds still, and a choice still on offer keeps its number. */
export function layout(frames:Frame[],before:Shortcuts,after:Shortcuts){
 const problems:string[]=[],start=frames[0]?.heading;
 if(!start||frames.some(f=>!f.heading))problems.push('the heading was missing');
 const drift=start?Math.max(...frames.map(f=>f.heading?gap(start,f.heading):0)):0;
 if(drift>1)problems.push(`the heading moved ${Math.round(drift)}px`);
 for(const [id,key] of Object.entries(before))if(after[id]&&after[id]!==key)problems.push(`${id} changed from ${key} to ${after[id]}`);
 return problems;
}
/** A lost context or an empty room is a flat field. `pixels` is RGBA. */
export function shades(pixels:ArrayLike<number>){
 const seen=new Set<number>();
 for(let i=0;i<pixels.length;i+=4)if(pixels[i+3])seen.add((pixels[i]>>4)<<8|(pixels[i+1]>>4)<<4|pixels[i+2]>>4);
 return seen.size;
}
/** What the page posts for a case. Anything else is refused, and its case stays unfinished. */
export interface Result {id:string;problems:string[];shot?:string}
export function readResult(body:string):Result|undefined{
 let r:any;try{r=JSON.parse(body);}catch{return;}
 if(typeof r?.id==='string'&&Array.isArray(r.problems)&&r.problems.every((p:unknown)=>typeof p==='string')&&(r.shot===undefined||typeof r.shot==='string'&&r.shot.startsWith('data:image/jpeg;base64,')))return r;
}
