import {useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Quaternion,Vector3,type Group,type Object3D} from 'three';
import {pointJoint} from './story-rig';
import JorysBlackbird from './JorysBlackbird';

type Props={loft?:boolean;reduced:boolean;resumed:boolean};
/** The animator has already sampled the clip when the bird gets its turn.
 * Lift the elbow, then the wrist, in Jory's space. The toes follow the moving
 * glove without inheriting the rotation of the hand. */
function holdOutHand(body:Object3D){
 const upper=body.getObjectByName('LeftArm'),lower=body.getObjectByName('LeftForeArm'),hand=body.getObjectByName('LeftHand');
 if(!upper||!lower||!hand)return null;
 const space=new Quaternion(),aim=new Vector3(),lift=pointJoint(upper,lower),extend=pointJoint(lower,hand);
 return (target:Vector3)=>{
  body.getWorldQuaternion(space);
  lift(aim.set(.164,-.188,.145).applyQuaternion(space));
  extend(aim.set(.13,.068,.172).applyQuaternion(space));
  body.worldToLocal(hand.getWorldPosition(target));
  target.y+=.071;
 };
}

function AtWrist({reduced,resumed}:Props){
 const root=useRef<Group>(null),frame=useMemo(()=>({started:false,arm:null as ReturnType<typeof holdOutHand>,t:resumed||reduced?1:0}),[]);
 const [flying,fly]=useState(!resumed&&!reduced);
 useFrame((_,dt)=>{
  const bird=root.current,body=bird?.parent;
  if(!body||!bird)return;
  if(!frame.started){frame.started=true;frame.arm=holdOutHand(body);}
  if(frame.arm)frame.arm(bird.position);
  else bird.position.set(.345,1.311,0); // Shoulder of the bundled fallback.
  const t=frame.t=reduced?1:Math.min(1,frame.t+Math.min(dt,.07)/.94),left=1-t;
  bird.position.x+=1.64*left;
  bird.position.y+=1.64*left*left+.105*Math.sin(Math.PI*t);
  bird.position.z-=.95*left*left;
  bird.rotation.y=-1.05-.26*left;
  bird.rotation.z=-.135*Math.sin(Math.PI*t);
  if(t>=1&&flying)fly(false);
 });
 return <group ref={root} scale={1.102}><JorysBlackbird reduced={reduced} flying={flying}/></group>;
}
export default function OrchardPerch(props:Props){
 // A divider in the second row has a flat top just beside little Nell.
 if(props.loft)return <group position={[-1.641,1.162,-3.111]} rotation-y={1.25} scale={1.28}>
  <JorysBlackbird reduced={props.reduced} singing/>
 </group>;
 return <AtWrist {...props}/>;
}
