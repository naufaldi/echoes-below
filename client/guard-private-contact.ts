import {Vector3,type Object3D,type SkinnedMesh} from 'three';

/** Preview candidate only. A caller must first pin the exact Guard V3 export.
 * Apply in model-local Y after the mixer, on a parent that does not own bone tracks.
 * With no verified profile loaded, the caller should leave the original motion unchanged.
 */
export const guardV3PrivateContact = /* @__PURE__ */ Object.freeze({
  sha256: '980cc514f061782592e7888493e6a74b407ce6ea8e2f7b6b75667e2cd1372796',
  vertices: /* @__PURE__ */ Object.freeze([805,1577,1580,7095,8368,8369]),
  vertexCount: 9648,
  restFloor: -0.000003735883541060238,
  duration: .18,
});

export function guardPrivateDeathLift(seconds: number, probeY: number): number {
  const p = guardV3PrivateContact;
  if (!Number.isFinite(seconds) || !Number.isFinite(probeY) || seconds <= 0 || seconds >= p.duration) return 0;
  const edge = Math.min(1,seconds/.025,(p.duration-seconds)/.025);
  return Math.min(.035, Math.max(0,p.restFloor-.005-probeY)) * edge * edge * (3-2*edge);
}

// Separate URL: server returns the pinned bytes or 404; the normal preview URL stays unchanged.
export const guardV3PrivateContactFile = 'goblin-guard-contact-v3.glb';
export const guardV3PrivateContactUrl = '/__echoes_character_review/'+guardV3PrivateContactFile;

export function createGuardContactProbe(root:Object3D){
  const mesh=root.getObjectByName('Echoes_Guard_Body') as SkinnedMesh|undefined;
  if(!mesh?.isSkinnedMesh||mesh.geometry.attributes.position.count!==guardV3PrivateContact.vertexCount)return;
  const point=new Vector3();
  return ()=>{
    // The sampled points are expressed in the GLB root frame, not the scaled game actor frame.
    root.updateWorldMatrix(true,false);root.updateMatrixWorld(true);
    let y=Infinity;
    for(const i of guardV3PrivateContact.vertices){
      mesh.getVertexPosition(i,point);
      y=Math.min(y,root.worldToLocal(mesh.localToWorld(point)).y);
    }
    return y;
  };
}
