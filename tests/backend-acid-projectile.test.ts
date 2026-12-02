import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Group,Object3D,Vector3} from 'three';
import {projectileStyle,acidFloaterDelay,acidMissEnd,PROJECTILE_FLIGHT_SECONDS} from '../client/projectile-presentation.js';
import {registerRangedSocket,rangedPresentation} from '../client/rogue-preview.js';

test('only Spitter ranged attacks get acid presentation; arrows, Brute and spells stay distinct',()=>{
 assert.equal(projectileStyle('ranged',{enemyRole:'slime_spitter'}),'acid');
 assert.equal(projectileStyle('spell',{enemyRole:'slime_spitter'}),'spell');
 assert.equal(projectileStyle('ranged',{enemyRole:'slime_brute'}),'arrow');
 assert.equal(projectileStyle('ranged',{enemyRole:'bone_archer'}),'arrow');
 assert.equal(projectileStyle('ranged',{}),'arrow');
 assert.equal(acidFloaterDelay('acid',false,.5),880);
 assert.equal(acidFloaterDelay('acid',false,0),PROJECTILE_FLIGHT_SECONDS*1000);
 assert.equal(acidFloaterDelay('acid',true,.5),0);
 for(const style of ['arrow','spell',undefined] as const)assert.equal(acidFloaterDelay(style,false,.5),0);
});
test('mouth anchor follows its bone; arrow release unchanged and absent mouth falls back',()=>{
 const carrier=new Group(),mouth=new Bone(),acid=new Object3D(),arrow=new Object3D();
 mouth.name='Mouth';acid.name='Acid_Release';acid.position.set(0,.18,.25);acid.userData.rangedReleaseSeconds=.5;
 arrow.name='Arrow_Release';arrow.position.set(1,1,1);carrier.add(mouth,arrow);mouth.add(acid);
 const remove=registerRangedSocket('candidate-spitter',carrier);
 const src=rangedPresentation('candidate-spitter','acid');
 assert.deepEqual(src.origin()?.toArray(),[0,.18,.25]); mouth.position.set(.25,.4,.2);
 assert.ok(src.origin()?.distanceTo(new Vector3(.25,.58,.45))!<1e-10);
 assert.equal(src.releaseSeconds,.5);
 assert.deepEqual(rangedPresentation('candidate-spitter','arrow').origin()?.toArray(),[1,1,1]);
 assert.equal(rangedPresentation('candidate-spitter','arrow').releaseSeconds,0);remove();
 assert.equal(rangedPresentation('candidate-spitter','acid').origin(),undefined);
 const legacy=new Group(),bow=new Object3D();bow.name='Arrow_Release';bow.userData.rangedReleaseSeconds=.4;legacy.add(bow);
 const cleanup=registerRangedSocket('rogue',legacy);
 assert.equal(rangedPresentation('rogue').releaseSeconds,.4);
 assert.equal(rangedPresentation('rogue','acid').releaseSeconds,0);
 assert.equal(rangedPresentation('rogue','acid').origin(),undefined);cleanup();
});

test('acid miss endpoint clears the target without changing its saved position',()=>{
 const target:[number,number,number]=[0,.6,4];
 assert.deepEqual(acidMissEnd([0,.6,0],target),[-.62,.6,4]);
 assert.deepEqual(acidMissEnd(target,target),[.62,.6,4]);
 assert.deepEqual(target,[0,.6,4]);
});
