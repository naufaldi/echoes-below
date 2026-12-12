import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Group,Mesh,Vector3} from 'three';
import {fitCellDoor,hingeX} from '../client/prison-grille.js';
import {explorationShot} from '../client/exploration-shot.js';
import {tableView} from '../client/echo-formation.js';
import {applyAction,createSave,publicSave} from '../server/game.js';

test('the fitted gate clears the seated face and sling without changing a second door or a resumed hinge',()=>{
 let s=createSave({name:'Sola',classId:'cleric',raceId:'dwarf',appearanceId:'moss',backgroundId:'delver'});
 for(const id of ['enter','ledge','offer','prison'])s=applyAction(s,id,n=>n);
 const room=tableView(publicSave(s))!,courier=room.scene.entities.find(e=>e.id==='courier')!;
 const [x,y]=courier.position;
 const close=explorationShot(room,'courier',390,844)!;
 // Inside edges of the two bars, top of the lower rail and the hinge,
 // sampled from the mounted gate. The mesh is shared before fitting.
 const hinge=new Group(),mount=new Group(),z=-2.12;
 hinge.position.set(hingeX,0,z);mount.position.x=-hingeX;hinge.add(mount);
 const shared=new BufferGeometry().setFromPoints([[.266,1.18],[.47,1.18],[.33,.957],[1.046,2.06]].map(([u,v])=>new Vector3(u,v,0)));
 const leaf=new Mesh(shared),other=leaf.clone();mount.add(leaf);
 for(const angle of [0,1.592]){
  hinge.rotation.y=angle;
  const restore=fitCellDoor(mount)!;
  assert.notEqual(leaf.geometry,shared);assert.equal(other.geometry,shared);
  const points=leaf.geometry.getAttribute('position');
  assert.equal(points.getX(3),shared.getAttribute('position').getX(3));
  const wide=new Vector3(6.8,10,14);
  for(const eye of [wide,wide.clone().setLength(10.9*844/390),new Vector3(...close.eye)]){
   for(const [dx,h,dz] of [[-.04,.735,.02],[.145,.695,.02],[-.12,.388,.146],[.065,.435,.255]]){
    const point=new Vector3(x+dx,h,-y+dz);
    point.lerp(eye,(z-point.z)/(eye.z-point.z));
    assert.ok(point.x>points.getX(0)&&point.x<points.getX(1)&&point.y>points.getY(2),'iron obscures the witness');
   }
  }
  let disposed=false;leaf.geometry.addEventListener('dispose',()=>{disposed=true;});
  restore();assert.ok(disposed);assert.equal(leaf.geometry,shared);
 }
});
