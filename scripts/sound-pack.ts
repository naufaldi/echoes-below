import {createHash} from 'node:crypto';
import {lstat,open,realpath} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Plugin} from 'vite';

const digest=/^[a-f0-9]{64}$/,effect=/^fx-[a-z][a-z-]{0,30}$/;
const hash=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const MAX_CLIP=2*1024*1024;
type Clip={sha256:string;bytes:number};
type SoundPack={base:string;clips:Map<string,Clip>};

/** The play directory contains only final takes. Do not serve the editorial files or take a path from a request. */
async function bounded(base:string,name:string,limit:number){
 const path=join(base,name),info=await lstat(path);
 if(!info.isFile()||info.size>limit||info.size<1||dirname(await realpath(path))!==base)throw Error('Invalid recording');
 const file=await open(path,'r');
 try{
  const data=Buffer.alloc(info.size);
  let read=0;
  while(read<data.length){const part=await file.read(data,read,data.length-read,read);if(!part.bytesRead)throw Error('Short recording');read+=part.bytesRead;}
  return data;
 }finally{await file.close();}
}
async function recording(base:string,slot:string,clip:Clip){
 const data=await bounded(base,slot+'.mp3',clip.bytes);
 if(data.length!==clip.bytes||hash(data)!==clip.sha256||!(data.toString('ascii',0,3)==='ID3'||data[0]===255&&(data[1]&224)===224))throw Error('Invalid recording');
 return data;
}

/** Corrupt or missing takes never block a save. Verify at discovery and again before playback. */
export async function readSoundPack(directory:string):Promise<SoundPack|undefined>{
 try{
  const base=await realpath(resolve(directory));
  const manifest=JSON.parse((await bounded(base,'pack.json',512*1024)).toString('utf8'));
  if(manifest?.version!==1||!Array.isArray(manifest.clips)||manifest.clips.length>1536)return;
  const clips=new Map<string,Clip>();
  let bytes=0;
  for(const c of manifest.clips){
   if(!c||typeof c.slot!=='string'||!(digest.test(c.slot)||effect.test(c.slot))||!Number.isSafeInteger(c.bytes)||c.bytes<128||c.bytes>MAX_CLIP||typeof c.sha256!=='string'||!digest.test(c.sha256)||clips.has(c.slot))return;
   bytes+=c.bytes;if(bytes>160*1024*1024)return;
   clips.set(c.slot,{bytes:c.bytes,sha256:c.sha256});
  }
  const list=[...clips];
  for(let i=0;i<list.length;i+=8)await Promise.all(list.slice(i,i+8).map(async([slot,c])=>{
   try{await recording(base,slot,c);}catch{clips.delete(slot);}
  }));
  if(clips.size)return {base,clips};
 }catch{/* The public kit and a missing private pack both play without recordings. */}
}

/** Audio elements request ranges, including a tiny range probe before the first play in WebKit. */
function byteRange(header:string,length:number){
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);if(!match||(!match[1]&&!match[2]))return;
 const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1;
 if(!Number.isSafeInteger(start)||start>end)return;
 return [start,end] as const;
}
export async function serveSound(pack:SoundPack,req:IncomingMessage,res:ServerResponse){
 res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','private, no-store');
 const addr=req.socket.remoteAddress,host=req.headers.host??'';
 if(!(addr==='127.0.0.1'||addr==='::ffff:127.0.0.1')||!/^127\.0\.0\.1(?::\d{1,5})?$/.test(host)||
   (req.headers.origin&&req.headers.origin!=='http://'+host)||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')){
  res.writeHead(403).end();return;
 }
 const slot=/^\/([a-z0-9-]{1,64})\.mp3(?:\?retry=[1-9]\d{0,8})?$/.exec(req.url??'')?.[1],clip=slot&&pack.clips.get(slot);
 if(!slot||!clip||!['GET','HEAD'].includes(req.method??'')){res.writeHead(404).end();return;}
 try{
  const data=await recording(pack.base,slot,clip),n=data.length;
  const range=req.headers.range?byteRange(req.headers.range,n):undefined;
  res.setHeader('Accept-Ranges','bytes');
  if(req.headers.range&&!range){res.writeHead(416,{'Content-Range':'bytes */'+n}).end();return;}
  const [start,end]=range??[0,n-1];
  if(range)res.setHeader('Content-Range',`bytes ${start}-${end}/${n}`);
  res.writeHead(range?206:200,{'Content-Type':'audio/mpeg','Content-Length':end-start+1});
  res.end(req.method==='HEAD'?undefined:data.subarray(start,end+1));
 }catch{res.writeHead(404).end();}
}

/** Only the owner launcher registers this plugin. Prefixes allow local matching without publishing a list of playable URLs. */
export function localSound(pack:SoundPack):Plugin{
 const content=[...pack.clips.keys()].map(key=>key.startsWith('fx-')?key:key.slice(0,16)).join(',');
 return {name:'echoes-recordings',apply:'serve',
  transformIndexHtml:()=>[{tag:'meta',attrs:{name:'echoes-recordings',content},injectTo:'head'}],
  configureServer(server){server.middlewares.use('/__echoes_audio',(req,res)=>{void serveSound(pack,req,res);});}};
}
