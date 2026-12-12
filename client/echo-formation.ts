import type {Actor,PublicSave} from '../shared/types.js';
import {actorHeight} from '../shared/visual-identity.js';

// Echo measures the distance to a point, so several enemies may reach exactly
// the same spot. Separate the miniatures in the initial camera's floor axes.
// Keep the offset fixed as the player orbits, and use it for effects and labels
// too. The original positions are still the sole source for range and movement.
const xAxis=14/Math.hypot(14,6.8),zAxis=6.8/Math.hypot(14,6.8);
const edge=(x:number)=>Math.min(4.95,Math.max(-4.95,x));
export function spaceMiniatures(actors:Actor[],inFlight?:{actorId:string;delta:number}[]){
 const places=actors.map(actor=>{
  const [x,y]=actor.position;
  return {actor,x:x*xAxis+y*zAxis,y:y*xAxis-x*zAxis,size:actor.hp<=0&&!inFlight?.some(c=>c.actorId===actor.id&&c.delta<0)?.52:actorHeight(actor)>2.1?.97:actor.classId==='spider'?.96:.78};
 });
 // A maximum of six actors. Resolve overlapping ellipses once per snapshot,
 // giving the camera more room along the foreshortened axis.
 for(let pass=0;pass<10;pass++){
  let separated=true;
  for(let i=0;i<places.length;i++)for(let k=i+1;k<places.length;k++){
   const a=places[i],b=places[k];
   const width=a.size+b.size,depth=width*1.55;
   let dx=(b.x-a.x)/width,dy=(b.y-a.y)/depth;
   const distance=Math.hypot(dx,dy);if(distance>=.999)continue;
   separated=false;
   if(distance<.05){dx=a.actor.side===b.actor.side?1:0;dy=dx?0:1;}
   const shift=(1-distance)/2/Math.hypot(dx,dy),sx=dx*shift*width,sy=dy*shift*depth;
   a.x-=sx;a.y-=sy;b.x+=sx;b.y+=sy;
  }
  if(separated)break;
 }
 return places.map(({actor,x,y}):Actor=>({...actor,position:[edge(x*xAxis-y*zAxis),edge(x*zAxis+y*xAxis)]}));
}

/** Initial story blocking ends on the first approach. No tactical cells or saved positions change. */
export function atBrokenCart(save:PublicSave|null){
 return !!save&&save.scene.id==='approach'&&save.mode==='explore'&&!save.enemies.length&&(!save.journey||save.journey.stage==='road')
  &&save.party.some(a=>a.id==='hero'&&a.position[0]===0&&a.position[1]===(save.tactical?-1.5:-2));
}

export const courierSeat:Actor['position']=[-.169,3.391];
export const surveySeat:Actor['position']=[-2.174,5.887];
// Local blocking for physical sets. The client never feeds these
// positions into an action, route, target check or tactical path.
function placeWitnesses(save:PublicSave){
 const {scene}=save;
 if(save.mode!=='explore'||save.enemies.length||!['prison','bell','cookfire','roots-4','choir-7'].includes(scene.id))return save;
 const free=scene.entities.some(e=>e.id==='gate'&&e.open);
 const entities=scene.entities.map(e=>{
  let position:Actor['position'];
  if(e.id==='encounter'&&e.kind==='npc'){
   if(scene.id==='choir-7')return {...e,position:[0,7.4] as Actor['position'],elevation:.512};
   if(scene.id==='roots-4')return {...e,position:surveySeat};
  }
  if(e.id==='courier')position=free?[-.57,.839]:courierSeat;
  else if(e.id==='vark')position=[-1.452,3.836];
  else if(e.id==='scrit')position=[-2.054,1.395];
  else return e;
  return {...e,position};
 });
 return {...save,scene:{...scene,entities}};
}

function exploration(save:PublicSave){
 if(save.journey&&save.journey.stage!=='road'||save.party.length!==3)return save;
 // The actor who approached has a pair of followers half a step behind.
 // Allow space for the gate to swing and the courier to pass.
 const lead=save.party.find(a=>save.party.every(b=>a===b||Math.abs(Math.abs(b.position[0]-a.position[0])-.65)<.001&&b.position[1]<a.position[1]));
 if(!lead)return save;
 let [x,y]=lead.position;
 if(save.scene.id==='prison'&&y>0){x=.48;y=-.938;}
 if(save.scene.id==='cookfire'&&x<0&&y>-.6){x=-.236;y=-.812;}
 if(save.scene.id==='approach'&&x>0&&y<-2)x=1.463;
 if(save.scene.id==='aftermath'&&y>-.5)y=-1.197;
 // The camp, where present, sits on the left at the rear of the party.
 if(save.scene.entities.some(e=>e.id==='camp')&&save.scene.id!=='approach'&&x<-1.9&&y<=-1.2){x=-1.108;y=Math.min(-1.942,y);}
 // Keep each actor on the same side when the person making the check
 // changes. Trading the middle spot sends two bodies down the same line.
 return {...save,party:save.party.map((a):Actor=>{
  // Leave a way back to Scrit if Mira can't distract the guards.
  if(save.scene.id==='cookfire'&&a===lead&&a.id==='mira'&&y>0)return {...a,position:[-.972,.32]};
  const [side,behind]=a.id==='mira'?[-1.572,1.114]:a.id==='oren'?[1.763,.641]:[0,.948];
  return {...a,position:[x+side,a===lead?y:y-behind]};
 })};
}

export function tableView(save:PublicSave|null,inFlight?:{actorId:string;delta:number}[]):PublicSave|null{
 if(!save)return save;
 if(atBrokenCart(save)){
  return {...save,party:save.party.map((a):Actor=>({...a,position:a.id==='mira'?[-2.44,1.78]:a.id==='oren'?[1.45,-.081]:[0,-2.04]}))};
 }
 save=placeWitnesses(save);
 if(save.tactical)return save;
 if(save.mode==='combat'||save.mode==='defeat'||save.enemies.length){
  // A dying target keeps its space until the end of the beat. Shrinking it
  // on reveal would move its feet out from under the incoming effect.
  const cast=spaceMiniatures([...save.party,...save.enemies],inFlight);
  return {...save,party:cast.slice(0,save.party.length),enemies:cast.slice(save.party.length)};
 }
 // The marching line leaves the leader and both faces visible on entry.
 if(save.party.every(a=>a.position[1]===-2&&Math.abs(a.position[0])<=1)&&(!save.journey||save.journey.stage==='road')){
  return {...save,party:save.party.map((a):Actor=>({...a,position:[a.position[0]*1.53,a.position[0]? -2.25:-1.7]}))};
 }
 return exploration(save);
}
