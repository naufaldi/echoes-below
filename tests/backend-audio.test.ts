import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {outcomeCue,parseAudioSettings,musicModeFor,sceneCues,naturalEvent,DEFAULT_AUDIO_SETTINGS} from '../client/audio-cues.js';
import type {PresentationFrame,PublicSave} from '../shared/types.js';

const actor=(id:string,hp:number,position:[number,number]=[0,0])=>({id,hp,position}) as any;
const room=(sceneId:string,party:any[],entities:any[]=[],id='save-1')=>({id,scene:{id:sceneId,entities},party,enemies:[]}) as unknown as PublicSave;
test('only unmarked misses and initiative losses need fallback audio',()=>{
 const before=room('hall',[actor('hero',10)]),cue={key:'one',actorId:'hero',changes:[]};
 const frame=(text:string,hp=10)=>({party:[actor('hero',hp)],enemies:[],log:{text,rolls:[]}} as unknown as PresentationFrame);
 assert.equal(outcomeCue(frame('The goblin misses Alden.'),before,cue),'evade');
 assert.equal(outcomeCue(frame('Your swing missed.'),before,null),'evade');
 assert.equal(outcomeCue(frame('You dismiss the warning.'),before,cue),undefined);
 assert.equal(outcomeCue(frame('miss'),before,{...cue,missTargetId:'hero'}),undefined);
 assert.equal(outcomeCue(frame('hit',7),before,{...cue,changes:[{actorId:'hero',delta:-3}]}),undefined);
 assert.equal(outcomeCue(frame('hit',7),before,null),'strike');
});
test('audio settings are clamped, defaulted and survive corrupt storage',()=>{
 assert.deepEqual(parseAudioSettings(null),DEFAULT_AUDIO_SETTINGS);
 assert.deepEqual(parseAudioSettings('{not json'),DEFAULT_AUDIO_SETTINGS);
 assert.deepEqual(parseAudioSettings(JSON.stringify({master:2,music:-1,sfx:.3,muted:true})),{master:1,music:0,sfx:.3,voice:.8,muted:true});
 assert.equal(parseAudioSettings(JSON.stringify({muted:'yes'})).muted,false);
});
test('music follows mode and room cues stay within one save and room',()=>{
 assert.equal(musicModeFor(null),'silent');assert.equal(musicModeFor({mode:'combat'}),'combat');assert.equal(musicModeFor({mode:'explore'}),'explore');assert.equal(musicModeFor({mode:'defeat'}),'calm');
 const a=room('approach',[actor('hero',10,[0,0])],[{id:'gate',kind:'door',open:false}]);
 assert.deepEqual(sceneCues(null,a),[]);
 assert.deepEqual(sceneCues(a,room('hall',[actor('hero',10,[5,5])])),['gate']);
 assert.deepEqual(sceneCues(a,room('hall',[actor('hero',10,[5,5])],[],'save-2')),[]);
 assert.deepEqual(sceneCues(a,room('approach',[actor('hero',10,[1,0])],[{id:'gate',kind:'door',open:true}])),['gate','step']);
 assert.deepEqual(sceneCues(a,room('approach',[actor('hero',9,[0,0])],[{id:'gate',kind:'door',open:false}])),[]);
});
test('every audio author is credited in game and in the README',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/assets/audio/manifest.json',import.meta.url),'utf8'));
 // #69: the in-game credits page is generated from the manifests (Settings and the ending page open it).
 const app=readFileSync(new URL('../client/asset-credits-data.ts',import.meta.url),'utf8'),readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
 for(const f of manifest.files){const author=f.author.replace(/ \(.*\)$/,'');assert.ok(app.includes(author)&&readme.includes(author),author);}
 for(const f of manifest.files.filter((f:any)=>f.licence==='CC-BY-4.0'))assert.ok(app.includes(f.title)&&app.includes('CC-BY 4.0')&&readme.includes(f.title),f.title);
});
test('only a saved natural 20 or 1 on a d20 becomes an event',()=>{
 assert.equal(naturalEvent({sides:20,natural:20}),'natural-20');
 assert.equal(naturalEvent({sides:20,natural:1}),'natural-1');
 assert.equal(naturalEvent({sides:20,natural:19}),null);
 assert.equal(naturalEvent({sides:20,natural:2}),null);
 assert.equal(naturalEvent({sides:6,natural:1}),null);
 assert.equal(naturalEvent(undefined),null);
});
