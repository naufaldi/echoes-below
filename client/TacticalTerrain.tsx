import {useMemo} from 'react';
import type {TacticalGrid} from '../shared/tactical-grid';
import {cellToWorld,Instances,rand,type Part} from './rooms/kit';
import {arrange,SetPieces} from './rooms/SetPieces';

// Materials follow the room. Only the published grid decides which cells
// obstruct play and which ones cost extra movement, including on old saves.
const stone:Record<string,string[]>={
 relay:['#635044','#ad8352','#fbbc69'],
 archive:['#293f52','#997147','#7bdacf'],
 market:['#523d37','#b16c41','#ff984e'],
 roots:['#395049','#96845b','#b9db8f'],
 choir:['#48415d','#a09788','#c6b5ff'],
 depth:['#373043','#b78b4c','#ffd69b'],
};
function masonry(grid:TacticalGrid,scene:string){
 const [rock,band,gem]=stone[scene.split('-')[0]]??stone.relay,cores:Part[]=[];
 const trim=arrange(l=>{
  for(const cell of grid.blocked){
   const [x,,z]=cellToWorld(cell);
   // A single solid core handles occlusion. Each plinth and its crown
   // fit inside the original 1.18 by 1.18 m square.
   cores.push([x,1.12,z,.968,2.22,.968]);
   l.box(rock,x,.122,z,1.174,.244,1.174);
   l.box(rock,x,.315,z,1.079,.157,1.079);
   l.box(band,x,.426,z,1.018,.068,1.018);
   for(const y of [.792,1.265,1.736])l.box('#29252a',x,y,z,.981,.038,.981);
   for(const a of [-1,1])for(const b of [-1,1]){
    l.box(rock,x+a*.443,1.147,z+b*.443,.146,1.444,.146);
    l.box(band,x+a*.443,1.822,z+b*.443,.176,.101,.176);
   }
   l.box(band,x,1.933,z,1.051,.118,1.051);
   l.box(rock,x,2.068,z,1.104,.166,1.104);
   l.box(band,x,2.173,z,1.18,.071,1.18);
   l.box(rock,x,2.25,z,1.093,.08,1.093);
   l.box(band,x,2.295,z,.521,.021,.521,Math.PI/4);
   l.box(rock,x,2.31,z,.398,.019,.398,Math.PI/4);
   // Match the inlaid stone on the cap with one on each vertical face.
   for(let i=0;i<4;i++){
    const turn=i*Math.PI/2,u=Math.sin(turn),v=Math.cos(turn);
    l.box(band,x+u*.495,1.343,z+v*.495,.386,.386,.036,turn,0,.785);
    l.glass(gem,x+u*.52,1.343,z+v*.52,.194,.194,.036,turn,0,.785);
    l.box(band,x+u*.493,.839,z+v*.493,.058,.459,.024,turn);
   }
  }
  // Open corners preserve the path overlay. The paired gold bars mark
  // rubble through material changes and do not intercept the pointer.
  for(const cell of grid.difficult??[]){
   const [x,,z]=cellToWorld(cell);
   l.box('#654730',x,.012,z,1.108,.017,1.108);
   for(const d of [-1,1])for(const a of [-1,1]){
    l.glass('#efbc67',x+a*.34,.029,z+d*.452,.258,.012,.042,-.305*a*d);
   }
   for(let i=0;i<8;i++){
    const a=rand(x*6+i)*Math.PI*2,r=.145+rand(z*17+i*7)*.281,s=.073+rand(i+11)*.058;
    l.put('stone',i%2?'#aa8758':'#c5ac81',[x+r*Math.cos(a),.032,z+r*Math.sin(a),s,.38*s,s*.73,a]);
   }
  }
 });
 return {cores,trim,rock};
}
export default function TacticalTerrain({grid,scene}:{grid:TacticalGrid;scene:string}){
 const {cores,trim,rock}=useMemo(()=>masonry(grid,scene),[grid,scene]);
 return <group>
  <group userData={{blocksLabels:true}}><Instances parts={cores} color={rock}/></group>
  <SetPieces layout={trim}/>
 </group>;
}
