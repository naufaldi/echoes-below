import type {Journey} from '../shared/journey.js';
type Point=[number,number];
type Mark=[number,number,number];
type Moment={beat:'glass'|'cool'|'seat'|'laugh'|'coat'|'wait'|'plate'|'supper';at:Mark;yaw:number;focus:{at:Mark;turn:number};nell?:Point;face?:Point};

// Marks for both sides of the kiln. Each hand comes to rest on its own
// face of the pane. All coordinates here are in world space except nell
// and face, which use the same [x, -z] convention as other party members.
const c=Math.cos(.32),s=Math.sin(.32);
export const glassAt=(x:number,y:number,z:number):Mark=>[-.349+c*x+s*z,y,-2.152-s*x+c*z];
const [nx,,nz]=glassAt(-.352,0,.405);
export function familyMoment(j:Journey):Moment|undefined{
 if(j.guest||j.stop)return;
 if(j.chapter===5&&j.stage==='fork')return {beat:'seat',at:[-.624,.902,-2.802],yaw:.45,focus:{at:[-.785,.294,-2.84],turn:.56}};
 if(j.stage!=='result')return;
 const last=j.history.at(-1)?.result;
 if(!last||last==='lost'||last==='passed')return;
 const safe=last==='people'||last==='both';
 if(j.location==='kiln'){
  if(last==='both')return {beat:'glass',at:glassAt(.35,0,-.401),yaw:.32,nell:[nx,-nz],face:[nx-s,-nz+c],focus:{at:glassAt(0,.145,0),turn:1.013}};
  return {beat:'cool',at:glassAt(.102,0,-.574),yaw:.38,focus:{at:glassAt(.07,.048,-.21),turn:.41}};
 }
 if(j.location==='balcony'&&safe)return {beat:'laugh',at:[-.978,.407,-2.53],yaw:.981,nell:[.107,2.055],focus:{at:[-.433,-.012,-2.26],turn:.321}};
 if(j.location==='balcony'&&last==='proof')return {beat:'coat',at:[-.458,0,-2.21],yaw:.52,nell:[-.458,2.21],face:[.039,1.342],focus:{at:[-.458,-.04,-2.21],turn:.61}};
 if(j.location==='hearth')return {beat:last==='both'?'supper':safe?'plate':'wait',at:[-.616,0,-2.855],yaw:.561,nell:[1.275,1.204],focus:{at:[.167,.041,-2.058],turn:.338}};
}
