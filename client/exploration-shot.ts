import type {Entity,PublicSave} from '../shared/types.js';
import {actorHeight} from '../shared/visual-identity.js';
import {yawToward} from './actor-facing.js';
import {npcModelClass} from './portrait-look.js';

type Point=[number,number];
const npcHeight=(e:Entity)=>actorHeight({classId:npcModelClass(e),name:e.name,side:'enemy'});
type Vec=[number,number,number];
export function raisedStage(scene:string){return ['market-7','depth-3','depth-6','depth-8'].includes(scene);}
export interface Shot{target:Vec;eye:Vec}
/** A close-up uses the same dressed actor and room as play. Pick a subject
 * from public positions only. The automatic shot gives way to manual orbit. */
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 75, limit 40); shrink it, never grow it
export function explorationShot(save:PublicSave|null,selected:string,width:number,height:number):Shot|undefined{
 if(!save||save.mode!=='explore'||(save.journey&&save.journey.stage!=='road'))return;
 const {id,entities}=save.scene;
 const defaults:Partial<Record<typeof id,string>>={
  approach:'mira',hall:'chain',cookfire:'scrit',prison:'courier',bell:'vark',aftermath:'seal',
  'archive-2':save.scene.inkGarden?.departed?'evidence':'ink-apprentice','archive-3':'index-librarian','archive-4':'field-medic','archive-5':'evidence','archive-8':'ally:ferry-return',
 };
 const people=[...save.party,...save.enemies];
 const key=[selected,defaults[id],entities.find(e=>e.kind==='npc')?.id,'hero'].find(k=>k&&(people.some(a=>a.id===k)||entities.some(e=>e.id===k)));
 const actor=people.find(a=>a.id===key),site=entities.find(e=>e.id===key);
 const pos=actor?.position??site?.position;
 if(!pos)return;
 const npc=site?.kind==='npc',size=actor?actorHeight(actor):npc?npcHeight(site):key==='chain'?2.81:key==='gate'?2.96:1.08;
 // Look through the open space in the bars, just above the captive's sling.
 if(id==='prison'&&key==='courier'&&pos[1]>2)return {target:[pos[0],.573,-pos[1]],eye:[pos[0]+1.036,1.834,-pos[1]+3.024]};
 const seated=key==='encounter'&&id==='roots-4';
 const kneeling=key==='mira'&&pos[0]===-2.44&&id==='approach';
 const aim=(site?.elevation??0)+(actor?.hp===0?.35:seated?.827:kneeling?.759:key==='seal'&&id==='bell'?1.63:key==='evidence'&&id==='archive-5'?1.131:size*.545);
 const [x,y]=pos,lead=save.party[0]?.position;
 const direction:Point=actor?(entities.find(e=>e.kind==='npc')?.position??[x,y+1]):lead??[x,y-1];
 // A three-quarter view keeps faces readable and leaves room for a companion.
 let azimuth=actor||npc?yawToward(pos,direction):.43;
 azimuth=Math.max(-2.45,Math.min(2.45,azimuth+(azimuth>.15?-.38:.38)));
 if(site)azimuth=Math.max(-.91,Math.min(.98,azimuth));
 if(seated)azimuth=.308;
 if(kneeling)azimuth=.097;
 if(key==='oren'&&id==='approach')azimuth=.166;
 if(key==='scrit')azimuth=.572;
 if(key==='vark')azimuth=.297;
 if(key==='evidence'&&id==='archive-5')azimuth=.513;
 if(key==='archive-boatman')azimuth=.266;
 if(key==='seal')azimuth=.707;
 let pitch=seated?.342:actor||npc?.29:.578;
 const ratio=width/Math.max(height,1);
 const d=Math.max(seated?5.841:4.596,kneeling?4.82:size*2.886,3.211/Math.max(.357,ratio));
 const target:Vec=[x+(key==='vark'?.43:seated?-.641:0),aim,-y];
 // Prefer a clear three-quarter angle to a close-up of somebody else's back.
 // Compare a few sight lines once per selection, outside the animation loop.
 const blockers=people.filter(a=>a.id!==key).map(a=>({at:a.position,h:a.hp>0?actorHeight(a):.49}));
 for(const e of entities)if(e.id!==key&&(e.kind==='npc'||e.id==='gate'&&!e.open||e.id==='chain')){
  if(e.id==='gate'&&key==='courier')continue;
  blockers.push({at:e.position,h:e.kind==='npc'?npcHeight(e)+(e.elevation??0):3});
 }
 const cost=(angle:number,elevation:number)=>{
  let weight=Math.abs(elevation-pitch)*1.54+Math.abs(angle-azimuth);
  // A clear line to the actor can still put the lens behind the shelves.
  // Prefer positions inside the playable floor, leaving the orbit free.
  const distance=d*Math.cos(elevation);
  const edge=Math.max(Math.abs(target[0]+distance*Math.sin(angle)),Math.abs(target[2]+distance*Math.cos(angle)));
  weight+=Math.max(0,edge-5.1)*3.81;
  for(const {at:[u,v],h} of blockers){
   const dx=u-target[0],dz=-v-target[2],depth=dx*Math.sin(angle)+dz*Math.cos(angle);
   if(depth<.1||depth>d*Math.cos(elevation)+.62)continue;
   const gap=Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle));
   const lift=aim+depth*Math.tan(elevation)-h;
   weight+=Math.max(0,1.119-gap)*Math.max(0,.633-lift)*4.18;
  }
  return weight;
 };
 let best=Infinity,turn=azimuth,tilt=pitch;
 for(const n of [0,-.36,.36,-.69,.69,-1,1,-1.54,1.54,-2.04,2.04])for(const rise of [0,.24,.413]){
  const a=azimuth+n,p=pitch+rise;
  if(Math.abs(a)>(site?1.24:2.51)||p>.999)continue;
  const penalty=cost(a,p);
  if(penalty<best){best=penalty;turn=a;tilt=p;}
 }
 azimuth=turn;pitch=tilt;
 return {target,eye:[target[0]+d*Math.cos(pitch)*Math.sin(azimuth),aim+d*Math.sin(pitch),target[2]+d*Math.cos(pitch)*Math.cos(azimuth)]};
}
