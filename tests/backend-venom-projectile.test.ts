import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Bone,Group,Object3D} from 'three';
import {projectileStyle,acidFloaterDelay} from '../client/projectile-presentation.js';
import {registerRangedSocket,rangedPresentation} from '../client/rogue-preview.js';

test('only the mounted private Venom socket opts the Venom Stalker into its own spit',()=>{
 const role={enemyRole:'venom_stalker'} as const;
 assert.equal(projectileStyle('ranged',role),'arrow');
 assert.equal(projectileStyle('ranged',role,true),'venom');
 assert.equal(projectileStyle('spell',role,true),'spell');
 assert.equal(projectileStyle('ranged',{enemyRole:'cavern_hunter'},true),'arrow');
 assert.equal(projectileStyle('ranged',{enemyRole:'slime_spitter'},true),'acid');
 assert.equal(acidFloaterDelay('venom',false,.40),780);
 assert.equal(acidFloaterDelay('venom',true,.40),0);
});
test('Venom release follows its own Head and never changes arrow or acid routing',()=>{
 const body=new Group(),head=new Bone(),socket=new Object3D();
 head.name='Head';socket.name='Venom_Release';socket.position.x=.16;socket.userData.rangedReleaseSeconds=.4;
 body.add(head);head.add(socket);body.position.set(2,1,-3);
 const unregister=registerRangedSocket('archive-6-foe-2',body);
 const venom=rangedPresentation('archive-6-foe-2','venom');
 assert.equal(venom.releaseSeconds,.4);
 assert.deepEqual(venom.origin()?.toArray(),[2.16,1,-3]);
 head.position.y=.25;
 assert.deepEqual(venom.origin()?.toArray(),[2.16,1.25,-3]);
 for(const style of ['arrow','acid'] as const){
  assert.equal(rangedPresentation('archive-6-foe-2',style).releaseSeconds,0);
  assert.equal(rangedPresentation('archive-6-foe-2',style).origin(),undefined);
 }
 unregister();
 assert.equal(rangedPresentation('archive-6-foe-2','venom').origin(),undefined);
});
