import {rangedPresentation} from './rogue-preview';
import {acidFloaterDelay,acidMissEnd,projectileStyle,PROJECTILE_FLIGHT_SECONDS} from './projectile-presentation';
import {useRef,useState,useEffect} from 'react';
import {useFrame} from '@react-three/fiber';
import TextSprite from './TextSprite';
import {AdditiveBlending,type Group} from 'three';
import {actorHeight} from '../shared/visual-identity';
import type {Actor,PublicSave} from '../shared/types';
import type {WorldCue} from './combat-cue';
export type {WorldCue} from './combat-cue';

const lift=(a:Actor)=>actorHeight(a)+.35;
const at=(a:Actor,y:number):[number,number,number]=>[a.position[0],y,-a.position[1]];

function Floater({actor,text,tone,reduced}:{actor:Actor;text:string;tone:'damage'|'heal'|'miss';reduced:boolean}){
 return <TextSprite text={text} color={tone==='damage'?'#ff9a7f':tone==='heal'?'#9be0b8':'#e8ebf0'} italic={tone==='miss'} position={at(actor,lift(actor)+.35)} height={tone==='miss'?.8:.95} rise={.9} life={1.5} reduced={reduced}/>;
}

/** Drawn over bodies like the floaters: a shot in melee range starts and ends inside the two characters. */
const cueMaterial={transparent:true,depthTest:false,depthWrite:false,toneMapped:false} as const;
function Projectile({from,to,style,release,reduced,miss,onImpact}:{from:Actor;to:Actor;style:'arrow'|'acid'|'venom'|'spell';release:number;reduced:boolean;miss:boolean;onImpact:()=>void}){
 const group=useRef<Group>(null),elapsed=useRef(0),origin=useRef<[number,number,number]|null>(null);const [done,setDone]=useState(reduced);
 const start=at(from,actorHeight(from)*.6),target=at(to,actorHeight(to)*.6),end=(style==='acid'||style==='venom')&&miss?acidMissEnd(start,target):target,arc=style==='arrow'?.35:style==='acid'?.24:style==='venom'?.20:.15;
 useFrame((_,delta)=>{if(done||!group.current)return;elapsed.current+=delta;const g=group.current;g.visible=elapsed.current>=release;if(!g.visible)return;if(!origin.current){const socket=style!=='spell'?rangedPresentation(from.id,style).origin():undefined;origin.current=socket?[socket.x,socket.y,socket.z]:start;}const source=origin.current;const t=Math.min(1,(elapsed.current-release)/PROJECTILE_FLIGHT_SECONDS);
  g.position.set(source[0]+(end[0]-source[0])*t,source[1]+(end[1]-source[1])*t+Math.sin(t*Math.PI)*arc,source[2]+(end[2]-source[2])*t);
  // Point along the arc's tangent so an arrow flies nose first.
  g.lookAt(g.position.x+end[0]-source[0],g.position.y+end[1]-source[1]+Math.cos(t*Math.PI)*Math.PI*arc,g.position.z+end[2]-source[2]);if(t>=1){setDone(true);onImpact();}});
 if(done)return null;
 return <group ref={group} position={start} visible={release===0}>{style==='arrow'?<>
  <mesh rotation={[Math.PI/2,0,0]} position={[0,0,-.2]} renderOrder={19} raycast={()=>null}><cylinderGeometry args={[.035,.015,.5,6]}/><meshBasicMaterial color="#f7e7c1" opacity={.95} {...cueMaterial}/></mesh>
  <mesh renderOrder={19} raycast={()=>null}><sphereGeometry args={[.08,10,10]}/><meshBasicMaterial color="#fff6dc" {...cueMaterial}/></mesh>
 </>:style==='acid'?<>
  <mesh scale={[.94,.9,1.2]} renderOrder={19} raycast={()=>null}><sphereGeometry args={[.21,14,12]}/><meshBasicMaterial color="#6b9f2d" opacity={.83} {...cueMaterial}/></mesh>
  <mesh position={[.046,.076,.027]} renderOrder={19} raycast={()=>null}><sphereGeometry args={[.084,12,10]}/><meshBasicMaterial color="#d5f66c" opacity={.96} {...cueMaterial}/></mesh>
  <mesh scale={[1.15,1.1,1.3]} renderOrder={18} raycast={()=>null}><sphereGeometry args={[.24,14,12]}/><meshBasicMaterial color="#acd935" opacity={.3} blending={AdditiveBlending} {...cueMaterial}/></mesh>
 </>:style==='venom'?<>
  <mesh scale={[.75,.75,1.35]} renderOrder={19} raycast={()=>null}><sphereGeometry args={[.18,12,10]}/><meshBasicMaterial color="#763db4" opacity={.9} {...cueMaterial}/></mesh>
  <mesh position={[.025,.032,.105]} renderOrder={19} raycast={()=>null}><sphereGeometry args={[.073,10,8]}/><meshBasicMaterial color="#d7fa9d" opacity={.99} {...cueMaterial}/></mesh>
  <mesh scale={[1,1,1.45]} renderOrder={18} raycast={()=>null}><sphereGeometry args={[.22,12,10]}/><meshBasicMaterial color="#af66f8" opacity={.32} blending={AdditiveBlending} {...cueMaterial}/></mesh>
 </>:<>
  <mesh renderOrder={19} raycast={()=>null}><sphereGeometry args={[.32,16,16]}/><meshBasicMaterial color="#b48cff" opacity={.3} blending={AdditiveBlending} {...cueMaterial}/></mesh>
  <mesh renderOrder={19} raycast={()=>null}><sphereGeometry args={[.15,14,14]}/><meshBasicMaterial color="#e6d8ff" {...cueMaterial}/></mesh>
 </>}</group>;
}

/** Floating damage, heal and miss text plus ranged/spell projectiles for the beat just revealed. */
export default function CombatCues({cue,save,reduced}:{cue:WorldCue;save:PublicSave;reduced:boolean}){
 const actors=[...save.party,...save.enemies],find=(id?:string)=>actors.find(a=>a.id===id);
 const attacker=find(cue.actorId),[visible,setVisible]=useState(true),[contact,setContact]=useState(false);
 const target=find(cue.missTargetId)??find(cue.changes.find(c=>c.delta<0&&c.actorId!==cue.actorId)?.actorId);
 const style=attacker&&target&&(cue.kind==='ranged'||cue.kind==='spell')?projectileStyle(cue.kind,attacker,import.meta.env.DEV&&Boolean(rangedPresentation(attacker.id,'venom').origin())):undefined;
 const release=style&&style!=='spell'?rangedPresentation(cue.actorId,style).releaseSeconds:0;
 const delay=acidFloaterDelay(style,reduced,release);
 useEffect(()=>{const t=setTimeout(()=>setVisible(false),Math.max(1600+delay,(release+PROJECTILE_FLIGHT_SECONDS+.3)*1000));return()=>clearTimeout(t);},[delay,release]);
 if(!visible)return null;
 const showResult=!delay||contact;
 return <>
  {attacker&&target&&style&&<Projectile from={attacker} to={target} style={style} release={release} reduced={reduced} miss={cue.missTargetId===target.id} onImpact={()=>setContact(true)}/>}
  {cue.changes.map(c=>{const a=find(c.actorId);return a&&(showResult||c.actorId!==target?.id)&&<Floater key={c.actorId} actor={a} text={c.delta<0?`−${-c.delta}`:`+${c.delta}`} tone={c.delta<0?'damage':'heal'} reduced={reduced}/>;})}
  {showResult&&cue.missTargetId&&find(cue.missTargetId)&&<Floater actor={find(cue.missTargetId)!} text="Miss" tone="miss" reduced={reduced}/>}
 </>;
}
