import {createHash} from 'node:crypto';
import {guardV3PrivateContact,guardV3PrivateContactFile} from '../client/guard-private-contact.ts';
import {createReadStream} from 'node:fs';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import type {Plugin} from 'vite';

export default function characterPreview():Plugin{
 return {name:'echoes-private-character-preview',apply:'serve',configureServer(server){
  const directory=process.env.ECHOES_CHARACTER_PREVIEW_DIR;
  if(!directory)return;
  server.middlewares.use('/__echoes_character_review',(req,res,next)=>{
   const addr=req.socket.remoteAddress;
   if((addr!=='127.0.0.1'&&addr!=='::ffff:127.0.0.1')||req.headers.host?.split(':')[0]!=='127.0.0.1'){res.statusCode=403;res.end();return;}
   const filename=/^\/([a-z0-9-]+\.glb|(?:elian|sera)-neutral\.png)$/.exec(req.url??'')?.[1];
   if(!filename||!['GET','HEAD'].includes(req.method??'')){next();return;}
   void(async()=>{try{
    const base=await realpath(directory),file=await realpath(resolve(base,filename===guardV3PrivateContactFile?'goblin-guard.glb':filename));if(!file.startsWith(base+sep))throw Error('Invalid preview path');
    const info=await stat(file);if(!info.isFile())throw Error('Invalid preview file');
    if(filename===guardV3PrivateContactFile){
     const bytes=await readFile(file);if(createHash('sha256').update(bytes).digest('hex')!==guardV3PrivateContact.sha256)throw Error('Guard profile does not match');
     res.setHeader('Content-Type','model/gltf-binary');res.setHeader('Content-Length',bytes.length);res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:bytes);return;
    }
    res.setHeader('Content-Type',filename.endsWith('.png')?'image/png':'model/gltf-binary');res.setHeader('Content-Length',info.size);res.setHeader('Cache-Control','no-store');
    if(req.method==='HEAD'){res.end();return;}
    const stream=createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
   }catch{res.statusCode=404;res.end();}})();
  });
 }};
}
