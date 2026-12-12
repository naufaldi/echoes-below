import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,InstancedMesh,Mesh,MeshStandardMaterial,Object3D,SkinnedMesh,SphereGeometry,type Group} from 'three';

/** Bess has a single skinned mesh. Lift just the crown and visor from her
 * rest pose, preserving their painted texture. Attach the new braids to
 * that same skeleton. All changes belong to this one performance. */
export function removeCap(hands:Group){
 const actor=hands.parent?.getObjectByName('Larkspur_bess'),body=actor?.getObjectByName('Body');
 if(!(body instanceof SkinnedMesh)||!(body.material instanceof MeshStandardMaterial))return;
 const original=body.geometry,indices=original.index,cloth=body.material;
 const {position:p,normal,uv}=original.attributes;
 const head=body.skeleton.bones.findIndex((b:Object3D)=>b.name==='Head');
 if(!indices||!p||!normal||!uv||head<0)return;
 const keep:number[]=[];
 // In the artist’s 1 m bind pose, the peak begins at the brow at 0.899.
 const brim=.899;
 const positions:number[]=[],normals:number[]=[],texels:number[]=[];
 for(let i=0;i<indices.count;i+=3){
  const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
  if(Math.min(p.getY(a),p.getY(b),p.getY(c))<brim){
   if(Math.max(p.getY(a),p.getY(b),p.getY(c))<.901)keep.push(a,b,c);
   continue;
  }
  for(const k of [a,b,c]){
   positions.push(p.getX(k),p.getY(k)-brim,p.getZ(k));
   normals.push(normal.getX(k),normal.getY(k),normal.getZ(k));
   texels.push(uv.getX(k),uv.getY(k));
  }
 }
 if(!positions.length)return;
 const shell=new BufferGeometry();
 shell.setAttribute('position',new Float32BufferAttribute(positions,3));
 shell.setAttribute('normal',new Float32BufferAttribute(normals,3));
 shell.setAttribute('uv',new Float32BufferAttribute(texels,2));
 const fabric=cloth.clone();fabric.side=DoubleSide;
 const cap=new Mesh(shell,fabric);
 cap.scale.set(1.71,1.52,1.59);cap.rotation.z=Math.PI;cap.position.set(0,.018,-.018);
 cap.castShadow=cap.receiveShadow=true;
 hands.add(cap);
 const outfit=original.clone().setIndex(keep);
 body.geometry=outfit;
 const hair=sweptHair();
 hair.matrixAutoUpdate=false;
 // Bind-space positions stay relative to the head even as she looks down.
 hair.matrix.copy(body.skeleton.boneInverses[head]).multiply(body.bindMatrix);
 body.skeleton.bones[head].add(hair);
 return ()=>{
  body.geometry=original;hands.remove(cap);hair.removeFromParent();
  hair.dispose();hair.material.dispose();hair.geometry.dispose();
  shell.dispose();fabric.dispose();outfit.dispose();
 };
}

function sweptHair(){
 const shape=new SphereGeometry(1,14,10),paint=new MeshStandardMaterial({roughness:.79});
 const hair=new InstancedMesh(shape,paint,32),mark=new Object3D(),colour=new Color();
 hair.castShadow=hair.receiveShadow=true;
 let count=0;
 const lock=(tone:string,x:number,y:number,z:number,rx:number,ry:number,rz:number,roll=0,tilt=0)=>{
  mark.position.set(x,y,z);mark.scale.set(rx,ry,rz);mark.rotation.set(tilt,0,roll);mark.updateMatrix();
  hair.setMatrixAt(count,mark.matrix);hair.setColorAt(count++,colour.set(tone));
 };
 const base='#45231d',curl='#64331f',light='#793e22';
 lock(base,0,.922,-.014,.113,.062,.113);
 lock(base,0,.88,-.065,.121,.076,.066);
 for(const side of [-1,1]){
  lock(curl,side*.096,.892,-.006,.032,.05,.089,-side*.61);
  for(let i=0;i<5;i++){
   lock(i%2?base:curl,side*(.106-.007*i),.871+.016*i,.049-i*.037,.026,.03,.039,.73*side);
   lock(i%2?light:curl,side*(.04+.008*i),.922+i*.007,.073-i*.014,.055,.021,.036,side*-.34,-.14);
  }
 }
 // A loose fringe, and the knot pinned behind it.
 lock(curl,-.03,.911,.084,.074,.026,.029,.221);
 lock(light,-.041,.921,.09,.062,.011,.019,.231);
 lock(curl,-.013,.967,-.101,.061,.048,.059);
 for(let i=0;i<4;i++)lock(i%2?base:curl,-.043+i*.022,.972,-.1,.024,.049,.06,.39);
 hair.count=count;
 return hair;
}
