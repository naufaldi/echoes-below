import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diePocket,diceMath,rolledFaces} from '../client/die-pocket.js';
import {checkTag,tagText} from '../client/story-pages.js';
import type {OutcomeCheck,Roll} from '../shared/types.js';

test('the tray shows actual dice for addition, and only the kept candidate on a check',()=>{
 const potion={sides:4,values:[4,4],kept:8,modifier:2,total:10,purpose:'Healing potion'};
 assert.deepEqual(rolledFaces(potion),[4,4]);
 assert.equal(diceMath(potion),'4 + 4 + 2 = 10');
 const candidate={sides:20,kept:4,values:[4,4],modifier:5,total:9,purpose:'Insight'};
 assert.deepEqual(rolledFaces(candidate),[4]);
 assert.deepEqual(rolledFaces({...candidate,values:[17,4]}),[4]);
 assert.deepEqual(rolledFaces({...candidate,sides:100}),[]);
 assert.deepEqual(rolledFaces({...candidate,values:[80],kept:80}),[]);
 assert.equal(diceMath({...candidate,modifier:-2,total:2}),'4 − 2 = 2');
});

test('new players can see the modifier, alternative die and recorded verdict without recomputing success',()=>{
 const check:OutcomeCheck={kind:'check',actorId:'hero',skill:'insight',natural:4,sides:20,total:9,dc:12,modifier:5,advantage:true,success:false};
 const roll:Roll={sides:20,kept:4,values:[3,4],modifier:5,total:9,purpose:'Insight'};
 const tag=(c:OutcomeCheck,r:Roll)=>tagText(checkTag(c,[r],{party:[],enemies:[]},{named:false,detail:true}));
 assert.equal(tag(check,roll),'Insight · Failed · 4 + 5 = 9 vs DC 12 · Advantage (3, 4)');
 const save:OutcomeCheck={...check,kind:'save',advantage:undefined,disadvantage:true,dc:9,success:true};
 assert.equal(tag(save,{...roll,values:[20,4]}),'Insight save · Success · 4 + 5 = 9 vs DC 9 · Disadvantage (20, 4)');
 assert.equal(tag({...check,kind:'attack',natural:1,advantage:undefined,modifier:16,total:17},{...roll,kept:1,values:[1],modifier:16,total:17}),'Attack · Miss · 1 + 16 = 17 vs AC 12 · Natural 1');
});

test('a narrow roll uses a clear pocket when a witness occupies the actor’s side',()=>{
 const w=390,h=844,p=diePocket(w,h,[{x:92,top:160,bottom:590}],80,false);
 assert.ok(p.x>240&&p.y+p.unit*1.21<h*.68);
 for(const count of [1,2,3,5,8,12]){
  const {x,y,unit}=diePocket(w,h,[],118,false,count),cols=Math.min(3,count),rows=Math.ceil(count/cols);
  const radiusX=unit*(1+(cols-1)*1.06),radiusY=unit*(1+(rows-1)*1.06);
  assert.ok(x>=radiusX&&w-x>=radiusX&&y>=radiusY&&h-y>=radiusY,count+' dice fit');
 }
});
