import {releaseCues,VOICE_ROOT} from './release-media.js';
/** Exact matches only. Neither unused dialogue nor a service key belongs in the client. */
export interface Passage {text:string;role?:string;tollAt?:number}
export interface Take {slot:string;role:string;tollAt?:number}
const local=import.meta.env?.DEV&&typeof window!=='undefined'&&window.location.hostname==='127.0.0.1'?document.querySelector<HTMLMetaElement>('meta[name="echoes-recordings"]')?.content:undefined;
export const RECORDING_ROOT=import.meta.env?.DEV&&local?'/__echoes_audio/':VOICE_ROOT;
const index=new Set(local?.split(',')??releaseCues);
export const hasNarrator=[...index].some(id=>/^[a-f0-9]{16}$/.test(id));
export const hasEffect=(id:string)=>index.has('fx-'+id);
export const canonical=(text:string)=>text.trim().replace(/\s+/g,' ');
export async function recordingId(text:string,role=''){
 const bytes=new TextEncoder().encode('echoes:1\n'+role+'\n'+canonical(text));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

/** A book page can hold several takes or a single take spanning several sentences.
 * Prefer the longest available phrase, backtracking when a page would otherwise end partway through a line. */
export async function passageTakes({text,role='',tollAt}:Passage,available:ReadonlySet<string>=index):Promise<Take[]>{
 const line=canonical(text);
 if(!available.size||!line||line.length>1400)return [];
 const key=await recordingId(line,role);
 if(available.has(key.slice(0,16)))return [{slot:key,role,...(tollAt?{tollAt}:{})}];
 const parts=line.split(/(?<=[.!?…,;]["”’\)\]]?) /);
 if(parts.length<2||parts.length>28)return [];
 const memo=new Map<number,Take[]>();
 async function match(start:number):Promise<Take[]>{
  if(memo.has(start))return memo.get(start)!;
  for(let end=parts.length;end>start;end--){
   if(!start&&end===parts.length)continue;
   const slot=await recordingId(parts.slice(start,end).join(' '),role);
   if(!available.has(slot.slice(0,16)))continue;
   const rest=await match(end);
   if(rest.length||end===parts.length){const takes=[{slot,role},...rest];memo.set(start,takes);return takes;}
  }
  memo.set(start,[]);return [];
 }
 return match(0);
}
export async function matchVoice(parts:Passage[],available:ReadonlySet<string>=index){
 if(!available.size)return [];
 return (await Promise.all(parts.filter(p=>p.text).map(p=>passageTakes(p,available)))).flat();
}
