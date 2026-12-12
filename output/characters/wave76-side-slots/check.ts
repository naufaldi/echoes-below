import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {createSave,applyAction,publicSave} from '../../../server/game.js';
import {CURATED_RULES_VERSION} from '../../../shared/curated-rules.js';
import {SIDE_ADVENTURES} from '../../../server/side-adventures.js';
import {sideNpcPreviewSlot} from './candidate.js';
const expected={'water-names':'elian','borrowed-memory':'sera'} as const;
const records=JSON.parse(readFileSync('output/characters/wave57-recovery/index.json','utf8'));
const verification=new Set<string>();
for(const name of Object.values(expected)){
 const x=records.find((entry:{name:string})=>entry.name===name);
 assert.ok(x);
 assert.equal(createHash('sha256').update(readFileSync(x.file)).digest('hex'),x.sha256);
 verification.add(name);
}
const outcomes=[];
for(const a of SIDE_ADVENTURES)for(const choice of [0,1]){
 const id='side:'+a.id;
 const want=expected[a.id as keyof typeof expected];
 let save=createSave({name:'Archive validation',classId:'guardian',backgroundId:'delver',appearanceId:'ember',rulesVersion:CURATED_RULES_VERSION});
 const get=()=>publicSave(save).scene.entities.find(e=>e.id===id);
 const validate=(room:string)=>{
  const entity=get();
  assert.equal(entity?.kind,'npc');
  const before=JSON.stringify(entity);
  assert.equal(sideNpcPreviewSlot(entity!,room,verification,verification),want);
  assert.equal(sideNpcPreviewSlot(entity!,room,new Set(),verification),undefined);
  assert.equal(sideNpcPreviewSlot(entity!,room,verification,new Set()),undefined);
  assert.equal(sideNpcPreviewSlot(entity!,'threshold',verification,verification),undefined);
  assert.equal(JSON.stringify(entity),before);
 };
 save.sceneId=a.start;
 validate(a.start);
 save=applyAction(save,id+':accept',n=>n);
 save.sceneId=a.investigate;
 const clue=get();
 assert.equal(clue?.kind,'clue');
 assert.equal(sideNpcPreviewSlot(clue!,a.investigate,verification,verification),undefined);
 save=applyAction(save,id+':investigate',n=>n);
 save.sceneId=a.finish;
 validate(a.finish);
 save=applyAction(save,id+':choose-'+choice,n=>n);
 assert.equal(get(),undefined);
 save=JSON.parse(JSON.stringify(save));
 assert.equal(get(),undefined);
 outcomes.push({id,choice,slot:want??null,scenes:[a.start,a.investigate,a.finish],fallback:true,hiddenOnReload:true});
}
writeFileSync(new URL('results.json',import.meta.url),JSON.stringify(outcomes,null,2)+'\n');
console.log(outcomes.length+' private fixture routes passed; two exact known GLBs hash matched.');
