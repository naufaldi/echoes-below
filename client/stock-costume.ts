import * as THREE from 'three';
import type {Actor} from '../shared/types.js';
import type {stockDetail} from './character-preview.js';

type Detail=ReturnType<typeof stockDetail>;
type Role=Actor['classId'];
const parts=new Map<string,THREE.BufferGeometry>();
const gold='#eeab48',high='#ffe5a1',iron='#34344a',rust='#ae4a2c',hide='#522c28',teal='#14818b',sky='#7adace',linen='#fce9c1';

/** The original figures use one head joint each. Bake a fitted piece once per
 * silhouette in joint space, sharing its vertices across the cast and portraits. */
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 59, limit 40); shrink it, never grow it
function sculpt(detail:Detail,role:Role){
 const vertices:number[]=[],ink:number[]=[],p=new THREE.Vector3(),tint=new THREE.Color();
 const add=(g:THREE.BufferGeometry,c:string,x:number,y:number,z:number,rx=0,ry=0,rz=0)=>{
  const attr=g.getAttribute('position'),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  tint.set(c);
  for(let i=0;i<(g.index?.count??attr.count);i++){
   p.fromBufferAttribute(attr,g.index?g.index.getX(i):i).applyQuaternion(q);
   vertices.push(p.x+x,p.y+y,p.z+z);
   ink.push(tint.r,tint.g,tint.b);
  }
 };
 const oval=(c:string,x:number,y:number,z:number,a:number,b:number,d:number,rz=0,ry=0,rx=0)=>add(new THREE.SphereGeometry(1,10,7).scale(a,b,d),c,x,y,z,rx,ry,rz);
 const taper=(c:string,x:number,y:number,z:number,top:number,base:number,h:number,rz=0,ry=0,rx=0)=>add(new THREE.CylinderGeometry(top,base,h,12),c,x,y,z,rx,ry,rz);
 const hoop=(c:string,x:number,y:number,z:number,r:number,t:number,ry=0)=>add(new THREE.TorusGeometry(r,t,6,16),c,x,y,z,0,ry);
 const sides=[-1,1];
 if(detail==='elf'){
  for(const s of sides){
   // The ear flares past the hood. A smaller fold catches the key light.
   const ear=role==='adept'?.245:role==='guardian'?.207:.297;
   const up=role==='adept'?.123:.205;
   const tilt=-s*Math.atan2(.332,up);
   taper('#e8ad7e',s*.613,ear+.02,.016,.006,.124,Math.hypot(.385,up),tilt,.08*s);
   taper('#ae5350',s*.623,ear+.016,.063,.004,.066,.237,tilt,.08*s);
   hoop(gold,s*.564,ear-.116,.066,.052,.012);
   oval(teal,s*.564,ear-.174,.067,.031,.045,.025);
  }
 }
 if(detail==='dwarf'){
  const helm=role==='guardian',z=helm?.543:.423;
  for(const s of sides){
   oval(hide,s*.164,-.013,z-.042,.247,.205,.153,.29*s);
   oval('#934527',s*.24,.018,z-.024,.134,.208,.116,.32*s);
   oval('#884123',s*.141,.098,z+.045,.199,.069,.099,-s*.269);
   oval('#bd6334',s*.145,.125,z+.095,.134,.035,.041,-s*.254);
   for(let j=0;j<3;j++)oval('#70351f',s*(.193-.021*j),-.126-.058*j,z+.037,.082,.071,.079,s*(.39-j*.31));
   taper(gold,s*.153,-.218,z+.045,.083,.076,.055);
  }
  oval('#8f4021',0,-.058,z+.025,.16,.189,.11);
 }
 if(detail==='halfling'){
  for(const s of sides){
   oval('#eab182',s*.514,.263,.025,.137,.149,.085);
   oval('#bc6751',s*.564,.264,.082,.064,.078,.026);
   if(role!=='scout')for(let i=0;i<3;i++)oval(i===2?'#a24d25':hide,s*(.42-.033*i),.338+.066*i,.183+i*.052,.105,.109,.112);
   for(let j=0;j<3;j++)oval('#9d4c33',s*(.251+j*.052),.222+.025*(j%2),.397-.034*j,.016,.016,.016);
  }
  if(role==='cleric'){
   oval(hide,0,.799,-.005,.542,.381,.576);
   for(let i=-3;i<=3;i++)oval(i%2?'#713119':hide,i*.128,.968-.025*Math.abs(i),.323-i*i*.022,.151,.188,.158);
   for(const s of sides)oval(hide,s*.405,.619,.089,.137,.259,.293);
  }
 }
 if(role==='cleric'&&['elf','halfling','dwarf','sun'].includes(detail)){
  taper(gold,0,.685,-.024,detail==='halfling'?.562:.505,detail==='halfling'?.56:.509,.054);
  for(let i=0;i<8;i++){
   const a=Math.PI*i/4;
   oval(high,.099*Math.cos(a),.678+.099*Math.sin(a),detail==='halfling'?.564:.492,.055,.021,.025,a);
  }
  const face=detail==='halfling'?.575:.501;
  hoop(gold,0,.678,face,.079,.021);oval('#c15323',0,.678,face,.067,.067,.034);
 }
 if(detail==='glassblower'||detail==='ilyra'){
  const glass=detail==='glassblower',y=glass?.753:.36,z=glass?.431:.46,r=glass?.173:.114;
  if(glass){
   taper(hide,0,y,-.015,.49,.511,.106);
   oval(hide,.132,1.073,-.21,.259,.262,.266);
   oval(rust,.12,1.06,-.181,.27,.062,.268);
   oval(hide,0,.908,-.049,.491,.216,.519);
  }
  oval(gold,0,y,z+.076,.129,.024,.019);
  for(const s of sides){
   const x=s*(r+.053);
   if(glass){
    oval(iron,x,y,z-.043,r+.035,r+.035,.112);
    oval(teal,x,y,z+.018,r,r,.085);
    oval(sky,x-.05,y+.06,z+.101,.054,.022,.009,.391);
    hoop(gold,s*.534,.146,.051,.075,.015);
   }
   hoop(gold,x,y,z+(glass?.069:.022),r,glass?.031:.013);
  }
 }
 if(detail==='nell-vale'||detail==='courier'){
  const mail=detail==='nell-vale',s=mail?1:-1;
  // Seal on one side of the hood, away from the eyes.
  for(let j=0;j<3;j++)oval(linen,s*(.483-j*.04),.567+.066*j,.278,.17,.035,.039,s*(.226+j*.213),s*.446);
  oval(hide,s*.361,.531,.372,.112,.107,.08);
  oval(gold,s*.37,.535,.398,.1,.094,.073);
  oval(mail?teal:rust,s*.394,.538,.431,.061,.063,.051);
 }
 if(detail==='ferryman'){
  taper('#15485a',0,.782,-.094,.485,.569,.198);
  taper('#457677',0,.702,-.094,.584,.574,.069);
  oval(high,0,.673,.521,.101,.054,.061);
 }
 if(detail==='field-medic'){
  taper(linen,0,.73,-.05,.511,.519,.169);
  for(const a of [0,Math.PI/2])oval(rust,0,.716,.484,.111,.033,.023,a);
 }
 if(detail==='scrit'){
  taper(linen,0,.215,.007,.149,.121,.14);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   oval(i%2?linen:'#ebc89a',.092*Math.cos(a),.279+.018*Math.sin(2*a),.097*Math.sin(a),.103,.093,.107);
  }
  taper('#54774d',0,.167,.007,.142,.131,.046);
  oval(gold,-.057,.171,.128,.021,.021,.014);
 }
 if(detail==='commander-vark'||detail==='goblin-guard'||detail==='goblin-scout'){
  const chief=detail==='commander-vark',scout=detail==='goblin-scout';
  taper(scout?teal:iron,0,.186,.025,.124,.136,.081);
  taper(chief?gold:hide,0,.154,.025,.144,.141,.018);
  if(chief)for(let i=0;i<7;i++){
   const a=i*Math.PI*2/7;
   taper(gold,.114*Math.sin(a),.239,.025+.114*Math.cos(a),.003,.046,i===0?.151:.093);
  }
  oval(chief?'#bd292c':scout?sky:gold,0,.188,.163,.028,.039,.025);
 }
 if(!vertices.length)return;
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(ink,3));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}

export function fitHeadpiece(actor:THREE.Object3D,detail:Detail,role:Role){
 if(!detail)return;
 const imp=actor.getObjectByName('Imp_Body');
 if(imp&&['scrit','commander-vark','goblin-guard','goblin-scout'].includes(detail))fitRelayCostume(imp as THREE.SkinnedMesh,detail);
 if(!imp&&!actor.getObjectByName('Knight_Head')&&!actor.getObjectByName('Mage_Head')&&!actor.getObjectByName('Rogue_Head_Hooded'))return;
 const head=actor.getObjectByName(imp?'Head':'head');
 if(!(head as THREE.Bone|undefined)?.isBone||!head)return;
 const key=detail+'/'+role;
 let shape=parts.get(key);
 if(!shape){
  shape=sculpt(detail,role);if(!shape)return;
  parts.set(key,shape);
 }
 const piece=new THREE.Mesh(shape,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76}));
 piece.name='Detail_'+detail;
 piece.castShadow=piece.receiveShadow=true;
 head.add(piece);
}

/** The bundled relay cast shares the Imp rig. Shape a separate tunic around
 * its bind pose and follow the original spine, including the bend in Talk. */
function fitRelayCostume(body:THREE.SkinnedMesh,detail:Detail){
 const parent=body.parent;
 if(!parent||!body.isSkinnedMesh)return;
 const bones=['pelvis','spine_01','spine_02','spine_03','neck_01'].map(name=>body.skeleton.bones.findIndex(b=>b.name===name));
 if(bones.some(i=>i<0))return;
 const key=detail+'/tunic/'+bones.join();
 let shape=parts.get(key);
 if(!shape){
  const cook=detail==='scrit',captain=detail==='commander-vark';
  const main=cook?'#f4d6a0':captain?'#96282a':detail==='goblin-scout'?'#187071':'#344464';
  const trim=cook?'#855037':captain?gold:'#bb8140';
  const metal=captain?'#50364d':'#263348';
  const cloth=cook?'#ad5538':metal;
  const pos:number[]=[],idx:number[]=[],weights:number[]=[],colour:number[]=[];
  type Row=[y:number,w:number,d:number,col:string,z?:number];
  const stripe:Row[]=[
   [.714,.174,.158,main],[.73,.169,.155,trim],[.777,.155,.143,main],
   [.874,.129,.124,main],[.882,.139,.133,hide],[.919,.138,.126,hide],[.924,.122,.12,trim],
   [1.004,.129,.124,main],[1.072,.141,.132,main],[1.151,.163,.156,main],
   [1.198,.165,.156,main],[1.233,.142,.153,cloth],[1.273,.101,.117,cloth],[1.298,.085,.091,trim,.027]];
  const paint=new THREE.Color();
  const emit=(x:number,y:number,z:number,c:string)=>{
   const y0=Math.max(0,Math.min(3.5,(y-.814)*8)),j=Math.floor(y0),t=y0-j;
   pos.push(x,y,z);idx.push(bones[j],bones[j+1],0,0);weights.push(1-t,t,0,0);
   paint.set(c);colour.push(paint.r,paint.g,paint.b);
  };
  const corner=(row:Row,angle:number,c:string)=>emit(Math.sin(angle)*row[1],row[0],Math.cos(angle)*row[2]+(row[4]??-.01),c);
  for(let j=1;j<stripe.length;j++)for(let i=0;i<18;i++){
   const a=i*Math.PI/9,b=a+Math.PI/9,low=stripe[j-1],top=stripe[j];
   const front=i<2||i>=16;
   const c=front&&top[3]===main&&j>6&&!cook?metal:front&&j===5?gold:top[3];
   corner(low,a,c);corner(low,b,c);corner(top,a,c);corner(top,a,c);corner(low,b,c);corner(top,b,c);
  }
  // Contrast trim on the apron pocket and the guards' breastplates.
  const y=cook?1.014:1.14,z=cook?.13:.151;
  for(const q of [-1,1]){
   emit(0,y+.043,z,trim);emit(0,y-.042,z,trim);emit(q*.053,y,z,trim);
   emit(0,y+.025,z+.004,cloth);emit(0,y-.025,z+.004,cloth);emit(q*.031,y,z+.004,cloth);
  }
  shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  shape.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(idx,4));
  shape.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  shape.computeVertexNormals();shape.computeBoundingSphere();
  parts.set(key,shape);
 }
 const tunic=new THREE.SkinnedMesh(shape,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.85}));
 tunic.name='Relay_tunic';tunic.bind(body.skeleton,body.bindMatrix);tunic.castShadow=tunic.receiveShadow=true;
 parent.add(tunic);
}
