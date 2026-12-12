import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three';
import {createDieGeometry} from './die-geometry.js';

interface FacetedDie {
 geometry:BufferGeometry;
 /** Index by value minus one. The landing faces +Z with the number upright. */
 landings:Quaternion[];
 /** CCW outlines and incircle radii in local cell coordinates, +V up. */
 faces:number[][][];
 radii:number[];
}
type Plane={normal:Vector3;ids:number[]};
const sum=(points:Vector3[])=>points.reduce((v,p)=>v.add(p),new Vector3());

/** Recover the original polygons before rounding, so the diagonals of kites,
 * squares and pentagons never acquire a metal seam. */
function solid(sides:number){
 const source=createDieGeometry(sides),p=source.getAttribute('position');
 const points:Vector3[]=[],planes:Plane[]=[];
 function vertex(i:number){
  const v=new Vector3().fromBufferAttribute(p,source.index?.getX(i)??i);
  const id=points.findIndex(q=>q.distanceToSquared(v)<1e-12);
  return id<0?points.push(v)-1:id;
 }
 for(let i=0;i<(source.index?.count??p.count);i+=3){
  const ids=[vertex(i),vertex(i+1),vertex(i+2)], [a,b,c]=ids.map(j=>points[j]);
  const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  let plane=planes.find(f=>f.normal.dot(normal)>1-1e-7);
  if(!plane){plane={normal,ids:[]};planes.push(plane);}
  for(const id of ids)if(!plane.ids.includes(id))plane.ids.push(id);
 }
 source.dispose();
 const radius=Math.max(...points.map(v=>v.length()));
 for(const point of points)point.divideScalar(radius);
 // Antipodal faces are complementary. A tetrahedron has no opposite faces.
 const ordered:Plane[]=[];
 while(planes.length){
  const face=planes.shift()!,i=ordered.findIndex(f=>!f);
  const index=i<0?ordered.length:i;
  ordered[index]=face;
  const opposite=planes.findIndex(f=>face.normal.dot(f.normal)<-1+1e-7);
  if(opposite>=0)ordered[sides-1-index]=planes.splice(opposite,1)[0];
 }
 return {points,ordered};
}

/** The D10 is a tangential kite. Its incenter divides the long diagonal
 * in the ratio of the two adjacent side lengths (angle bisector theorem). */
function chart({ids,normal}:Plane,points:Vector3[],sides:number){
 const center=sum(ids.map(i=>points[i])).divideScalar(ids.length);
 const axis=points[ids[0]].clone().sub(center),other=normal.clone().cross(axis);
 const angle=(i:number)=>{const p=points[i].clone().sub(center);return Math.atan2(other.dot(p),axis.dot(p));};
 ids.sort((a,b)=>angle(a)-angle(b));
 const poly=ids.map(i=>points[i]);
 let top=poly[0];
 if(sides===10){
  const k=poly.findIndex(v=>v.lengthSq()>.99);
  const a=poly[k],b=poly[(k+1)%4],c=poly[(k+2)%4];
  const long=a.distanceTo(b),short=b.distanceTo(c);
  center.lerpVectors(a,c,long/(long+short));top=a;
 }else if(sides===6)top=poly[0].clone().lerp(poly[1],.5);
 const right=top.clone().sub(center).cross(normal).normalize(),up=normal.clone().cross(right);
 const landing=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right,up,normal)).invert();
 const xy=poly.map(v=>{const d=v.clone().sub(center);return [d.dot(right),d.dot(up)];});
 // Use an isotropic fit and a 4% gutter for atlas filtering. The number
 // keeps its aspect ratio even on triangles and long D10 tips.
 const scale=.46/Math.max(...xy.flat().map(Math.abs));
 const outline=xy.map(([x,y])=>[.5+x*scale,.5+y*scale]);
 const [[x,y],[u,v]]=xy;
 const radius=scale*Math.abs(x*v-y*u)/Math.hypot(u-x,v-y);
 return {landing,outline,radius};
}

/** Offset the solid by a small sphere. Its faces translate intact, each edge
 * sweeps a cylindrical rail and each vertex carries a faceted spherical cap.
 * All three parts share the exact same boundary points before Float32 packing. */
export function makeFacetedDie(sides:number):FacetedDie{
 if(![4,6,8,10,12,20].includes(sides))throw new RangeError('Unsupported die size '+sides);
 const {points,ordered}=solid(sides),landings:Quaternion[]=[],faces:number[][][]=[],radii:number[]=[];
 const positions:number[]=[],uv:number[]=[],corners=points.map(()=>new Vector3());
 const edges=new Map<string,{a:number;b:number;normals:Vector3[]}>();
 const bevel=.049,steps=5;
 const offset=(id:number,n:Vector3)=>points[id].clone().addScaledVector(n,bevel);
 for(const [index,plane] of ordered.entries()){
  const {normal,ids}=plane,{landing,outline,radius}=chart(plane,points,sides);
  landings.push(landing);faces.push(outline);radii.push(radius);
  for(let j=0;j<ids.length;j++){
   const a=ids[j],b=ids[(j+1)%ids.length],key=Math.min(a,b)+'/'+Math.max(a,b);
   corners[a].add(normal);
   if(!edges.has(key))edges.set(key,{a,b,normals:[]});
   edges.get(key)!.normals.push(normal);
  }
  for(let j=1;j<ids.length-1;j++)for(const k of [0,j,j+1]){
   const [u,v]=outline[k];
   positions.push(...offset(ids[k],normal).toArray());
   uv.push((index%5+u)/5,(3-Math.floor(index/5)+v)/4);
  }
 }
 const faceCount=positions.length/3;
 for(const c of corners)c.normalize();
 function facet(a:Vector3,b:Vector3,c:Vector3){
  if(b.clone().sub(a).cross(c.clone().sub(a)).dot(a)<0)[b,c]=[c,b];
  positions.push(...a.toArray(),...b.toArray(),...c.toArray());uv.push(0,0,0,0,0,0);
 }
 for(const {a,b,normals:[from,to]} of edges.values()){
  let prev=from;
  for(let j=1;j<=steps;j++){
   const next=j===steps?to:from.clone().lerp(to,j/steps).normalize();
   const a0=offset(a,prev),b0=offset(b,prev),a1=offset(a,next),b1=offset(b,next);
   facet(a0,b0,b1);facet(a0,b1,a1);
   for(const id of [a,b]){
    const tip=corners[id],inner0=offset(id,tip.clone().add(prev).normalize()),inner1=offset(id,tip.clone().add(next).normalize());
    const p=offset(id,prev),q=offset(id,next);
    facet(p,q,inner1);facet(p,inner1,inner0);facet(inner0,inner1,offset(id,tip));
   }
   prev=next;
  }
 }
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
 geometry.addGroup(0,faceCount,0);geometry.addGroup(faceCount,positions.length/3-faceCount,1);
 geometry.scale(1/(1+bevel),1/(1+bevel),1/(1+bevel));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 return {geometry,landings,faces,radii};
}
