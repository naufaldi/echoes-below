import {useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {stageSound} from './audio';
import SaelsDog from './SaelsDog';
import {Grounding,SetPieces,arrange} from './rooms/SetPieces';

const pawprints=arrange(l=>{
 for(let i=0;i<5;i++){
  const x=-1.339+.281*i,z=-1.327+i*.056+(i%2)*.147;
  l.put('stone','#544233',[x,.01,z,.057,.01,.072]);
  for(const s of [-1,0,1])l.put('stone','#544233',[x+.07-.017*Math.abs(s),.01,z+s*.048+.015,.025,.01,.021]);
 }
});

/** Down the three stone tiers, one bound each. The last beat turns his
 * nose up to Sael. At the desk he leaves a muddy trail right up to Nell. */
export default function Whistle({desk=false,reduced,resumed}:{desk?:boolean;reduced:boolean;resumed:boolean}){
 const body=useRef<Group>(null),time=useRef(resumed||reduced?2:0);
 const [running,run]=useState(!reduced&&!resumed);
 useFrame((_,dt)=>{
  const dog=body.current;
  if(!dog||desk)return;
  const landed=Math.floor(time.current/.336);
  time.current=reduced?2:Math.min(2,time.current+Math.min(.064,dt));
  const t=time.current,beat=Math.min(3,t/.336),n=Math.min(2,Math.floor(beat)),p=beat-n;
  if(!reduced&&landed<3&&Math.floor(beat)>landed)stageSound('paw',landed);
  const aim=Math.max(0,Math.min(1,(t-.91)/.233)),look=Math.min(1,Math.max(0,(t-1.275)/.442));
  const y=1.395-.401*n,drop=n===2?.593:.401;
  dog.position.set(-.243+.145*Math.sin(beat*.93)-.113*aim,y+.45*p-(drop+.45)*p*p,-3.731+beat*.658+.422*aim);
  dog.rotation.set((.344*p-.127)*Math.sin(p*Math.PI),.156*Math.cos(beat)-1.717*aim+1.48*look,0);
  if(aim>=1&&running)run(false);
 });
 return <>
  {desk&&<SetPieces layout={pawprints}/>}
  <group ref={body} position={desk?[-.126,0,-.816]:[-.306,0,-1.335]} rotation-y={desk?.79:-.39}>
   <Grounding size={.637}/><SaelsDog reduced={reduced} running={running}/>
  </group>
 </>;
}
