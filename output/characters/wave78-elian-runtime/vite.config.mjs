import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const asset='/__w78_elian.glb';
const glb=readFileSync(new URL('../wave57-recovery/elian/elian.glb',import.meta.url));
const hash='5b004f2ca1402d2122dfa223dee13471e3a7108d5227e8687584e35a69a9cc05';
if(createHash('sha256').update(glb).digest('hex')!==hash)throw Error('Elian GLB mismatch');
function once(code,key,value){if(code.split(key).length!==2)throw new Error('World source not matched: '+key);return code.replace(key,value);}
export default defineConfig({root,plugins:[{name:'private-elian-fixture',enforce:'pre',apply:'serve',
 configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url!==asset)return next();if(req.headers.host!=='127.0.0.1:5199'){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':'model/gltf-binary','content-length':glb.length,'cache-control':'no-store'});res.end(glb);});},
 transform(code,id){if(!id.endsWith('/client/World.tsx'))return;
 code=once(code,"import {characterPresentation} from './character-preview';","import {characterPresentation} from './character-preview';\nimport {sideNpcPreviewSlot} from '../output/characters/wave76-side-slots/candidate';");
 code=once(code,"function Character(props:Omit<Parameters<typeof CharacterModel>[0],'url'|'customPreview'>){","function Character({privateElian,...props}:Omit<Parameters<typeof CharacterModel>[0],'url'|'customPreview'>&{privateElian?:boolean}){");
 code=once(code,"{primary,baseline}=characterPresentation(actor)","{primary:normal,baseline}=characterPresentation(actor),primary=privateElian?{asset:'/__w78_elian.glb',preserveAsset:true}:normal");
 return once(code,"<Character actor={{...demoActor(e.id,npcPortraitSubject(e).classId,e.position),...npcPortraitSubject(e)}}","<Character privateElian={location.hostname==='127.0.0.1'&&location.port==='5199'&&new URLSearchParams(location.search).get('elian')==='on'&&sideNpcPreviewSlot(e,save.scene.id,new Set(['elian']),new Set(['elian']))==='elian'} actor={{...demoActor(e.id,npcPortraitSubject(e).classId,e.position),...npcPortraitSubject(e)}}");
 }} ,react()],server:{host:'127.0.0.1',port:5199,strictPort:true,fs:{allow:[root]}}});
