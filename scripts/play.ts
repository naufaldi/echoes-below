import {existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer,type ViteDevServer} from 'vite';
import {buildApp} from '../server/app.js';
import {verifiedSlots} from './studio-pack.js';
import {localSound,readSoundPack} from './sound-pack.js';

// Run the game and its API together. The development-only preview route stays on loopback.
export async function startGame({database,open=true,port=5187}:{database?:string;open?:boolean;port?:number}={}){
 const local=process.env.LOCALAPPDATA,custom=process.env.ECHOES_CHARACTER_PREVIEW_DIR;
 // An owner can move the private game export with the project. Its manifest
 // is checked exactly like the installed pack, never copied to the public build.
 const bundled=resolve(fileURLToPath(new URL('../output/playtest-v1/play',import.meta.url)));
 const directory=custom||(existsSync(join(bundled,'..','play-manifest.json'))&&existsSync(bundled)?bundled:local&&join(local,'EchoesBelow','SeventhChime-v1','play'));
 const [verified,sound]=await Promise.all([directory&&!custom?verifiedSlots(directory):undefined,
  readSoundPack(fileURLToPath(new URL('../output/audio/seventh-chime-v1/play',import.meta.url)))]);
 const slots=verified?[...verified.keys()].sort():custom&&existsSync(custom)?
  readdirSync(custom,{withFileTypes:true}).filter(f=>f.isFile()&&/^[a-z0-9-]+\.glb$/.test(f.name)).map(f=>f.name.slice(0,-4)):[];
 const app=await buildApp({database});
 let web:ViteDevServer|undefined;
 const close=async()=>{try{await web?.close();}finally{await app.close();}};
 try{
  const host='127.0.0.1',target=await app.listen({host,port:0}),path=slots.length?'/?studio=local':'/';
  web=await createServer({plugins:[sound&&localSound(sound),slots.length?{name:'echoes-local-cast',apply:'serve',api:verified?{directory,verified}:undefined,transformIndexHtml:()=>
   (custom?['echoes-local-cast']:['echoes-local-cast','echoes-tripo']).map(name=>({tag:'meta',attrs:{name,content:slots.join(',')},injectTo:'head'}))}:false],
   server:{host,port,open:open?path:false,cors:false,proxy:{'/api':{target}}}});
  await web.listen();
  return {url:(web.resolvedUrls?.local[0]??'').replace(/\/$/,'')+path,slots,recordings:sound?.clips.size??0,close};
 }catch(error){await close();throw error;}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {url,slots,recordings,close}=await startGame({open:!process.argv.includes('--no-open')});
 console.log('Echoes Below · '+url);
 console.log(slots.length?`Local art enabled · ${slots.length} models available`:'Playing with the bundled cast.');
 if(recordings)console.log(`Local sound enabled · ${recordings} checked recordings`);
 console.log('Keep this window open while playing. Press Ctrl+C to close the game.');
 for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,()=>{void close().then(()=>process.exit(0));});
}
