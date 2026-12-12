import type {Actor,PublicSave} from '../shared/types.js';
import {actorHeight} from '../shared/visual-identity.js';

// Echo measures the distance to a point, so several enemies may reach exactly
// the same spot. Separate the miniatures in the initial camera's floor axes.
// Keep the offset fixed as the player orbits, and use it for effects and labels
// too. The original positions are still the sole source for range and movement.
const xAxis=14/Math.hypot(14,6.8),zAxis=6.8/Math.hypot(14,6.8);
const edge=(x:number)=>Math.min(4.95,Math.max(-4.95,x));
export function spaceMiniatures(actors:Actor[]){
 const places=actors.map(actor=>{
  const [x,y]=actor.position;
  return {actor,x:x*xAxis+y*zAxis,y:y*xAxis-x*zAxis,size:actor.hp<=0?.52:actorHeight(actor)>2.1?.97:actor.classId==='spider'?.96:.78};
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

export function tableView(save:PublicSave|null):PublicSave|null{
 if(!save||save.tactical)return save;
 if(save.mode==='combat'||save.mode==='defeat'||save.enemies.length){
  const cast=spaceMiniatures([...save.party,...save.enemies]);
  return {...save,party:cast.slice(0,save.party.length),enemies:cast.slice(save.party.length)};
 }
 // The marching line leaves the leader and both faces visible on entry.
 if(save.party.every(a=>a.position[1]===-2&&Math.abs(a.position[0])<=1)&&(!save.journey||save.journey.stage==='road')){
  return {...save,party:save.party.map((a):Actor=>({...a,position:[a.position[0]*1.53,a.position[0]? -2.25:-1.7]}))};
 }
 return save;
}
