/// <reference types="vite/client" />
import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {beatSounds} from '../client/audio-cues.js';

test('damage gates accents, lethal takes priority and a dodge sounds different from guard',()=>{
 const hit={key:'one',actorId:'hero',release:0,impact:.5,changes:[{actorId:'foe',delta:-7}]};
 assert.equal(beatSounds({...hit,critical:true}).contact,'critical');
 assert.equal(beatSounds({...hit,critical:true,lethal:true}).contact,'lethal');
 assert.equal(beatSounds({...hit,changes:[],critical:true,missTargetId:'foe'}).contact,'evade');
 assert.equal(beatSounds({...hit,changes:[],kind:'dodge'}).contact,'evade');
});

test('skip discards pending decodes and stops scheduled combat layers without cutting UI audio',async t=>{
 let finishDecode!:()=>void;
 const pending=new Promise<object>(resolve=>{finishDecode=()=>resolve({});});
 const events=new EventTarget(),starts:Source[]=[],ramps:number[]=[];
 class Source{
  playbackRate={value:1};at=0;stopped=false;
  connect(node:unknown){return node;}
  start(at:number){this.at=at;starts.push(this);}
  stop(){this.stopped=true;}
 }
 class Context{
  currentTime=0;
  async resume(){}
  decodeAudioData(){return pending;}
  createBufferSource(){return new Source();}
  createGain(){return {connect:(node:unknown)=>node,gain:{value:1,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(v:number){ramps.push(v);}}};}
 }
 const globals={localStorage:{getItem:()=>null,setItem(){}},AudioContext:Context,window:{},document:events,addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),fetch:async()=>new Response('sample')};
 for(const [name,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else Reflect.deleteProperty(globalThis,name);});
  Object.defineProperty(globalThis,name,{configurable:true,value});
 }
 const {playEffect,cancelCombatAudio,setAudioSettings}=await import('../client/audio.js');
 events.dispatchEvent(new Event('keydown'));
 playEffect('critical');playEffect('coin');await flush();
 cancelCombatAudio();finishDecode();await flush();
 assert.equal(starts.length,1);
 playEffect('lethal');await flush();
 assert.deepEqual(starts.slice(1).map(s=>[s.at,s.playbackRate.value]),[[0,.81],[.16,.61]]);
 assert.deepEqual(ramps.slice(-2),[.46,1]);
 cancelCombatAudio();
 assert.deepEqual(starts.map(s=>s.stopped),[false,true,true]);
 playEffect('strike');setAudioSettings({muted:true});playEffect('brace');setAudioSettings({muted:false,sfx:0});playEffect('critical');
 setAudioSettings({sfx:1,master:0});playEffect('evade');setAudioSettings({master:1});await flush();
 assert.equal(starts.length,3);
});
