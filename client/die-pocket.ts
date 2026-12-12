import type {Roll} from '../shared/types.js';

/** A d20 check keeps one candidate. A potion or damage roll may keep the
 * sum of several dice, which cannot be painted on a single face. */
export function rolledFaces(roll:Roll){
 const {kept,values,sides}=roll;
 if(![4,6,8,10,12,20].includes(sides))return [];
 const faces=values.length>1&&values.reduce((n,v)=>n+v,0)===kept?values:[kept];
 return faces.length<=12&&faces.every(v=>Number.isInteger(v)&&v>=1&&v<=sides)?faces:[];
}
export function diceMath(r:Roll){
 const faces=rolledFaces(r);
 const base=faces.length>1?faces.join(' + '):r.kept.toString();
 return base+(r.modifier?(r.modifier<0?' − ':' + ')+Math.abs(r.modifier):'')+' = '+r.total;
}

/** Place the roll clear of the reading panel and projected actors. Values
 * are CSS pixels of the actual canvas, also in a split-page conversation. */
export function diePocket(width:number,height:number,actors:{x:number;top:number;bottom:number}[],actingX:number,crossing:boolean,count=1){
 const narrow=width<1000,columns=Math.min(count,3),rows=Math.ceil(count/columns);
 const size=Math.min(98,Math.max(39,Math.min(height*.105,width*.135)));
 const unit=Math.max(12,Math.min(size/(1+.315*(columns-1)),(crossing?.28:.211)*height/rows,width*(narrow||crossing?.39:.19)/columns));
 const rx=unit*(1.21+1.1*(columns-1)),ry=unit*(1.21+1.1*(rows-1));
 const margin=narrow||crossing?10:Math.max(224,width*.205);
 const left=Math.min(width/2,margin+rx),right=width-left,near=actingX<width*.5?left:right;
 const low=Math.max(height/2,height*(crossing?.865:narrow?.645:.72)-ry);
 const high=Math.min(low,Math.max(ry+(crossing?42:narrow?126:104),height*(crossing?.36:.33)));
 let cost=Infinity,winner={x:near,y:high,unit};
 for(const x of [near,near===left?right:left,width*.5])for(const y of [high,(high+low)/2,low]){
  const score=actors.reduce((sum,a)=>{
   const dx=Math.max(0,Math.abs(x-a.x)-rx);
   const dy=Math.max(0,a.top-y-ry,y-a.bottom-ry);
   return sum+Math.max(0,unit*.79-Math.hypot(dx,dy))*40;
  },Math.abs(x-actingX)*.12+Math.abs(high-y)+(x===width*.5?unit*1.8:0));
  if(score<cost){cost=score;winner={x,y,unit};}
 }
 return winner;
}
