import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeFacetedDie} from '../client/faceted-die.js';

const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<2e-6,`${x} differs from ${y}`);
const corners:Record<number,number>={4:3,6:4,8:3,10:4,12:5,20:3};
for(const sides of [4,6,8,10,12,20]){
 test(`D${sides} has one closed outward shell including metallic rails and corner facets`,()=>{
  const {geometry:g}=makeFacetedDie(sides);
  const p=g.getAttribute('position'),normal=g.getAttribute('normal');
  assert.equal(g.index,null);assert.ok(p.count/3<3000);
  const numbered=sides*(corners[sides]-2)*3;
  assert.deepEqual(g.groups,[{start:0,count:numbered,materialIndex:0},{start:numbered,count:p.count-numbered,materialIndex:1}]);
  // Use exact packed coordinates, so a subpixel crack also fails.
  const vertices=new Set<string>(),edges=new Map<string,number[]>();let radius=0;
  for(let i=0;i<p.count;i+=3){
   const tri=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,i+k));
   const [a,b,c]=tri,n=b.clone().sub(a).cross(c.clone().sub(a));
   assert.ok(n.dot(a)>1e-9,'outward, non-degenerate triangle');
   n.normalize();
   for(let k=0;k<3;k++){
    near(n.dot(new Vector3().fromBufferAttribute(normal,i+k)),1);
    radius=Math.max(radius,tri[k].length());
    const start=tri[k].toArray().join(','),end=tri[(k+1)%3].toArray().join(',');
    vertices.add(start);const key=[start,end].sort().join('|');
    if(!edges.has(key))edges.set(key,[]);
    edges.get(key)!.push(start<end?1:-1);
   }
  }
  near(radius,1);near(g.boundingSphere!.center.length(),0);
  for(const [key,windings] of edges)assert.ok(windings.length===2&&windings[0]===-windings[1],'unpaired edge '+key);
  assert.equal(vertices.size-edges.size+p.count/3,2);
  g.dispose();
 });
 test(`D${sides} lands each atlas cell upright on a planar face with its own centered incircle`,()=>{
  const {geometry:g,faces,radii,landings}=makeFacetedDie(sides),p=g.getAttribute('position'),uv=g.getAttribute('uv');
  assert.equal(faces.length,sides);assert.equal(radii.length,sides);assert.equal(landings.length,sides);
  const stride=(corners[sides]-2)*3,normals:Vector3[]=[];
  for(let i=0;i<sides;i++){
   const outline=faces[i],q=landings[i];
   assert.equal(outline.length,corners[sides]);near(q.length(),1);
   assert.ok(radii[i]>.18&&radii[i]<.47);
   const lengths=outline.map(([u,v],j)=>{
    assert.ok(u>.039&&u<.961&&v>.039&&v<.961);
    const [x,y]=outline[(j+1)%outline.length],length=Math.hypot(x-u,y-v);
    near(((x-u)*(.5-v)-(y-v)*(.5-u))/length,radii[i]);
    return length;
   }).sort((a,b)=>a-b);
   if(sides===10){near(lengths[0],lengths[1]);near(lengths[2],lengths[3]);assert.ok(lengths[2]>lengths[1]*1.5);}
   const landed=[],seen=new Set<number>();
   for(let j=0;j<stride;j++){
    const at=i*stride+j;
    const u=uv.getX(at)*5-i%5,v=uv.getY(at)*4-(3-Math.floor(i/5));
    const corner=outline.findIndex(([x,y])=>Math.hypot(x-u,y-v)<1e-6);
    assert.notEqual(corner,-1,'rendered UV agrees with the trim outline');seen.add(corner);
    const point=new Vector3().fromBufferAttribute(p,at).applyQuaternion(q);
    const n=new Vector3().fromBufferAttribute(g.getAttribute('normal'),at);
    if(j===0)normals.push(n.clone());
    near(n.applyQuaternion(q).z,1);assert.ok(point.z>0);
    landed.push({u,v,point});
   }
   assert.equal(seen.size,corners[sides]);
   // A single positive scale must map both atlas axes to the camera plane.
   const [a,b]=landed,scale=a.point.distanceTo(b.point)/Math.hypot(a.u-b.u,a.v-b.v);
   for(const {point,u,v} of landed){
    near(point.z,a.point.z);near(point.x-a.point.x,(u-a.u)*scale);near(point.y-a.point.y,(v-a.v)*scale);
   }
  }
  for(const [i,n] of normals.entries()){
   if(sides!==4)near(n.dot(normals[sides-1-i]),-1);
   assert.ok(normals.slice(i+1).every(m=>n.dot(m)<.999));
  }
  g.dispose();
 });
}
