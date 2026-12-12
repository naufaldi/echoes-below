import {createHash} from 'node:crypto';
import {guardV3PrivateContact,guardV3PrivateContactFile} from '../client/guard-private-contact.ts';
import {selfContained} from './studio-pack.ts';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import type {Plugin} from 'vite';

export default function characterPreview():Plugin{
 return {name:'echoes-private-character-preview',apply:'serve',configureServer(server){
  const pack=server.config.plugins.find(plugin=>plugin.name==='echoes-local-cast')?.api as {directory:string;verified:Map<string,string>}|undefined;
  const directory=pack?.directory??process.env.ECHOES_CHARACTER_PREVIEW_DIR;
  if(!directory)return;
  server.middlewares.use('/__echoes_character_review',(req,res)=>{
   const addr=req.socket.remoteAddress;
   res.setHeader('Cross-Origin-Resource-Policy','same-origin');
   if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)||(addr!=='127.0.0.1'&&addr!=='::ffff:127.0.0.1')||req.headers.host?.split(':')[0]!=='127.0.0.1'){res.statusCode=403;res.end();return;}
   const filename=/^\/([a-z0-9-]+\.glb|(?:elian|sera)-neutral\.png)$/.exec(req.url??'')?.[1];
   if(!filename||!['GET','HEAD'].includes(req.method??'')||(pack&&!pack.verified.has(filename.split('.')[0]))){res.statusCode=404;res.end();return;}
   void(async()=>{try{
    const base=await realpath(directory),file=await realpath(resolve(base,filename===guardV3PrivateContactFile?'goblin-guard.glb':filename));if(!file.startsWith(base+sep))throw Error('Invalid preview path');
    const info=await stat(file);if(!info.isFile()||info.size>32*1024*1024)throw Error('Invalid preview file');
    const bytes=await readFile(file),png=filename.endsWith('.png');
    if(!png&&!selfContained(bytes))throw Error('Invalid local model');
    // A replacement after discovery must not inherit the old file's attribution.
    const expected=filename===guardV3PrivateContactFile?guardV3PrivateContact.sha256:pack?.verified.get(filename.split('.')[0]);
    if(expected&&createHash('sha256').update(bytes).digest('hex')!==expected)throw Error('Local profile does not match');
    res.setHeader('Content-Type',png?'image/png':'model/gltf-binary');res.setHeader('Content-Length',bytes.length);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.end(req.method==='HEAD'?undefined:bytes);
   }catch{res.statusCode=404;res.end();}})();
  });
 }};
}
