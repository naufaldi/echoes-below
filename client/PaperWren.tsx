import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,DoubleSide,type Group} from 'three';
import type {Journey} from '../shared/journey';
import type {Vec3} from './rooms/kit';

type Wing=Journey['paperWing'];
type Face=(color:string,a:Vec3,b:Vec3,c:Vec3)=>void;
const ivory='#fff4c6',paper='#f8d891',shade='#bb7b49',edge='#784532',blue='#125769',teal='#38aba2',wax='#b83132',ink='#191b30';

// Triangular folds share a single vertex-colour draw per moving part.
// Local +Z points towards the beak, the wing roots are at the shoulders.
function fold(part:'body'|'head'|'tail'|'wing',mark:Wing){
 const vertices:number[]=[],colors:number[]=[];
 const face:Face=(tone,a,b,c)=>{
  const color=new Color(tone);
  vertices.push(...a,...b,...c);
  for(let n=0;n<3;n++)colors.push(color.r,color.g,color.b);
 };
 if(part==='wing'){
  const shoulder:Vec3=[0,0,.096],tip:Vec3=[.594,.104,-.25],elbow:Vec3=[.291,.057,.084],root:Vec3=[0,0,-.16];
  const ridge:Vec3=[.269,.116,-.102],trailing:Vec3=[.36,.031,-.289],fold:Vec3=[.17,-.01,-.254];
  face(ivory,shoulder,elbow,ridge);face(paper,shoulder,ridge,root);
  face(ivory,ridge,elbow,tip);face('#ffdc8f',ridge,tip,trailing);
  face(shade,ridge,trailing,fold);face(ivory,root,ridge,fold);
  face(blue,tip,[.403,.034,-.235],[.476,.001,-.354]);face(teal,trailing,ridge,[.476,.001,-.354]);
  face(blue,fold,[.244,-.012,-.337],ridge);
  // Postal stripe folds over the leading edge, the map appears only once drawn.
  face(teal,[.361,.073,.011],[.477,.09,-.112],[.35,.098,-.091]);
  face(blue,[.361,.073,.011],[.35,.098,-.091],[.286,.06,.082]);
  if(mark==='map'){
   face(blue,[.09,.046,.025],[.225,.088,-.074],[.18,.084,-.01]);
   face(wax,[.17,.088,-.032],[.21,.099,-.036],[.194,.102,.006]);
  }
 }else for(const s of [-1,1]){
  if(part==='body'){
   const breast:Vec3=[0,.031,.212],keel:Vec3=[0,-.114,.034],back:Vec3=[0,.114,-.081],hip:Vec3=[s*.129,.01,-.104],rump:Vec3=[0,.024,-.256],chest:Vec3=[s*.104,.024,.118];
   face(ivory,breast,back,chest);face(paper,back,chest,hip);face(shade,hip,rump,keel);
   face(ivory,chest,breast,keel);face(paper,chest,keel,hip);face(blue,hip,rump,back);
   face(teal,[s*.113,.028,.123],[s*.133,.013,-.106],[s*.05,-.077,.016]);
   face(edge,[s*.036,-.081,.02],[s*.062,-.146,-.045],[s*.052,-.087,-.076]);
   face(shade,[s*.052,-.136,-.06],[s*.06,-.144,.037],[s*.081,-.144,-.029]);
  }else if(part==='head'){
   const crown:Vec3=[0,.151,0],nape:Vec3=[0,.046,-.137],jaw:Vec3=[0,-.076,.035],bill:Vec3=[0,.047,.153],cheek:Vec3=[s*.119,.032,.022],brow:Vec3=[s*.076,.102,.086];
   face(ivory,crown,nape,cheek);face(paper,cheek,nape,jaw);face(ivory,cheek,brow,crown);
   face(ivory,crown,bill,brow);face(paper,cheek,brow,bill);face(ivory,cheek,bill,jaw);
   face(blue,crown,[s*.062,.156,-.162],[s*.062,.101,-.03]);
   face(teal,[s*.062,.156,-.162],nape,[s*.062,.101,-.03]);
   face('#e98627',[0,.068,.124],[s*.051,.042,.111],[0,.017,.265]);
   face(edge,[0,-.009,.102],[s*.051,.042,.111],[0,.017,.265]);
  }else{
   face(blue,[0,0,.062],[s*.096,0,-.017],[s*.149,.008,-.336]);
   face(teal,[0,0,.062],[s*.149,.008,-.336],[0,.052,-.207]);
   face(ivory,[0,.052,-.207],[s*.149,.008,-.336],[s*.074,.056,-.328]);
  }
 }
 return [new Float32Array(vertices),new Float32Array(colors)];
}
function Paper({part,mark}:{part:Parameters<typeof fold>[0];mark?:Wing}){
 const [points,colors]=useMemo(()=>fold(part,mark),[part,mark]);
 return <mesh castShadow>
  <bufferGeometry onUpdate={g=>g.computeVertexNormals()}>
   <bufferAttribute attach="attributes-position" args={[points,3]}/>
   <bufferAttribute attach="attributes-color" args={[colors,3]}/>
  </bufferGeometry>
  <meshStandardMaterial side={DoubleSide} vertexColors roughness={.82} flatShading/>
 </mesh>;
}

/** Pip is a messenger, never a combatant. No additional canvas or animation timer.
 * Each downstroke lifts the chest. The head stabilises while the tail follows. */
export default function PaperWren({at,mark,reduced,size=1,turn=-.89}:{at:Vec3;mark?:Wing;reduced:boolean;size?:number;turn?:number}){
 const body=useRef<Group>(null),left=useRef<Group>(null),right=useRef<Group>(null),head=useRef<Group>(null),tail=useRef<Group>(null);
 const since=useRef(0);
 useFrame((_,dt)=>{
  if(reduced||!body.current||!left.current||!right.current||!head.current||!tail.current)return;
  const t=since.current+=Math.min(.05,dt),beat=t*18.2+.44*Math.sin(t*3);
  const bank=Math.sin(t*1.68),lift=Math.sin(beat);
  body.current.position.set(.138*bank,-.024*Math.sin(beat-.42)+.098*Math.sin(t*2.62),.072*Math.cos(t*1.68));
  body.current.rotation.set(.066*Math.cos(beat)-.075,.17*bank,-.105*bank);
  left.current.rotation.z=right.current.rotation.z=.34+.71*lift;
  left.current.rotation.x=right.current.rotation.x=-.13*Math.cos(beat);
  head.current.rotation.set(.043-.065*Math.cos(beat)+.126*Math.sin(t*3.4),.27*Math.sin(t*2.02),.133*bank);
  tail.current.rotation.x=.45+.14*Math.sin(beat-.97);
 });
 return <group position={at} rotation-y={turn} scale={size}>
  <group ref={body} key={reduced?'still':'flying'} name="Pip">
   <Paper part="body"/>
   <group ref={tail} position={[0,.038,-.213]} rotation-x={.45}><Paper part="tail"/></group>
   {([-1,1] as const).map(s=><group key={s} position={[s*.097,.054,.004]} scale-x={s}>
    <group ref={s<0?left:right} rotation-z={.64}><Paper part="wing" mark={mark}/></group>
   </group>)}
   <group ref={head} position={[0,.11,.125]}>
    <Paper part="head"/>
    {[-1,1].map(s=><mesh key={s} position={[s*.097,.062,.059]}>
     <sphereGeometry args={[.026,10,8]}/><meshStandardMaterial color={ink} roughness={.14}/>
    </mesh>)}
   </group>
   <mesh position={[0,-.007,.184]} rotation-x={1.16}>
    <cylinderGeometry args={[.048,.048,.033,10]}/><meshStandardMaterial color={wax} roughness={.45}/>
   </mesh>
   {mark==='thread'&&<mesh position={[-.06,-.13,-.03]} rotation={[.14,0,.24]}>
    <torusGeometry args={[.075,.009,5,28]}/><meshStandardMaterial color="#ec3627"/>
   </mesh>}
  </group>
 </group>;
}
