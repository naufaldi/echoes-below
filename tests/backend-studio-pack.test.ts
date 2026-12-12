import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,readFile,rm,writeFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {selfContained,verifiedSlots} from '../scripts/studio-pack.js';

const sample=()=>readFile(new URL('../public/assets/env/kaykit-archive/barrier_column.glb',import.meta.url));
function manifestRow(file:string,bytes:Buffer){
 return {file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
test('local cast accepts a complete embedded GLB and rejects truncated or externally linked files',async()=>{
 const source=await sample();
 assert.equal(selfContained(source),true);
 assert.equal(selfContained(source.subarray(0,16)),false);
 assert.equal(selfContained(source.subarray(0,-1)),false);
 const outside=Buffer.from(source),end=20+source.readUInt32LE(12);
 const document=JSON.parse(source.toString('utf8',20,end));
 document.images=[{uri:'https://images.invalid/outside.webp'}];
 delete document.materials;
 const replacement=JSON.stringify(document);
 assert(Buffer.byteLength(replacement)<=end-20);
 outside.fill(32,20,end);outside.write(replacement,20);
 assert.equal(selfContained(outside),false);
});

test('auto-discovery isolates damaged cast members and refuses traversal, wrong sizes and stale hashes',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'echoes-art-'));
 t.after(async()=>{const path=await realpath(dir);assert.equal(dirname(path),await realpath(tmpdir()));assert.match(basename(path),/^echoes-art-/);await rm(path,{recursive:true});});
 const play=join(dir,'play'),source=await sample();
 await mkdir(play);
 assert.equal((await verifiedSlots(play)).size,0);
 const good=manifestRow('wizard.glb',source),swapped=manifestRow('fighter.glb',source);
 const outside=manifestRow('../other.glb',source);
 for(const row of [good,swapped,outside])await writeFile(join(play,row.file),source);
 const manifest=[good,good,outside,{...good,file:'missing.glb'},{...good,file:'wizard.bin'},{...swapped,bytes:source.length+1},{...swapped,sha256:'0'.repeat(64)},null];
 await writeFile(join(dir,'play-manifest.json'),JSON.stringify(manifest));
 assert.deepEqual([...(await verifiedSlots(play))],[['wizard',good.sha256]]);
 await writeFile(join(play,'wizard.glb'),Buffer.from('not a GLB'));
 assert.equal((await verifiedSlots(play)).size,0);
});
