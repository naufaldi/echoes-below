import {useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,Quaternion,Vector3,type BufferGeometry,type Group,type Vector3Tuple as Point} from 'three';

import {Grounding} from '../SetPieces';

// Millimetres from the deck. One vertex-coloured mesh per moving joint.
type Row=[height:number,width:number,depth:number,z?:number,tilt?:number];
const up=new Vector3(0,1,0),brass='#d99633',gold='#ffd378',linen='#eee1bd',fold='#bfae91',milk='#fff5d9';
const dark='#211927',leather='#57342c',tan='#95502f',teal='#227677',indigo='#473455';
class Part{
 private points:number[]=[];
 private colors:number[]=[];
 private faces:number[]=[];
 loft(tone:string,rows:Row[],at:Point=[0,0,0],n=14,turn?:Quaternion){
  const col=new Color(tone),v=new Vector3();
  let prev=this.points.length/3;
  for(const [y,w,d,z=0,tilt=0] of rows){
   const first=this.points.length/3,steps=w?n:1;
   for(let i=0;i<steps;i++){
    const a=i*2*Math.PI/n,x=Math.sin(a);
    v.set(x*w,y+x*tilt,Math.cos(a)*d+z);
    if(turn)v.applyQuaternion(turn);
    this.points.push(v.x+at[0],v.y+at[1],v.z+at[2]);
    const light=.95+.07*Math.cos(a);
    this.colors.push(col.r*light,col.g*light,col.b*light);
   }
   for(let i=0;i<n&&first>prev;i++){
    const j=(i+1)%n;
    if(first-prev===1)this.faces.push(prev,first+j,first+i);
    else if(!w)this.faces.push(prev+i,prev+j,first);
    else this.faces.push(prev+i,prev+j,first+i,first+i,prev+j,first+j);
   }
   prev=first;
  }
 }
 oval(color:string,x:number,y:number,z:number,w:number,h:number,d:number,n=9){
  this.loft(color,[[-h,0,0],[-h*.72,w*.72,d*.72],[0,w,d],[h*.72,w*.72,d*.72],[h,0,0]],[x,y,z],n);
 }
 strand(color:string,a:Point,b:Point,r:number,end=r,round=false,n=8){
  const axis=new Vector3(...b).sub(new Vector3(...a)),h=axis.length();
  const q=new Quaternion().setFromUnitVectors(up,axis.normalize());
  this.loft(color,round?[[-r*.42,0,0],[h*.09,r*.81,r*.81],[h*.46,r,r],[h*.87,end,end],[h+end*.41,0,0]]:
   [[0,0,0],[0,r,r],[h,end,end],[h,0,0]],a,n,q);
 }
 band(color:string,at:Point,w:number,d:number,h:number,tilt=0){
  this.loft(color,[[-h,0,0],[-h,.94*w,.94*d,0,tilt],[0,w,d,0,tilt],[h,.95*w,.95*d,0,tilt],[h,0,0]],at);
 }
 facet(color:string,a:Point,b:Point,c:Point){
  const tint=new Color(color),i=this.points.length/3;
  this.points.push(...a,...b,...c);
  for(let v=0;v<3;v++)this.colors.push(tint.r,tint.g,tint.b);
  this.faces.push(i,i+1,i+2);
 }
 finish(){return {p:new Float32Array(this.points),c:new Float32Array(this.colors),i:new Uint16Array(this.faces)};}
}

function face(scarf:boolean,skin:string,stranded:boolean){
 const head=new Part(),hair=scarf?'#2b1c2b':'#803d29',curl=scarf?'#4d2f37':'#b45d31',lip=scarf?'#71332c':'#a7593f';
 head.loft(skin,[[2,0,0,57],[11,50,51,63],[43,104,97,32],[97,136,128,12],[157,145,145],[222,140,140],[288,108,113],[321,0,0]],undefined,18);
 for(const s of [-1,1]){
  head.oval(skin,s*134,117,5,30,48,24);
  head.oval(lip,s*151,116,19,11,29,11);
  const x=s*56;
  head.oval('#fff1d3',x,140,131,31,19,12);
  head.oval(dark,x+(scarf?-2:1),141,142,16,18,8);
  head.oval(milk,x+(scarf?1:4),148,150,5,5,3,7);
  head.strand(hair,[s*26,151,145],[s*59,159,139],4,5);
  head.strand(hair,[s*58,159,139],[s*91,151,121],5,2);
  const brow=stranded?174:186;
  head.strand(hair,[s*25,stranded?195:181,145],[s*68,brow,128],7,9,true);
  head.strand(hair,[s*67,brow,128],[s*100,stranded?168:175,108],9,4,true);
  head.strand('#47232a',[0,stranded?64:57,133],[s*34,60,129],5,5);
  head.strand('#47232a',[s*33,60,129],[s*52,stranded?52:73,126],5,2);
  if(scarf){
   head.oval(brass,150*s,82,24,10,15,10);
   head.oval(gold,150*s,64,25,15,18,11);
  }
 }
 head.loft(skin,[[81,0,0,145],[91,23,27,147],[110,18,22,145],[153,8,7,135],[161,0,0,128]],undefined,9);
 head.strand(lip,[-21,48,128],[21,48,128],5,5,true);
 // The scarf is tied high so her hand and the knot have separate silhouettes.
 head.oval(hair,0,189,-46,159,156,133,14);
 if(scarf){
  for(let i=0;i<12;i++){
   const t=i*Math.PI/6;
   head.oval(i%3?hair:curl,126*Math.sin(t),187+50*Math.cos(t),119*Math.cos(t)-15,42,42,41);
  }
  head.oval(fold,0,279,-34,184,106,164,16);
  head.band(linen,[0,299,-29],193,172,51,-31);
  head.band(milk,[0,254,-27],193,181,40,41);
  head.band('#ce934c',[0,234,-27],194,182,8,41);
  head.band(linen,[0,339,-44],153,138,32,17);
  head.oval(linen,0,349,-46,138,44,127,14);
  head.oval(milk,-118,356,34,52,42,50);
  head.strand(linen,[-111,368,21],[-176,384,8],35,21,true);
  head.strand(linen,[-118,365,23],[-83,408,-4],32,20,true);
 }else{
  for(const s of [-1,1]){
   head.oval(hair,s*135,195,30,26,83,77);
   head.strand(hair,[s*120,123,68],[s*80,9,82],35,47,true);
   head.strand(curl,[s*115,102,99],[s*75,27,124],13,8,true);
   head.strand(hair,[s*8,79,147],[s*71,55,133],17,14,true);
   head.strand(curl,[s*18,80,158],[s*60,68,146],6,5,true);
  }
  head.loft(hair,[[-68,0,0,101],[-53,47,42,107],[-5,94,67,83],[39,113,73,67],[75,74,46,61],[103,0,0]],undefined,12);
  for(let i=-1;i<=1;i++)head.strand(curl,[i*38,26,140],[i*22,-42,141],12,7,true);
  head.band(brass,[0,-48,109],48,46,10);
  head.oval(hair,0,-76,110,37,32,29);
  head.oval(hair,0,257,-17,169,100,155,16);
  head.strand(hair,[94,282,84],[-121,239,78],69,42,true,11);
  for(let i=0;i<4;i++){
   head.strand(i%2?hair:'#a0502d',[98-i*6,280+i*13,114-i*31],[-89-i*20,211+i*15,120-i*23],48,16,true,10);
  }
  head.strand(curl,[70,313,119],[-83,256,130],16,12,true);
  head.strand(hair,[76,297,113],[147,206,70],37,17,true);
  head.oval(gold,145,87,27,11,13,10);
 }
 return head.finish();
}

function palm(skin:string){
 const hand=new Part();
 hand.strand(teal,[0,0,0],[0,133,7],61,44,false,10);
 hand.strand(linen,[0,108,7],[0,149,7],55,51);
 hand.strand(brass,[0,135,7],[0,145,7],53,52);
 hand.strand(skin,[0,145,7],[0,201,9],35,37);
 hand.oval(skin,0,203,11,51,49,26,12);
 hand.strand(skin,[-36,191,12],[-71,228,20],17,10,true);
 for(let i=0;i<4;i++){
  const x=22*i-33;
  hand.strand(skin,[x,219,11],[x*1.39,[287,300,288,265][i],19],13,10,true,7);
 }
 return hand.finish();
}

function passenger(scarf:boolean,stranded:boolean){
 const body=new Part(),skin=scarf?'#a75435':'#e39b6c',coat=scarf?teal:indigo,pants=scarf?'#263f51':'#322638';
 for(const s of [-1,1]){
  const x=s*(scarf?100:118),z=s*25;
  body.strand(pants,[x,217,z],[s*67,577,0],90,99,false,12);
  body.loft(leather,[[20,0,0,36],[20,85,148,36],[45,91,153,36],[74,82,123,26],[117,76,89],[241,91,93],[273,0,0]],[x,0,z],12);
  body.band(tan,[x,235,z],103,105,43,6*s);
  body.loft(dark,[[0,0,0],[0,92,153],[21,96,160],[33,94,159],[33,0,0]],[x,0,z+36],12);
  body.band('#744333',[x,132,z],87,102,18,-9*s);
  body.oval(brass,x+52,137,z+78,11,11,7);
 }
 body.loft(coat,[[445,0,0],[445,scarf?225:203,171],[536,201,158],[678,162,133],[782,188,159],[918,210,145],[989,160,117],[1007,0,0]],undefined,16);
 body.loft(scarf?'#66ac9c':'#a16e5d',[[426,0,0],[426,scarf?235:214,180],[465,scarf?232:213,178],[465,0,0]],undefined,16);
 body.band(leather,[0,652,0],191,156,43,12);
 body.oval(brass,12,652,158,47,35,16);
 body.oval(leather,12,652,172,29,19,9);
 body.strand(gold,[4,650,182],[43,652,181],5);
 body.strand(skin,[0,911,0],[0,1127,11],81,85);
 // A folded shroud, worn as a shoulder cape. Brass buttons catch the dock lights.
 if(scarf){
  body.band('#225965',[0,982,0],226,158,50,6);
  body.band('#419993',[0,1015,0],191,147,29,-6);
  body.strand(leather,[-165,971,97],[-39,842,159],31,33,true);
  body.strand(leather,[-45,848,159],[65,745,143],34,30);
  body.strand(leather,[64,746,143],[106,677,101],30,28);
  body.strand('#225965',[135,956,110],[-38,849,176],46,41,true);
  body.oval(brass,-103,910,156,41,41,17);
  body.oval('#18555d',-103,910,169,26,26,11);
  body.oval(gold,-109,917,181,7,7,5);
 }else{
  body.band(fold,[0,907,0],270,176,72,-32);
  body.band(linen,[0,974,0],250,181,65,42);
  body.band(milk,[0,1019,0],192,145,42,-23);
  body.strand(linen,[155,952,104],[-69,811,169],63,50,true);
  body.strand(milk,[-139,933,127],[-28,854,170],57,40,true);
  body.strand(tan,[71,838,141],[66,685,132],21,16);
  for(const y of [706,752,798])body.oval(brass,69,y,154+(y-706)*.09,13,13,11);
  body.oval(brass,137,945,164,35,35,17);
  body.oval(tan,137,945,177,21,21,10);
  body.oval(gold,138,946,187,9,9,6);
 }
 for(const s of [-1,1]){
  const wave=scarf&&!stranded&&s===1,elbow:Point=wave?[250,946,140]:[s*237,713,41];
  const folded=stranded&&scarf&&s===1;
  const cuff:Point=s===-1?[-104,801,209]:folded?[77,682,218]:[241,563,115];
  body.strand(coat,[s*181,919,8],elbow,93,72,true,11);
  if(wave)continue;
  body.oval(coat,...elbow,76,78,77);
  const along=(t:number):Point=>elbow.map((p,i)=>p*(1-t)+cuff[i]*t) as Point;
  body.strand(coat,elbow,along(.88),75,53,false,10);
  body.strand(scarf?tan:linen,along(.72),cuff,68,61);
  body.strand(brass,along(.9),along(.96),65,64);
  if(s===-1){
   body.oval(skin,-65,840,222,54,50,35);
   for(let i=0;i<4;i++)body.strand(skin,[-93+i*16,851+i*3,219],[-57+i*18,894+i*2,206],13,10,true);
   body.strand(skin,[-37,830,238],[5,857,225],15,11,true);
  }else if(folded){
   body.oval(skin,28,698,231,61,43,27);
   for(let i=0;i<4;i++)body.strand(skin,[4,670+i*18,232],[-79,692+i*19,214],12,10,true);
   body.strand(skin,[41,724,245],[-14,758,234],16,11,true);
  }else{
   body.oval(skin,240,534,122,42,54,49);
   for(let i=0;i<4;i++)body.strand(skin,[234,531,89+i*20],[224,462+4*i,91+i*19],13,9,true);
   body.strand(skin,[225,541,151],[198,496,165],17,12,true);
  }
 }
 return {body:body.finish(),head:face(scarf,skin,stranded),wave:scarf&&!stranded?palm(skin):null};
}
const normals=(g:BufferGeometry)=>g.computeVertexNormals();
function Form({data:{p,c,i},stone=false}:{data:ReturnType<Part['finish']>;stone?:boolean}){
 return <mesh receiveShadow={stone}>
  <bufferGeometry onUpdate={normals}>
   <bufferAttribute attach="attributes-position" args={[p,3]}/>
   <bufferAttribute attach="attributes-color" args={[c,3]}/>
   <bufferAttribute attach="index" args={[i,1]}/>
  </bufferGeometry>
  <meshStandardMaterial vertexColors roughness={stone?.34:.8}/>
 </mesh>;
}
function Survivor({bow,reduced,stranded=false}:{bow:boolean;reduced:boolean;stranded?:boolean}){
 const {body,head,wave}=useMemo(()=>passenger(bow,stranded),[bow,stranded]);
 const glance=useRef<Group>(null),hand=useRef<Group>(null),time=useRef(0);
 useFrame((_,dt)=>{
  const t=reduced?0:time.current+=Math.min(.05,dt);
  if(glance.current){
   const turn=bow?-.09+.19*Math.sin(t*1.6):.31+.54*Math.tanh(2*Math.sin(t*1.52));
   if(stranded)glance.current.rotation.set(.103+.046*Math.sin(t*2.3+(bow?0:2)),turn*.56,bow?.06:-.04);
   else glance.current.rotation.set(-.06+.07*Math.sin(t*3.4),turn,.05*Math.cos(t*2));
  }
  if(hand.current)hand.current.rotation.set(.14,-.12,.095+.195*Math.sin(t*8.7)*Math.max(0,Math.cos(t*1.7)));
 });
 return <><Grounding size={.437}/><group scale={.001}>
  <Form data={body}/>
  <group ref={glance} position={[0,bow?1040:1091,6]}><Form data={head}/></group>
  {wave&&<group ref={hand} position={[250,946,140]}><Form data={wave}/></group>}
 </group></>;
}

export default function Passengers({reduced,sail}:{reduced:boolean;sail:boolean}){
 return <>
  <group position={[1.38,.33,.02]} rotation-y={.16}><Survivor bow reduced={reduced}/></group>
  <group position={sail?[-.69,.33,.26]:[-1.09,.33,0]} rotation-y={.42}><Survivor bow={false} reduced={reduced}/></group>
 </>;
}

// Broken slate with a broad dry footing, a chipped bevel and a dark wet seam.
// The last layer extends below the local waterline at -263 mm.
function shelf(){
 const rock=new Part();
 const rim=[[-1740,62],[-1460,416],[-1050,477],[-874,423],[-616,525],[-143,483],[154,620],
  [416,488],[538,518],[1180,463],[1370,350],[1590,345],[1694,-141],[1360,-439],[824,-482],
  [533,-406],[45,-613],[-588,-487],[-1139,-506],[-1586,-339]];
 const top=['#70818a','#6e8187','#657982','#6b8086'],edge=['#516674','#586c76','#74848a','#4c6270'];
 const rings=[rim.map<Point>(([x,z])=>[x,0,z])];
 for(const [size,y,rough] of [[1.074,-65,18],[1.05,-141,24],[1.095,-181,33],[1.088,-246,9],[1.1,-435,50]]){
  rings.push(rim.map<Point>(([x,z],i)=>[x*size+Math.sin(i*19+y)*37,y+rough*Math.cos(i*9),z*size+Math.cos(i*11+y)*65]));
 }
 // Long slanted joints cross the ledge. Keep all three pairs of boots on a level patch.
 const slabs=[[19,0,1],[19,1,18],[18,1,2],[2,3,18],[18,3,17],[17,3,4],[17,4,5],[17,5,16],[16,5,6],
  [16,6,7],[16,7,15],[15,7,8],[15,8,14],[14,8,9],[14,9,13],[13,9,10],[13,10,12],[12,10,11]];
 slabs.forEach(([a,b,c],i)=>rock.facet(top[i%4],rings[0][a],rings[0][b],rings[0][c]));
 rim.forEach((_,i)=>{
  const j=(i+1)%rim.length,k=i%4;
  for(let r=0;r<rings.length-1;r++){
   const [a,b,c,d]=[rings[r][i],rings[r][j],rings[r+1][i],rings[r+1][j]];
   const shade=[edge[k],'#30465a','#607f88','#264350','#1c4048'][r];
   rock.facet(shade,a,c,b);
   rock.facet(r===0?edge[(k+1)%4]:r===3?'#375460':shade,c,d,b);
  }
 });
 for(const [x,y,z,w] of [[-1718,-115,382,168],[-854,-174,558,105],[538,-148,578,151],[1678,-168,293,167],[1461,-193,408,104]]){
  rock.loft('#485f6d',[[-277,0,0],[-201,w,w*.93],[-29,w*.92,w*.88,8,32],[7,w*.59,w*.55,14,19],[12,0,0]],[x,y,z],6);
 }
 return rock.finish();
}
export function Stranded({reduced,children}:{reduced:boolean;children:ReactNode}){
 const stone=useMemo(shelf,[]);
 return <>
  <group scale={.001}><Form data={stone} stone/></group>
  <group rotation-y={.84} scale={.95}>{children}</group>
  <group position={[1.083,0,-.066]} rotation-y={-.41}><Survivor bow reduced={reduced} stranded/></group>
  <group position={[-1.11,0,.025]} rotation-y={.58}><Survivor bow={false} reduced={reduced} stranded/></group>
 </>;
}
