import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Bone,BufferGeometry,Color,Euler,Float32BufferAttribute,MeshStandardMaterial,Skeleton,SkinnedMesh,Sphere,Uint16BufferAttribute,Vector3} from 'three';

type Vec=[number,number,number];
type Ring=[y:number,rx:number,rz:number,z?:number,x?:number];
type Tint=string|((x:number,y:number,z:number)=>string);
const rust='#be5927',toffee='#e49748',brown='#6a3020',cream='#ffedc9',mud='#61402c',ink='#231524',gold='#f8bd50';
const {sin,cos,PI}=Math;

// One mesh and one palette for the whole spaniel. Each ring is an oval across
// the coat, in the local space of a joint. Taper either end to a single point.
function spaniel(){
 const bones:Bone[]=[],points:number[]=[],colours:number[]=[],joints:number[]=[],weights:number[]=[],faces:number[]=[];
 const dye=new Color(),p=new Vector3(),origin=new Vector3(),turn=new Euler();
 function joint(name:string,parent?:Bone,x=0,y=0,z=0){
  const b=new Bone();b.name=name;b.position.set(x,y,z);parent?.add(b);bones.push(b);return b;
 }
 function coat(b:Bone,tint:Tint,rings:Ring[],at:Vec=[0,0,0],rotation:Vec=[0,0,0],n=10){
  const id=bones.indexOf(b);
  b.getWorldPosition(origin);turn.set(...rotation);
  let prev=0,tip=false;
  rings.forEach(([y,rx,rz,z=0,x=0],k)=>{
   const start=points.length/3;
   for(let i=0;i<(rx?n:1);i++){
    const a=i*2*PI/n;
    p.set(x+rx*sin(a),y,z+rz*cos(a));
    dye.set(typeof tint==='string'?tint:tint(p.x,p.y,p.z));
    p.applyEuler(turn).add(origin);
    points.push(p.x+at[0],p.y+at[1],p.z+at[2]);colours.push(dye.r,dye.g,dye.b);
    joints.push(id,0,0,0);weights.push(1,0,0,0);
   }
   if(k)for(let i=0;i<n;i++){
    const next=(i+1)%n;
    if(!tip)faces.push(prev+i,prev+next,rx?start+i:start);
    if(rx)faces.push(tip?prev:prev+next,start+next,start+i);
   }
   prev=start;tip=!rx;
  });
 }
 function oval(b:Bone,tint:Tint,at:Vec,[w,h,d]:Vec,rotation?:Vec,n=8){
  coat(b,tint,[[-h,0,0],[-.65*h,.76*w,.76*d],[0,w,d],[.65*h,.76*w,.76*d],[h,0,0]],at,rotation,n);
 }
 const body=joint('Body'),head=joint('Head',body,0,.478,.228),tail=joint('Tail',body,0,.39,-.254);
 // Copper flanks, walnut saddle and a white bib. A little of the river mud
 // has made it right up the ribs.
 coat(body,(x,y,z)=>z>.105&&y<.4?cream:y>.355+.094*sin(14*z+2*x)?brown:y<.26&&z<.066?mud:rust,
  [[.181,0,0,.141],[.215,.097,.21,.071],[.268,.136,.281,.018],[.345,.142,.308,.009],[.413,.127,.281,.015],[.454,.079,.209,.024],[.468,0,0,.113]],undefined,undefined,18);
 oval(body,cream,[0,.358,.226],[.136,.175,.125],[.38,0,0],12);
 for(const [h,w,c] of [[.053,.15,'#104249'],[.039,.154,'#12b6a8']] as const){
  coat(body,c,[[-h/2,0,0],[-h/2,w,w+.006],[h/2,w,w+.006],[h/2,0,0]],[0,.451,.227],[.44,0,0],16);
 }
 oval(body,gold,[0,.374,.362],[.012,.025,.011]);
 oval(body,gold,[0,.342,.363],[.035,.038,.011]);
 oval(body,brown,[0,.342,.374],[.013,.015,.004],undefined,5);
 coat(tail,(_,y)=>y>.225?cream:y>.083?rust:brown,[[-.062,0,0],[.03,.044,.046],[.151,.053,.067,-.019],[.228,.049,.058,-.027],[.273,.033,.043,-.013],[.342,0,0,.035]],undefined,[-.91,0,0]);

 // The unbroken white blaze and two yellow brows carry the expression at
 // table scale. Light spots in the eyes read even in the dark choir loft.
 coat(head,(x,y,z)=>z>-.034&&Math.abs(x+.006)<.04+.022*cos(20*y)?cream:y<.065?toffee:rust,
  [[-.044,0,0,.073],[-.008,.115,.118,.074],[.052,.166,.148,.057],[.113,.179,.16,.05],[.177,.16,.141,.039],[.217,.115,.101,.036],[.244,.052,.05,.035],[.248,0,0,.031]],undefined,undefined,20);
 oval(head,cream,[0,-.009,.204],[.069,.036,.058]);
 oval(head,ink,[0,.008,.225],[.082,.047,.056]);
 oval(head,'#ee6468',[.006,-.017,.267],[.036,.045,.019],[-.08,0,.13]);
 const face=[-1,1].map(s=>{
  oval(head,cream,[s*.038,.049,.234],[.062,.052,.065],[0,-.21*s,0],10);
  oval(head,'#a16839',[s*.045,.047,.297],[.005,.005,.004],undefined,5);
  oval(head,'#955233',[s*.063,.034,.288],[.005,.005,.004],undefined,5);
  oval(head,brown,[s*.091,.113,.172],[.055,.065,.028],[0,.43*s,0]);
  const eye=joint('Eye'+s,head,s*.088,.11,.193);
  oval(eye,ink,[0,0,0],[.034,.04,.025],[0,.35*s,0]);
  oval(eye,'#ae5a27',[0,-.008,.009],[.03,.03,.018],[0,.35*s,0]);
  oval(eye,'#170f1a',[-s*.003,.001,.015],[.026,.031,.017],[0,.35*s,0]);
  oval(eye,'#ffffff',[-.009,.014,.03],[.011,.012,.008]);
  oval(head,'#ffcf80',[s*.094,.177,.153],[.036,.015,.016],[.16,.4*s,-.24*s]);
  const ear=joint('Ear'+s,head,s*.143,.16,.014);
  coat(ear,(_,y,z)=>y<-.173?'#43202a':z>.057?'#9b4226':brown,
   [[-.244,0,0,-.031,s*.043],[-.207,.044,.065,-.025,s*.062],[-.137,.061,.085,-.009,s*.069],[-.043,.058,.075,.006,s*.05],[.022,.041,.06,.008,s*.018],[.043,0,0,.012]]);
  oval(ear,'#813822',[s*.107,-.129,.022],[.023,.086,.039],[.36,0,-s*.1]);
  return {eye,ear,s};
 });
 oval(head,'#271d27',[0,.083,.285],[.048,.034,.032],undefined,10);
 oval(head,'#a88786',[-.012,.101,.31],[.016,.006,.005]);

 const legs=[-1,1].flatMap(s=>[-1,1].map(end=>{
  const rear=end<0,x=s*.092,z=end*.19,h=rear?.326:.321,len=rear?.167:.162;
  const hip=joint('Hip'+end+s,body,x,h,z),knee=joint('Knee'+end+s,body,x,h-len,z),foot=joint('Paw'+end+s,body,x,.048,z);
  coat(hip,(_,y)=>rear?y<-.128?rust:brown:y>-.085?toffee:cream,
   [[-len-.039,0,0],[-len,.043,.047],[-.086,.059,rear?.082:.058],[0,rear?.072:.062,rear?.105:.065],[.055,.048,.059],[.091,0,0]]);
  coat(knee,(_,y,z)=>y<-.1+.019*sin(z*64)?mud:cream,[[-len-.023,0,0],[-len,.035,.039],[-.089,.033,.035,rear?-.02:0],[-.025,.04,.043],[.032,0,0]]);
  oval(knee,mud,[s*.028,-.068,rear?-.014:.005],[.012,.018,.013],undefined,6);
  coat(foot,(_,y)=>y<-.025?mud:cream,[[-.048,0,0,.016],[-.048,.044,.057,.016],[-.027,.052,.068,.018],[.013,.04,.052,.007],[.034,0,0]]);
  for(const side of [-1,0,1])oval(foot,side===-s?mud:'#d5a36c',[side*.03,-.023,.066-.009*Math.abs(side)],[.021,.023,.03],undefined,6);
  return {hip,knee,foot,end,len,h,z,offset:s===end?0:.5};
 }));
 const geometry=new BufferGeometry();
 geometry.setIndex(faces);
 geometry.setAttribute('position',new Float32BufferAttribute(points,3));
 geometry.setAttribute('color',new Float32BufferAttribute(colours,3));
 geometry.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
 geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
 geometry.computeVertexNormals();
 const dog=new SkinnedMesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.81}));
 dog.name='Sael’s spaniel';dog.castShadow=true;
 dog.add(body);dog.bind(new Skeleton(bones));
 dog.boundingSphere=new Sphere(new Vector3(0,.36,0),.84);

 function pose(t:number,run:number){
  const step=t/.35,beat=4*PI*(step-.176),bob=.004*sin(t*3.7)*(1-run)-run*(.018*cos(beat)+.015);
  body.position.y=bob;
  // A diagonal pair plants for 35% of an .82 m stride. Cubic return
  // preserves the paw's velocity at contact. Solve the two links about
  // the planted ankle, front elbows bending opposite the hind knees.
  for(const {hip,knee,foot,end,len,h,z,offset} of legs){
   const f=(step+offset)%1,u=Math.max(0,(f-.35)/.65);
   const lift=sin(PI*u)**2*run,dz=.82*(.175-f+u*u*(3-2*u))*run;
   const y=.048+.083*lift-bob,dy=h-y;
   const angle=Math.atan2(dz,dy),bend=end*Math.acos(Math.min(1,Math.hypot(dz,dy)/(2*len)));
   hip.rotation.x=bend-angle;
   knee.position.setY(h-len*cos(angle-bend)).setZ(z+len*sin(angle-bend));
   knee.rotation.x=-bend-angle;
   foot.position.setY(y).setZ(z+dz);foot.rotation.x=lift*(.32+.38*sin(2*PI*u));
  }
  const listen=Math.max(0,cos(1.61*t-.5))**4,blink=1-.91*Math.max(0,cos(2.19*t+2.31))**360;
  head.rotation.set(-.254-.105*listen+.326*run+.045*run*sin(beat),.174*sin(t*1.89)*(1-run),(.18*listen-.064)*(1-run));
  tail.rotation.set(-.15*run+.07*sin(14*t),(.64-.27*run)*sin(t*17),0);
  for(const {eye,ear,s} of face){
   eye.scale.y=blink;
   ear.rotation.set(.038*sin(5*t+s)+run*(.51+.28*sin(beat-1)),0,s*(.09*listen+.16*run));
  }
 }
 function dispose(){dog.skeleton.dispose();dog.material.dispose();geometry.dispose();}
 pose(0,0);
 return {dog,pose,dispose};
}

/** Local +Z is forward. Travel belongs to the scene, at about 2.35 m/s. */
export default function SaelsDog({reduced,running=false}:{reduced:boolean;running?:boolean}){
 const rig=useMemo(spaniel,[]);
 const motion=useRef({t:0,run:running?1:0});
 useEffect(()=>rig.dispose,[rig]);
 useFrame((_,dt)=>{
  const state=motion.current;
  if(reduced){if(state.t||state.run){state.t=state.run=0;rig.pose(0,0);}return;}
  state.t+=dt;
  state.run=running?Math.min(1,state.run+dt*9):Math.max(0,state.run-dt*9);
  rig.pose(state.t,state.run);
 });
 return <primitive object={rig.dog}/>;
}
