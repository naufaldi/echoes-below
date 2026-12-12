import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Sparkles} from '@react-three/drei';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Halo} from './rooms/SetPieces';
import {geo,noRaycast,rand} from './rooms/kit';

// Bake colour and placement once. Stone, split wood and enamel share a draw,
// while the coals and fissures keep their own heat in the shade.
function paint(g:THREE.BufferGeometry,tone:string|((x:number,y:number,z:number)=>string)){
 const geometry=g.index?g.toNonIndexed():g,p=geometry.getAttribute('position'),c=new THREE.Color(),rgb=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)c.set(typeof tone==='string'?tone:tone(p.getX(i),p.getY(i),p.getZ(i))).toArray(rgb,i*3);
 return geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
}
function hearth(){
 const solid=[paint(new THREE.CylinderGeometry(.405,.425,.062,22),'#282022').translate(0,.024,0)],hot:THREE.BufferGeometry[]=[],shadows:THREE.BufferGeometry[]=[];
 for(let i=0;i<11;i++){
  const a=i*2*Math.PI/11,r=.405+.026*rand(i),h=.071+.044*rand(29+i);
  const stone=geo.rock.clone().scale(.099+.032*rand(i+3),h,.127+.024*rand(i+5)).rotateX(i*.52).rotateY(-a);
  solid.push(paint(stone,['#52494b','#69605b','#544e4b','#6d5749'][i%4]).translate(r*Math.cos(a),h*.66,r*Math.sin(a)));
 }
 for(let i=0;i<43;i++){
  const a=i*2.4,r=.31*Math.sqrt(i/43),x=r*Math.cos(a),z=r*Math.sin(a),w=.035+rand(i)*.036;
  hot.push(paint(geo.rock.clone(),['#bc3116','#ff6d11','#e7410e','#ffae26'][i%4]).scale(w,.03,w).translate(x,.077,z));
  solid.push(paint(geo.rock.clone(),'#39211d').scale(w*.83,.026,w*.84).rotateY(i).translate(x,.098,z));
 }
 // The bark darkens toward the heart. Ringed cut ends face the party.
 function log(x:number,y:number,z:number,a:number,length:number,r:number){
  const place=(g:THREE.BufferGeometry)=>g.rotateX(Math.PI/2).rotateY(a).translate(x,y,z);
  const bark=paint(new THREE.CylinderGeometry(r,r*1.08,length,10,6),(_,h,b)=>
   Math.abs(h)<length*.24?'#23181a':b<0?'#4c2b20':'#754330');
  solid.push(place(bark));
  for(const s of [-1,1]){
   for(const [scale,color] of [[.81,'#b77b47'],[.6,'#754125'],[.44,'#cf9257'],[.19,'#5e341e']] as const){
    const grain=new THREE.CylinderGeometry(scale*r,scale*r,.004,10).translate(0,s*(length*.5+.008*(1-scale)),0);
    solid.push(place(paint(grain,color)));
   }
   const split=new THREE.TorusGeometry(r*1.055,.004,4,10,3.85).rotateZ(-1.85).rotateX(-Math.PI/2).translate(0,s*length*.253,0);
   hot.push(place(paint(split,'#e95817')));
  }
 }
 log(-.129,.147,.012,.18,.589,.068);
 log(.129,.15,-.015,.21,.603,.072);
 log(.008,.27,-.037,1.42,.612,.059);

 // Two cups by the fire, a third set apart for the last watch. All three
 // sit beyond the selectable ring and in front of the wayfarer's shelter.
 function cup(x:number,z:number,a:number,enamel:string){
  const place=(g:THREE.BufferGeometry)=>g.rotateY(a).translate(x,0,z);
  const shade=new THREE.RingGeometry(.001,1,18,4),p=shade.getAttribute('position'),rgba=[];
  for(let i=0;i<p.count;i++){
   const radius=Math.hypot(p.getX(i),p.getY(i));
   rgba.push(.012,.006,.005,.88*(1-THREE.MathUtils.smoothstep(radius,.24,1)));
  }
  shade.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  shadows.push(shade.rotateX(-Math.PI/2).scale(.14,1,.126).translate(x,.003,z));
  const bowl=[[0,0],[.062,0],[.069,.012],[.078,.133],[.08,.146],[.07,.146],[.063,.025],[0,.025]].map(([r,h])=>new THREE.Vector2(r,h));
  const body=paint(new THREE.LatheGeometry(bowl,18),(u,h,v)=>Math.hypot(u,v)<.071&&h>.02?'#3b2723':enamel);
  solid.push(place(body));
  for(const [r,h] of [[.078,.145],[.077,.121],[.069,.014]]){
   const rim=new THREE.TorusGeometry(r,h>.14?.008:.004,5,18).rotateX(Math.PI/2).translate(0,h,0);
   solid.push(place(paint(rim,h>.14?'#ffe1a5':'#c79551')));
  }
  solid.push(place(paint(new THREE.TorusGeometry(.038,.011,6,14).scale(1,1.16,1).translate(.085,.08,0),'#e3b168')));
 }
 cup(.27,.81,2.85,'#3f7983');cup(.54,.695,.27,'#944537');cup(.925,.608,-.24,'#36566d');
 return {solid:mergeGeometries(solid),hot:mergeGeometries(hot),shadow:mergeGeometries(shadows)};
}

// Swept, tapering sections give each tongue its own bend from every camera angle.
// UV stores a phase and height. The shader leaves the foot fixed to the embers.
function tongues(){
 const xyz:number[]=[],uv:number[]=[],indices:number[]=[],sides=9;
 const radii=[.43,.88,1,.81,.56,.35,.195,.084,0];
 function curl(x:number,z:number,height:number,r:number,lean:number,drift:number,phase:number){
  const first=xyz.length/3;
  radii.forEach((width,i)=>{
   const t=i/(radii.length-1),sway=Math.sin(t*2*Math.PI)*height*.075;
   const cx=x+lean*t+sway*Math.cos(phase),cz=z+drift*t+sway*Math.sin(phase);
   for(let j=0;j<(width?sides:1);j++){
    const a=2*Math.PI*j/sides+t*.48;
    xyz.push(cx+width*r*Math.cos(a),.121+t*height,cz+width*r*.86*Math.sin(a));
    uv.push(phase,t);
    if(!width)continue;
    const v=first+i*sides+j,next=first+i*sides+(j+1)%sides;
    if(!radii[i+1])indices.push(v,first+(i+1)*sides,next);
    else indices.push(v,v+sides,next,next,v+sides,next+sides);
   }
  });
 }
 curl(-.038,-.018,.811,.168,.115,-.033,.2);
 curl(.106,-.065,.598,.122,.12,.053,1.6);
 curl(-.13,.025,.552,.112,-.084,-.046,3.08);
 curl(.032,.108,.495,.111,-.072,.074,5.54);
 curl(.149,.088,.346,.073,.061,.039,4.45);
 curl(-.117,-.102,.408,.094,.036,-.089,2.41);
 curl(-.137,.119,.289,.079,-.035,.052,5.01);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 return g;
}
const vertexShader=`
 uniform float beat;
 varying float rise;
 varying vec3 eye, surface;
 void main(){
  rise=uv.y;
  float a=beat*5.6+uv.x-rise*4.2;
  vec3 p=position;
  p.xz+=rise*rise*vec2(.049*sin(a),.035*cos(a*.93+uv.x));
  p.y+=rise*(.04*sin(a*1.33)+.017*sin(beat*11.+uv.x));
  vec4 view=modelViewMatrix*vec4(p,1.);
  eye=-view.xyz;
  surface=normalMatrix*normal;
  gl_Position=projectionMatrix*view;
 }`;
const fragmentShader=`
 varying float rise;
 varying vec3 eye, surface;
 void main(){
  float rim=1.-max(0.,dot(normalize(surface),normalize(eye)));
  float edge=smoothstep(.18,1.05,rise+.51*rim);
  vec3 core=mix(vec3(1.,.96,.51),vec3(1.,.56,.029),smoothstep(.01,.54,edge));
  vec3 fire=mix(core,vec3(1.,.082,.004),smoothstep(.45,1.,edge));
  gl_FragColor=vec4(fire,1.);
  #include <colorspace_fragment>
 }`;

export default function CampHearth({reduced}:{reduced:boolean}){
 const {solid,hot,shadow,flame,uniforms}=useMemo(()=>({...hearth(),flame:tongues(),uniforms:{beat:{value:0}}}),[]);
 const fire=useRef<THREE.ShaderMaterial>(null);
 useEffect(()=>()=>{solid.dispose();hot.dispose();shadow.dispose();flame.dispose();},[solid,hot,shadow,flame]);
 // R3F copies each uniform into the material. Reset its live value on a motion change.
 useFrame(({clock})=>{if(fire.current)fire.current.uniforms.beat.value=reduced?0:clock.elapsedTime;});
 return <>
  <mesh geometry={solid} receiveShadow raycast={noRaycast}><meshStandardMaterial vertexColors roughness={.77}/></mesh>
  <mesh geometry={hot} raycast={noRaycast}><meshBasicMaterial vertexColors toneMapped={false}/></mesh>
  <mesh geometry={flame} raycast={noRaycast}><shaderMaterial ref={fire} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} toneMapped={false}/></mesh>
  <mesh geometry={shadow} raycast={noRaycast}><meshBasicMaterial vertexColors transparent depthWrite={false} toneMapped={false}/></mesh>
  <Halo at={[0,.422,0]} size={2.153} color="#ff912b"/>
  {!reduced&&<Sparkles count={16} color="#ffb450" scale={[.64,1.12,.64]} position={[0,.884,0]} size={3.1} speed={.68}/>}
  <pointLight position={[0,1.2,0]} color="#ffac58" intensity={12} distance={7}/>
 </>;
}
