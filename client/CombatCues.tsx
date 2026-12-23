import {rangedPresentation} from './rogue-preview';
import {beatSounds} from './audio-cues';
import {playEffect} from './audio';
import {acidMissEnd,PROJECTILE_FLIGHT_SECONDS} from './projectile-presentation';
import {useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import TextSprite from './TextSprite';
import {AdditiveBlending,type Group} from 'three';
import {actorHeight} from '../shared/visual-identity';
import type {Actor,PublicSave} from '../shared/types';
import {tickCue,type RunningCue} from './combat-cue';
export type {WorldCue} from './combat-cue';

const at=(a:Actor,y:number):[number,number,number]=>[a.position[0],y,-a.position[1]];

function Floater({actor,delta,cue,reduced}:{actor:Actor;delta?:number;cue:RunningCue;reduced:boolean}){
 const miss=delta===undefined,heal=!miss&&delta>0;
 const lethal=!miss&&!heal&&cue.lethal&&actor.side==='enemy'&&actor.hp===0;
 const critical=!miss&&!heal&&cue.critical&&cue.targetId===actor.id;
 const text=miss?(actor.guard?'Block':'Miss'):heal?`+${delta}`:`\u2212${-delta}`;
 const caption=critical?(lethal?'CRIT \u00b7 DOWN':'CRITICAL'):lethal?'DOWN':undefined;
 const color=miss?(actor.guard?'#b6e3ff':'#f0f3ff'):heal?'#91ffcb':critical?'#ffda77':lethal?'#ff7764':'#ffac90';
 return <TextSprite text={text} caption={caption} color={color} italic={miss&&!actor.guard} position={at(actor,actorHeight(actor)+(caption?1.15:.9))} height={caption?1.65:miss?.8:1.08} rise={.82} life={1.5} reduced={reduced}/>;
}

/** Drawn over bodies like the floaters: a shot in melee range starts and ends inside the two characters. */
const cueMaterial={transparent:true,depthTest:false,depthWrite:false,toneMapped:false} as const;
function Projectile({from,to,style,cue,miss}:{from:Actor;to:Actor;style:'arrow'|'acid'|'venom'|'spell';cue:RunningCue;miss:boolean}){
 const group=useRef<Group>(null),origin=useRef<[number,number,number]|null>(null);const {release}=cue;
 const start=at(from,actorHeight(from)*.6),target=at(to,actorHeight(to)*.6),end=miss?acidMissEnd(start,target,actorHeight(to)):target,arc=style==='arrow'?.35:style==='acid'?.24:style==='venom'?.20:.15;
 useFrame(()=>{if(!group.current)return;const g=group.current;g.visible=cue.elapsed>=release&&cue.elapsed<cue.impact;if(!g.visible)return;if(!origin.current){const socket=rangedPresentation(from.id,style).origin();origin.current=socket?[socket.x,socket.y,socket.z]:start;}const source=origin.current;const t=Math.min(1,(cue.elapsed-release)/PROJECTILE_FLIGHT_SECONDS);
  g.position.set(source[0]+(end[0]-source[0])*t,source[1]+(end[1]-source[1])*t+Math.sin(t*Math.PI)*arc,source[2]+(end[2]-source[2])*t);
  // Point along the arc's tangent so an arrow flies nose first.
  g.lookAt(g.position.x+end[0]-source[0],g.position.y+end[1]-source[1]+Math.cos(t*Math.PI)*Math.PI*arc,g.position.z+end[2]-source[2]);});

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
export default function CombatCues({cue,save,reduced}:{cue:RunningCue;save:PublicSave;reduced:boolean}){
 const actors=[...save.party,...save.enemies],find=(id?:string)=>actors.find(a=>a.id===id);
 const attacker=find(cue.actorId),[visible,setVisible]=useState(true),[contact,setContact]=useState(false);
 const target=find(cue.targetId),{style,impact}=cue;
 const sounds=beatSounds(cue,!!target?.guard);
 // Tick before every character and projectile, including frames that cross both thresholds.
 useFrame((_,dt)=>{
  if(!visible)return;
  const event=tickCue(cue,dt,reduced,contact);
  if((event==='launch'||event==='both')&&sounds.launch)playEffect(sounds.launch);
  if(event==='contact'||event==='both'){setContact(true);if(sounds.contact)playEffect(sounds.contact);}
  if(event==='settle')cue.onSettled?.();
  if(event==='finish')setVisible(false);
 },-1);
 if(!visible)return null;
 const showResult=!impact||contact;
 return <>
  {attacker&&target&&style&&!reduced&&!contact&&<Projectile from={attacker} to={target} style={style} cue={cue} miss={!target.guard&&cue.missTargetId===target.id}/>}
  {cue.changes.map(c=>{const a=find(c.actorId);return a&&showResult&&<Floater key={c.actorId} actor={a} delta={c.delta} cue={cue} reduced={reduced}/>;})}
  {showResult&&cue.missTargetId&&find(cue.missTargetId)&&<Floater actor={find(cue.missTargetId)!} cue={cue} reduced={reduced}/>}
 </>;
}
