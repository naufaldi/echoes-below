import {readdirSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {audit} from './audit-character-preview.mjs';

// Explicitly approved Echoes Below exports only. A new file or a manifest edit
// requires review of its provenance, content and cost before changing the pins.
export const castLicence='Echoes Below game use · Tripo 3D';
const approvals={
 'cast-v1':{pin:'8a3f94ac6bb19d3a10269217e71f1176140036aaca7b253a32c4c05a6ddd8ca8',licence:castLicence,limit:136,count:94},
 'voices-v1':{pin:'d5513f73752a0a1c847c9a9e23e177718926cd3212a2b2ed931f4a56f894bfb7',licence:'Echoes Below game use · ElevenLabs',limit:72,count:937}
};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const MiB=1024*1024;
export function verifyGameMedia(source,built,verifyCopy,copyDigest=(path,bytes)=>sha(bytes)){
 const totals={actors:0,scenery:0,lines:0,effects:0};
 for(const [folder,{pin,licence,limit,count}] of Object.entries(approvals)){
  const dir=resolve(source,'assets',folder),target=resolve(built,'assets',folder);
  for(const root of [dir,target]){
   if(!lstatSync(root).isDirectory())throw Error('Expected real media directory: '+folder);
   const files=readdirSync(root,{withFileTypes:true});
   if(files.length!==count+1||files.some(file=>!file.isFile()))throw Error('Missing or unlisted game media: '+folder);
  }
  const manifest=verifyCopy(resolve(dir,'manifest.json'));
  if(sha(manifest)!==pin)throw Error('Unapproved game manifest: '+folder);
  const pack=JSON.parse(manifest),models=folder==='cast-v1',list=new Set();
  if(pack.licence!==licence||pack.files.length!==count)throw Error('Unexpected release credits or size: '+folder);
  let total=0;
  for(const entry of pack.files){
   const file=entry.file,id=file.slice(0,-4),key=models||id.startsWith('fx-')?id:id.slice(0,16);
   const valid=models?/^[a-z0-9-]{1,80}\.glb$/:/^(?:[0-9a-f]{64}|fx-[a-z-]{1,32})\.mp3$/;
   if(!valid.test(file)||list.has(key))throw Error('Unexpected or duplicate release file: '+file);
   list.add(key);
   const path=resolve(dir,file),bytes=verifyCopy(path),digest=copyDigest(path,bytes);
   if(bytes.length!==entry.bytes||digest!==entry.sha256)throw Error('Release media hash differs: '+file);
   total+=bytes.length;
   if(models){
    if(entry.licence!==licence||!['actor','scenery'].includes(entry.role)||!/^([a-f0-9]{64})$/.test(entry.sourceSha256))throw Error('Unexpected model provenance: '+file);
    const scenery=entry.role==='scenery',result=audit(path,{scenery,bytes,sha256:digest});
    if(result.mechanical!=='pass')throw Error('Release model '+file+': '+result.fail.join(', '));
    totals[scenery?'scenery':'actors']++;
   }else{
    const mp3=bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224);
    if(!mp3||bytes.length>MiB)throw Error('Invalid or over-budget recording: '+file);
    totals[id.startsWith('fx-')?'effects':'lines']++;
   }
  }
  if(total>limit*MiB)throw Error(folder+' exceeds '+limit+' MiB');
  totals[folder]=total;
 }
 if(totals.actors!==59||totals.scenery!==35||totals.effects!==15)throw Error('Incomplete cast or cue set');
 return totals;
}
