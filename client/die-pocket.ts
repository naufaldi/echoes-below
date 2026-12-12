/** Choose a pocket beside the active figures once for this roll. The mesh and
 * result share one projected anchor so a camera move never splits the readout. */
export function diePocket(width:number,height:number,actors:{x:number;top:number;bottom:number}[],actingX:number,compact:boolean){
 const unit=Math.max(27,Math.min(53,Math.round(height*.054),Math.round(width*.087)));
 const inset=compact?unit*1.38:Math.min(width*.37,Math.max(232,width*.206)+unit);
 const right=width-inset,left=inset,near=actingX<width*.5?left:right;
 // Reserve the chapter, turn order and bottom text. Penalties use screen pixels.
 const low=height*(compact?.599:.557),high=Math.min(low,Math.max(unit*2.55+50,height*.323));
 let cost=Infinity,winner={x:near,y:high,unit};
 for(const x of [near,near===left?right:left,width*.5])for(const y of [high,(high+low)/2,low]){
  const score=actors.reduce((sum,a)=>{
   const dx=Math.max(0,Math.abs(x-a.x)-unit*1.45);
   const dy=Math.max(0,a.top-y-unit*.88,y-a.bottom-unit*2.18);
   return sum+Math.max(0,unit*1.25-Math.hypot(dx,dy))*40;
  },Math.abs(x-actingX)*.12+Math.abs(high-y)+(x===width*.5?unit*2:0));
  if(score<cost){cost=score;winner={x,y,unit};}
 }
 return winner;
}
