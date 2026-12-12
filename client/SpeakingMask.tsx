import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {arrange,SetPieces,Halo,brass} from './rooms/SetPieces';

const stand=arrange(l=>{
 for(const y of [.052,.521,.714])l.stem(brass,0,y,0,.311,.052);
 l.stem('#253450',0,.362,0,.254,.71);
 l.box('#9f7554',0,1.121,-.105,.046,.833,.055);
 l.ring(brass,0,1.201,-.079,.485);
 l.ring('#39627b',0,1.201,-.073,.544);
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,r=.522;
  l.box(j%4===0?'#eab64f':'#835545',Math.cos(a)*r,1.201+Math.sin(a)*r,-.073,j%4===0?.126:.068,.024,.048,0,0,a);
 }
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5;
  l.rod('#bc875c',[.259*Math.cos(a),.165,.259*Math.sin(a)],[.259*Math.cos(a),.51,.259*Math.sin(a)],.021);
 }
 l.put('stone','#52b7bb',[0,.324,.269,.075,.106,.053]);
});
const clamp=THREE.MathUtils.smoothstep;
const chalk=new THREE.Color('#f4dbb3'),gilt=new THREE.Color('#cc8538'),ink=new THREE.Color('#201832'),wash=new THREE.Color('#9c584a');
/** Carve the two sides along a shared, irregular seam. The eyes and gilding
 * follow the cheekbones, so the mask keeps its shape when the player orbits. */
function carve(side:number){
 const positions:number[]=[],colors:number[]=[],index:number[]=[],color=new THREE.Color();
 const n=48,h=80;
 for(let j=0;j<=h;j++){
  const v=(j/h-.5)*Math.PI,y=Math.sin(v),w=Math.cos(v);
  const seam=.058*Math.sin(9*y)+.032*Math.sin(19*y);
  for(let i=0;i<=n;i++){
   const u=i/n*Math.PI*side;
   const x=w*(Math.sin(u)+seam*Math.max(0,1-Math.abs(u)*2.9)),a=Math.abs(x);
   const bump=(dx:number,dy:number,rx:number,ry:number)=>Math.exp(-(((a-dx)/rx)**2+((y-dy)/ry)**2));
   const eye=bump(.414,.137,.29,.183),nose=bump(0,-.065,.124,.365),cheek=bump(.525,-.133,.226,.236);
   const brow=bump(.422,.31,.314,.092),chin=bump(0,-.73,.316,.211);
   const lid=Math.abs(y-(.123+.063*(a-.354)+.041*Math.cos((a-.441)*9.51)))/.063+((a-.441)/.255)**2;
   const lips=((y+.41+.026*Math.cos(12*a))/.043)**2+(a/.236)**2;
   const front=clamp(Math.cos(u),.02,.411);
   const relief=-.281*eye+.142*cheek+.073*brow+.463*nose+.287*bump(0,-.182,.148,.104)+.137*bump(.136,-.19,.081,.072)
    +.162*chin+.141*bump(0,-.395,.351,.181)-.099*clamp(1-lips,0,1)-.091*clamp(1-lid,0,.61);
   positions.push(.336*x*(.747+.253*clamp(y,-.86,.042)),1.218+.426*y,.191*(Math.cos(u)*w+front*relief));
   color.copy(chalk).lerp(wash,.45*eye+.24*cheek+.27*bump(0,-.188,.222,.081));
   if(a>.258&&a<.709&&Math.abs(y-(.35-.104*((a-.399)/.362)**2))<.028)color.lerp(gilt,.91);
   if(y>.666-.244*a||Math.abs(y-(.617-.243*a))<.023||Math.abs(x)+Math.abs(y-.558)*.69<.096)color.copy(gilt);
   if(lid<1.63)color.lerp(gilt,.685);
   if(lid<1.11||lips<1.15||bump(.103,-.221,.044,.031)>.53)color.copy(ink);
   if(i===0)color.multiplyScalar(.439);
   colors.push(color.r,color.g,color.b);
   if(i<n&&j<h){
    const a=j*(n+1)+i,b=a+n+1;
    if(side===1)index.push(a,a+1,b,b,a+1,b+1);
    else index.push(a,b,a+1,b,b+1,a+1);
   }
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.setIndex(index);geo.computeVertexNormals();
 return geo;
}
export default function SpeakingMask({broken,reduced}:{broken:boolean;reduced:boolean}){
 const parts=useMemo(()=>[carve(-1),carve(1)],[]);
 const portrait=useRef<THREE.Group>(null);
 useFrame(({clock})=>{
  const group=portrait.current;if(!group)return;
  const t=reduced||broken?0:clock.elapsedTime;
  group.rotation.y=.115*Math.sin(t*1.97);
  group.position.y=.024*Math.sin(t*3.1);
 });
 return <group rotation-y={.513}>
  <SetPieces layout={stand}/>
  <group ref={portrait}>
   {parts.map((geometry,i)=><mesh key={i} geometry={geometry} position={broken?[i?.048:-.037,i?-.053:.012,0]:[0,0,0]} rotation-y={broken?(i?-.24:.182):0} castShadow>
    <meshStandardMaterial vertexColors roughness={.416} metalness={.148} side={THREE.DoubleSide}/>
   </mesh>)}
  </group>
  {!broken&&<Halo at={[0,1.195,-.199]} color="#8094ff" size={2.471}/>}
 </group>;
}