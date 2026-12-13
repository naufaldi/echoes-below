import {useCallback,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry,CylinderGeometry,Float32BufferAttribute,Group,LatheGeometry,SphereGeometry,TorusGeometry,Vector2} from 'three';
import type {Journey} from '../../../shared/journey';
import StudioProp from '../../StudioProp';
import {geo,mat,smooth} from '../kit';
import {arrange,brass,iron,Flywheel,SetPieces} from '../SetPieces';
import {bite,brakeAngle,drumAngle,officeBeat,restAngle,windSorter} from './sorter';

// The axle is 3.5% right and .556 up in the bottom-centred Tripo export.
const scale=2.34/.94520545,red='#b51d25';
const letters=arrange(l=>{
 for(let i=0;i<11;i++){
  const a=(i+.55)*Math.PI*2/11;
  l.box('#e8d5a6',Math.cos(a)*.61,Math.sin(a)*.61,.13,.28,.31,.045,0,0,a-Math.PI/2);
  l.stem('#ac3021',Math.cos(a)*.61,Math.sin(a)*.61,.158,.042,.025,Math.PI/2);
 }
});
const special=arrange(l=>{
 l.box('#7c1926',0,.619,.28,.267,.326,.041);
 l.box('#cb1930',0,.624,.306,.247,.296,.018);
 for(const s of [-1,1]){
  l.box('#831728',s*.056,.636,.318,.162,.015,.013,0,0,s*.81);
  l.box('#ff884f',s*.056,.644,.323,.166,.009,.008,0,0,s*.81);
 }
 l.stem('#8a4319',0,.596,.324,.054,.024,Math.PI/2);
 l.stem('#faca6c',0,.596,.342,.046,.018,Math.PI/2);
 l.box('#fff2ae',0,.596,.356,.031,.031,.012,0,0,Math.PI/4);
});
const brake=arrange(l=>{
 l.stem('#7a4425',0,0,0,.134,.184,Math.PI/2);
 l.stem(brass,0,0,.104,.089,.046,Math.PI/2);
 l.stem(iron,0,.36,0,.049,.72);
 l.stem('#e1a44f',0,.576,0,.072,.085);
 l.put('stone',red,[0,.737,0,.119,.147,.119]);
 l.stem('#f7a75a',0,.875,0,.062,.022);
});
const bucket=arrange(l=>{
 // Two brass pivots and a narrow pouring lip.
 for(const s of [-1,1]){
  l.stem(iron,s*.29,0,0,.038,.136,0,Math.PI/2);
  l.stem(brass,s*.342,0,0,.059,.048,0,Math.PI/2);
  l.box('#a45224',s*.047,.087,.305,.028,.052,.102,0,s*-.28);
 }
 l.box('#803c22',0,.075,.302,.107,.021,.087);
});
const copper=new LatheGeometry([[0,-.149],[.138,-.149],[.21,-.12],[.247,-.069],[.277,.026],[.289,.098],
 [.271,.098],[.24,0],[.215,-.062],[.153,-.101],[0,-.101]].map(([r,y])=>new Vector2(r,y)),32);
const beading=new TorusGeometry(.28,.015,7,32).rotateX(Math.PI/2);
const surface=new CylinderGeometry(.268,.228,.079,32);
const bead=new SphereGeometry(1,12,9);
const wax=mat('#94182c',.29,.05);
const sheet=arrange(l=>{
 l.box('#784028',0,-.014,0,.738,.028,.413);
 l.box('#ffe6ae',0,.005,0,.709,.024,.389);
 for(let i=0;i<4;i++)l.box('#55332c',-.084,.019,-.115+i*.057,i===3?.175:.337+i*.031,.006,.013);
 l.box('#8d3828',.215,.018,-.07,.091,.007,.21);
 l.stem('#a02024',.215,.032,.066,.092,.024);
 l.stem('#e2603f',.215,.047,.066,.061,.008);
});
// Join the horizontal skin, curved lip and each run of soft sealing wax
// into one continuous sheet. Rows travel from the back of the desk down.
function spillOver(wide:boolean){
 const vertices:number[]=[],indices:number[]=[],count=wide?192:72;
 for(let i=0;i<=count;i++){
  const u=i*2/count-1,x=u*(wide?1.83:.552),edge=1-smooth(Math.abs(u),.81,1);
  const depth=(wide?.98:.513)*(.756+.194*Math.cos(x*6)+.046*Math.sin(x*21))*Math.sqrt(1-u*u);
  const h=(.041+.006*Math.cos(x*14))*edge;
  const fold=(.5+.5*Math.cos(34*x+1.62*Math.sin(13*x)))**3;
  const run=edge*(.071+.037*Math.sin(x*16)+(wide?.493:.263)*fold*(.66+.34*Math.sin(x*12+2)));
  const width=edge*(.03+.041*fold);
  const row=[[0,-depth],[h*.72,-depth*.81],[h,-depth*.42],[h,-.021],[h*.86,width*.51],[0,width],
   [-run*.42,width*.93],[-run+.023*edge,width],[-run,width*.75],[-run-.005*edge,.009*edge],[-run+.014*edge,-.012]];
  for(const [y,z] of row)vertices.push(x,y,z);
  if(i)for(let j=0;j<row.length-1;j++){
   const a=(i-1)*row.length+j,b=a+row.length;
   indices.push(a,a+1,b,b,a+1,b+1);
  }
 }
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));geometry.setIndex(indices);
 geometry.computeVertexNormals();
 return geometry;
}
const spill=spillOver(false),flood=spillOver(true);
const thread=arrange(l=>{
 for(let i=-1;i<=1;i++){
  l.rod(i?'#cb9c66':'#efd09d',[i*.028,0,0],[i*.06,-.152,.039],.03);
  l.rod('#efd09d',[i*.06,-.152,.039],[.074*i+.055,-.23+i*.033,.14],.029);
 }
});

/** The clerk's gesture brings the order or the badge into the shot. The
 * working end of the desk keeps the price of that choice in view. */
export function SortingDesk({journey,reduced}:{journey:Journey;reduced:boolean}){
 const beat=officeBeat(journey),free=beat!=='caught'&&beat!=='miss';
 const stopped=beat==='people'||beat==='lost',saved=beat==='proof'||beat==='both';
 const rig=useRef<ReturnType<typeof windSorter>>(undefined);
 const fit=useCallback((group:Group|null)=>{
  if(!group)return;
  const drive=windSorter(group);
  rig.current=drive;
  return ()=>{drive?.release();rig.current=undefined;};
 },[]);
 const envelope=useRef<Group>(null),backup=useRef<Group>(null),idler=useRef<Group>(null),lever=useRef<Group>(null);
 const kettle=useRef<Group>(null),support=useRef<Group>(null),drop=useRef<Group>(null),order=useRef<Group>(null);
 const mess=useRef<Group>(null),fill=useRef<Group>(null);
 // Only a change of beat winds down the wheel. Asking a companion,
 // orbiting and starting a roll must not restart it or give away a result.
 const drive=useRef({beat,elapsed:2,clock:0,start:restAngle,angle:restAngle,lift:beat==='miss'?1:0});
 useFrame((_,dt)=>{
  const m=drive.current;
  if(beat!==m.beat){
   m.lift=m.beat==='miss'?1:0;
   m.beat=beat;m.elapsed=0;m.start=m.angle;
  }
  const time=m.elapsed=reduced?2:Math.min(m.elapsed+Math.min(dt,.083),2);
  const t=m.clock+=reduced?0:Math.min(dt,.083);
  const lurch=beat==='miss';
  const ease=smooth(time,0,.52),lift=m.lift*(1-ease)+(lurch?ease:0);
  const kick=Math.sin(16*time)*(1-smooth(time,0,.86));
  const angle=m.angle=beat==='caught'?drumAngle(t):brakeAngle(m.start,lurch,time);
  rig.current?.turn(angle);
  if(envelope.current)envelope.current.rotation.z=angle+1.596;
  if(backup.current)backup.current.rotation.z=angle;
  if(idler.current)idler.current.rotation.z=-angle*2.4;
  if(lever.current)lever.current.rotation.z=-.53+(stopped?1.46*ease:lurch?.3*kick:0);
  // Slide the signed copy clear of the lip before the pan tips.
  if(order.current){
   const take=saved?smooth(time,0,.53):0;
   order.current.visible=beat==='proof'||(beat==='both'?take<.52:!stopped||time<.41);
   order.current.position.set(-2.171+.13*take,.656+.022*take+.239*Math.sin(take*Math.PI),-2.328+.837*take);
   order.current.rotation.set(0,.073+.4*take,0);
   if(beat==='proof')order.current.position.y-=.637*smooth(take,.456,1);
  }
  const tilt=.299+lift*.512+(stopped?1.031*ease:0);
  const y=1.014+.733*lift;
  if(support.current)support.current.scale.y=y-.626;
  if(kettle.current){kettle.current.position.y=y;kettle.current.rotation.x=tilt;}
  if(fill.current){
   const drain=stopped?smooth(time,.067,.502):0;
   fill.current.visible=drain<1;
   fill.current.position.y=.047-.126*drain;
   fill.current.scale.setScalar(1-drain*.58);
  }
  if(drop.current){
   drop.current.visible=!free;
   const fall=reduced?.49:t*1.03%1;
   const rim=y+.097*Math.cos(tilt)-.332*Math.sin(tilt);
   drop.current.position.set(-2.314,rim-(rim-.681)*fall*fall,-2.593+.334*Math.cos(tilt)+.097*Math.sin(tilt));
   drop.current.scale.set(.037,.043+.04*fall,.037);
  }
  if(mess.current){
   const spread=smooth(time,.137,beat==='lost'?1.23:.54);
   mess.current.scale.set(spread,smooth(time,.195,.74),spread);
   mess.current.position.x=-2.197+(beat==='lost'?spread*1.257:0);
  }
 });
 return <>
  <StudioProp slot="letter-wheel" position={[-.84,.632,-2.83]} height={2.34} rotation={.34} fit={fit}>
   <group position={[-.84,.632,-2.83]} rotation-y={.34}>
    <group position={[.035*scale,.556*scale,0]} ref={backup}>
     <Flywheel position={[0,0,.16]} radius={.865} reduced/>
     <mesh geometry={geo.cyl} material={mat('#512610')} position-z={.11} scale={[.844,.157,.844]} rotation-x={Math.PI/2}/>
     <group position-z={.101}><SetPieces layout={letters}/></group>
    </group>
   </group>
   <Flywheel position={bite} radius={.174} color="#b58141" reduced/>
  </StudioProp>
  <group position={[-.84,.632,-2.83]} rotation-y={.34}>
   <group position={[.035*scale,.556*scale,0]} ref={envelope}><SetPieces layout={special}/></group>
  </group>
  <group ref={idler} position={[.389,1.09,-2.65]}><Flywheel position={[0,0,0]} radius={.395} color="#996136" reduced/></group>
  <group ref={lever} position={[.688,.755,-2.358]}><SetPieces layout={brake}/></group>
  <group ref={support} position={[-2.65,.626,-2.593]}><mesh geometry={geo.cyl} material={mat(iron)} scale={[.045,1,.045]} position-y={.5}/></group>
  <group ref={kettle} position={[-2.314,1.014,-2.593]}>
   <SetPieces layout={bucket}/>
   <mesh geometry={copper} material={mat('#8f4327',.39,.51)} castShadow/>
   <mesh geometry={beading} material={mat('#e7a452',.37,.43)} position-y={.098}/>
   <group ref={fill}><mesh geometry={surface} material={wax}/></group>
  </group>
  <group ref={drop}><mesh geometry={bead} material={wax}/></group>
  {!free&&<mesh geometry={bead} material={wax} position={[-2.341,.688,-2.309]} scale={[.087,.013,.054]}/>}
  <group ref={order}><SetPieces layout={sheet}/></group>
  {stopped&&<group ref={mess} position={[-2.197,.631,-2.26]}><mesh geometry={beat==='lost'?flood:spill} material={wax}/></group>}
  {(stopped||beat==='proof')&&<group position={bite}><SetPieces layout={thread}/></group>}
 </>;
}
