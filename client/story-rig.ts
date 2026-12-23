import {Matrix4,Object3D,Quaternion,Vector3} from 'three';

/** Per-instance adjustments run after a character's normal animation mixer.
 * Work in world space so a shorter actor or a rotated prop still lines up.
 * No scales, joint translations or shared animation clips are changed. */
export function pointJoint(joint:Object3D,tip:Object3D){
 const current=new Vector3(),aim=new Vector3(),inverse=new Quaternion(),delta=new Quaternion(),rest=new Quaternion();
 return (direction:Vector3,blend=1)=>{
  joint.parent!.getWorldQuaternion(inverse).invert();
  current.copy(tip.position).normalize().applyQuaternion(joint.quaternion);
  aim.copy(direction).normalize().applyQuaternion(inverse);
  rest.copy(joint.quaternion);
  joint.quaternion.premultiply(delta.setFromUnitVectors(current,aim));
  if(blend<1)joint.quaternion.slerp(rest,1-blend);
 };
}

export function reach(root:Object3D,side:'Right'|'Left'){
 const arm=root.getObjectByName(side+'Arm'),elbow=root.getObjectByName(side+'ForeArm'),hand=root.getObjectByName(side+'Hand');
 if(!arm||!elbow||!hand)return;
 const upper=pointJoint(arm,elbow),forearm=pointJoint(elbow,hand);
 const base=new Vector3(),end=new Vector3(),mid=new Vector3(),axis=new Vector3(),bend=new Vector3();
 const inverse=new Quaternion(),goal=new Quaternion(),handFrame=palmAxes(hand,side);
 return (target:Vector3,pole:Vector3,palm:Quaternion,blend=1)=>{
  arm.getWorldPosition(base);elbow.getWorldPosition(mid);hand.getWorldPosition(end);
  const a=mid.distanceTo(base),b=end.distanceTo(mid);
  axis.copy(target).sub(base);
  const length=Math.min(a+b-.0001,Math.max(Math.abs(a-b)+.0001,axis.length()));
  axis.normalize();
  const along=(a*a-b*b+length*length)/(2*length);
  bend.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize();
  // Intersect two spheres at the elbow. The pole chooses the direction
  // of the natural fold, even while the body is turning to the window.
  mid.copy(axis).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  upper(mid,blend);
  forearm(end.copy(axis).multiplyScalar(length).sub(mid),blend);
  if(handFrame){
   elbow.getWorldQuaternion(inverse).invert();
   goal.copy(inverse).multiply(palm).multiply(handFrame);
   hand.quaternion.slerp(goal,blend);
  }
 };
}

/** Fingers up, thumb on the inside, palm out. Use the actual knuckles,
 * since the two gloves have different bone axes. */
function palmAxes(hand:Object3D,side:'Right'|'Left'){
 const index=hand.getObjectByName(side+'HandIndex1'),pinky=hand.getObjectByName(side+'HandPinky1');
 if(!index||!pinky)return;
 const y=index.position.clone().add(pinky.position).normalize();
 const x=index.position.clone().sub(pinky.position).multiplyScalar(side==='Right'?1:-1);
 const z=new Vector3().crossVectors(x,y).normalize();
 x.crossVectors(y,z);
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).invert();
}

/** Seated figures retain their own bone lengths and facing. */
export function swingLegs(body:Object3D){
 const direction=new Vector3(),axis=new Quaternion();
 const feet=['Left','Right'].map((side,i)=>{
  const thigh=body.getObjectByName(side+'UpLeg'),knee=body.getObjectByName(side+'Leg'),foot=body.getObjectByName(side+'Foot');
  if(!thigh||!knee||!foot)return;
  const raise=pointJoint(thigh,knee),swing=pointJoint(knee,foot);
  return (t:number,still:boolean,weight:number)=>{
   const s=i===0?1:-1;
   raise(direction.set(s*.123,-.105,1).applyQuaternion(axis),weight);
   swing(direction.set(s*.044,-1,.28+(still?s*.21:s*.514*Math.sin(4.26*t))).applyQuaternion(axis),weight);
  };
 });
 const neck=body.getObjectByName('Neck'),head=body.getObjectByName('Head');
 const bow=neck&&head?pointJoint(neck,head):undefined;
 return (t:number,still:boolean,seat?:number,bowed=seat!==undefined)=>{
  body.getWorldQuaternion(axis);
  for(const f of feet)f?.(t,still,seat??1);
  if(bowed)bow?.(direction.set(-.04,1,.433).applyQuaternion(axis),seat);
 };
}
