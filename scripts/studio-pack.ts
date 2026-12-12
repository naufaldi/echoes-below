import {createHash} from 'node:crypto';
import {readFile,realpath,stat} from 'node:fs/promises';
import {join,dirname} from 'node:path';

const fileName=/^[a-z0-9-]{1,80}\.glb$/;
/** The player opens only self-contained exports. Never let a sidecar URI turn
 * a local artwork selection into a network request. */
export function selfContained(bytes:Buffer){
 if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length||bytes.toString('ascii',16,20)!=='JSON')return false;
 const end=20+bytes.readUInt32LE(12);if(end>bytes.length)return false;
 try{
  const json=JSON.parse(bytes.toString('utf8',20,end));
  return json.asset?.version==='2.0'&&Array.isArray(json.meshes)&&json.meshes.length>0&&[...(json.buffers??[]),...(json.images??[])].every(o=>o.uri===undefined||/^data:/i.test(o.uri));
 }catch{return false;}
}

/** The automatic Windows pack lives outside the project. Verify each game export
 * individually, so one missing file leaves the rest of the party intact. */
export async function verifiedSlots(directory:string){
 const slots=new Map<string,string>();
 try{
  const base=await realpath(directory),manifest:unknown=JSON.parse(await readFile(join(base,'..','play-manifest.json'),'utf8'));
  if(!Array.isArray(manifest))return slots;
  for(const row of manifest){
   if(!row||typeof row.file!=='string'||!fileName.test(row.file)||!(row.bytes>0&&row.bytes<=8*1024*1024))continue;
   try{
    const path=await realpath(join(base,row.file));if(dirname(path)!==base)continue;
    const info=await stat(path);if(!info.isFile()||info.size!==row.bytes)continue;
    const bytes=await readFile(path);
    if(createHash('sha256').update(bytes).digest('hex')===row.sha256&&selfContained(bytes))slots.set(row.file.slice(0,-4),row.sha256);
   }catch{/* Missing or inaccessible models use the bundled artwork. */}
  }
 }catch{/* The pack is optional. */}
 return slots;
}
