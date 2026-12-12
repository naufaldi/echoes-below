import {MeshStandardMaterial,type Object3D,type Mesh} from 'three';
import {arrange} from './rooms/SetPieces';

/** A folded postal coat. The open hood, brass buttons and turned cuffs
 * distinguish it from the sealed letters and books in the same scenes. */
export const foldedCoat=arrange(l=>{
 const ochre='#b66a20',yellow='#f6a733',edge='#713222';
 for(let i=0;i<3;i++){
  l.put('stone',i===0?ochre:yellow,[0,.024+i*.052,.382,.292,.091,.214]);
 }
 // Collapsed hood and dark lining. Front seam and buttons face the viewer.
 l.put('stone',ochre,[0,.183,.305,.224,.11,.128]);
 l.put('stone',edge,[0,.214,.354,.151,.073,.084]);
 for(const s of [-1,1]){
  l.rod(ochre,[s*.216,.101,.258],[s*.211,.139,.322],.074);
  l.rod(yellow,[s*.215,.13,.307],[s*.18,.129,.493],.076);
  l.put('stone',yellow,[s*.18,.12,.497,.082,.083,.086]);
  l.rod(yellow,[s*.177,.119,.507],[s*.125,-.079,.548],.072);
  l.rod(ochre,[s*.139,-.028,.539],[s*.129,-.058,.545],.078);
  l.rod(edge,[s*.132,-.055,.544],[s*.125,-.086,.552],.075);
  l.box(ochre,s*.075,.071,.522,.15,.032,.061,0,0,s*-.041);
 }
 l.box(edge,0,.088,.552,.024,.137,.015);
 for(let i=0;i<3;i++)l.stem('#ffdd86',0,.04+i*.051,.567,.015,.015,Math.PI/2);
});

/** The coat has changed hands. Only Nell's own uniform switches to its
 * blue lining, keeping her cap, skin and satchel. The loader's material,
 * texture, other characters and later scenes stay untouched. */
export function leaveCoat(actor:Object3D){
 const body=actor.getObjectByName('Body') as Mesh|undefined;
 if(!body||!(body.material instanceof MeshStandardMaterial))return;
 const original=body.material,lining=original.clone();
 lining.onBeforeCompile=shader=>{
  shader.vertexShader='varying float onCoat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   onCoat=1.-smoothstep(.808,.831,position.y);`);
  shader.fragmentShader='varying float onCoat;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 cloth=diffuseColor.rgb;
   float yellow=smoothstep(.033,.13,cloth.g-cloth.b)*smoothstep(.16,.35,cloth.g/max(.001,cloth.r));
   diffuseColor.rgb=mix(cloth,vec3(.074,.225,.35)*cloth.r,yellow*onCoat);`);
 };
 lining.customProgramCacheKey=()=>'postal-blue';
 body.material=lining;
 return ()=>{body.material=original;lining.dispose();};
}
