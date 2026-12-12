import {Matrix4,Vector3,MathUtils,type Group,type Mesh} from 'three';

/** The translated hinge is also the pivot on a resumed, already-open door. */
export const hingeX=1.038;
export const uprights=[-.733,-.51,-.282,-.006,.605];
export const sill=.658;

/** Make a sightline through the original ironwork for a witness sitting on
 * the floor. Move each upright as a unit, preserving the thickness of the
 * bars and the end fittings. Work on an instance in the hinge's local frame
 * so the open and closed door have exactly the same shape. */
export function fitCellDoor(mount:Group|null){
 if(!mount)return;
 const hinge=mount.parent,mesh=mount.getObjectByProperty('isMesh',true) as Mesh|undefined;
 if(!hinge||!mesh)return;
 mesh.updateWorldMatrix(true,false);
 const fromMesh=new Matrix4().makeTranslation(hingeX,0,0).multiply(hinge.matrixWorld.clone().invert()).multiply(mesh.matrixWorld);
 const toMesh=fromMesh.clone().invert(),v=new Vector3();
 const original=mesh.geometry,leaf=original.clone(),vertices=leaf.getAttribute('position');
 const {smoothstep}=MathUtils;
 for(let i=0;i<vertices.count;i++){
  v.fromBufferAttribute(vertices,i).applyMatrix4(fromMesh);
  const {x,y}=v;
  // Five uprights and the lower cross rail in the licensed gate leaf.
  v.x-=.218*smoothstep(x,-.984,.144)*(1-smoothstep(x,.276,.464));
  v.x+=.084*smoothstep(x,.276,.464)*(1-smoothstep(x,.585,.83));
  v.y-=(.877-sill)*smoothstep(y,.247,.753)*(1-smoothstep(y,.995,1.387));
  v.applyMatrix4(toMesh);
  vertices.setXYZ(i,v.x,v.y,v.z);
 }
 leaf.computeBoundingBox();leaf.computeBoundingSphere();
 mesh.geometry=leaf;
 return ()=>{mesh.geometry=original;leaf.dispose();};
}
