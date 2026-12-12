import {useMemo} from 'react';
import * as THREE from 'three';
import {CrossingFloor} from './CrossingFloor';
import {SetPieces,arrange,archway,Halo,Sky,Water,timber,brass,lamp,flowers,amber,Layout} from './SetPieces';
import StudioProp from '../StudioProp';
import {geo,rand,type Vec3} from './kit';

// The road home is visible from the approach and in the last delivery.
// The roofs, trestles, lamps and window lights continue all the way over the bridge.
function townHouse(l:Layout,x:number,y:number,z:number,w:number,h:number,roof:string,far=false){
 const d=w*.88,face=z+d*.5,plaster=['#b3957a','#ac8170','#a0968a','#cab68f'][Math.floor(4*rand(x+y))];
 const top=y+h,pitch=.89,rise=w*.5*Math.tan(pitch);
 l.box(plaster,x,y+h/2,z,w,h,d);
 l.box('#5f5151',x,y+h*.068,z,w+.08,h*.14,d+.07);
 // A setback attic, a carved ridge and broad dark eaves. Keep the skyline
 // readable when the rest of the street has faded into the blue fog.
 for(let i=0;i<8;i++)l.box(plaster,x,top+rise*(i+.5)/8,z,w*(8-i)/8,rise/7.8,d-.06);
 const gable=face+.064;
 l.box(timber,x,top+rise*.35,gable,.28*w,.34*rise,.19);
 l.glass(rand(x*23)>.4?'#ffbb58':'#714830',x,top+rise*.35,gable+.1,.186*w,.245*rise,.03);
 l.box(timber,x,top+rise*.48,gable+.123,.051,.71*rise,.046);
 l.box('#654a39',x,top+rise*.185,gable+.1,.32*w,.072,.23);
 l.box('#836243',x,top+rise*.55,gable,w*.46,.074,.138);
 for(const a of [-1,1]){
  l.box(roof,x+a*w*.268,top+rise*.48,z,(w*.595)/Math.cos(pitch),w*.073,d+.28,0,0,-a*pitch);
  l.box('#493232',x+a*w*.258,top+rise*.48,face+.145,w*.616/Math.cos(pitch),.138,.157,0,0,-a*pitch);
  l.box('#896448',x+a*w*.262,top+rise*.515,face+.217,w*.62/Math.cos(pitch),.052,.029,0,0,-a*pitch);
  l.box(timber,x+a*w*.269,top+rise*.147,gable,w*.252,.089,.14,0,0,a*.88);
  if(!far){
   for(let k=0;k<7;k++)l.box(k%2?roof:'#31465a',x+a*w*.54*(1-k/7),top+rise*(k/7),z,.132*w,.065*w,d+.334,0,0,-a*pitch);
   for(let i=0;i<3;i++)l.box(timber,x+a*w*.478,y+h/2,z+(i-1)*d/2,.091,h,.09);
  }
  l.box(timber,x+a*w*.49,y+h/2,face,.11,h,.1);
  for(const level of [h*.32,h*.754]){
   const X=x+a*w*.265;
   l.box(timber,X,y+level,face,w*.27,h*.273,.116);
   l.glass(rand(X*level)>.44?'#ffc568':'#693f37',X,y+level,face+.061,w*.195,h*.203,.025);
   l.box(timber,X,y+level,face+.09,.045,h*.23,.04);
   l.box(timber,X,y+level,face+.092,w*.22,.052,.041);
   if(!far){
    l.box('#634235',X,y+level-h*.13,face+.071,w*.32,.076,.256);
    for(const side of [-1,1])l.box(roof,X+side*w*.143,y+level,face+.092,w*.064,h*.226,.061,side*.29);
   }
   l.glass(amber,x+a*w*.505,y+level,z,.034,h*.14,w*.215);
  }
 }
 for(const level of [.48,1])l.box(timber,x,y+h*level,z,w+.095,.127,d+.16);
 l.box(roof,x,top+rise,z,.187,.21,d+.46);
 l.box('#70544a',x-w*.33,top+rise*.46,z-d*.24,w*.132,rise*.92,w*.172);
 l.box('#a38263',x-w*.33,top+rise*.94,z-d*.24,w*.16,.1,w*.197);
 l.box('#314555',x,y+h*.194,face+.04,w*.237,h*.388,.082);
 l.stem(brass,x,top+rise+.14,face+.135,.048,.36);
 l.put('point','#bc8a56',[x,top+rise+.359,face+.135,.102,.244,.102]);
}
const lodge=arrange(l=>townHouse(l,0,0,0,2.42,3.37,'#265170'));
export function House({at,yaw=0,h=4.6}:{at:Vec3;yaw?:number;h?:number}){
 return <StudioProp slot="larkspur-home" position={at} rotation={yaw} height={h}>
  <group position={at} rotation-y={yaw} scale={h/4.93}><SetPieces layout={lodge}/></group>
 </StudioProp>;
}
const belfry=arrange(l=>{
 const wall='#8d806e';
 l.box(wall,0,1.34,0,1.77,2.68,1.77);
 for(const h of [.18,.42,1.83,2.5,2.78,4.88])l.box(h===1.83?'#534335':'#645755',0,h,0,2.04,.138,2.04);
 for(const a of [-1,1]){
  for(const b of [-1,1]){
   l.box(wall,a*.805,2.47,b*.78,.28,4.93,.34);
   l.put('point','#277182',[a*.814,5.27,b*.8,.28,.93,.28]);
   l.stem(brass,a*.814,5.77,b*.8,.059,.22);
  }
  l.glass(amber,a*.424,1.36,.91,.131,.59,.055);
  archway(l,0,2.81,a*.77,1.34,1.98,wall,.33);
  l.glass(amber,a*.888,1.33,.056,.033,.89,.133);
 }
 archway(l,0,.26,.868,.67,1.21,wall,.228);
 l.box('#32475e',0,.847,.92,.668,1.156,.086);
 l.put('point','#224967',[0,5.68,0,1.32,1.48,1.32,Math.PI/4]);
 l.stem(brass,0,6.47,0,.05,.47);l.stem(timber,0,4.51,0,.05,.62);
});
export function Belfry({at,yaw=.27,h=6.5}:{at:Vec3;yaw?:number;h?:number}){
 return <StudioProp slot="briarwatch-belfry" position={at} height={h} rotation={yaw}>
  <group position={at} rotation-y={yaw} scale={h/6.61}>
   <SetPieces layout={belfry}/>
   <mesh position={[0,3.7,0]} geometry={geo.bell} scale={.67} castShadow><meshStandardMaterial color="#ebb14c" roughness={.38} metalness={.32} side={THREE.DoubleSide}/></mesh>
  </group>
 </StudioProp>;
}
const palette=['#244865','#275858','#514051','#683f40'];
const valley=arrange(l=>{
 // Three overlapping ridges. Far rock does not cast a shadow into the set.
 for(let j=0;j<3;j++)for(let i=-15;i<=15;i++){
  const x=i*2.87+rand(i+j),z=-28-9*j+rand(i*j+5)*3,scale=rand(j*38+i)*4+3;
  const h=-.1+j*1.59+Math.sin(i*.93+j)*1.51+rand(i+53)*2;
  l.put('stone',['#264655','#33516a','#475b78'][j],[x,-7,z,scale,6+h,scale*.88,rand(i*3),.2,rand(i+77)*.32],'distant');
 }
 const street=new Layout();
 for(let i=-7;i<8;i++){
  const x=i*3.27+rand(i+31)*.48,z=-19+rand(i)*2,y=-2.36+rand(i*44)*.93;
  l.put('stone','#434346',[x,y-3.6,z,5,4.45,5,rand(i*3)],'distant');
  townHouse(street,x,y,z,1.98+rand(i+1)*.71,1.64+rand(i)*1.78,palette[(i+8)%4],true);
 }
 for(let i=-6;i<6;i++){
  const x=i*2.75-1.85,z=-12.77-rand(i+4)*1.1,y=-1.23+rand(i-5)*.62;
  street.box('#524850',x,y-1.67,z,2.761,3.34,4.21);
  if(Math.abs(x+2.9)>1.79)townHouse(street,x,y,z,1.85+rand(i+21)*.48,1.23+rand(i+6)*1.37,palette[(i+8)%4]);
 }
 for(let i=-9;i<=6;i++){
  const x=i*2.47;
  archway(street,x,-4.5,-9.9,1.95,3.72,'#414655',2.86);
  // The landings project beyond the rotated footprints of the houses.
  street.box('#4a4347',x,-.723,-9.9,2.47,.365,4.04);
  street.box('#69606a',x,-.914,-8.51,2.47,.142,1.03);
  for(let j=-2;j<=2;j++){
   const X=x+j*.494;
   street.box(j%2?'#877969':'#71645e',X,-.568,-8.045,.486,.109,.39);
   street.box('#4a4951',X,-.772,-8.13,.146,.35,.248,0,-.33);
  }
  // Keep the station doorways clear. The coach lamps stand in pairs
  // either side of the tower instead of growing out of the steps.
  if(i>=-3&&i<=1)continue;
  lamp(street,x,-.538,-8.16,.77,amber,1.08);
 }
 for(const x of [-7.86,-4.43,-1.04,2.39])lamp(street,x,-.538,-8.16,.77,amber,1.08);
 // These are beyond the play area. Submit the architecture once, without
 // a second pass through the camera's small directional shadow map.
 for(const {form,finish,parts} of street.lines.values())
  for(const [color,part] of parts)l.put(form,color,part,finish==='glass'?'glass':'distant');
 for(let i=-14;i<=7;i++){
  const x=i*1.45+rand(i),z=-16.05+rand(i)*1.56;
  const scale=.53+rand(i+22)*.77;
  for(let j=0;j<6;j++){
   const r=(1.07-.145*j)*scale;
   l.put('point',['#173139','#1b3e42','#244747'][Math.floor(j/2)],[x+j*.033,-1.51+j*.61*scale,z,r,1.95*scale,r,rand(i+j)*3,.07*rand(i),.07*Math.sin(j)],'distant');
  }
 }
});
export function Roofline({reduced}:{reduced:boolean}){
 return <><Sky reduced={reduced}/><SetPieces layout={valley}/><Water y={-3.4} reduced={reduced}/></>;
}
// The same upright blue flowers grow in the crevices below the post lamps.
// Layer small leaves over a dark mound rather than exposing the round base.
function larkspur(l:Layout,x:number,z:number,s:number){
 const seed=x*27+z*13;
 l.put('stone','#263f36',[x,.07*s,z,.31*s,.17*s,.263*s,seed],'distant');
 for(let j=0;j<17;j++){
  const a=j*2.4+seed,r=(.12+rand(seed+j)*.255)*s;
  const X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;
  l.put('stone',['#284c42','#3d6751','#668149','#445f40'][j%4],[X,.135*s,Z,.086*s,.056*s,.168*s,a,.23+rand(j)*.57],'distant');
  if(j%6)continue;
  const h=(.31+rand(seed-j)*.32)*s;
  l.put('stem','#4e703d',[X,h/2,Z,.012,h,.012],'distant');
  for(let k=0;k<5;k++){
   const size=(.066-k*.007)*s;
   l.put('stone',['#5f49aa','#805fce','#a68ae1','#ccaff1','#f1d6fe'][k],[X+Math.sin(k*2.4)*size*.51,h-(4-k)*.046*s,Z+Math.cos(k*2.4)*size*.51,size,size*.94,size,k],'distant');
  }
 }
}
const rail=arrange(l=>{
 const stone='#4d5565';
 for(let i=-5;i<=5;i++){
  l.box(stone,i*.913,.144,-3.46,.902,.304,.46);
  l.box('#877e78',i*.91,.356,-3.47,.902,.118,.542);
  l.box('#34394c',i*.91,.269,-3.46,.905,.055,.50);
  l.box('#aa8b61',i*.91,.393,-3.19,.893,.028,.019);
  if(i%2)continue;
  l.box(stone,i*.91,.415,-3.46,.39,.83,.51);
  l.box('#333849',i*.91,.736,-3.46,.441,.089,.536);
  l.box('#a6967d',i*.91,.836,-3.46,.51,.141,.558);
  l.box('#343949',i*.91,.565,-3.195,.177,.177,.032,0,0,.785);
  l.box(brass,i*.91,.565,-3.171,.125,.125,.031,0,0,.785);
  if(i%4===0)lamp(l,i*.91,.91,-3.46,.96);
  if(i!==0)for(const side of [-1,1])larkspur(l,i*.88+side*.254,-3,.84+rand(side+i)*.36);
 }
 for(const i of [-1,1]){
  for(let j=0;j<5;j++)larkspur(l,i*(3.23+rand(i*j)*.32),-.85+j*.407,.66+rand(j+4)*.46);
  lamp(l,i*3.17,0,-.31,1.2,amber,1.23);
  for(const h of [.33,.395,.94,1.02])l.stem(brass,i*3.17,h,-.31,.085,.027);
  for(const a of [-1,1])l.rod('#3b4553',[i*3.17,.89,-.31],[i*3.17+a*.149,1.264,-.31],.023);
 }
});
const pine=arrange(l=>{
 l.stem(timber,0,2.8,0,.17,5.6);
 for(let i=0;i<7;i++)l.put('point',i%2?'#234447':'#15323a',[0,1.88+i*.64,0,1.73-i*.2,2.94-i*.243,1.73-i*.2,i]);
});
export function Overlook({reduced,dawn=false,arrival=false}:{reduced:boolean;dawn?:boolean;arrival?:boolean}){
 const depth=arrival?-4.85:0;
 return <>
  <Sky dawn={dawn} reduced={reduced}/>
  <Water y={-1.57} reduced={reduced} gold color="#25465e"/>
  <CrossingFloor/>
  <SetPieces layout={rail}/>
  <group position={[0,0,depth]}>
  <SetPieces layout={valley}/>
  <House at={[-6.1,-.5,-9.47]} h={4.41} yaw={.48}/>
  <House at={[.76,-.53,-9.86]} h={3.97} yaw={-.52}/>
  <Belfry at={[-2.72,-.53,-9.72]} h={7.04}/>
  <Halo at={[-2.35,3.93,-8.67]} color="#ffa945" size={4.21}/>
  <pointLight position={[-2.79,3.62,-8.96]} intensity={5.8} color="#ff9f3f" distance={3}/>
  </group>
  <StudioProp slot="briarwatch-pine" position={[2.39,-1.78,-4.22]} height={6.42} rotation={.46}>
   <group position={[2.39,-1.78,-4.22]}><SetPieces layout={pine}/></group>
  </StudioProp>
  {[-1,1].map(i=><group key={i}>
   <Halo at={[i*3.17,1.51,-.31]} size={2.5}/>
   <pointLight position={[i*3.17,1.51,-.31]} intensity={5.13} distance={5} color="#ff9c4e"/>
  </group>)}
 </>;
}
export function Daybreak({reduced,lanterns}:{reduced:boolean;lanterns:number}){
 const lights=useMemo(()=>arrange(l=>{
  for(let i=0;i<Math.min(7,lanterns);i++)lamp(l,(i-3)*.575,.02,-1.42,.83);
  for(let i=0;i<7;i++)flowers(l,2.98-i*.944,0,-3.62,.43);
  for(let j=0;j<2;j++)for(let i=0;i<30;i++){
   const x=i*.35-5.08,z=-3.28-j*1.85,y=3.84+j*.77+x*x*.04;
   l.box(timber,x,y,z,.361,.021,.033,0,0,x*.08);
   if(i%3===0)lamp(l,x,y-.46,z,.63);
  }
 }),[lanterns]);
 return <><Sky dawn reduced={reduced}/><SetPieces layout={valley}/><CrossingFloor/><SetPieces layout={lights}/>
  <House at={[-1.12,0,-5.43]} h={5.32} yaw={.32}/><House at={[-4.02,0,-3.9]} h={5.77} yaw={.77}/><House at={[2.11,0,-5.44]} h={4.94} yaw={-.24}/>
  <pointLight color="#ffb652" position={[.44,1.44,-2.2]} intensity={5.3} distance={6}/>
 </>;
}
