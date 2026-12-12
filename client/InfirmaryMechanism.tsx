import {useMemo,useRef} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
import {Sparkles} from '@react-three/drei';
import type {Scene} from '../shared/types';
import {Halo,SetPieces,arrange,iron,brass,timber} from './rooms/SetPieces';
import {rand} from './rooms/kit';

const frame=arrange(l=>{
 for(const x of [-1.116,1.116]){
  for(const z of [-.494,.494]){
   l.box('#684230',x,-.269,z,.116,.776,.117);
   l.stem(brass,x,.162,z,.097,.086);
   l.box('#807263',x,-.595,z,.152,.126,.151);
  }
  l.rod('#684230',[x,.145,-.494],[x,.145,.494],.046);
  l.box('#99513c',x,.005,0,.056,.142,.947);
 }
 for(const z of [-.52,.52]){
  l.box(timber,0,-.208,z,2.187,.204,.085);
  for(const x of [-.9,-.764,.763,.891])l.box(brass,x,-.201,z,.06,.213,.103);
 }
 l.box('#787969',0,-.201,0,2.184,.147,1.041);
 l.box('#ded1b3',0,-.062,0,2.132,.123,.999);
 l.box('#e8e4dd',-.846,.068,.046,.382,.131,.811,.044,.018,.172);
 for(const x of [.356,.392,.655,.691])l.box('#9a4838',x,.008,0,.019,.015,1.01);
});
const medicines=arrange(l=>{
 l.box('#563c2e',0,.137,0,.537,.259,.376);
 l.box('#85502e',0,.273,0,.586,.057,.399);
 for(const x of [-.16,.16]){
  l.box(brass,x,.271,0,.03,.076,.425);
  l.box(brass,x,.133,.189,.03,.227,.024);
 }
 l.box('#eddcc1',0,.307,0,.161,.015,.054);
 l.box('#eddcc1',0,.308,0,.056,.015,.211);
 l.box('#ecc58e',0,.179,.207,.052,.082,.051);
});
const drain=arrange(l=>{
 l.stem(iron,0,.503,0,.154,.997);
 for(const y of [.041,.216,.766,.964])l.stem(brass,0,y,0,.186,.064);
 l.rod(iron,[0,.067,0],[-2.303,.067,-.291],.096);
 l.ring('#6d7972',-2.302,.025,-.291,.359,true);
 for(let i=0;i<7;i++)l.box('#434955',-2.302+(i-3)*.076,.052,-.291,.038,.065,.632);
});
const handle=arrange(l=>{
 l.ring('#b47541',0,0,0,.385);
 l.ring('#ffbb74',0,0,0,.12);
 for(let i=0;i<3;i++)l.box('#b5743e',0,0,0,.077,.726,.048,0,0,i*Math.PI/3);
 l.stem('#713e2b',0,.331,.087,.054,.247,Math.PI/2);
});

// A thin animated surface. No second camera or refraction pass over the whole room.
const glass=new THREE.SphereGeometry(1,44,26);
function SuspendedWater({reduced}:{reduced:boolean}){
 const time=useMemo(()=>({t:{value:0}}),[]);
 useFrame(({clock})=>{if(!reduced)time.t.value=clock.elapsedTime;});
 return <group position={[-3,3.149,-2]}>
  <mesh geometry={glass} scale={[1.825,1.636,.886]} renderOrder={2}>
   <shaderMaterial uniforms={time} transparent depthWrite={false}
    vertexShader={`uniform float t; varying vec3 loc; varying float rim;
    void main(){
     loc=position;
     float lift=.033*sin(8.*position.x+t)*sin(6.*position.y-.8*t);
     vec3 shell=mix(position,sign(position)*pow(abs(position),vec3(.51)),.6)+normal*lift;
     vec4 v=modelViewMatrix*vec4(shell,1.);
     rim=pow(1.-abs(dot(normalize(normalMatrix*normal),-normalize(v.xyz))),2.);
     gl_Position=projectionMatrix*v;
    }`}
    fragmentShader={`uniform float t;varying vec3 loc;varying float rim;
    void main(){
     float a=loc.y+.041*sin(12.*loc.x-t)+.018*sin(17.*loc.z+.87*t);
     float shine=pow(.5+.5*cos(52.*a+2.31*t),9.)*.18;
     vec3 base=mix(vec3(.016,.168,.313),vec3(.13,.792,.829),1.-loc.y*.46);
     gl_FragColor=vec4(base+rim*.73+shine,.113+.31*rim+shine*.44);
     #include <colorspace_fragment>
    }`}/>
  </mesh>
  <Halo at={[.228,-.309,-1.196]} color="#39ceed" size={5.193}/>
  <pointLight position={[-.696,1.169,.674]} color="#65e7ff" intensity={4.33} distance={4.27}/>
  {!reduced&&<Sparkles count={59} position={[0,-.091,0]} color="#b7fffd" scale={[2.687,2.786,1.899]} opacity={.773} size={3.44} speed={.5}/>}
 </group>;
}

const spilled=arrange(l=>{
 for(let i=0;i<17;i++){
  const x=Math.cos(i*2.414)*(1+rand(i)),z=Math.sin(i*2.414)*(1+rand(i+64)),a=i*3.77;
  l.stem(i%2?'#407d79':'#9e6330',x,.056,z,.057,.141,Math.PI/2,a);
  l.stem('#e4bd87',x,.056,z+.077,.039,.033,Math.PI/2,a);
 }
});
/** The server reveals the drainage and medicine outcomes after the choice. */
export default function InfirmaryMechanism({state,reduced}:{state:NonNullable<Scene['infirmary']>;reduced:boolean}){
 const y=state.drained?.658:2.1,cot=useRef<THREE.Group>(null),wheel=useRef<THREE.Group>(null);
 const start=useRef({y,turn:state.drained?1.23:0});
 useFrame((_,dt)=>{
  const ease=reduced?1:1-Math.exp(-dt*4.5);
  if(cot.current)cot.current.position.y+=(y-cot.current.position.y)*ease;
  if(wheel.current)wheel.current.rotation.z+=((state.drained?1.23:0)-wheel.current.rotation.z)*ease;
 });
 return <group>
  <group userData={{blocksLabels:true}}>
   <group position={[-3,start.current.y,-2]} ref={cot}>
    <SetPieces layout={frame}/>
    {!state.spilled&&<group position={[.716,0,-.052]}><SetPieces layout={medicines}/></group>}
   </group>
   {state.braced&&[-4.116,-1.884].map(x=><mesh key={x} position={[x,(y-.172)/2,-2]}><cylinderGeometry args={[.027,.027,y-.172,6]}/><meshStandardMaterial color="#cb995a"/></mesh>)}
   <group position={[-1,0,-1.7]}>
    <SetPieces layout={drain}/>
    <group position={[0,.849,.178]} rotation-x={-.268} rotation-z={start.current.turn} ref={wheel}><SetPieces layout={handle}/></group>
   </group>
   {state.spilled&&<group position={[-3,0,-2]}><SetPieces layout={spilled}/></group>}
  </group>
  {!state.drained&&<SuspendedWater reduced={reduced}/>}
 </group>;
}
