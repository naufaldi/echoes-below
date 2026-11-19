import {useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {Instances, geo, noRaycast, rand, type Part} from './rooms/kit';
import {puddleNormal} from './SceneOneSurfaces';

type Point = [number,number];
const pathBends: Point[] = [[-.4,9],[-1.3,4.2],[-2.1,.4],[-1.4,-2.6],[0,-4.4]];
const route = new THREE.CatmullRomCurve3(pathBends.map(([x,z])=>new THREE.Vector3(x,0,z)));

function alphaTexture(sample: (u:number,v:number)=>number) {
  const size=128, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const i=(y*size+x)*4, alpha=THREE.MathUtils.clamp(sample((x+.5)/size,(y+.5)/size),0,1);
    pixels.set([255,255,255,Math.round(alpha*255)],i);
  }
  const result=new THREE.DataTexture(pixels,size,size);
  result.magFilter=THREE.LinearFilter;
  result.minFilter=THREE.LinearMipmapLinearFilter;
  result.generateMipmaps=true;
  result.needsUpdate=true;
  return result;
}

const treadMask=alphaTexture((u,v)=>{
  const x=(u-.5)*2, y=(v-.5)*2;
  const width=.52+.14*Math.sin(y*3.3)+.08*Math.cos(y*8);
  const sole=(x+.058*Math.sin(y*5))**2/width**2+(y*.99)**4;
  const edge=1-THREE.MathUtils.smoothstep(sole,.66,1.06);
  const waist=1-.66*Math.exp(-((y-.02)**2)*47)*(1-THREE.MathUtils.smoothstep(x,-.2,.35));
  const grooves=.73+.22*Math.cos(y*51+4*Math.abs(x))+.05*Math.sin(x*43+y*33);
  return .91*edge*waist*grooves;
});
const rutMask=alphaTexture((u,v)=>{
  const lateral=(u-.5)*2 + .07*Math.sin(v*12*Math.PI)+.04*Math.cos(v*20*Math.PI);
  const main=(1-THREE.MathUtils.smoothstep(Math.abs(lateral),.04,.84))**1.58;
  const shoulder=.13*Math.exp(-((Math.abs(lateral)-.69)**2)*47);
  const breaks=.71+.14*Math.cos(v*4*Math.PI)+.10*Math.cos(v*12*Math.PI);
  const flecks=.86+.11*Math.sin(v*44*Math.PI+u*30);
  return (main+shoulder)*breaks*flecks;
});
rutMask.wrapT=THREE.RepeatWrapping;

const wetSilt=new THREE.MeshBasicMaterial({color:'#30271d',map:rutMask,transparent:true,opacity:.75,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2});
const soleMud=new THREE.MeshBasicMaterial({color:'#32291e',map:treadMask,transparent:true,opacity:.75,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-3});
const groundStamp=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);

const poolMask=alphaTexture((u,v)=>{
  const x=(u-.5)*2,y=(v-.5)*2,angle=Math.atan2(y,x),r=Math.hypot(x,y);
  const border=.84+.064*Math.sin(angle*3+.7)+.046*Math.sin(angle*7-.6);
  return 1-THREE.MathUtils.smoothstep(r,border-.13,border+.035);
});
const poolRim=new THREE.MeshBasicMaterial({color:'#463f2d',map:poolMask,transparent:true,opacity:.48,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2});
const standingWater=new THREE.MeshStandardMaterial({color:'#657877',map:poolMask,normalMap:puddleNormal(),
  roughness:.22,metalness:.14,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});

const poolSites: Part[] = [
  [-1.25,.014,3.32,1.85,1,.83,.24],[-2.62,.014,-.59,1.15,1,.72,-.3],
  [-.84,.014,-3.55,1.4,1,.63,.23],[.57,.014,5.57,1.68,1,1.02,.62],
  [3.57,.014,3.84,1.57,1,.81,.33],[-3.16,.014,4.53,.66,1,.51,.9],
  [1.03,.014,-2.57,.69,1,.43,-.55],[-3.78,.014,-1.37,.54,1,.36,.73],
];
const muddyEdges: Part[] = poolSites.map(([x,y,z,sx,sy,sz,ry])=>[x,y-.005,z,sx*1.26,sy,sz*1.31,ry]);
const footprints: Part[] = Array.from({length:13},(_,i)=>{
  const t=i/12, side=i%2?1:-1, x=-1.22+1.45*t+side*.12;
  return [x,.024,-.74-3.02*t,.218+(rand(i+126)-.5)*.034,1,.372,.18+side*.13];
});
const trailBits: Part[] = Array.from({length:64},(_,i): Part=>{
  const center=route.getPointAt(rand(i+241));
  const offset=(rand(i+614)-.5)*3.22;
  const s=.028+rand(i+330)*.055;
  return [center.x+offset,.025,center.z,s*1.38,s*.45,s,i*.72,.16];
}).filter(([, ,z])=>z<7.55);

function curvedRuts(height: (x:number,z:number)=>number) {
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(const side of [-1,1]){
    const offset=positions.length/3;
    for(let i=0;i<=128;i++){
      const t=i/128, spot=route.getPointAt(t), tangent=route.getTangentAt(t);
      const across=new THREE.Vector3(-tangent.z,0,tangent.x);
      const spread=.433+.031*Math.sin(t*12+side);
      const width=.17+.044*Math.sin(13*t+side)+.023*Math.cos(39*t);
      for(const edge of [-1,1]){
        const dx=across.x*(side*spread+edge*width),dz=across.z*(side*spread+edge*width);
        const x=spot.x+dx,z=spot.z+dz;
        positions.push(x,height(x,z)+.012,z);
        uv.push((edge+1)/2,t*5.1+side*.165);
      }
      if(i>0){
        const a=offset+2*i;
        indices.push(a-2,a,a-1,a-1,a,a+1);
      }
    }
  }
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}
wetSilt.side=THREE.DoubleSide;

export function SceneOneGroundDressing({height}: {height:(x:number,z:number)=>number}) {
  const ruts=useMemo(()=>curvedRuts(height),[height]);
  useEffect(()=>()=>ruts.dispose(),[ruts]);
  return <group name="approach-wet-trail">
    <mesh geometry={ruts} material={wetSilt} raycast={noRaycast}/>
    <Instances parts={muddyEdges} geometry={groundStamp} color="#463f2d" material={poolRim} shadow={false}/>
    <Instances parts={poolSites} geometry={groundStamp} color="#657877" material={standingWater} shadow={false}/>
    <Instances parts={footprints} geometry={groundStamp} color="#32291e" material={soleMud} shadow={false}/>
    <Instances parts={trailBits} geometry={geo.rock} color="#6b5945" jitter={.45} shadow={false}/>
  </group>;
}
