import {useEffect,useRef,useSyncExternalStore} from 'react';
import {effectFor,travelEffect,type Effect,musicModeFor,outcomeCue,parseAudioSettings,sceneCues,type AudioSettings,type MusicMode,type NaturalEvent,type Sfx} from './audio-cues.js';
import {hasEffect,RECORDING_ROOT} from './recording-cues.js';
import type {WorldCue} from './combat-cue.js';
import type {PublicSave,PresentationFrame} from '../shared/types.js';

/** Music, ambience and SFX. Nothing is created or fetched until the first pointer/key gesture; voice stays an HTMLAudioElement owned by App. */
const KEY='echoes-audio',BASE='/assets/audio/',DUCK=.3;
const SFX:Record<Sfx,{files:string[];level:number}>={'dice-shake':{files:['sfx/dice-shake.m4a'],level:.7},'die-throw':{files:['sfx/die-throw.m4a'],level:.9},hit:{files:['sfx/hit-1.m4a','sfx/hit-2.m4a'],level:.9},miss:{files:['sfx/miss.m4a'],level:.8},footstep:{files:[1,2,3,4].map(i=>`sfx/footstep-${i}.m4a`),level:.35},'door-open':{files:['sfx/door-open.m4a'],level:.7},'ui-click':{files:['sfx/ui-click.m4a'],level:.5}};
type Loop='explore'|'combat'|'ambience';
const LOOPS:Record<Loop,string>={explore:'music/exploration-in-darkness.m4a',combat:'music/combat-determined-pursuit.m4a',ambience:'ambience/dungeon-ambience.m4a'};
const MIX:Record<MusicMode,Record<Loop,number>>={silent:{explore:0,combat:0,ambience:0},explore:{explore:.55,combat:0,ambience:.8},combat:{explore:0,combat:.6,ambience:.35},calm:{explore:0,combat:0,ambience:.6}};

let settings:AudioSettings=(()=>{try{return parseAudioSettings(localStorage.getItem(KEY));}catch{return parseAudioSettings(null);}})();
const listeners=new Set<()=>void>(),voices=new Set<HTMLAudioElement>();
let graph:{ctx:AudioContext;master:GainNode;music:GainNode;impact:GainNode;sfx:GainNode}|null=null,mode:MusicMode='silent',ducked=false,stepsUntil=0;
const loops=new Map<Loop,{el:HTMLAudioElement;gain:GainNode;stop?:ReturnType<typeof setTimeout>}>(),buffers=new Map<string,Promise<AudioBuffer|null>>();

const ramp=(param:AudioParam,value:number,seconds:number)=>{const now=graph!.ctx.currentTime,current=param.value;param.cancelScheduledValues(now);param.setValueAtTime(current,now);param.linearRampToValueAtTime(value,now+seconds);};
function applyLevels(){
 voices.forEach(el=>el.volume=voiceVolume());
 if(!graph)return;ramp(graph.master.gain,settings.muted?0:settings.master,.08);ramp(graph.music.gain,settings.music*(ducked?DUCK:1),ducked?.12:.65);ramp(graph.sfx.gain,settings.sfx*(ducked?.62:1),ducked?.08:.24);
}
function applyMode(){
 if(!graph)return;
 for(const loop of Object.keys(LOOPS) as Loop[]){
  const fade=mode==='combat'?.55:1.6,target=MIX[mode][loop];let track=loops.get(loop);
  if(!track){if(!target)continue;const el=new Audio(BASE+LOOPS[loop]);el.loop=true;const gain=graph.ctx.createGain();gain.gain.value=0;graph.ctx.createMediaElementSource(el).connect(gain).connect(graph.music);track={el,gain};loops.set(loop,track);}
  clearTimeout(track.stop);ramp(track.gain.gain,target,fade);
  if(target){if(track.el.paused)track.el.play().catch(()=>{});}else{const t=track;t.stop=setTimeout(()=>t.el.pause(),fade*1000+100);}
 }
}
function buffer(file:string){
 let pending=buffers.get(file);
 if(!pending){pending=fetch(file.startsWith(RECORDING_ROOT)?file:BASE+file).then(r=>{if(!r.ok)throw Error(r.statusText);return r.arrayBuffer();}).then(bytes=>graph!.ctx.decodeAudioData(bytes)).catch(()=>{console.warn('Sound unavailable:',file);return null;});buffers.set(file,pending);}
 return pending;
}
function unlock(){
 if(graph)return;removeEventListener('pointerdown',unlock,true);removeEventListener('keydown',unlock,true);
 try{
  const ctx=new AudioContext(),master=ctx.createGain(),music=ctx.createGain(),impact=ctx.createGain(),sfx=ctx.createGain();
  master.gain.value=0;music.gain.value=0;sfx.gain.value=0;music.connect(impact).connect(master);sfx.connect(master);master.connect(ctx.destination);
  graph={ctx,master,music,impact,sfx};void ctx.resume().catch(()=>{});
 }catch{return;}
 applyLevels();applyMode();primeEffects();
}
if(typeof window!=='undefined'){addEventListener('pointerdown',unlock,true);addEventListener('keydown',unlock,true);
 // Primary buttons click, whether pressed by pointer or keyboard.
 document.addEventListener('click',e=>{const b=(e.target as Element|null)?.closest?.('button.primary,button.action');if(b&&!(b as HTMLButtonElement).disabled)playSfx('ui-click');},true);}

type Sample=Exclude<Effect,'critical'|'lethal'>;
const effects:Record<Sample,[number,Sfx?]>={
 toll:[.48],strike:[.84,'hit'],evade:[.65,'miss'],brace:[1,'hit'],release:[.64],arcane:[.63],blessing:[.65],potion:[.66],
 cast:[.58,'dice-shake'],land:[.84,'die-throw'],gate:[.62,'door-open'],step:[.35,'footstep'],wet:[.31,'footstep'],letter:[.56],coin:[.35,'ui-click']
};
const recorded=(id:Sample)=>RECORDING_ROOT+'fx-'+id+'.mp3';
function primeEffects(){
 for(const key of Object.keys(effects) as Sample[]){
  const [,fallback]=effects[key];
  if(hasEffect(key))void buffer(recorded(key));
  else if(fallback&&effectFor[fallback]===key)SFX[fallback].files.forEach(buffer);
 }
}
// A skipped beat can still be decoding, scheduled in the future or already sounding.
let generation=0;
const active=new Set<AudioScheduledSourceNode>();
function track(source:AudioScheduledSourceNode){
 active.add(source);source.onended=()=>active.delete(source);
}
export function cancelCombatAudio(){
 generation++;
 for(const source of active)source.stop();
 active.clear();
 if(graph)ramp(graph.impact.gain,1,.06);
}
const combatSamples=new Set<Sample>(['strike','brace','evade','release','arcane','blessing','potion','cast','land']);
function duckImpact(depth:number,length:number){
 const {ctx,impact}=graph!;
 ramp(impact.gain,depth,.024);
 impact.gain.linearRampToValueAtTime(1,ctx.currentTime+length);
}
export function playSfx(cue:Sfx,delay=0){playEffect(effectFor[cue],delay);}
export function playEffect(key:Effect,delay=0){
 if(!graph||settings.muted||!settings.master||!settings.sfx)return;
 // Keep the transient at contact. A bright metal snap follows a critical,
 // while a finishing blow settles into a slower, lower stone contact.
 if(key==='critical'||key==='lethal'){
  const lethal=key==='lethal';
  play('strike',delay,{rate:lethal?.81:1.09,duck:lethal?.46:.58});
  if(lethal)play('step',delay+.16,{rate:.61,combat:true});
  else play('brace',delay+.045,{amplitude:.36,rate:1.32});
  return;
 }
 if(key==='step'||key==='wet'){
  const now=graph.ctx.currentTime;if(now<stepsUntil)return;stepsUntil=now+.95;
  for(let i=0;i<3;i++)play(key,i*.32);return;
 }
 play(key,delay,{duck:key==='strike'?.79:key==='brace'?.85:undefined});
}
function play(key:Sample,delay:number,{amplitude=1,rate=1,duck,combat=combatSamples.has(key)}:{amplitude?:number;rate?:number;duck?:number;combat?:boolean}={}){
 const g=graph!,at=g.ctx.currentTime+delay,token=generation;
 const stale=()=>graph!==g||settings.muted||!settings.master||!settings.sfx||g.ctx.currentTime-at>(combat?.12:.35)||(combat&&token!==generation);
 const [level,fallback]=effects[key];
 function start(data:AudioBuffer|null,scale:number){
  if(!data||stale())return;
  const source=g.ctx.createBufferSource(),gain=g.ctx.createGain();
  source.buffer=data;gain.gain.value=scale*amplitude;if(rate!==1)source.playbackRate.value=rate;source.connect(gain).connect(g.sfx);
  if(combat)track(source);
  if(duck!==undefined&&at<=g.ctx.currentTime)duckImpact(duck,duck<.6?.62:.29);
  source.start(Math.max(at,g.ctx.currentTime));
 }
 const stock=()=>{
  if(!fallback||stale())return;
  const {files,level}=SFX[fallback];
  void buffer(files[Math.floor(Math.random()*files.length)]).then(data=>start(data,level));
 };
 if(hasEffect(key))void buffer(recorded(key)).then(data=>data?start(data,level):stock());
 else stock();
}

/** The contact, step and first phrase are keyed to the performers, so a
 * camera change cannot restart them. All three use the existing SFX bus. */
export function stageSound(beat:'paw'|'pane'|'bird',index=0){
 if(!graph||graph.ctx.state!=='running'||settings.muted||!settings.master||!settings.sfx)return;
 if(beat==='paw'){
  // Two light contacts, repitched from the recorded stone footstep.
  const pace=index===1?1.84:index===2?2.05:2.19;
  play('step',0,{amplitude:.47,rate:pace});play('step',.058,{amplitude:.29,rate:pace*1.11});return;
 }
 const {ctx,sfx}=graph,now=ctx.currentTime;
 function tone(pitches:number[],peak:number,length:number,attack:number,hold:number){
  const o=ctx.createOscillator(),out=ctx.createGain();
  o.frequency.setValueAtTime(pitches[0],now);
  for(let i=1;i<pitches.length;i++)o.frequency.exponentialRampToValueAtTime(pitches[i],now+i*length/(pitches.length-1));
  out.gain.setValueAtTime(0,now);
  out.gain.linearRampToValueAtTime(peak,now+attack);
  out.gain.linearRampToValueAtTime(peak*.72,now+hold);
  out.gain.exponentialRampToValueAtTime(.0001,now+length);
  o.connect(out).connect(sfx);o.start(now);o.stop(now+length+.01);
 }
 if(beat==='pane'){
  tone([880,879.2],.063,.95,.012,.044);
  tone([878,878.6],.025,1.04,.021,.076);
  tone([2324,2323],.017,.36,.005,.014);return;
 }
 const song=[
  [1530,1812,1886,1910,1780,1470,1390],
  [1410,1620,2070,1920,1800],
  [1772,1554,1491,1700,1858,1750,1840,1745,1660,1550,1420]
 ];
 const notes=song[index],length=[.36,.24,.49][index];
 if(!notes)return;
 tone(notes,.043,length,.03,length*.58);
 tone(notes.map(hz=>2*hz),.0046,length*.91,.018,length*.39);
}
/** Synthesised, so no new download enters the asset bundle: a natural 20 rings a bright two-partial chime; a natural 1 is a low knock with a short burst of grit, like stone cracking. */
export function playNatural(event:NaturalEvent){
 if(!graph||settings.muted||!settings.master||!settings.sfx)return;const {ctx,sfx}=graph,now=ctx.currentTime;
 const voice=(type:OscillatorType,from:number,to:number,peak:number,length:number,at=0)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(from,now+at);o.frequency.exponentialRampToValueAtTime(to,now+at+length);g.gain.setValueAtTime(0,now+at);g.gain.linearRampToValueAtTime(peak,now+at+.008);g.gain.exponentialRampToValueAtTime(.0001,now+at+length);o.connect(g).connect(sfx);track(o);o.start(now+at);o.stop(now+at+length+.02);};
 if(event==='natural-20'){voice('sine',1318.5,1318.5,.22,1.1);voice('sine',1975.5,1975.5,.12,.8,.06);voice('triangle',659.3,659.3,.1,.6);return;}
 voice('sine',110,55,.5,.35);
 const grit=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.12),ctx.sampleRate),data=grit.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3;
 const noise=ctx.createBufferSource(),band=ctx.createBiquadFilter(),g=ctx.createGain();noise.buffer=grit;band.type='bandpass';band.frequency.value=1800;band.Q.value=.9;g.gain.value=.35;noise.connect(band).connect(g).connect(sfx);track(noise);noise.start(now+.02);
}
/** Dice and outcome sounds for one committed playback frame; the baseline is the state shown before this frame. */
export function playFrameCues(stage:'start'|'reveal',frame:PresentationFrame,baseline:Pick<PublicSave,'party'|'enemies'>,cue?:WorldCue|null){
 if(stage==='start'){if(frame.log.rolls.length)playSfx('dice-shake');return;}
 if(frame.log.rolls.length)playSfx('die-throw');
 // CombatCues owns the contact frame. Keep a text fallback for older logs with no target or reaction.
 if(cue?.missTargetId||cue?.changes.some(c=>c.delta<0))return;
 const outcome=outcomeCue([...baseline.party,...baseline.enemies],[...frame.party,...frame.enemies],frame.log.text);if(outcome)playSfx(outcome,frame.log.rolls.length?.18:0);
}
export function voiceVolume(){return settings.muted?0:settings.voice*settings.master;}
/** Keeps a voice under its own level, master volume and mute, including changes made while it plays. */
export function bindVoice(el:HTMLAudioElement){
 if(!voices.has(el)){
  // Removing src can replace a queued pause event with emptied. Retire all listeners together on either path.
  const events=['pause','ended','error','emptied'];
  const release=()=>{voices.delete(el);events.forEach(type=>el.removeEventListener(type,release));};
  events.forEach(type=>el.addEventListener(type,release));voices.add(el);
 }
 el.volume=voiceVolume();
}
export function setAudioSettings(patch:Partial<AudioSettings>){settings=parseAudioSettings(JSON.stringify({...settings,...patch}));try{localStorage.setItem(KEY,JSON.stringify(settings));}catch{}if(settings.muted||!settings.master||!settings.sfx)cancelCombatAudio();applyLevels();listeners.forEach(l=>l());}
export function useAudioSettings(){return useSyncExternalStore(l=>{listeners.add(l);return()=>listeners.delete(l);},()=>settings);}
/** Music follows the save's mode with a crossfade, ducks under a voice line, and room changes play their cues. */
export function useGameAudio(save:PublicSave|null,speaking:boolean){
 const previous=useRef<PublicSave|null>(null),next=musicModeFor(save);
 useEffect(()=>{mode=next;applyMode();},[next]);
 useEffect(()=>{ducked=speaking;applyLevels();},[speaking]);
 useEffect(()=>{
  const note=travelEffect(previous.current,save);if(note)playEffect(note);
  for(const cue of sceneCues(previous.current,save)){
   if(cue==='footstep'&&save?.scene.id.startsWith('archive-'))playEffect('wet');
   else if(cue!=='door-open'||!note||!hasEffect(note))playSfx(cue);
  }
  previous.current=save;
 },[save]);
}
