import type {Group} from 'three';
import type {ChimeSite,Journey} from '../shared/journey.js';
import {turnToward} from './actor-facing.js';
import {landing,underSail} from './crossing-memories.js';
import {residentAt,siteResident,type Vec3} from './crossing-residents.js';

/** One move on a fresh result. The path is in world metres, except for the
 * pilot, whose steps ride along in the frame of her own boat. */
export type Walk={key:string;path:Vec3[];from:number;to:number;leaves:boolean;strides:boolean};
type Outcome='safe'|'proof'|'lost';
// Corners on the way round whatever stands between two marks.
const corners:Partial<Record<ChimeSite,Partial<Record<Outcome,Vec3[]>>>>={
 // Vela's flywheel turns between her and the open floor.
 press:{safe:[[1.1,0,-1.5]],proof:[[1.1,0,-1.5]]},
 // Stay off the round foot of the coin press until Bess climbs up on it.
 mint:{safe:[[.2,0,-1.3],[-1,0,-1.02]],lost:[[.2,0,-1.3],[-.75,0,-1.1]]},
 // Out from under the hanging keys first.
 orchard:{safe:[[.15,0,-1.55]]},
 // Around the front of the valve wheel.
 switch:{safe:[[.35,0,-1.2],[-.75,0,-.62],[-1.4,0,-.92]]},
 // The jars stand on steps. Pass the corner, or climb the end of the lowest one.
 crypt:{safe:[[.5,0,-1.65]],proof:[[.5,0,-1.65]],lost:[[.32,0,-2.52],[-.02,.596,-2.48]]},
 foundry:{safe:[[.35,0,-1.55]]}
};
// Two people walk out of the story. Both rooms have tall shelves along the
// back, so each is out of sight behind the far end before they are removed.
const exits:Partial<Record<ChimeSite,Partial<Record<Outcome,Vec3[]>>>>={
 post:{proof:[[.9,0,-1.75],[3.65,0,-4.1],[3.7,0,-5.3],[2.7,0,-5.32]]},
 press:{lost:[[4.1,0,-4.1],[4.1,0,-5.3],[3.1,0,-5.38]]}
};
/** Anja steps down from the hatch to the tiller of the boat that is about to
 * leave. Undo the turns and the deck height that Farewell puts around her. */
function fromHatch({at:[x,y,z],yaw}:{at:Vec3;yaw:number}){
 const turn=(u:number,v:number,a:number)=>[u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)] as const;
 const [u,v]=turn(x-landing.x,z-landing.z,.22),[p,q]=turn(u-.2,v,.22);
 return {at:[p/.95,(y+.563-.33)/.95,q/.95] as Vec3,yaw:yaw-.44};
}
/** Where a fresh result takes the resident, or null when they stay put or the
 * story cuts away. A miss moves nobody. The belfry carries Kes on its own beam. */
export function residentWalk(j:Journey):Walk|null{
 const last=j.history.at(-1),place=j.location,start=siteResident(j);
 if(j.stage!=='result'||!place||!start||last?.chapter!==j.chapter||last.result==='passed'||place==='belfry')return null;
 const outcome=last.result==='proof'||last.result==='lost'?last.result:'safe',key=place+':'+last.result;
 const make=(path:Vec3[],from:number,to:number,leaves=false):Walk|null=>{
  const strides=path.slice(1).some((p,i)=>span(path[i],p)>.1);
  return strides||Math.abs(to-from)>.15?{key,path,from,to,leaves,strides}:null;
 };
 if(underSail(j)){const hatch=fromHatch(start);return make([hatch.at,[0,0,0]],hatch.yaw,0);}
 const end=residentAt(j),exit=exits[place]?.[outcome];
 if(!end)return exit?make([start.at,...exit],start.yaw,Math.PI,true):null;
 // The boat has rolled over and the crew has already swum to the shelf.
 if(place==='barge')return null;
 return make([start.at,...(corners[place]?.[outcome]??[]),end.at],start.yaw,end.yaw);
}
const span=(a:Vec3,b:Vec3)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
const pace=1.9;
/** Move the mark itself, so whatever is in the resident's hands comes along.
 * Returns true once they stand exactly on the final mark, facing the right way. */
export function walker({path,from,to,leaves}:Walk){
 let leg=1,along=0,yaw=from;
 return (frame:Pick<Group,'position'|'rotation'>,dt:number)=>{
  let step=Math.min(dt,.08)*pace;
  while(leg<path.length){
   const length=span(path[leg-1],path[leg]);
   if(along+step<length){along+=step;break;}
   step-=length-along;along=0;leg++;
  }
  const moving=leg<path.length,a=path[moving?leg-1:path.length-1],b=path[moving?leg:path.length-1];
  const k=moving?along/span(a,b):1,rise=Math.abs(b[1]-a[1]);
  frame.position.set(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+(rise>.2?.17*Math.sin(Math.PI*k):0),a[2]+(b[2]-a[2])*k);
  yaw=turnToward(yaw,moving&&Math.hypot(b[0]-a[0],b[2]-a[2])>.1?Math.atan2(b[0]-a[0],b[2]-a[2]):to,1-Math.exp(-Math.min(dt,.08)*11));
  const off=Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw)),done=!moving&&(leaves||Math.abs(off)<.03);
  frame.rotation.y=done&&!leaves?to:yaw;
  return done;
 };
}
