import {useMemo} from 'react';
import {StoneSlabs} from './StoneSurface';
import {KitInstances,Flame,type Vec3,type Part,rand} from './kit';
import {arrange,SetPieces,brass,timber,archway,Halo,lamp,woodTable,letter,volume,flowers} from './SetPieces';

const tints=['#364967','#415d66','#624336','#445345','#514b69','#3f445b'];
const stonework:Part[]=[],bases:Part[]=[],risers:Part[]=[];
for(let j=0;j<14;j++)for(let i=0;i<12;i++){
 const z=(j-8)*.72,x=(i-5.5)*.94;
 if(Math.abs(x)+Math.abs(z+.93)>8.52)continue;
 stonework.push([x,-.12-rand(i+j*12)*.008,z,.928,.239,.709]);
 if(i===0||i===11||j===13||j===0||Math.abs(x)+Math.abs(z+.93)>7.47)
  bases.push([x,-.47,z,.928,.5,.71]);
}
for(let i=0;i<4;i++)risers.push([0,-.135-i*.155,4+i*.345,3.66,.245,.376]);
const woodenDeck=arrange(l=>{
 for(let i=0;i<24;i++){
  const z=-5.3+i*.362,s=i%2===0?1.04:-1.04;
  for(const j of [-1,1]){
   const w=5.3-j*s;
   l.box(i%3?'#66412e':'#523329',s+w*j*.5,-.071,z,w-.012,.14,.351);
   for(const x of [s+j*.1,j*5.08])l.stem('#452e26',x,.002,z,.021,.012);
  }
 }
 for(const j of [-1,1]){
  l.box(timber,j*5.28,-.12,-1.1,.185,.39,8.9);
  for(let i=0;i<8;i++){const z=i*1.24-5.42;
   l.stem(timber,j*5.24,-.41,z,.118,2.1);
   l.stem(brass,j*5.24,.53,z,.138,.12);
  }
 }
});
const border=arrange(l=>{
 l.box('#333746',0,-.7,-1,9.65,1.03,9.01);
 for(const x of [-1,1]){
  l.box(brass,x*4.27,.003,-1,.034,.013,9.24);
  for(const z of [-5.61,3.61])l.box(brass,x*2.13,.003,z,4.27,.013,.035);
  for(let i=0;i<8;i++)l.box('#b89766',4.27*x,.014,-4.8+i*1.12,.108,.021,.108,.785);
 }
});
/** Tile joints, risers and deep courses continue out of the shot as the camera turns. */
export function CrossingFloor({chapter=1,boards=false}:{chapter?:number;boards?:boolean}){
 if(boards)return <SetPieces layout={woodenDeck}/>;
 const color=tints[chapter-1];
 return <>
  <SetPieces layout={border}/>
  <StoneSlabs parts={stonework} color={color} roughness={chapter===1?.45:.77} jitter={.23} shadow={false}/>
  <StoneSlabs parts={bases} color="#524d4f" shadow={false}/>
  <StoneSlabs parts={risers} color="#948b7d" shadow={false}/>
 </>;
}
export function Candlelight({at,reduced,color='#ffad58'}:{at:Vec3;reduced:boolean;color?:string}){
 const [x,y,z]=at;
 return <group position={[x,y,z]}>
  <KitInstances url="/assets/env/kaykit-archive/candle_triple.glb" parts={[[0,0,0,.54,.54,.54]]} shadow={false}/>
  <Flame position={[0,.38,0]} size={.32} reduced={reduced}/>
  <Halo at={[0,.44,0]} size={1.4} color={color}/>
  <pointLight position={[0,.59,0]} color={color} distance={4.8} intensity={4.4}/>
 </group>;
}

/** Receding side galleries keep an open view of both speakers. */
export function Arcade({chapter,windows=true}:{chapter:number;windows?:boolean}){
 const layout=useMemo(()=>arrange(l=>{
  const tone=tints[chapter-1];
  const light=['#ffc579','#60cfd2','#ff994c','#c1da75','#b9a7ff','#8fcbfd'][chapter-1];
  for(let i=-3;i<=3;i++){
   const x=i*2.64;
   archway(l,x,-.38,-5.94,2.08,4.35,tone,.64);
   l.box(tone,x,4.63,-5.95,2.626,.86,.61);
   if(!windows)continue;
   l.box('#2e3342',x,1.55,-6.48,2.54,4.47,.29);
   for(let k=-2;k<=2;k++){
    const h=2.91-Math.abs(k)*.24;
    l.glass(light,x+.306*k,1.8,-6.24,.269,h,.06);
    for(let j=-1;j<=1;j++)l.box(timber,x+k*.306,1.8+j*.72,-6.186,.301,.047,.054);
   }
  }
  for(const j of [-1,1])for(let i=0;i<4;i++){
   const z=i*2.25-5;
   l.stem(tone,j*5.04,1.51,z,.302,3.2);
   l.stem(brass,j*5.04,.5,z,.36,.12);l.stem(tone,j*5.04,.2,z,.432,.4);
   l.stem(brass,j*5.04,3,z,.346,.122);
   l.stem(tone,j*5.04,3.25,z,.425,.36);
  }
 }),[chapter,windows]);
 return <SetPieces layout={layout}/>;
}

export function WritingDesk({at,yaw=0,mugs=false}:{at:Vec3;yaw?:number;mugs?:boolean}){
 const layout=useMemo(()=>arrange(l=>{
  woodTable(l,0,0,2.18,.94);
  volume(l,-.54,.82,.08,'#744031',-.21);
  letter(l,.06,.82,.04,.14);letter(l,.16,.853,.075,.42);
  lamp(l,-.83,.82,-.26,.87);
  if(mugs)for(const [x,z] of [[.54,-.08],[.81,.16]]){
   l.stem('#b78c62',x,.931,z,.093,.214);
   l.stem('#421d10',x,1.041,z,.082,.012);
   l.ring('#b78c62',x+.086,.939,z,.057);
  }
  else{l.stem('#194361',.74,.89,-.1,.082,.143);l.rod('#ead8a9',[.74,.92,-.1],[.92,1.38,-.12],.014);}
 }),[mugs]);
 return <group position={at} rotation-y={yaw}><SetPieces layout={layout}/><Halo at={[-.83,1.05,-.26]} size={1.58}/></group>;
}
const rail=arrange(l=>{
 for(const x of [-3.1,3.1]){
  l.box('#645745',x,.375,-.76,.13,.16,3.34);
  for(let i=0;i<5;i++)l.box('#74634b',x,.19,-2.4+i*.817,.122,.38,.144);
  lamp(l,x,.47,.93,1.18);flowers(l,x,-.05,1.61,.52);
 }
});
export function Balustrade(){return <><SetPieces layout={rail}/>{[-3.1,3.1].map(x=><Halo key={x} at={[x,.76,.93]} size={1.9}/>)}</>;}
