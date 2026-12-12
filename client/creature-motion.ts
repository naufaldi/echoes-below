import * as THREE from 'three';

/** The two eight-legged rigs from the local pack were authored facing +X.
 * Apply the basis change to the clone used for bounds and for play, never to
 * the loader cache. An already corrected export must not turn a second time. */
export function faceForward(root:THREE.Object3D){
 if(!root.getObjectByName('L1_Coxa'))return;
 const head=root.getObjectByName('Head'),tail=root.getObjectByName('Abdomen');
 if(!head||!tail)return;
 const axis=head.getWorldPosition(new THREE.Vector3()).sub(tail.getWorldPosition(new THREE.Vector3()));
 if(Math.abs(axis.x)>Math.abs(axis.z))root.rotateY(-Math.sign(axis.x)*Math.PI/2);
}

type Vec=[number,number,number];
/** Place motion in tabletop axes, even when the source armature uses Z up
 * or centimetres. These additive offsets are sampled only at clip creation. */
function travel(node:THREE.Object3D,times:number[],height:number,offsets:Vec[]){
 const local=new THREE.Matrix3().setFromMatrix4(node.parent!.matrixWorld.clone().invert());
 const values=offsets.flatMap(v=>new THREE.Vector3(...v).multiplyScalar(height).applyMatrix3(local).add(node.position).toArray());
 return new THREE.VectorKeyframeTrack(node.name+'.position',times,values);
}
function tilt(node:THREE.Object3D,times:number[],angle:number[],axis:Vec){
 const q=node.getWorldQuaternion(new THREE.Quaternion()),inverse=node.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
 const values=angle.flatMap(t=>new THREE.Quaternion().setFromEuler(new THREE.Euler(axis[0]*t,axis[1]*t,axis[2]*t)).premultiply(inverse).multiply(q).normalize().toArray());
 return new THREE.QuaternionKeyframeTrack(node.name+'.quaternion',times,values);
}
function pose(neutral:THREE.AnimationClip,name:string,duration:number,changes:THREE.KeyframeTrack[]){
 const still=neutral.tracks.filter(t=>!changes.some(c=>c.name===t.name)).map(t=>t.clone().trim(0,0));
 return new THREE.AnimationClip(name,duration,[...still,...changes]);
}

/** An incoming miss starts 220 ms before the impact. Only add missing
 * reactions. A rig's own authored clips take precedence. */
export function creatureReactions(root:THREE.Object3D,clips:THREE.AnimationClip[],neutral:THREE.AnimationClip|undefined,height:number){
 if(!neutral)return clips;
 const has=(pattern:RegExp)=>clips.some(c=>c.name.split('|').some(n=>pattern.test(n)));
 const bone=(...names:string[])=>names.map(n=>root.getObjectByName(n)).find(n=>n?.parent&&(n as THREE.Bone).isBone);
 const thorax=bone('Thorax'),head=bone('Head'),abdomen=bone('Abdomen'),base=bone('Root');
 let result=clips;
 if(thorax&&abdomen&&head&&!has(/^(Hit(_A)?|HitReact|HitRecieve|RecieveHit)$/)){
  // The bundled spider has no hit reaction. Keep its leg roots still.
  const t=[0,.054,.12,.214,.382,.52],kick=[0,.84,1,.67,-.118,0];
  result=[...clips,pose(neutral,'Hit',.52,[
   travel(thorax,t,height,kick.map(a=>[0,-.094*a,-.098*a])),
   tilt(thorax,t,kick,[-.36,-.09,.19]),tilt(head,t,kick,[.52,.14,0]),tilt(abdomen,t,kick,[.29,0,-.13])
  ])];
 }
 if(has(/^(Dodge(_Left|_Backward)?|Duck)$/))return result;
 const dodge=(tracks:THREE.KeyframeTrack[])=>[...result,pose(neutral,'Dodge',.68,tracks)];
 if(thorax&&abdomen&&head&&base){
  // Hop out, plant, spring home. Moving the thorax alone would rotate
  // eight legs through the floor on rigs where it is the parent of the hips.
  const t=[0,.065,.121,.22,.31,.351,.414,.482,.552,.616,.68];
  const x=[0,0,.28,.91,1,1,1,.692,.269,0,0],y=[0,0,.127,.189,.082,0,0,.104,.125,0,0];
  const curl=[0,-.45,.52,1,.32,-.37,-.14,.37,.63,-.27,0];
  return dodge([travel(base,t,height,x.map((a,i)=>[-.415*a,y[i],-.19*a])),
   tilt(head,t,curl,[.24,-.23,0]),tilt(abdomen,t,curl,[-.26,.12,.09])]);
 }
 const gel=bone('Gel'),body=bone('Body');
 if(gel||body&&head&&bone('Head3','EyebrowL')){
  // The slime pulls its mass sideways. Compress on anticipation and
  // preserve volume as the crest springs back over its grounded base.
  const t=[0,.061,.144,.22,.289,.381,.495,.577,.68];
  const x=[0,-.065,.57,1,1.04,.53,-.095,.056,0],h=[1,.87,1.051,.785,.84,1.084,.927,1.032,1];
  const stretch=(n:THREE.Object3D)=>new THREE.VectorKeyframeTrack(n.name+'.scale',t,h.flatMap(v=>{
   const w=1/Math.sqrt(v);return [n.scale.x*w,n.scale.y*v,n.scale.z*w];
  }));
  if(gel)return dodge([travel(gel,t,height,x.map(a=>[-.362*a,0,-.107*a])),stretch(gel)]);
  return dodge([travel(body!,t,height,x.map(a=>[-.248*a,0,-.08*a])),stretch(body!),
   travel(head!,t,height,x.map((a,i)=>[-.365*a,(h[i]-1)*.29,-.104*a])),stretch(head!)]);
 }
 const pivot=bone('spine_01','spine','chest','Body');
 if(!pivot)return result;
 const neck=bone('neck_01','neck','Neck'),times=[0,.085,.17,.22,.31,.45,.58,.68],lean=[0,.17,.83,1,.92,.3,-.047,0];
 const tracks=[tilt(pivot,times,lean,neck?[-.20,-.22,.54]:[-.086,-.095,.232])];
 if(neck)tracks.push(tilt(neck,times,lean,[.124,.136,-.335]));
 return dodge(tracks);
}
