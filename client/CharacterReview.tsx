import {Component,Suspense,useEffect,useMemo,useState,type ReactNode} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls,useAnimations,useGLTF} from '@react-three/drei';
import {Box3,Vector3,AnimationClip} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {CHARACTER_PREVIEW_SLOTS} from './character-preview';

function Model({url,clip,ready}:{url:string;clip:string;ready:(names:string[])=>void}){
 const gltf=useGLTF(url);
 const obj=useMemo(()=>clone(gltf.scene),[gltf.scene]);
 const clips=gltf.animations as AnimationClip[];
 const {actions}=useAnimations(clips,obj);
 useEffect(()=>{ready(clips.map(c=>c.name));},[clips,ready]);
 useEffect(()=>{const action=actions[clip];action?.reset().play();return()=>{action?.stop();};},[actions,clip]);
 const bounds=useMemo(()=>{const box=new Box3().setFromObject(obj),center=box.getCenter(new Vector3()),scale=1.7/Math.max(.001,box.getSize(new Vector3()).y);return {scale,position:[-center.x*scale,-box.min.y*scale,-center.z*scale] as [number,number,number]};},[obj]);
 return <group scale={bounds.scale} position={bounds.position}><primitive object={obj}/></group>;
}
class ReviewBoundary extends Component<{children:ReactNode},{failure:boolean}>{
 state={failure:false};
 static getDerivedStateFromError(){return {failure:true};}
 render(){return this.state.failure?<p role="alert">Candidate failed to render in WebGL.</p>:this.props.children;}
}
const base='/__echoes_character_review/';
export default function CharacterReview(){
 const [slot,setSlot]=useState(CHARACTER_PREVIEW_SLOTS[0]),[availability,setAvailability]=useState('checking'),[clips,setClips]=useState<string[]>([]),[clip,setClip]=useState(''),[loaded,setLoaded]=useState(false);
 const ready=useMemo(()=>(names:string[])=>{setClips(names);setLoaded(true);},[]);
 const url=base+slot+'.glb';
 useEffect(()=>{const controller=new AbortController();setAvailability('checking');setLoaded(false);setClips([]);setClip('');
  void fetch(url,{method:'HEAD',signal:controller.signal}).then(res=>{if(!controller.signal.aborted)setAvailability(res.ok&&res.headers.get('Content-Type')==='model/gltf-binary'?'ready':'missing');}).catch(()=>{if(!controller.signal.aborted)setAvailability('missing');});
  return()=>controller.abort();
 },[url]);
 return <main style={{height:'100vh',display:'grid',gridTemplateColumns:'300px 1fr',background:'#121b20',color:'#f9f2db'}}><section style={{padding:20,overflowY:'auto'}}><h1>Character model review</h1><p>Private local preview. A rendered model is not approved for the game.</p><label>Character <select aria-label="Character" value={slot} onChange={e=>setSlot(e.target.value)}>{CHARACTER_PREVIEW_SLOTS.map(id=><option key={id}>{id}</option>)}</select></label><p role="status">{availability==='ready'&&loaded?clips.length+' animation clips':availability==='missing'?'No local candidate loaded':'Checking local candidate…'}</p>{clips.length>0&&<label>Animation <select aria-label="Animation" value={clip} onChange={e=>setClip(e.target.value)}><option value="">Rest pose</option>{clips.map(c=><option key={c}>{c}</option>)}</select></label>}<p><a href={'/?characterPreview='+slot}>Open in game as available</a></p></section><ReviewBoundary key={slot}><Canvas camera={{position:[2.8,2.4,3.7],fov:37}}><color attach="background" args={['#202e35']}/><ambientLight intensity={1.6}/><directionalLight position={[3,6,4]} intensity={2.2}/><OrbitControls target={[0,.85,0]}/><mesh position={[0,-.04,0]}><cylinderGeometry args={[1,1,.08,32]}/><meshStandardMaterial color="#47514a"/></mesh>{availability==='ready'&&<Suspense fallback={null}><Model key={slot} url={url} clip={clip} ready={ready}/></Suspense>}</Canvas></ReviewBoundary></main>;
}
