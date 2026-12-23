import type {Vector3} from 'three';

/** The room's orbit controls, as far as a close shot changes them. */
export interface OrbitView{object:{position:Vector3};target:Vector3;minDistance:number;maxPolarAngle:number;minAzimuthAngle:number;maxAzimuthAngle:number;getPolarAngle():number;getAzimuthalAngle():number}

/** Leaving a close shot restores the table's narrower limits. The controls clamp to
 * them on the next frame, which would throw the lens across the room before its
 * return can ease. Start from the current view and tighten along with the camera.
 * Returns a step that reports when the table's own limits are back. */
export function easeLimits(view:OrbitView){
 const goal=[view.minDistance,view.maxPolarAngle,view.minAzimuthAngle,view.maxAzimuthAngle];
 const turn=view.getAzimuthalAngle();
 const now=[Math.min(goal[0],view.object.position.distanceTo(view.target)),Math.max(goal[1],view.getPolarAngle()),Math.min(goal[2],turn),Math.max(goal[3],turn)];
 const apply=()=>{[view.minDistance,view.maxPolarAngle,view.minAzimuthAngle,view.maxAzimuthAngle]=now;};
 apply();
 return (delta:number)=>{
  const k=1-Math.exp(-delta*2.5);let done=true;
  for(let i=0;i<now.length;i++){now[i]+=(goal[i]-now[i])*k;if(Math.abs(goal[i]-now[i])<.004)now[i]=goal[i];else done=false;}
  apply();return done;
 };
}
