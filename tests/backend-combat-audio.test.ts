/// <reference types="vite/client" />
import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {startBeat} from '../client/combat-cue.js';

test('completion preserves impact, skip discards decodes and abandonment stops combat layers only',async t=>{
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
 const {playEffect,cancelCombatAudio,setAudioSettings}=await import(new URL('../client/audio.ts?combat-audio',import.meta.url).href) as typeof import('../client/audio.js');
 events.dispatchEvent(new Event('keydown'));
 playEffect('critical');playEffect('coin');await flush();
 const begin=()=>startBeat(100,settle=>settle(),()=>{},cancelCombatAudio);
 let settled!:()=>void;
 const skipped=startBeat(100,settle=>{settled=settle;},()=>assert.fail('advanced after skip'),cancelCombatAudio);
 skipped.land();skipped.advance();skipped.cancel();settled();
 finishDecode();await flush();
 assert.equal(starts.length,1);
 const completed=begin();completed.land();
 playEffect('lethal');await flush();
 assert.deepEqual(starts.slice(1).map(s=>[s.at,s.playbackRate.value]),[[0,.81],[.16,.61]]);
 assert.deepEqual(ramps.slice(-2),[.46,1]);
 completed.advance();completed.cancel();
 assert.deepEqual(starts.map(s=>s.stopped),[false,false,false]);
 begin().cancel();
 assert.deepEqual(starts.map(s=>s.stopped),[false,true,true]);
 playEffect('strike');setAudioSettings({muted:true});playEffect('brace');setAudioSettings({muted:false,sfx:0});playEffect('critical');
 setAudioSettings({sfx:1,master:0});playEffect('evade');setAudioSettings({master:1});await flush();
 assert.equal(starts.length,3);
});
