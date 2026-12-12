import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {geo,mat,noRaycast,rand,type Part,type Vec3} from './kit';

// Lay out the existing kit with instance colours. One draw per shape and finish,
// even in a street with hundreds of lintels, tiles, window leads and lights.
const shapes={box:geo.box,stone:geo.rock,stem:geo.cyl,point:geo.cone,ring:new THREE.TorusGeometry(1,.067,6,36),disc:geo.disc};
type Shape=keyof typeof shapes;
type Finish='paint'|'glass'|'metal'|'distant';
type Line={form:Shape;finish:Finish;parts:[string,Part][]};
const lit=new THREE.MeshBasicMaterial({toneMapped:false});
const footfall=new THREE.ShaderMaterial({
 depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,
 vertexShader:'varying vec2 p; void main(){p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 p; void main(){float d=dot(p,p); gl_FragColor=vec4(.014,.025,.045,.66*(1.-smoothstep(0.,1.,sqrt(d))));}'
});
/** A soft floor occlusion under the feet. The directional light draws the long, posed shadow. */
export function Grounding({size=1}:{size?:number}){
 return <mesh position={[0,.012,0]} scale={[size,1,.78*size]} geometry={geo.disc} material={footfall} raycast={noRaycast}/>;
}
export class Layout{
 lines=new Map<string,Line>();
 put(form:Shape,color:string,part:Part,finish:Finish='paint'){
  const id=finish+form;
  let line=this.lines.get(id);
  if(!line){line={form,finish,parts:[]};this.lines.set(id,line);}
  line.parts.push([color,part]);
 }
 box(color:string,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rx=0,rz=0){this.put('box',color,[x,y,z,w,h,d,ry,rx,rz]);}
 stem(color:string,x:number,y:number,z:number,r:number,h:number,tilt=0,rz=0){this.put('stem',color,[x,y,z,r,h,r,0,tilt,rz]);}
 glass(color:string,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rx=0,rz=0){this.put('box',color,[x,y,z,w,h,d,ry,rx,rz],'glass');}
 ring(color:string,x:number,y:number,z:number,r:number,flat=false){this.put('ring',color,[x,y,z,r,r,r,0,flat?-Math.PI/2:0],'metal');}
 rod(color:string,a:Vec3,b:Vec3,r:number){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
  if(len<.001)return;
  this.put('stem',color,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,Math.atan2(-dz,dx),0,-Math.atan2(Math.hypot(dx,dz),dy)]);
 }
}
function Cluster({line}:{line:Line}){
 const mesh=useMemo(()=>{
  const shiny=line.finish==='metal',painted=line.finish==='paint';
  const m=new THREE.InstancedMesh(shapes[line.form],line.finish==='glass'?lit:mat('#ffffff',shiny?.39:.86,shiny?.37:0,line.form==='stone'),line.parts.length);
  const obj=new THREE.Object3D(),col=new THREE.Color();
  line.parts.forEach(([tone,[x,y,z,w,h,d,ry=0,rx=0,rz=0]],i)=>{
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();
   m.setMatrixAt(i,obj.matrix);m.setColorAt(i,col.set(tone).multiplyScalar(.91+.18*rand(i*.61+x+z*9.13)));
  });
  m.receiveShadow=m.castShadow=shiny||painted;m.raycast=noRaycast;m.computeBoundingSphere();return m;
 },[line]);
 useEffect(()=>()=>{mesh.dispose();},[mesh]);
 return <primitive object={mesh}/>;
}
export function SetPieces({layout}:{layout:Layout}){
 return <>{Array.from(layout.lines,([key,line])=><Cluster key={key} line={line}/>)}</>;
}
export function arrange(place:(l:Layout)=>void){const l=new Layout();place(l);return l;}

export const timber='#4a3026',brass='#bc8143',iron='#344050',oak='#92583b',amber='#ffcc79';
export function archway(l:Layout,x:number,y:number,z:number,w:number,h:number,tone:string,depth=.5){
 const r=w/2,b=y+h-r,trim=w*.14;
 for(const k of [-1,1]){
  const X=x+k*(r+trim/2),height=h-r;
  for(let i=0;i<6;i++)l.box(tone,X,y+height*(i+.5)/6,z,trim,height/6-.007,depth);
  for(const Y of [y+.12,b-.09])l.box(tone,X,Y,z,trim+.14,.19,depth+.14);
 }
 for(let i=0;i<13;i++){
  const a=(i+.5)/13*Math.PI,mid=r+trim*.5;
  l.box(i===6?'#aea084':tone,x+Math.cos(a)*mid,b+Math.sin(a)*mid,z,trim+(i===6?.09:0),mid*.245,depth+(i===6?.16:0),0,0,a);
 }
}
/** An illuminated lantern, a stout post and a hood. Light itself is shared across the scene. */
export function lamp(l:Layout,x:number,y:number,z:number,s=1,tone=amber,post=0){
 const base=y+post;
 if(post){l.stem(iron,x,y+post*.5,z,s*.055,post);l.stem('#4a4850',x,y+.14,z,s*.13,.28);l.stem(brass,x,base-.06,z,s*.09,.09);}
 l.stem(iron,x,base+.05*s,z,s*.185,.1*s);
 l.glass(tone,x,base+.255*s,z,s*.199,s*.33,s*.199);
 for(const f of [-1,1])for(const k of [-1,1])l.box(iron,x+f*.109*s,base+.26*s,z+k*.109*s,s*.022,s*.35,s*.022);
 l.stem(brass,x,base+.421*s,z,s*.173,s*.043);l.put('point',iron,[x,base+.53*s,z,.23*s,.18*s,.23*s]);
 l.ring(brass,x,base+.665*s,z,.061*s);
}
export function woodTable(l:Layout,x:number,z:number,w:number,d:number,h=.82){
 for(const i of [-1,1])for(const k of [-1,1]){
  l.box(timber,x+i*(w/2-.1),h/2,z+k*(d/2-.1),.133,h,.133);
  l.box(brass,x+i*(w/2-.1),.097,z+k*(d/2-.1),.15,.07,.15);
 }
 for(let i=0;i<5;i++)l.box(i%3===0?'#854932':oak,x,h-.06,z+d*(i-2)/5,w,.12,d/5-.009);
 l.box(timber,x,h-.17,z,w-.12,.13,d-.14);
}
export function letter(l:Layout,x:number,y:number,z:number,a=0,s=1){
 l.box('#ecdba6',x,y+.012,z,.38*s,.023,.25*s,a);
 l.stem('#ae3125',x,y+.03,z,.046*s,.026);
}
export function volume(l:Layout,x:number,y:number,z:number,color:string,a=0,s=1){
 l.box('#d5bd91',x,y+.067*s,z,.46*s,.096*s,.31*s,a);
 for(const h of [.011,.127])l.box(color,x,y+h*s,z,.49*s,.026*s,.332*s,a);
}
export function flowers(l:Layout,x:number,y:number,z:number,r:number,season='moss'){
 const tones=season==='moss'?['#36583e','#497050','#719447','#57783e']:['#af4731','#c96e1c','#873021','#d7832a'];
 for(let i=0;i<11;i++){
  const a=i*2.4,s=(1-i/19)*r;
  l.put('stone',tones[i%4],[x+r*Math.cos(a)*.68,y+i*r/37,z+r*Math.sin(a)*.65,s*.75,s*.59,s*.8,a],'distant');
  if(i%2)l.put('stone',i%3?'#f0bc53':'#b69add',[x+r*Math.cos(a)*.5,y+r*.52,z+r*Math.sin(a)*.5,.057,.046,.064,a],'distant');
 }
}

/** A torch halo is view dependent. The lamp remains a physical object at every angle. */
export function Halo({at,size=1,color=amber}:{at:Vec3;size?:number;color?:string}){
 const uniforms=useMemo(()=>({glow:{value:new THREE.Color(color)}}),[color]);
 return <mesh position={at} scale={size} renderOrder={4} raycast={noRaycast}>
  <planeGeometry/>
  <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={uniforms}
   vertexShader="varying vec2 pos; void main(){pos=uv-.5;vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);eye.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*eye;}"
   fragmentShader="uniform vec3 glow;varying vec2 pos;void main(){float t=max(0.,1.-length(pos)*2.);gl_FragColor=vec4(glow,.6*t*t*t);}"/>
 </mesh>;
}
export function Flywheel({position,radius,color=brass,reduced,rate=.13,teeth=24}:{position:Vec3;radius:number;color?:string;reduced:boolean;rate?:number;teeth?:number}){
 const wheel=useRef<THREE.Group>(null);
 const parts=useMemo(()=>arrange(l=>{
  for(const n of [1,.76,.24])l.ring(color,0,0,0,n);
  for(let i=0;i<teeth;i++){
   const a=i*Math.PI*2/teeth;
   l.box(color,Math.cos(a)*1.07,Math.sin(a)*1.07,0,.15,Math.PI/teeth,.13,0,0,a);
   if(i%4===0)l.box(color,Math.cos(a)*.58,Math.sin(a)*.58,0,.76,.08,.1,0,0,a);
  }
  l.stem('#5c4134',0,0,0,.17,.3,Math.PI/2);l.stem('#ffc564',0,0,.16,.08,.05,Math.PI/2);
 }),[teeth,color]);
 useFrame((_,dt)=>{if(wheel.current&&!reduced)wheel.current.rotation.z+=dt*rate;});
 return <group position={position} scale={radius} ref={wheel}><SetPieces layout={parts}/></group>;
}

/** The horizon, clouds and the glint on the water track the viewing ray. There
 * is no camera-facing scenic image. The same land can be viewed from both banks. */
export function Sky({reduced,dawn=false}:{reduced:boolean;dawn?:boolean}){
 const u=useMemo(()=>({time:{value:0},dawn:{value:dawn?1:0}}),[dawn]);
 useFrame((_,dt)=>{if(!reduced)u.time.value+=Math.min(dt,.05);});
 return <mesh raycast={noRaycast} renderOrder={-100}>
  <sphereGeometry args={[104,36,24]}/>
  <shaderMaterial uniforms={u} side={THREE.BackSide} depthWrite={false} vertexShader={`
   varying vec3 p;
   void main(){p=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `} fragmentShader={`
   varying vec3 p;
   uniform float time,dawn;
   float hash(vec2 a){vec3 q=fract(vec3(a.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noise(vec2 a){vec2 f=fract(a);f=f*f*(3.-2.*f);vec2 i=floor(a);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    vec3 v=normalize(p);vec3 sun=normalize(vec3(-.415,.138,-1.));float d=length(v-sun);
    vec2 q=vec2(v.x*7.+time*.016+v.z*2.,v.y*17.+v.x*4.1);
    float cloud=noise(q)*.5+noise(q*2.7)*.29+noise(q*5.5)*.14+noise(q*11.)*.07;
    vec3 top=mix(vec3(.036,.132,.304),vec3(.32,.63,.84),dawn);
    vec3 low=mix(vec3(1.,.522,.32),vec3(1.,.8,.54),dawn);
    vec3 c=mix(low,top,smoothstep(.012,.27,v.y+.089*cloud));
    c+=vec3(.61,.32,.138)*exp(-d*4.1)+vec3(1.,.87,.55)*.62*(1.-smoothstep(.064,.067,d));
    c=mix(c,mix(vec3(.151,.233,.385),vec3(.87,.74,.68),dawn)+vec3(.53,.28,.15)*exp(-d*4.5),smoothstep(.46,.65,cloud)*.87);
    gl_FragColor=vec4(c,1.);
   }`}/>
 </mesh>;
}
export function Water({y=-.56,reduced,color='#15545e',gold=false}:{y?:number;reduced:boolean;color?:string;gold?:boolean}){
 const uniforms=useMemo(()=>({time:{value:0},base:{value:new THREE.Color(color)},shine:{value:new THREE.Color(gold?'#ffae5d':'#71e7df')}}),[color,gold]);
 useFrame((_,dt)=>{if(!reduced)uniforms.time.value+=Math.min(.05,dt);});
 return <mesh position={[0,y,0]} rotation-x={-Math.PI/2} raycast={noRaycast}>
  <planeGeometry args={[112,112,1,1]}/>
  <shaderMaterial uniforms={uniforms} vertexShader={`
   varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
  `} fragmentShader={`
   varying vec3 p;uniform vec3 base,shine;uniform float time;
   void main(){
    vec2 q=p.xz;float t=time*.8;
    float a=sin(q.x*3.6+t+cos(q.y*7.+t)*1.6)+sin(q.y*11.8+t+sin(q.x*4.2));
    float n=sin(10.*q.y-t*1.34+sin(5.5*q.x+.8*t))*sin(q.x*2.1+q.y*4.9-t);
    float glitter=smoothstep(1.55,2.05,a+.54*n);
    vec3 ray=normalize(cameraPosition-p);float f=pow(1.-abs(ray.y),2.);
    float path=pow(max(0.,dot(normalize(ray.xz),normalize(vec2(.38,1.)))),18.);
    float center=exp(-.004*dot(q,q));
    vec3 c=base*(.79+.14*a+.22*n+.58*f);
    c+=shine*((glitter*.66+.032)*(.22+path+f)+.13*f*path);
    c=mix(vec3(.12,.184,.256),c,.46+.54*center);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}/>
 </mesh>;
}

/** The same white post bird returns at each stop, still carrying its red tie. */
const pigeon=arrange(l=>{
 for(const i of [-1,1]){
  l.rod('#cf7f49',[i*.069,.009,.02],[i*.068,.18,0],.018);
  l.rod('#cf7f49',[i*.069,.017,0],[i*.083,.012,.109],.016);
  l.stem('#db3425',-.066,.077,.009,.028,.061);
 }
 l.put('stone','#e4dfcd',[0,.212,-.014,.155,.163,.258,0,-.22]);
 for(const i of [-1,1])l.put('stone','#acbaca',[.119*i,.236,-.072,.069,.111,.22,0,-.28]);
 l.box('#dee1e4',0,.226,-.31,.191,.051,.28,0,.27);
 l.put('stone','#669c9c',[0,.33,.15,.122,.147,.119]);
 l.put('stone','#fbf1d9',[0,.462,.2,.113,.117,.109]);
 for(const i of [-1,1])l.put('stone','#231428',[i*.089,.473,.254,.021,.024,.021]);
 l.put('point','#c57938',[0,.441,.33,.046,.127,.043,0,Math.PI/2]);
});
export function PostBird({at,reduced}:{at:Vec3;reduced:boolean}){
 const bird=useRef<THREE.Group>(null);
 useFrame(({clock})=>{
  if(!bird.current)return;
  const t=reduced?0:clock.elapsedTime;
  bird.current.rotation.x=.038*Math.pow(Math.sin(t*1.74),10);
  bird.current.rotation.y=.56+.17*Math.sin(2*t);
 });
 return <group position={at} ref={bird} scale={1.24}><SetPieces layout={pigeon}/></group>;
}
