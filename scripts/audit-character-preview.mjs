import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const HERO_CUES={fighter:['Attack_Melee'],rogue:['Attack_Melee','Attack_Ranged'],wizard:['Cast_Spell'],cleric:['Cast_Spell','Attack_Melee']};
// Validate the moves each actor can actually perform. A courier's stroll is a
// travel animation. It is never an acceptable substitute for a combatant's Walk.
const VARIANTS={'human-fighter':'fighter','dwarf-guard':'fighter','dwarf-fighter':'fighter','halfling-guard':'fighter','oren-watch':'fighter','human-rogue':'rogue','dwarf-scout':'rogue','halfling-scout':'rogue','mira-pathfinder':'rogue','elf-cleric':'cleric','dwarf-cleric':'cleric','halfling-cleric':'cleric','elf-wizard':'wizard','dwarf-wizard':'wizard','halfling-wizard':'wizard'};
const VISITORS=['anja-barge','bess-mint','harl-vale','ione-foundry','jory-orchard','kes-roofer','night-clerk','ren-switch','sael-choir','vela-press'];
const SPEAKERS={...Object.fromEntries(VISITORS.map(k=>[k,['Stroll','Struggle']])),scrit:['Stroll','Taste','Share'],courier:['Stroll','Captive','Injured'],ilyra:['Stroll','Listen'],'nell-vale':['Stroll','Offer','Unroll'],elian:['Walk'],sera:['Walk'],ferryman:['Walk'],tavin:['Walk','Sit_Chair_Idle'],'warden-ys':['Walk'],'field-medic':['Walk','Tap','Reach'],glassblower:['Walk','Pour'],'keeper-neris':['Walk']};
const ENEMIES={'goblin-scout':['Attack_Melee','Attack_Ranged'],'resonant-adept':['Cast_Spell'],'conductor-aras':['Cast_Spell'],'bone-archer':['Attack_Ranged'],bone_archer:['Attack_Ranged']};
const CREATURE_CUES={'slime-brute':{anchor:'Gel',attack:['Bite_Front']},'slime-spitter':{anchor:'Mouth',attack:['Bite_Front']}};
const LIMITS={Bite_Front:1.25,Attack_Melee:1,Attack_Ranged:1,Cast_Spell:1,Use_Item:1,Dodge:.8,Hit:.6,Death:1.5};
function dimensions(bytes){
 if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.length>=24)return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
 if(bytes[0]===255&&bytes[1]===216){
  for(let i=2;i+8<bytes.length;){if(bytes[i++]!==255)break;const p=bytes[i++];if(p===255){i--;continue;}if(p===218)break;const n=bytes.readUInt16BE(i);if([192,193,194,195].includes(p))return [bytes.readUInt16BE(i+5),bytes.readUInt16BE(i+3)];if(n<2)break;i+=n;}
 }return null;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 93, limit 40); shrink it, never grow it
export function audit(file,{scenery=false,bytes=readFileSync(file),sha256}={}){
 const slot=basename(file,'.glb'),fail=[];
 if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length||bytes.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB 2.0 header');
 const jsonEnd=20+bytes.readUInt32LE(12);const d=JSON.parse(bytes.toString('utf8',20,jsonEnd)),bin=bytes.subarray(jsonEnd+8);
 if(d.asset?.version!=='2.0'||d.buffers?.length!==1||d.buffers[0].uri||bytes.length<jsonEnd+8||bytes.readUInt32LE(jsonEnd+4)!==0x004e4942||bytes.readUInt32LE(jsonEnd)!==bin.length||d.buffers[0].byteLength>bin.length)fail.push('Requires valid embedded binary buffer');
 const view=i=>{const v=d.bufferViews?.[i],o=v?.byteOffset??0;return v&&v.buffer===0&&o>=0&&v.byteLength>0&&o+v.byteLength<=bin.length?bin.subarray(o,o+v.byteLength):null;};
 const textures=(d.images??[]).map(i=>{const b=view(i.bufferView);return i.uri||!b?null:dimensions(b);});
 if(textures.some(x=>!x))fail.push('Invalid/external texture or unsupported encoding for size audit');
 const materials=d.materials??[],base=new Set(materials.map(m=>m.pbrMetallicRoughness?.baseColorTexture?.index).filter(n=>n!==undefined));
 const secondary=new Set(materials.flatMap(m=>[m.normalTexture?.index,m.occlusionTexture?.index,m.pbrMetallicRoughness?.metallicRoughnessTexture?.index]).filter(n=>n!==undefined));
 const image=t=>textures[d.textures?.[t]?.source];
 if(new Set([...base].map(t=>d.textures?.[t]?.source)).size!==1||[...base].some(t=>!image(t)||Math.max(...image(t))>2048))fail.push('Expected one base-colour atlas at <= 2048²');
 if([...secondary].some(t=>!image(t)||Math.max(...image(t))>1024))fail.push('Normal/ORM may not exceed 1024²');
 let triangles=0,skinned=0;
 for(const n of d.nodes??[]){if(n.mesh===undefined)continue;if(n.skin!==undefined)skinned++;for(const p of d.meshes?.[n.mesh]?.primitives??[]){const count=d.accessors?.[p.indices??p.attributes?.POSITION]?.count;if((p.mode??4)!==4||!count||count%3)fail.push('Unsupported or invalid triangle indices');else triangles+=count/3;}}
 if(!triangles||triangles>20000)fail.push('Triangles outside 1–20,000 (all nodes including gear)');
 if(bytes.length>4*1024*1024)fail.push('File exceeds 4 MiB');
 const joints=d.skins?.[0]?.joints?.length??0;
 const clips=Object.fromEntries((d.animations??[]).map(a=>[a.name,Math.max(0,...a.samplers.map(s=>d.accessors?.[s.input]?.max?.[0]??Infinity))]));
 if(scenery){
  if(joints||skinned||d.animations?.length)fail.push('Static scenery has a rig or clips');
 }else{
  if(d.skins?.length!==1||!joints||joints>100||!skinned||skinned>8)fail.push('Expected one rig with 1–100 bones and 1–8 skinned meshes');
  const named=new Set((d.nodes??[]).map(n=>n.name));
  const anchor=CREATURE_CUES[slot]?.anchor??'Head';
  if(![...named].some(n=>n?.toLowerCase()===anchor.toLowerCase()))fail.push('Missing '+anchor+' node');
  const hero=Object.hasOwn(HERO_CUES,slot)?slot:Object.hasOwn(VARIANTS,slot)?VARIANTS[slot]:undefined;
  if(hero){
   for(const n of ['Weapon_Main',...(hero==='fighter'?['Shield']:['Weapon_Off'])])if(!named.has(n))fail.push('Missing '+n);
   if(!materials.some(m=>m.name==='Accent'))fail.push('Missing Accent material');
  }
  const spider=slot==='venom-stalker'||slot==='cavern-hunter';
  const role=HERO_CUES[hero]??CREATURE_CUES[slot]?.attack??(Object.hasOwn(ENEMIES,slot)?ENEMIES[slot]:undefined)??(spider?['Spider_Attack']:['Attack_Melee']);
  const required=Object.hasOwn(SPEAKERS,slot)?['Idle','Talk',...SPEAKERS[slot]]:['Idle','Walk','Hit',spider?'Spider_Death':'Death',...role,...(hero?['Rest','Stroll','Talk','Guard','Guard_Idle','Use_Item','Dodge']:[])];
  for(const clip of required){if(!Object.hasOwn(clips,clip)||!Number.isFinite(clips[clip]))fail.push('Missing/unmeasurable '+clip);else if(clip in LIMITS&&clips[clip]>LIMITS[clip]+.012)fail.push(clip+' exceeds duration');}
 }
 if(d.cameras?.length||d.extensions?.KHR_lights_punctual?.lights?.length)fail.push('Unexpected light or camera');
 return {slot,bytes:bytes.length,sha256:sha256??createHash('sha256').update(bytes).digest('hex'),triangles,joints,skinned,textures,clips,mechanical:fail.length?'fail':'pass',fail:[...new Set(fail)],release:'not evaluated: provenance, body orientation, clipping, root motion, runtime quality and visual approval'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=resolve(process.argv[2]??'.');
 const report=readdirSync(dir).filter(x=>x.endsWith('.glb')).sort().map(name=>{try{return audit(resolve(dir,name));}catch(err){return {slot:basename(name,'.glb'),mechanical:'fail',fail:[String(err.message)]};}});
 console.log(JSON.stringify(report,null,2));
 if(process.argv.includes('--strict')&&(!report.length||report.some(r=>r.mechanical!=='pass')))process.exitCode=1;
}
