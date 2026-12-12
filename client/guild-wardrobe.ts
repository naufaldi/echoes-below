import * as THREE from 'three';
import {fitting,zero,flat} from './costume-forms.js';
import type {Fit} from './costume-kit.js';

const gold='#e3a043',glint='#ffe09a',bronze='#945326',cord='#613524',ink='#282035',paper='#fff1ca';

function nima(add:Fit){
 const sea='#08727c',lagoon='#13b9b0',glass='#80f3dd';
 const head=fitting(add,'Head');
 // A folded wrap tied over the right temple. The curl at the left brow stays free.
 head.piping(sea,15,[-97,921,-25],[-75,947,28],[-29,965,66],[14,958,69],[68,929,57],[91,912,15],[92,898,-33]);
 head.piping(lagoon,9,[-96,936,-16],[-71,959,25],[-25,976,58],[21,968,62],[74,935,57],[93,910,16]);
 head.piping(glint,3,[-85,949,19],[-41,968,70],[-11,969,80],[27,954,79],[70,920,67]);
 head.oval(sea,[91,943,44],[18,34,15],[0,.18,-.88]);
 head.oval(lagoon,[91,912,43],[17,31,13],[0,.25,.94]);
 const knot=fitting(add,'Head',[75,928,67],[-.08,.45,-.16]);
 knot.disc(bronze,zero,25,11);knot.hoop(glint,[0,0,6],21,4);
 knot.oval(sea,[0,0,6],[17,17,6]);
 knot.oval(glass,[0,-4,12],[9,10,5]);
 knot.put(glass,new THREE.ConeGeometry(9,18,9),[0,7,12]);
 for(let i=0;i<3;i++)knot.disc(i===1?glint:gold,[i*12-12,-26-(i===1?8:0),1],8,5);
 // A string of punched delivery tokens sits on the apron.
 const bib=fitting(add,'Spine2');
 bib.piping(bronze,3.5,[-58,747,38],[-47,716,76],[0,683,117],[47,716,76],[58,747,38]);
 for(const side of [-1,0,1]){
  const token=fitting(add,'Spine2',[side*29,side?685:668,side?113:121],[-.22,.18*side,.13*side]);
  token.disc(gold,zero,side?13:17,6);token.disc(glint,[0,0,3],side?10:13,2);
  token.box(bronze,[0,0,5],7,7,2,0,[0,0,.785]);
 }
 const jug=fitting(add,'Hips',[-86,466,155],[.09,-.29,-.13]);
 jug.piping(cord,6,[-13,43,-23],[-6,83,-48],[11,99,-65],[31,87,-47],[25,40,-20]);
 jug.piping(bronze,7,[-33,31,0],[-61,29,0],[-64,0,0],[-40,-25,0]);
 jug.put(sea,new THREE.CylinderGeometry(38,43,84,16),zero);
 jug.put('#143744',new THREE.CylinderGeometry(35,35,2,16),[0,42,0]);
 jug.hoop(glint,[0,42,0],37,5,flat);jug.hoop(gold,[0,-40,0],42,5,flat);
 for(let i=0;i<5;i++)jug.box(i%2?gold:glint,[0,24-i*12,39+i*.7],i%2?12:22,4,5);
}

function dara(add:Fit){
 const saffron='#f59d24',petrol='#14617a';
 const head=fitting(add,'Head');
 head.piping(cord,12,[-98,924,-44],[-92,937,7],[-66,948,72],[-33,949,103],[20,949,90],[66,945,54],[90,937,1],[99,926,-48]);
 head.piping(saffron,4,[-99,931,-37],[-92,946,14],[-68,956,78],[-41,956,101],[27,956,92],[72,951,52],[95,944,1],[102,935,-44]);
 head.piping(bronze,7,[-20,954,113],[-5,962,116],[13,950,99]);
 for(const s of [-1,1]){
  // The cap leans, and the left curl is several centimetres deeper.
  const lens=fitting(add,'Head',s<0?[-43,951,102]:[39,945,78],[-.24,s*.36,s*.06]);
  lens.disc(cord,zero,35,23);lens.disc(gold,[0,0,11],32,9);
  lens.disc('#082943',[0,0,16],27,6);lens.oval(petrol,[0,0,19],[24,24,7]);
  lens.hoop(glint,[0,0,19],28,2.6);
  lens.oval('#7fdfd6',[-6,5,25],[5,16,1.8],[0,0,-.61]);
  lens.oval(paper,[8,11,25],[4,4,2]);
  lens.box(bronze,[s*33,0,2],10,19,15,3);
 }
 const collar=fitting(add,'Spine2',[0,732,85],[-.15,0,0]);
 collar.disc(bronze,zero,22,8);collar.disc(ink,[0,0,5],18,4);
 for(const i of [-1,1])for(const s of [-1,1])collar.box(i===1?glint:saffron,[s*6,i*5,8],15,5,3,0,[0,0,-s*.58]);
 // A rolled evacuation list in a leather sleeve. Two signal tabs hang below.
 const list=fitting(add,'Hips',[-64,485,119],[-.09,-.2,-.14]);
 for(const s of [-1,1])list.box(cord,[s*32,30,-12],15,66,9,3,[-.44,0,0]);
 list.box('#874121',zero,110,74,26,9);
 list.box(paper,[1,-3,15],88,72,5,2);
 for(let i=0;i<4;i++){
  list.box('#996844',[-7,15-i*12,17.8],i===2?30:48,3,1.4);
  list.box('#cc5936',[29,15-i*12,18],6,6,2);
 }
 list.put('#f6d193',new THREE.CylinderGeometry(11,11,108,10),[0,33,18],[0,0,Math.PI/2]);
 for(const s of [-1,1]){
  list.box(cord,[s*40,12,24],10,48,10,3);list.disc(gold,[s*40,2,30],5,3);
  list.box(s===1?saffron:'#d84b2d',[s*26,-44,4],21,40,5,2,[0,0,.16*s]);
 }
}

function pell(add:Fit){
 const iris='#513878',lilac='#b190e6',slate='#163642';
 const hair=fitting(add,'Head');
 hair.hoop(iris,[0,962,-78],47,10,flat);
 hair.hoop(gold,[0,971,-78],45,4,flat);
 hair.piping(iris,8,[13,965,-31],[37,949,15],[58,925,54],[71,900,79],[80,869,30]);
 const quill=fitting(add,'Head',[66,907,81],[-.32,.26,-.46]);
 // The ivory quill is cut in two rows, with a longer trailing vane.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const w=side===1?11:9;
  quill.oval(side===1?paper:'#d8bce6',[side*(10-i*.75),48+i*14,0],[w,27-i,4],[0,0,-side*(.61-i*.08)]);
 }
 quill.piping(glint,3,[0,-21,1],[0,34,4],[2,89,5],[1,124,2]);
 quill.disc(gold,zero,19,8);quill.disc(iris,[0,0,5],15,4);
 quill.box(lilac,[0,0,9],15,15,4,2,[0,0,.78]);
 const collar=fitting(add,'Spine2');
 for(const s of [-1,1]){
  collar.piping(iris,10,[s*59,738,48],[s*42,725,74],[s*28,714,94],[0,704,107]);
  collar.piping(glint,2.6,[s*60,736,58],[s*44,721,85],[s*29,707,102],[0,695,114]);
 }
 collar.box(gold,[0,698,112],25,25,10,4,[-.19,0,.785]);
 collar.box(lilac,[0,698,117],16,16,10,4,[-.19,0,.785]);
 // Leave the space for the novice's name empty, including in the portrait.
 const board=fitting(add,'Hips',[33,464,145],[-.18,.15,.13]);
 board.piping(cord,5,[-38,57,-10],[-33,95,-12],[19,99,-28],[37,55,-10]);
 board.box('#713a2c',zero,118,141,19,8);
 board.box('#b56c3b',[0,0,8],111,133,10,4);
 board.box(slate,[0,0,13],95,116,6,3);
 for(const x of [-50,50])for(const y of [-60,60])board.disc(glint,[x,y,14],4,3);
 for(const y of [35,24,13,-26])board.box('#9db7b1',[0,y,16.4],76,2,1);
 for(const [x,y] of [[-28,24],[0,13],[24,24]]){
  board.oval(paper,[x,y,17],[5,4,2],[0,0,.45]);
  board.box(paper,[x+4,y+7,17],2,15,2);
 }
 board.box(iris,[0,-52,18],93,11,12,3);
 board.put(paper,new THREE.CylinderGeometry(4,5,43,7),[-13,-43,21],[0,0,1.57]);
}

function iven(add:Fit){
 const wine='#861f37',ruby='#bd3645',hide='#472731';
 const hat=fitting(add,'Head');
 // Follow the sewn peak on the left. The winged letter faces off to the right.
 hat.piping(wine,11,[-121,921,16],[-99,934,66],[-56,940,102],[0,945,110],[49,946,94],[83,938,59],[99,925,9]);
 hat.piping(glint,3,[-119,915,27],[-98,927,71],[-56,933,110],[0,938,119],[52,939,99],[83,930,67],[98,919,16]);
 const post=fitting(add,'Head',[41,959,102],[-.21,.23,.11]);
 for(const s of [-1,1])for(let i=0;i<3;i++){
  post.oval(i%2?gold:glint,[s*(42-5*i),14-11*i,-5],[29-4*i,7,5],[0,s*.35,s*(.43-i*.14)]);
 }
 post.disc(bronze,zero,30,9);post.disc(wine,[0,0,4],25,7);
 post.box(glint,[0,0,10],43,27,6,3);
 for(const s of [-1,1])post.box(bronze,[s*10,4,14],24,3,2,0,[0,0,s*.64]);
 post.disc(ruby,[0,-2,15],5,3);
 const clasp=fitting(add,'Spine2',[2,681,96],[-.47,0,.29]);
 clasp.box(wine,zero,43,32,10,5);
 clasp.box(gold,[0,0,6],36,24,6,3);
 for(const s of [-1,1])clasp.box(bronze,[s*8,4,10],20,3,2,0,[0,0,s*.61]);
 // Parcel wraps around the hip. Cross the twine under a stone-grey seal.
 const parcel=fitting(add,'Hips',[-51,444,151],[.06,-.18,-.13]);
 for(const s of [-1,1])parcel.piping(hide,7,[s*43,32,-22],[s*39,70,-25],[s*33,89,-24],[s*32,59,4],[s*33,41,18]);
 parcel.box('#be864e',zero,144,101,62,7);
 parcel.box('#e6b975',[0,13,30],141,67,5,2);
 for(const s of [-1,1])parcel.box('#976039',[s*35,12,33],83,4,2,0,[0,0,s*.56]);
 parcel.box(wine,[0,-9,0],147,17,68,3);
 parcel.box(wine,[11,0,0],19,104,70,3);
 parcel.box(glint,[0,-9,35],146,3,3);
 parcel.box(glint,[11,0,36],3,104,3);
 parcel.disc('#554555',[11,-9,39],21,9);
 parcel.hoop('#ac9290',[11,-9,44],16,3);
 parcel.box('#dac5a6',[11,-9,45],13,13,4,1,[0,0,.785]);
}

export function guildWardrobe(id:string,add:Fit){
 switch(id){
  case 'side:water-tally':return nima(add);
  case 'side:evacuation-list':return dara(add);
  case 'side:novice-name':return pell(add);
  case 'side:keeper-keepsake':return iven(add);
 }
}
