import * as THREE from 'three';

const size = 128;

function texture(sample: (u: number, v: number, pixel: number) => [number, number, number, number]) {
  const data = new Uint8Array(size * size * 4);
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const i=y*size+x;
    data.set(sample(x/size,y/size,i),4*i);
  }
  const map = new THREE.DataTexture(data,size,size);
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

const wave=(u: number)=>Math.sin(u*2*Math.PI);

function tileNoise(u: number, v: number, frequency: number) {
  const x=u*frequency, y=v*frequency, ix=Math.floor(x), iy=Math.floor(y);
  const smooth=(t:number)=>t*t*(3-2*t);
  const sample=(a:number,b:number)=>{
    let n=Math.imul(a%frequency+311,73856093)^Math.imul(b%frequency+77,19349663);
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967295-.5;
  };
  const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
  const tx=smooth(x-ix), ty=smooth(y-iy);
  return lerp(lerp(sample(ix,iy),sample(ix+1,iy),tx),
    lerp(sample(ix,iy+1),sample(ix+1,iy+1),tx),ty);
}

export function mudGrain() {
  const map=texture((u,v)=>{
    const value=Math.round(235 + 18*tileNoise(u,v,5) + 14*tileNoise(u,v,16) + 16*tileNoise(u,v,58));
    return [value,value,value,255];
  });
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

// Tiny surface gradients catch the scene's existing lights, while the pond
// edges still come from the irregular ground shapes in the room.
export function puddleNormal() {
  const map=texture((u,v)=>{
    const x=wave(3*u+2*v)*.041+wave(7*u-5*v)*.028;
    const y=wave(2*u-5*v)*.047+wave(4*v+u)*.024;
    return [Math.round(128+127*x),Math.round(128+127*y),255,255];
  });
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

export function valleyMist() {
  return texture((u,v)=>{
    const x=2*u-1, y=2*v-1;
    const taper=Math.max(0,1-x*x-y*y);
    const breaks=.71+.15*wave(2*u+3*v)+.14*wave(5*u-v);
    return [255,255,255,Math.round(255*taper*taper*breaks)];
  });
}

// A wet path breaks reflected lantern light into thin lateral ripples.
export function fireReflection() {
  return texture((u,v)=>{
    const across = (u-.5)*2, along = (v-.5)*2;
    const sway = .13*wave(v*2.7) + .08*wave(v*6.3);
    const width = Math.max(0,1-Math.abs(across-sway)*1.16);
    const falloff = Math.max(0,1-along*along);
    const ripple = Math.max(0,.48+.34*wave(v*21)+.24*wave(v*36+u*.63));
    const grain = .84+.29*tileNoise(u,v,13)+.25*tileNoise(u,v,29);
    return [255,255,255,Math.round(232*width**2*falloff**1.8*ripple*grain)];
  });
}
