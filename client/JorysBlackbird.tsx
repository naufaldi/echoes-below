import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {stageSound} from './audio';
import {Color,Vector3,type BufferGeometry,type Group,type Vector3Tuple as Point} from 'three';

// Millimetres. Loft a series of elliptical sections between two points.
// Each joint gets one coloured surface, including both feet and all eight toes.
type Profile=[number,number,number?][];
const oval:Profile=[[0,0],[.055,.47],[.16,.74],[.31,.93],[.5,1],[.69,.93],[.84,.74],[.945,.47],[1,0]];
const plume:Profile=[[0,0],[.19,.76,.6],[.53,1,1],[.81,.8,.5],[.964,.43],[1,0]];
const bone:Profile=[[0,0],[.045,1],[.7,.84],[.96,.62],[1,0]];
const gold='#ffbd2f',ink='#10132b',violet='#544389',glint='#5096aa';
function surface(){
 const points:number[]=[],colors:number[]=[],indices:number[]=[];
 function shape(color:string,a:Point,b:Point,w:number,h:number,profile=oval,high=color,bow=0,n=10){
  const start=new Vector3(...a),axis=new Vector3(...b).sub(start),right=new Vector3(axis.z,0,-axis.x);
  if(right.lengthSq()<.001)right.set(1,0,0);
  right.normalize();
  const up=new Vector3().crossVectors(axis,right).normalize(),p=new Vector3(),low=new Color(color),light=new Color(high),tone=new Color();
  let last=points.length/3;
  for(const [t,r,lift=0] of profile){
   const first=points.length/3;
   for(let i=0;i<(r?n:1);i++){
    const angle=i*2*Math.PI/n,s=Math.sin(angle);
    p.copy(start).addScaledVector(axis,t).addScaledVector(right,Math.cos(angle)*w*r).addScaledVector(up,h*r*s+lift*bow);
    points.push(p.x,p.y,p.z);
    tone.copy(low).lerp(light,Math.max(0,s)*r);
    colors.push(tone.r,tone.g,tone.b);
   }
   const count=first-last;
   for(let i=0;i<n&&count;i++){
    const j=(i+1)%n;
    if(count===1)indices.push(last,first+j,first+i);
    else if(!r)indices.push(last+i,last+j,first);
    else indices.push(last+i,last+j,first+i,first+i,last+j,first+j);
   }
   last=first;
  }
 }
 return {shape,finish:()=>({points:new Float32Array(points),colors:new Float32Array(colors),index:new Uint16Array(indices)})};
}
function model(){
 const feet=surface(),body=surface(),head=surface(),jaw=surface(),tail=surface(),wing=surface(),throat=surface();
 for(const s of [-1,1]){
  const x=33*s,joint:Point=[x,64,-26],ankle:Point=[x,9,0];
  feet.shape('#563831',joint,[x,129,15],9,9,bone);
  feet.shape('#936042',ankle,joint,7,7,bone);
  feet.shape('#965e34',[x,8,-12],[x,7,15],10,7);
  for(const [dx,z] of [[-20,41],[0,53],[22,39],[-6,-35]]){
   const pad:Point=[x+dx*s,6,z*.75];
   feet.shape('#ab7543',ankle,pad,5,5,bone);
   feet.shape('#4b3235',pad,[x+dx*s*1.16,0,z],3.8,3.8,[[0,0],[.19,.88,.6],[.53,.79,1],[.84,.35,.5],[1,0]],'#996b44',3,6);
  }
  body.shape(ink,[x,66,-27],[x,164,28],26,34);
 }
 // The teardrop torso tapers toward the tail. A lighter mantle catches the key light.
 body.shape('#17182f',[0,154,-183],[0,217,138],91,103,[[0,0],[.14,.42],[.32,.76],[.52,.97],[.66,1],[.8,.88],[.94,.55],[1,0]],'#364b76',0,16);
 throat.shape('#252745',[0,-34,-32],[0,53,19],69,60,oval,'#435384',0,14);
 for(let i=-2;i<=2;i++)throat.shape('#252b50',[i*19,-40+Math.abs(i)*7,51-Math.abs(i)*7],[i*14,39,14],14,9,plume,'#405485',6,8);
 head.shape('#161731',[0,3,-87],[0,3,92],82,84,oval,'#354d76',0,18);
 for(let i=-1;i<=1;i++)head.shape('#26365a',[i*12,64,30],[i*23,56-11*Math.abs(i),-99+Math.abs(i)*14],24,11,plume,'#415a7f',11,8);
 for(const s of [-1,1]){
  // Gold orbital ring, glossy dark eye and two catches, set toward the sides.
  const eye=(d:number,y=22):Point=>[s*d*.68,y,d*.73];
  head.shape(gold,eye(67),eye(90),24,23,oval,'#ffe06b',0,16);
  head.shape('#09081b',eye(77),eye(95),18,18,oval,'#332944',0,16);
  head.shape('#fff8ce',eye(88,29),eye(98,29),5.5,5.5);
  head.shape('#282948',[s*55,1,38],[s*65,-23,-65],20,16,plume,'#485884',3);
 }
 // Upper bill and nostrils. The lower half pivots just inside the cheek.
 head.shape('#e8740e',[0,5,57],[0,-3,164],27,14,[[0,0],[.21,1],[.59,.65],[.89,.27],[1,0]],'#ffdd4a',3,12);
 for(const s of [-1,1])head.shape('#7c3b1c',[s*16,11,91],[s*12,10,108],2.5,2.5);
 jaw.shape('#cf5a12',[0,-1,-9],[0,4,94],25,10,[[0,0],[.19,1],[.53,.75,.8],[.83,.35,.8],[1,0]],'#f9ad26',-2);
 // Feather vanes overlap from the dark primaries to the blue shoulder coverts.
 for(let i=0;i<7;i++){
  wing.shape(ink,[17,0,9-i*6],[263-i*i*4.6,2-i*1.7,-10-i*16],16,6,plume,i%2?'#364175':'#394e75',6,8);
  wing.shape('#222040',[3,4,16-i*3],[176-i*i*2.9,7-i,-1-i*13],16,7,plume,i%2?violet:'#385882',10,8);
 }
 wing.shape('#1a253d',[-19,1,13],[115,10,4],37,15,oval,'#375579',7,12);
 for(let i=0;i<5;i++)wing.shape('#1f2a52',[3,9,18-i*4],[102-i*i*3,16-i*2,25-i*17],15,7,plume,i%2?glint:'#566a98',9,8);
 for(let i=-3;i<=3;i++)tail.shape(ink,[i*5,0,27],[i*17,3-Math.abs(i)*3,-205+i*i*3],14,6,plume,i%2?violet:'#36557d',5,8);
 return {feet:feet.finish(),body:body.finish(),head:head.finish(),jaw:jaw.finish(),tail:tail.finish(),wing:wing.finish(),throat:throat.finish()};
}
const normals=(g:BufferGeometry)=>g.computeVertexNormals();
function Part({data:{points,colors,index}}:{data:ReturnType<typeof model>['body']}){
 return <mesh>
  <bufferGeometry onUpdate={normals}>
   <bufferAttribute attach="attributes-position" args={[points,3]}/>
   <bufferAttribute attach="attributes-color" args={[colors,3]}/>
   <bufferAttribute attach="index" args={[index,1]}/>
  </bufferGeometry>
  <meshStandardMaterial vertexColors roughness={.64} metalness={.07}/>
 </mesh>;
}

function note(t:number,at:number,len:number){return t>at&&t<at+len?Math.sin((t-at)/len*Math.PI):0;}
function fold(side:Group,wing:number,sweep:number){
 side.rotation.set(1.62+wing*(-1.72+.12*Math.cos(sweep)),1.72*(1-wing),-.26+wing*(.53+.88*Math.sin(sweep)),'YZX');
 side.scale.z=.54+.46*wing;
}

/** +Z is forward. The wrist or ledge owns travel. The legs stay planted when
 * the wings fold and the bird raises its bill to sing. */
export default function JorysBlackbird({reduced,flying=false,singing=false}:{reduced:boolean;flying?:boolean;singing?:boolean}){
 const parts=useMemo(model,[]),head=useRef<Group>(null),beak=useRef<Group>(null),neck=useRef<Group>(null);
 const tail=useRef<Group>(null),left=useRef<Group>(null),right=useRef<Group>(null),torso=useRef<Group>(null);
 const time=useRef(0),sung=useRef(reduced?3:0),spread=useRef(flying?1:0),fan=useRef(spread.current);
 useFrame((_,dt)=>{
  if(!head.current||!neck.current||!beak.current||!tail.current||!left.current||!right.current||!torso.current)return;
  const t=reduced?0:time.current+=Math.min(dt,.05);
  const open=spread.current=reduced?0:flying?1:Math.max(0,spread.current-dt*5);
  const wing=open*open*(3-2*open),sweep=t*36;
  fold(left.current,wing,sweep);fold(right.current,wing,sweep);
  const balance=fan.current=reduced?0:fan.current+(wing-fan.current)*(1-Math.exp(-dt*10));
  tail.current.rotation.x=-.17+.31*balance+.13*wing*Math.sin(sweep-.86)+.044*Math.sin(t*3);
  tail.current.scale.x=1+.6*balance;
  // Three notes, then a listening pause. The head leads the beak.
  const phrase=t%3.45;
  if(singing&&!reduced&&sung.current<3&&t>=[.22,.63,.94][sung.current])stageSound('bird',sung.current++);
  const sound=!singing?0:reduced?.6:(note(phrase,.22,.36)+.76*note(phrase,.63,.24)+note(phrase,.94,.49))*(1-wing);
  const lift=singing?(reduced?.85:note(phrase,0,1.97))*(1-wing):0;
  const glance=Math.tanh(Math.sin(t*2.2)*5)*Math.sin(t*.78);
  torso.current.position.y=3*Math.sin(t*5)+5*lift-28*balance*(1-wing);
  head.current.rotation.set(-.085-.36*lift+.067*Math.sin(t*4.4)-.055*sound,.48*glance*(1-wing),.13*Math.sin(t*3.07)*(1-lift));
  beak.current.rotation.x=.41*sound;
  neck.current.scale.setScalar(1+.12*sound+.025*Math.sin(t*5));
 });
 return <group name="Jory's blackbird" scale={.001}>
  <Part data={parts.feet}/>
  <group ref={torso}>
   <Part data={parts.body}/>
   <group ref={neck} position={[0,241,84]}><Part data={parts.throat}/></group>
   <group ref={head} position={[0,312,91]}>
    <Part data={parts.head}/>
    <group ref={beak} position={[0,-8,68]}><Part data={parts.jaw}/></group>
   </group>
   <group ref={tail} position={[0,174,-130]}><Part data={parts.tail}/></group>
   {[-1,1].map(s=><group key={s} position={[s*83,214,44]} scale-x={s}>
    <group ref={s<0?left:right}><Part data={parts.wing}/></group>
   </group>)}
  </group>
 </group>;
}
