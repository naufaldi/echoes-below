import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Euler,Quaternion,Vector3,type Group,type Object3D} from 'three';
import {pointJoint,reach,swingLegs} from './story-rig';
import {removeCap} from './mint-cap';
import {arrange,SetPieces} from './rooms/SetPieces';

type Props={place:'belfry'|'press'|'crypt'|'mint';result:'proof'|'lost';reduced:boolean;settled:boolean};
const {PI,sin,cos}=Math;

// A printer's torn proof. The lettering is cut from the same box batch
// as the page, so it remains solid in the close-up and needs no webfont.
const proof=arrange(l=>{
 l.box('#f5dea5',0,0,0,.68,.283,.012);
 for(let i=0;i<17;i++){
  const h=.008+.012*(1+sin(i*2.42));
  l.box('#ead39e',(i-8)*.04,-.14-h/2,0,.04,h,.011);
 }
 for(const s of [-1,1])l.box('#b67943',0,s*.115,.007,.54,.005,.003);
 function stroke(x:number,y:number,u:number,v:number){
  l.box('#2d1921',(x+u)/2,(y+v)/2,.008,.019,Math.hypot(u-x,v-y)+.01,.006,0,0,Math.atan2(x-u,v-y));
 }
 stroke(-.244,-.068,-.205,.07);stroke(-.205,.07,-.165,-.068);stroke(-.23,-.02,-.18,-.02);
 for(const x of [-.136,-.033]){
  stroke(x,-.068,x,.067);stroke(x,.067,x+.052,.067);stroke(x+.052,.067,x+.068,.05);
  stroke(x+.068,.05,x+.068,.018);stroke(x+.068,.018,x+.052,0);stroke(x+.052,0,x,0);
 }
 stroke(.073,.07,.073,-.065);stroke(.073,-.065,.14,-.065);
 stroke(.175,.069,.175,-.067);for(const y of [-.065,.002,.067])stroke(.175,y,y===.002?.228:.243,y);
});

const sleeve=arrange(l=>{
 l.box('#ecdfbe',0,0,0,.27,.343,.016);
 for(const s of [-1,1]){
  l.box('#335560',0,.147*s,.002,.276,.046,.018);
  l.box('#e8ab52',0,.147*s,.012,.274,.008,.003);
  l.stem('#562336',s*.023,-.039,.01,.046,.008,PI/2);
  l.stem('#562336',s*.028,.056,.01,.023,.008,PI/2);
  l.stem('#562336',s*.078,.024,.01,.021,.008,PI/2);
 }
 l.stem('#562336',0,-.012,.01,.038,.008,PI/2);
});

const rent=arrange(l=>{
 l.stem('#433349',-.101,-.008,-.012,.149,.019);
 for(const [x,z,h] of [[-.046,.007,0],[.042,0,0],[-.017,.012,.018]]){
  l.stem('#a7551e',x,h,z,.044,.018);
  l.stem('#ffd15b',x,h+.01,z,.043,.006);
  l.stem('#b47024',x,h+.014,z,.021,.005);
 }
});
const lastCoin=arrange(l=>{
 l.stem('#bd6826',0,0,0,.048,.017);
 l.stem('#ffda70',0,.009,0,.046,.006);
 l.stem('#b6742a',0,.014,0,.019,.005);
});

function perform(body:Object3D,place:Props['place'],result:Props['result'],settled:boolean){
 if(place==='mint'&&result==='lost'){
  const sit=swingLegs(body);
  // She has just climbed up. Lift the feet, instead of cutting to the seat.
  return (_:Group,t:number,still:boolean)=>sit(t,true,settled||still?1:Math.min(1,t/.3),false);
 }
 const facing=new Quaternion(),hand=new Quaternion(),rotation=new Quaternion(),turn=new Euler(),target=new Vector3(),pole=new Vector3();
 const arm=(side:'Right'|'Left')=>{
  const move=reach(body,side),s=side==='Left'?1:-1;
  if(!move)return;
  return (x:number,y:number,z:number,rx:number,ry:number,rz:number,frame=body)=>{
   const palm=frame.getWorldQuaternion(hand).multiply(rotation.setFromEuler(turn.set(rx,ry,rz)));
   move(frame.localToWorld(target.set(x,y,z)),pole.set(.51*s,-1,-.08).applyQuaternion(facing),palm);
  };
 };
 const left=arm('Left'),right=arm('Right');
 if(!left||!right)return;
 const neck=body.getObjectByName('Neck'),head=body.getObjectByName('Head');
 const nod=neck&&head?pointJoint(neck,head):undefined;
 return (prop:Group,t:number,still:boolean)=>{
  body.getWorldQuaternion(facing);
  const breath=still?0:.011*sin(2.36*t);
  if(place==='belfry'){
   if(result==='proof'){
    // A signal from the catch net, keeping the sore arm across her coat.
    const wave=still?0:sin(8*t)*(.53+.47*cos(2.12*t));
    left(.128,1.042+breath,.237,0,PI,-PI/2);
    right(-.43+.042*wave,1.455+breath,.196,-.17,.21,.13-.46*wave);
   }else{
    const sway=still?0:.054*sin(3.4*t)*Math.exp(-.97*t);
    left(.577,1.067+breath+sway,.104,PI/2,.73,0);
    right(-.562,1.117-breath-sway,.162,PI/2,-.73,0);
   }
  }else if(place==='press'){
   prop.position.set(0,1.139+breath,.346);prop.rotation.set(-.21,0,breath*1.54);
   right(-.414,-.017,-.093,PI,PI/2-.225,-PI/2,prop);
   left(.414,-.017,-.093,PI,-PI/2+.225,PI/2,prop);
  }else if(place==='crypt'){
   if(result==='proof'){
    prop.position.set(.148,1.105+breath,.366);prop.rotation.set(-.227,.076,.06+breath);
    left(.218,.057,-.081,PI,-PI/2+.225,PI/2,prop);
   }
   right(-.194,1.04+breath,.364,-PI/2,.125,PI);
  }else{
   nod?.(target.set(.08,1,.447).applyQuaternion(facing));
   const count=still?0:Math.max(0,sin(3.47*t))**2;
   prop.position.set(0,1.035+breath,.365);
   prop.children[1].position.y=.026*count;
   left(.189,.92+breath,.197,-PI/2,0,PI-.30);
   right(-.183,.954+breath+.023*count,.192,-PI/2,0,PI+.30);
  }
 };
}

export default function WitnessGesture({place,result,reduced,settled}:Props){
 const marker=useRef<Group>(null),action=useMemo(()=>({time:0,started:false,play:undefined as ReturnType<typeof perform>}),[place,result]);
 useLayoutEffect(()=>{
  if(place==='mint'&&result==='proof'&&marker.current)return removeCap(marker.current);
 },[place,result]);
 useFrame((_,dt)=>{
  const prop=marker.current,body=prop?.parent;
  if(!prop||!body)return;
  if(!action.started){action.play=perform(body,place,result,settled);action.started=true;}
  prop.visible=!!action.play;
  action.play?.(prop,action.time+=Math.min(.075,dt),reduced);
 });
 if(result==='lost'&&place==='press')return null;
 return <group ref={marker}>
  {place==='mint'&&result==='proof'?<>
   <group position={[.126,0,0]}><SetPieces layout={rent}/></group>
   <group><group position={[-.126,0,0]}><SetPieces layout={lastCoin}/></group></group>
  </>:result==='proof'&&(place==='press'||place==='crypt')&&<SetPieces layout={place==='press'?proof:sleeve}/>}
 </group>;
}
