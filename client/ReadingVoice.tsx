import {useEffect,useMemo,useSyncExternalStore} from 'react';
import {bindVoice,playEffect,useAudioSettings} from './audio';
import GameButton from './GameButton';
import {hasNarrator,matchVoice,RECORDING_ROOT,type Passage,type Take} from './recording-cues';
import './recording.css';

const KEY='echoes-story-voice';
const preferences=new Set<()=>void>();
let automatic=(()=>{try{return localStorage.getItem(KEY)!=='off';}catch{return true;}})();
export function setReadAloud(on:boolean){
 automatic=on;try{localStorage.setItem(KEY,on?'on':'off');}catch{/* this visit only */}
 preferences.forEach(fn=>fn());
}
const subscribe=(fn:()=>void)=>{preferences.add(fn);return()=>preferences.delete(fn);};
export const useReadAloud=()=>useSyncExternalStore(subscribe,()=>automatic);

type State='looking'|'none'|'ready'|'playing'|'paused'|'ended'|'retry';
const audience=new Set<()=>void>();
// Chromium reuses a failed media load across new Audio elements even with no-store.
// Give only the interrupted recording a fresh address when the player retries.
const attempts=new Map<string,number>();
let active:Reader|undefined;
const listen=(fn:()=>void)=>{audience.add(fn);return()=>audience.delete(fn);};
export const useReadingRole=()=>useSyncExternalStore(listen,()=>active?.role);

/** The reader belongs to a single visible page. A late fetch, play rejection or ended event
 * from a replaced page cannot turn a page, change the speaker or start the next take. */
class Reader{
 private state:State='looking';
 private listeners=new Set<()=>void>();
 private tracks:Take[]=[];
 private index=0;
 private el?:HTMLAudioElement;
 private generation=0;
 private allowed=false;
 private intent:'manual'|'auto'|'paused'='auto';
 constructor(autoplay:boolean){if(!autoplay)this.intent='paused';}
 get role(){return this.tracks[this.index]?.role??'';}
 get pausedByUser(){return this.intent==='paused';}
 snapshot=()=>this.state;
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>this.listeners.delete(fn);};
 private show(state:State){if(this.state!==state){this.state=state;this.listeners.forEach(fn=>fn());}}
 private floor(on:boolean){
  if(on&&active!==this){active?.stop();active=this;}// oxlint-disable-line typescript/no-this-alias -- module pointer to the reader that holds the floor, not a closure alias
  else if(!on&&active===this)active=undefined;
  else return;
  audience.forEach(fn=>fn());
 }
 private release(){
  this.floor(false);
  if(!this.el)return;
  const a=this.el;this.el=undefined;
  a.onended=null;a.onplaying=null;a.onerror=null;a.ontimeupdate=null;
  a.pause();a.removeAttribute('src');a.load();
 }
 mount(parts:Passage[]){
  const ticket=++this.generation;
  this.show('looking');
  if(hasNarrator&&parts.length)void matchVoice(parts).then(takes=>{
   if(this.generation!==ticket)return;
   this.tracks=takes;this.show(takes.length?'ready':'none');this.sync();
  }).catch(()=>{if(this.generation===ticket)this.show('none');});
  else this.show('none');
  document.addEventListener('visibilitychange',this.sync);
  return()=>{this.generation++;document.removeEventListener('visibilitychange',this.sync);this.release();};
 }
 allow(on:boolean){this.allowed=on;this.sync();}
 private sync=()=>{
  if(!this.tracks.length||this.state==='ended'||this.state==='retry')return;
  const willing=this.intent==='manual'||(this.intent==='auto'&&automatic);
  if(!this.allowed||document.hidden||!willing){
   this.floor(false);this.el?.pause();
   this.show(this.el?'paused':'ready');return;
  }
  if(this.state==='playing')return;
  const take=this.tracks[this.index];
  const attempt=attempts.get(take.slot)??0;
  const a=this.el??new Audio(RECORDING_ROOT+take.slot+'.mp3'+(attempt?'?retry='+attempt:''));
  // Follow the recording's playhead. Pausing the page must also pause the bell.
  const toll=take.tollAt;
  if(!this.el&&toll)a.ontimeupdate=()=>{
   if(a.currentTime<toll||a.paused)return;
   a.ontimeupdate=null;playEffect('toll');
  };
  this.el=a;
  const failed=()=>{
   if(this.el!==a||a.onerror!==failed||this.state!=='playing')return;
   attempts.set(take.slot,attempt+1);
   this.release();this.show('retry');
  };
  a.onplaying=()=>{if(this.el===a&&this.state==='playing')this.floor(true);};
  a.onended=()=>{
   if(this.el!==a)return;
   this.release();this.index++;
   if(this.index===this.tracks.length){this.show('ended');return;}
   this.show('ready');this.sync();
  };
  a.onerror=failed;
  this.show('playing');bindVoice(a);
  void a.play().catch(failed);
 };
 toggle=()=>{
  // Retry just the interrupted line. Only Replay starts the whole page over.
  if(this.state==='ended')this.index=0;
  if(this.state==='ended'||this.state==='retry')this.show('ready');
  this.intent=this.state==='playing'?'paused':'manual';this.sync();
 };
 stop=()=>{this.intent='paused';this.release();this.show('ended');};
}

/** Changing a setting or opening the journal pauses in place. A different passage gets a new reader. */
export function useReadingVoice(parts:Passage[],allowed=true,autoplay=true){
 const signature=hasNarrator?JSON.stringify(parts):'[]';
 const reader=useMemo(()=>new Reader(autoplay),[signature,autoplay]);
 const state=useSyncExternalStore(reader.subscribe,reader.snapshot);
 const auto=useReadAloud(),s=useAudioSettings(),muted=s.muted||!s.voice||!s.master;
 useEffect(()=>reader.mount(JSON.parse(signature)),[reader,signature]);
 useEffect(()=>reader.allow(allowed&&!muted),[reader,allowed,muted,auto]);
 const hold=!muted&&(state==='playing'||(state==='looking'&&auto)||(state==='paused'&&(auto||reader.pausedByUser)));
 // Only the media element's playing event signals a voice actually started.
 const audible=useSyncExternalStore(listen,()=>active===reader);
 return {state,toggle:reader.toggle,stop:reader.stop,hold,muted,audible};
}

export function ReadControl({player,small=false}:{player:ReturnType<typeof useReadingVoice>;small?:boolean}){
 const {state,toggle,muted}=player;if(state==='none'||state==='looking')return null;
 const label=state==='playing'?'Pause':state==='paused'?'Resume':state==='ended'?'Replay':state==='retry'?'Retry':'Listen';
 const title=muted?'Turn up voice volume in Settings':label==='Listen'?'Listen to this passage':label+' narration';
 return <GameButton className={'read-control'+(small?' read-icon':'')} onClick={toggle} disabled={muted} aria-label={title} title={title} data-voice={state}>
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
   {state==='playing'?<path d="M5 4h3v12H5zm7 0h3v12h-3z"/>:state==='ended'?<path d="M4 10a6 6 0 1 0 2-4.47M2 3v4h4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/>:<path d="M6 3.5 16 10 6 16.5z"/>}
  </svg>{!small&&label}
 </GameButton>;
}
