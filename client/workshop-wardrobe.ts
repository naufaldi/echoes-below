import * as THREE from 'three';
import type {Fit} from './costume-kit.js';
import {fitting,flat,zero} from './costume-forms.js';

const brass='#d79438',gold='#ffdb83',hide='#613524',saddle='#994e27',ink='#302333',cream='#ffe2ab';
const turned=(profile:[number,number][],segments=20)=>new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
const relief=(shape:THREE.Shape,depth:number,bevel:number)=>new THREE.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:4});

function joss(add:Fit){
 const indigo='#42519a',navy='#24284f',seam='#6775b5';
 // A shallow eight-panel cap with a tilted crown, a leather bill and a carpenter's pencil.
 const cap=fitting(add,'Head',[0,959,-5],[.025,.11,-.08]);
 cap.put(navy,new THREE.CylinderGeometry(67,64,17,20),[0,-5,0],zero,[1,1,1.14]);
 cap.oval(hide,[0,-8,58],[65,7,49],[.1,0,0]);
 cap.oval(indigo,[0,-5,58],[66,6,49],[.1,0,0]);
 cap.put(indigo,turned([[48,-1],[69,-2],[80,3],[83,13],[75,31],[54,47],[27,55],[0,58]],24),[-4,0,4],zero,[1,1,1.18]);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a)*1.18;
  cap.piping(i%2?seam:navy,1.35,[-4,58,4],[-4+x*54,47,4+z*54],[-4+x*76,30,4+z*76],[-4+x*83,13,4+z*83],[-4+x*78,2,4+z*78]);
 }
 cap.oval(navy,[-4,58,4],[10,5,10]);
 const pencil=fitting(add,'Head',[-75,976,21],[-.68,.07,.38]);
 pencil.put('#ee8d28',new THREE.CylinderGeometry(7,7,82,6),zero);
 pencil.put(cream,new THREE.CylinderGeometry(2,7,16,6),[0,49,0]);
 pencil.put(ink,new THREE.ConeGeometry(2.4,8,6),[0,60,0]);
 pencil.put('#b63a27',new THREE.CylinderGeometry(7.4,7.4,16,6),[0,-36,0]);
 // Two pierced wings fold around the bridge of his nose. The upper edge dips
 // below the brim and the lower one leaves the mouth completely uncovered.
 const head=fitting(add,'Head');
 for(const s of [-1,1]){
  const wing=fitting(add,'Head',[9,912,53],[0,s*.49,0]);
  const ivory=new THREE.Shape().moveTo(-s,9).quadraticCurveTo(13*s,20,23*s,16)
   .quadraticCurveTo(35*s,13,48*s,21).quadraticCurveTo(44*s,-4,26*s,-15)
   .quadraticCurveTo(18*s,-19,9*s,-13).lineTo(-s,-7).closePath();
  ivory.holes.push(new THREE.Path().moveTo(3.5*s,-1).quadraticCurveTo(17*s,16,32*s,4)
   .quadraticCurveTo(26*s,-12,13*s,-8).quadraticCurveTo(8*s,-7,3.5*s,-1));
  wing.put('#ffeac3',relief(ivory,3,.7),zero);
  wing.piping(navy,1.3,[3.5*s,-1,4],[14*s,8,4],[24*s,9,4],[33*s,5,4],[26*s,-6,4],[14*s,-9,4],[3.5*s,-1,4]);
  wing.piping(brass,1.7,[0,8,4],[14*s,15,4],[29*s,13,4],[45*s,18,4]);
  wing.box(indigo,[38*s,8,4],5,7,2,0,[0,0,.79]);
  head.piping('#943631',3.6,[9+s*36,916,38],[9+s*42,919,19],[9+s*45,924,-6],[9+s*38,928,-27]);
 }
 head.box(gold,[9,919,57],8,8,4,0,[0,0,Math.PI/4]);
 head.box('#a1272c',[9,919,59],4,4,3,0,[0,0,Math.PI/4]);
 head.oval('#ac4231',[-39,928,3],[7,10,8]);
 head.oval('#ad302e',[-49,905,-6],[6,26,5],[.34,0,-.41]);
 head.oval('#e18445',[-42,900,-14],[4,28,4],[.52,0,-.14]);
 // The painted comedy mask pins the scarf clear of the folded arms.
 const mask=fitting(add,'Spine2',[-40,782,61],[-.31,-.31,.19]);
 const face=new THREE.Shape().moveTo(-28,29).quadraticCurveTo(0,19,28,29).quadraticCurveTo(31,-20,0,-32).quadraticCurveTo(-31,-20,-28,29);
 mask.disc(hide,[0,2,-16],17,37);
 mask.put(cream,relief(face,6,2),zero);
 for(const s of [-1,1]){
  mask.oval(ink,[s*13,8,8],[9,4,2],[0,0,s*.27]);
  mask.oval('#cf5433',[s*19,-2,8],[4,3,2]);
 }
 mask.piping(ink,2.7,[-13,-8,8],[0,-16,8],[13,-8,8]);
 // Brass hinges and contrasting divisions make a folding stage rule read at a distance.
 const belt=fitting(add,'Hips',[-67,519,65],[.02,-.24,-.09]);
 belt.box(hide,[0,-26,-5],75,103,23,7);
 belt.box(saddle,[0,-40,6],78,68,24,6);
 for(const s of [-1,1]){
  belt.box(brass,[s*20,-41,20],17,117,8,3,[0,0,s*.3]);
  for(let i=0;i<6;i++)belt.box(hide,[s*(10+i*5),-7-i*16,25],i%2?7:11,2.7,2,0,[0,0,s*.3]);
  belt.disc(gold,[s*36,-93,21],10,11);
 }
 belt.disc(hide,[0,13,19],14,14);belt.disc(gold,[0,13,27],8,5);
}

function leth(add:Fit){
 const clay='#bf552f',terracotta='#ed9151',glaze='#129e9e',milk='#9ae6d5',apron='#315a66';
 // Wire rims follow the face and leave both eyes clear. A stray lock sits above his right brow.
 const head=fitting(add,'Head');
 head.piping(brass,3.2,[-10,869,79],[0,874,81],[11,869,76]);
 for(const s of [-1,1]){
  const r=s<0?26:24,z=s<0?76:72;
  const lens=fitting(add,'Head',[s*32,866,z],[0,s*.24,0]);
  lens.hoop(hide,zero,r,4.6);
  lens.hoop(gold,[0,0,3],r,2.3);
  lens.oval(glaze,[s*r,0,1],[6,7,5]);
  head.piping(brass,3,[s*56,866,z-6],[s*68,867,34],[s*74,870,-16],[s*78,858,-34]);
 }
 // His potter's cap has the same glaze drips as the apron.
 const tam=fitting(add,'Head',[2,947,-5],[.01,-.08,.067]);
 tam.put(clay,turned([[53,-13],[77,-15],[94,-8],[102,8],[100,26],[87,42],[56,52],[0,54]]),zero,zero,[1,1,1.25]);
 tam.put('#872f24',new THREE.TorusGeometry(91,8,5,20),[0,-9,0],flat,[1,1.34,1]);
 tam.oval(glaze,[-36,19,118],[24,13,6],[0,-.43,.32]);
 tam.oval(glaze,[-43,6,114],[7,20,5],[0,-.49,-.04]);
 tam.oval(milk,[-60,27,99],[6,6,6]);
 tam.oval(terracotta,[0,54,0],[14,7,14]);
 const bib=fitting(add,'Spine1');
 bib.put(apron,new THREE.LatheGeometry([new THREE.Vector2(119,474),new THREE.Vector2(118,535),new THREE.Vector2(114,630),new THREE.Vector2(117,679)],14,-.88,1.76),[0,0,-6]);
 for(const s of [-1,1]){
  bib.piping(saddle,9,[s*75,661,80],[s*72,692,72],[s*72,726,35],[s*78,733,-16]);
  bib.disc(gold,[s*73,665,88],10,7);
  bib.piping(hide,4,[s*90,476,69],[s*91,537,69],[s*88,630,66],[s*90,678,69]);
 }
 bib.piping(saddle,5,[-89,476,71],[-46,476,104],[0,476,113],[46,476,104],[89,476,71]);
 bib.piping('#76acaa',3,[-90,677,69],[-48,677,102],[0,677,111],[48,677,102],[90,677,69]);
 bib.oval(glaze,[-52,590,97],[25,17,5],[0,-.49,.47]);
 bib.oval(glaze,[-57,574,95],[8,17,4],[0,-.5,-.1]);
 bib.oval(milk,[-43,615,102],[6,7,5]);bib.oval(terracotta,[-72,612,84],[7,10,5]);
 bib.oval(cream,[-39,541,104],[16,6,4],[0,-.39,-.63]);
 // A small, hand-shaped clay person held against the bib in a leather sling.
 const child=fitting(add,'Spine1',[17,587,133],[-.06,.18,-.09]);
 child.oval(clay,[0,0,0],[26,36,21]);
 child.oval(terracotta,[0,48,0],[33,31,29]);
 child.oval(clay,[-8,74,-2],[14,10,12],[0,0,.45]);
 child.hoop(glaze,[0,22,0],19,6,flat);
 child.piping(hide,1.6,[-7,39,26],[0,36,27],[7,39,26]);
 for(const s of [-1,1]){
  child.oval(ink,[s*12,48,26],[3.6,5,3]);
  child.oval(terracotta,[s*26,2,1],[10,21,10],[0,0,s*.42]);
  child.oval(terracotta,[s*15,-34,5],[12,18,13],[0,0,s*.22]);
 }
 child.piping(saddle,8,[-45,7,-26],[-31,-8,10],[0,-15,21],[31,-8,10],[45,7,-33]);
 child.disc(gold,[0,-15,27],7,6);
}

function hale(add:Fit){
 const teal='#24615e',verdigris='#6fb3a5',dust='#c5b293',stone='#a6b6af',slate='#41565a';
 // A leather brow band tied behind the curls. The brass keystone repeats on his memorial.
 const band=fitting(add,'Head',[7,952,18],[.014,0,.033]);
 band.put(hide,turned([[74,-8],[98,-13],[102,-9],[101,8],[95,14],[81,14],[64,10],[39,7]]),zero,zero,[1,1,1.12]);
 band.put(saddle,turned([[99,-6],[104,-5],[103,5],[98,10]]),zero,zero,[1,1,1.12]);
 band.put(dust,new THREE.TorusGeometry(100.5,2.1,5,20),[0,8,0],flat,[1,1.12,1]);
 band.oval(teal,[-99,0,-11],[21,19,20],[0,0,-.52]);
 band.oval(teal,[-119,-26,-13],[15,40,13],[.2,.1,-.51]);
 band.oval(verdigris,[-110,-53,-21],[12,35,10],[.06,.1,-.17]);
 band.box(brass,[-29,2,109],23,22,7,3,[0,-.29,.12]);
 band.box(teal,[-30,2,113],11,11,5,0,[0,-.29,.89]);
 for(const x of [-51,25,47])band.disc(gold,[x,0,x===25?112:100],4,6);
 // Shoulder tabs, lime dust and a stitched, turned-down work bib over the existing apron.
 const work=fitting(add,'Spine1');
 for(const s of [-1,1]){
  work.piping(hide,11,[s*52,676,125],[s*55,713,109],[s*71,770,91],[s*90,812,22],[s*98,798,-34]);
  work.disc(brass,[s*54,686,137],11,6);
  work.piping(hide,4,[s*66,686,127],[s*69,642,134],[s*74,584,141]);
 }
 work.put(teal,new THREE.LatheGeometry([new THREE.Vector2(154,584),new THREE.Vector2(149,618),new THREE.Vector2(139,688)],12,-.5,1),[0,0,5]);
 work.piping(verdigris,4,[-65,681,130],[0,681,147],[65,681,130]);
 work.piping(hide,6,[-68,607,141],[0,598,158],[68,607,141]);
 work.piping(verdigris,3,[-74,585,141],[-39,585,154],[0,585,159],[39,585,154],[74,585,141]);
 work.oval(dust,[-37,626,151],[19,5,3],[.05,-.24,-.34]);
 work.oval(dust,[-53,636,145],[6,5,3],[.05,-.3,0]);
 // A carved arched stone, suspended low against the apron where the original purse sits.
 const slab=fitting(add,'Hips',[93,436,176],[-.19,.22,.07]);
 for(const s of [-1,1])slab.box(hide,[s*34,80,-8],19,84,14,4,[.19,0,s*.1]);
 const arch=new THREE.Shape().moveTo(-54,-64).lineTo(-54,19).quadraticCurveTo(-52,68,0,73).quadraticCurveTo(52,68,54,19).lineTo(54,-64).closePath();
 slab.put(slate,relief(arch,17,4),[0,0,-13]);
 slab.put(stone,relief(arch,4,3),[0,0,5],zero,[.92,.94,1]);
 slab.put(slate,relief(arch,3,1),[0,7,11],zero,[.7,.68,1]);
 for(const s of [-1,1]){
  slab.box(dust,[s*41,-7,11],6,66,4);
  slab.box(cream,[s*11,13,15],31,7,4,0,[0,0,s*.62]);
  slab.box(cream,[s*11,-3,15],24,6,4,0,[0,0,s*.39]);
 }
 slab.box(cream,[0,8,15],6,53,4);
 slab.box(brass,[0,36,15],12,12,6,0,[0,0,Math.PI/4]);
 slab.box(slate,[0,-49,12],64,5,3);
}

function venn(add:Fit){
 const amethyst='#694297',plum='#412453',lagoon='#168e9b',aqua='#89e4d8';
 const harness=fitting(add,'Head',[0,939,-36],[.025,0,-.07]);
 harness.put(hide,turned([[74,-7],[89,-10],[94,-7],[94,7],[89,10],[74,7]]),zero,zero,[1,1,1.07]);
 harness.put(brass,new THREE.TorusGeometry(93,2,5,20),[0,6,0],flat,[1,1.07,1]);
 harness.box(brass,[40,-1,87],17,21,9,3,[0,.46,0]);
 harness.box(plum,[42,-1,92],8,13,4,0,[0,.46,0]);
 // A single hinged loupe tipped up on his brow. The inset glass leaves his expression free.
 const scope=fitting(add,'Head',[-44,945,54],[-.23,-.43,-.16]);
 scope.disc(hide,zero,41,25);scope.disc(brass,[0,0,13],37,13);
 scope.disc(ink,[0,0,20],30,9);scope.disc(gold,[0,0,24],33,5);
 scope.disc('#103854',[0,0,27],28,4);scope.oval(lagoon,[0,0,28],[24,24,7]);
 scope.oval(aqua,[-6,6,34],[12,4,2],[0,0,.68]);scope.oval(cream,[4,13,34],[4,3,2]);
 scope.box(saddle,[-40,0,-5],20,22,17,3);scope.disc(gold,[-41,0,7],8,7);
 // A diagonal leather sling follows the chest, carrying an inset compass rose on its buckle.
 const chest=fitting(add,'Spine2');
 chest.piping(hide,14,[-103,752,-53],[-90,761,-8],[-73,730,32],[-35,690,72],[14,645,90],[48,604,75],[72,566,43]);
 chest.piping(saddle,9,[-103,756,-53],[-90,766,-8],[-73,733,38],[-35,694,79],[14,649,98],[48,608,83],[72,570,49]);
 const dial=fitting(add,'Spine2',[10,642,107],[-.09,.1,-.23]);
 dial.disc(hide,zero,48,15);dial.disc(gold,[0,0,9],44,8);dial.disc(plum,[0,0,14],38,6);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  dial.put(i%2?brass:cream,new THREE.ConeGeometry(i%2?5:8,i%2?20:32,4),[-Math.sin(a)*15,Math.cos(a)*15,17],[0,0,a]);
 }
 dial.disc(brass,[0,0,22],10,6);dial.disc(aqua,[0,0,26],6,4);
 // Two lengths of parchment emerge over the opposite shoulder from a leather drawing case.
 const plans=fitting(add,'Spine2',[50,652,-144],[.09,0,-.53]);
 plans.put(plum,new THREE.CylinderGeometry(55,51,294,14),[0,-38,0]);
 for(const y of [-169,-28,94]){
  plans.put(saddle,new THREE.CylinderGeometry(57,57,23,14),[0,y,0]);
  plans.hoop(brass,[0,y+10,0],56,3,flat);
 }
 for(const s of [-1,1]){
  const end=s>0?231:259;
  plans.put(s>0?cream:'#e1b975',new THREE.CylinderGeometry(24,22,end-99,12),[s*24,(end+99)/2,0]);
  plans.put(hide,new THREE.CylinderGeometry(15,15,2,12),[s*24,end,0]);
  plans.hoop(cream,[s*24,end,0],19,4,flat);
  plans.put(amethyst,new THREE.CylinderGeometry(25,25,19,12),[s*24,end-33,0]);
  plans.hoop(gold,[s*24,end-26,0],24,2,flat);
 }
}

export function workshopWardrobe(id:string,add:Fit){
 switch(id){
  case 'side:stolen-play':return joss(add);
  case 'side:echo-child':return leth(add);
  case 'side:unpaid-oath':return hale(add);
  case 'side:shelter-plan':return venn(add);
 }
}
