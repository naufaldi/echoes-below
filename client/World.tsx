import {PrepareArrival,PrepareScene,RoomLighting} from './PrepareStages';
import {createGuardContactProbe,guardPrivateDeathLift,guardV3PrivateContact,guardV3PrivateContactUrl} from './guard-private-contact';
import {isRoguePreview,registerRangedSocket,registerPreviewAnimation} from './rogue-preview';
import FieldMarker from './FieldMarker';
import CrossingStage from './CrossingStage';
import CastStage,{type Display} from './CastStage';
import {demoActor,type Pose} from './CastBook';
import {characterPresentation} from './character-preview';
import {setFrameTime} from './frame-time';
import InkGarden from './InkGarden';
import InfirmaryMechanism from './InfirmaryMechanism';
import BellIndexConsole from './BellIndexConsole';
import {latestAnimation,animationClip,attackCue as signature} from '../shared/animation-cues';
import type {AnimationCue} from '../shared/types';
import TacticalTerrain from './TacticalTerrain';
import TacticalOverlay from './TacticalOverlay';
import {chapterMood} from './ChapterAtmosphere';
import {roomFor} from './rooms/registry';
import CounterweightMechanism from './CounterweightMechanism';
import {advanceMovement,type Point} from '../shared/movement';
import {tableView} from './echo-formation';
import {facePoints,yawToward,turnToward} from './actor-facing';
import {WorldLabel,WorldLabelProvider,WorldLabelSilhouette} from './WorldLabels';
import IsolatedAsset from './IsolatedAsset';
import {actorHeight,actorDisplayName} from '../shared/visual-identity';
import WorldDie,{type WorldRoll} from './WorldDie';
import CombatCues,{type WorldCue} from './CombatCues';
import SceneFraming from './SceneFraming';
import {Suspense,memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type ElementRef} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {OrbitControls,useGLTF,useAnimations,ContactShadows,Billboard,Sparkles} from '@react-three/drei';
import * as THREE from 'three';
import {disposeOutfit,dressCharacter,raceBreadth} from './character-dress';
import PortraitStudio from './PortraitStudio';
import {requestPortrait} from './portrait-store';
import {npcPortraitSubject} from './portrait-look';
import type {Actor,ActionOption,PublicSave,Speaker,CompanionSetup} from '../shared/types';

const targetPosition=new THREE.Vector3(),KAYKIT=new Set(['guardian','scout','adept','cleric']);

/** Compact always-facing HP bar shown over combatants during combat. */
function HealthBar({hp,maxHp,enemy,height}:{hp:number;maxHp:number;enemy:boolean;height:number}){const ratio=Math.max(0,Math.min(1,hp/Math.max(1,maxHp)));return <Billboard position={[0,height,0]}><mesh renderOrder={10}><planeGeometry args={[.86,.11]}/><meshBasicMaterial color="#0b1412" transparent opacity={.85} depthTest={false}/></mesh><mesh renderOrder={11} position={[-.4*(1-ratio),0,.001]} scale={[ratio,1,1]}><planeGeometry args={[.8,.06]}/><meshBasicMaterial color={enemy?'#d0634c':'#74c2a8'} transparent depthTest={false} toneMapped={false}/></mesh></Billboard>;}

function CharacterModel({url,customPreview=false,actor,selected,onSelect,reduced,labelMode='actor',attackId='',attackCue='melee',showHp=false,talking=false,pose,face,onModel}:{onModel?:(url:string)=>void,pose?:Pose,talking?:boolean,url:string,customPreview?:boolean,face?:Point,actor:Actor,selected:boolean,onSelect:()=>void,reduced:boolean,labelMode?:'actor'|'entity'|'none',attackId?:string,attackCue?:AnimationCue,showHp?:boolean}){
  const gltf=useGLTF(url);const [hovered,setHovered]=useState(false);
  useEffect(()=>onModel?.(url),[url,onModel]);
  const object=useMemo(()=>dressCharacter(gltf.scene,actor,customPreview||isRoguePreview(actor)),[gltf.scene,actor.appearanceId,actor.classId,customPreview]);
  useEffect(()=>()=>disposeOutfit(object),[object]);
  const {gl,camera,scene}=useThree();
  // Models resolve independently of the room's Suspense boundary.
  useLayoutEffect(()=>{gl.compile(object,camera,scene);},[gl,object,camera,scene]);
  const initialPosition=useRef<[number,number,number]>([actor.position[0],0,-actor.position[1]]);const motionSeen=useRef(actor.motion?.id);const waypoints=useRef<Point[]>([]);useEffect(()=>{if(actor.motion?.id&&actor.motion.id!==motionSeen.current){motionSeen.current=actor.motion.id;waypoints.current=actor.motion.points.map(p=>[...p]);}},[actor.motion?.id]);
  const group=useRef<THREE.Group>(null);const {actions,mixer}=useAnimations(gltf.animations,object);
  const contactLayer=useRef<THREE.Group>(null),deathStarted=useRef<number|null>(null);const contactProbe=useMemo(()=>import.meta.env.DEV&&customPreview&&url===guardV3PrivateContactUrl?createGuardContactProbe(object):undefined,[customPreview,url,object]);
  useEffect(()=>registerRangedSocket(actor.id,object),[actor.id,object]);
  useEffect(()=>customPreview||isRoguePreview(actor)?registerPreviewAnimation(actor.id,actions,mixer):undefined,[actor.id,object,actions,mixer,customPreview]);
  const originalBounds=useMemo(()=>{const b=new THREE.Box3().setFromObject(gltf.scene);return {height:b.getSize(new THREE.Vector3()).y,size:b.getSize(new THREE.Vector3()),min:b.min.y,center:b.getCenter(new THREE.Vector3())};},[gltf.scene]);
  const modelHeight=actorHeight(actor);
  const breadth=isRoguePreview(actor)&&!customPreview?1:raceBreadth(actor.raceId,url);
  const bounds={scale:modelHeight/Math.max(.001,originalBounds.height),min:originalBounds.min,center:originalBounds.center};
  const [attacking,setAttacking]=useState(false);const attackSeen=useRef(attackId);useEffect(()=>{if(!attackId||attackId===attackSeen.current)return;attackSeen.current=attackId;setAttacking(true);const name=animationClip(Object.keys(actions),attackCue,actor),action=name?actions[name]:undefined;if(action){const finished=(event:{action:THREE.AnimationAction})=>{if(event.action===action)setAttacking(false);};mixer.addEventListener('finished',finished);return()=>mixer.removeEventListener('finished',finished);}const t=setTimeout(()=>setAttacking(false),1100);return()=>clearTimeout(t);},[attackId,actions,attackCue,mixer]);
  const [moving,setMoving]=useState(false);const [hit,setHit]=useState(false);const hp=useRef(actor.hp);
  useEffect(()=>{
    const hurt=actor.hp>0&&actor.hp<hp.current;hp.current=actor.hp;
    setHit(hurt);
    if(!actor.hp||hurt)setAttacking(false);
    if(hurt){const t=setTimeout(()=>setHit(false),700);return()=>clearTimeout(t);}
  },[actor.hp]);
  const posed=useRef(false);
  // Bind the mixer to the winning cue. A step ending or a hit timing out must
  // never restart an attack or lift a fallen actor back to their feet.
  const state=pose==='signature'?signature(actor.classId):pose==='walk'?'walk':actor.hp<=0?'death':hit?'hit':attacking?attackCue:moving?'walk':'idle';
  const strike=attacking&&state===attackCue,once=strike||state==='hit'||state==='death';
  const speech=state==='idle'&&(pose==='talk'||talking&&!reduced)?actions.Talk?'Talk':actions.Speak?'Speak':undefined:undefined;
  const rest=state==='idle'&&!showHp&&actions.Rest?'Rest':undefined;
  const name=speech??rest??animationClip(Object.keys(actions),state,actor)??animationClip(Object.keys(actions),'idle',actor);
  const event=strike?attackId:state==='hit'?actor.hp:undefined;
  useLayoutEffect(()=>{
    const a=name?actions[name]:undefined;if(!a)return;
    deathStarted.current=contactProbe&&state==='death'&&name==='Death'?mixer.time:null;
    a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);
    a.clampWhenFinished=once;
    if(posed.current&&!reduced)a.fadeIn(.18);else a.stopFading().setEffectiveWeight(1);
    a.play();mixer.update(0);posed.current=true;
    return()=>{if(reduced)a.stop();else a.fadeOut(.18);};
  },[actions,state,name,event,once,contactProbe,mixer,reduced]);
  useFrame((_,delta)=>{if(!group.current)return;if(import.meta.env.DEV&&contactLayer.current&&contactProbe){const elapsed=deathStarted.current===null?0:mixer.time-deathStarted.current;contactLayer.current.position.y=elapsed>0&&elapsed<guardV3PrivateContact.duration?guardPrivateDeathLift(elapsed,contactProbe()):0;}const target=targetPosition.set(actor.position[0],0,-actor.position[1]);const dist=group.current.position.distanceTo(target);if(reduced){group.current.position.copy(target);waypoints.current=[];}else if(waypoints.current.length){const next=advanceMovement([group.current.position.x,-group.current.position.z],waypoints.current,Math.min(delta,.1)*3);group.current.position.set(next.position[0],0,-next.position[1]);waypoints.current=next.remaining;}else group.current.position.lerp(target,Math.min(1,delta*3));const now=dist>.05;if(now!==moving)setMoving(now);const here:Point=[group.current.position.x,-group.current.position.z],kaykit=KAYKIT.has(actor.classId),walking=now&&!reduced;const goal=walking?yawToward(here,waypoints.current[0]??actor.position):face?yawToward(here,face):actor.side==='enemy'||kaykit?0:Math.PI;const r=group.current.rotation;r.y=reduced?goal:turnToward(r.y,goal,Math.min(1,delta*(walking?6:5)));});
  return <group ref={group} onPointerOver={()=>setHovered(true)} onPointerOut={()=>setHovered(false)} position={initialPosition.current} onClick={e=>{e.stopPropagation();onSelect();}}>
    <group scale={[bounds.scale*breadth,bounds.scale,bounds.scale]} position={[-bounds.center.x*bounds.scale*breadth,-bounds.min*bounds.scale,-bounds.center.z*bounds.scale]}>{contactProbe?<group ref={contactLayer}><primitive object={object}/></group>:<primitive object={object}/>}</group>
    {labelMode!=='none'&&<WorldLabelSilhouette id={actor.id} radius={actor.hp<=0?modelHeight*.55:Math.max(.55*breadth,Math.max(originalBounds.size.x*breadth,originalBounds.size.z)*bounds.scale/2)} height={actor.hp<=0?.6:modelHeight}/>}
    {labelMode!=='none'&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.015,0]}><ringGeometry args={[actor.classId==='vark'?.65:.4,actor.classId==='vark'?.72:.46,40]}/><meshBasicMaterial color={selected?'#f0ce85':actor.side==='enemy'?'#b95642':'#6aada0'} transparent opacity={selected?.9:.35}/></mesh>}
    {showHp&&actor.hp>0&&<HealthBar hp={actor.hp} maxHp={actor.maxHp} enemy={actor.side==='enemy'} height={modelHeight+.3}/>}
    {labelMode==='actor'&&(selected||hovered)&&<WorldLabel actor id={'actor:'+actor.id} text={actor.name} priority={selected?100:60} position={[0,actor.hp<=0?.45:modelHeight+(showHp?.45:.2),0]} onSelect={onSelect}/>}
  </group>;
}
function Character(props:Omit<Parameters<typeof CharacterModel>[0],'url'|'customPreview'>){
 const {actor}=props,{primary,baseline}=characterPresentation(actor),position:[number,number,number]=[actor.position[0],actorHeight(actor)+.2,-actor.position[1]];
 // The animation mixer binds clips to a particular dressed skeleton. A new palette
 // clones that skeleton even when the asset URL and all clip names stay the same.
 const outfit=actor.classId+':'+actor.appearanceId;
 const loading=props.labelMode==='none'?<></>:undefined;
 const fallback=<IsolatedAsset loading={loading} url={baseline.asset} id={actor.id} name={actor.name} position={position}><CharacterModel key={outfit} {...props} url={baseline.asset}/></IsolatedAsset>;
 return primary!==baseline?<IsolatedAsset loading={loading} url={primary.asset} id={actor.id} name={actor.name} position={position} fallback={fallback}><CharacterModel key={outfit} {...props} url={primary.asset} customPreview/></IsolatedAsset>:fallback;
}
/** The painted court leaves its lower third clear. Frame the actual party on that floor,
 * inside the same Canvas as play, and restore the dungeon camera on the first step. */
function TitleParty({party,reduced}:{party:Actor[];reduced:boolean}){
 const {camera,size}=useThree();
 useEffect(()=>{for(const actor of party)requestPortrait(actor);},[party]);
 useLayoutEffect(()=>{
  const original=camera.position.clone(),rotation=camera.quaternion.clone();
  camera.position.set(0,1.56,Math.max(4.35,6.36*size.height/Math.max(1,size.width)));
  camera.lookAt(0,1.13,0);
  return()=>{camera.position.copy(original);camera.quaternion.copy(rotation);};
 },[camera,size.width,size.height]);
 return <>
  <hemisphereLight args={['#e7efff','#ba8872',1.52]}/>
  <directionalLight position={[5,5,3]} color="#ffe5be" intensity={2.85}/>
  <directionalLight position={[-4,3,1]} color="#aaceff" intensity={1.35}/>
  <directionalLight position={[3,3,-4]} color="#ffbc70" intensity={4.2}/>
  {!reduced&&<Sparkles position={[0,1.1,.3]} count={32} scale={[6,2.5,2]} size={2} color="#ffde91" opacity={.62} speed={.24}/>}
  {party.map((a,i)=><Character key={a.id} actor={{...a,position:[[0,0],[-1.5,.72],[1.5,.72]][i] as Point}} selected={false} onSelect={()=>{}} face={[0,-5]} reduced={reduced} labelMode="none"/>)}
  <ContactShadows position={[0,-.015,0]} opacity={.74} scale={7} blur={2.4} far={3} resolution={256} color="#071123"/>
 </>;
}
function Scene({onAction,save:state,selected,onSelect,reduced,heroClass,heroRace,heroAppearance,companions,focus,roll,cue,display}:{display?:Display;onAction?:(a:ActionOption)=>void;save:PublicSave|null,selected:string,onSelect:(id:string)=>void,reduced:boolean,heroClass:Actor['classId'],heroRace:Actor['raceId'],heroAppearance:string,companions:{mira:CompanionSetup;oren:CompanionSetup},focus:Speaker|null,roll?:WorldRoll|null,cue?:WorldCue|null}){
 const frameSamples=useRef<number[]>([]);useFrame((_,delta)=>{if(document.hidden||delta>.5)return;frameSamples.current.push(delta*1000);if(frameSamples.current.length>=180){const sorted=frameSamples.current.slice().sort((a,b)=>a-b);setFrameTime(sorted[Math.floor(sorted.length*.95)]);frameSamples.current=[];}});
 const save=useMemo(()=>tableView(state),[state]);
 const {camera}=useThree();const orbit=useRef<ElementRef<typeof OrbitControls>>(null);const cameraMotion=useRef(false),userMoved=useRef(false);const cameraTarget=useRef(new THREE.Vector3(6.8,10,14));const crossing=save?.journey&&save.journey.stage!=='road'?save.journey:undefined;
 useEffect(()=>{if(!save||crossing){cameraMotion.current=false;return;}cameraTarget.current.copy(focus?new THREE.Vector3(4.9,7.5,10.1):save.mode==='combat'?(save.tactical?new THREE.Vector3(7,14,15):new THREE.Vector3(5.5,10.5,11.3)):new THREE.Vector3(6.8,10,14));cameraMotion.current=true;},[focus,save?.scene.id,save?.mode,!!crossing]);useFrame((_,delta)=>{if(crossing||!cameraMotion.current)return;if(reduced)camera.position.copy(cameraTarget.current);else camera.position.lerp(cameraTarget.current,Math.min(1,delta*3));orbit.current?.update();if(camera.position.distanceTo(cameraTarget.current)<.05)cameraMotion.current=false;});
 const party=save?.party??[{...demoActor('hero',heroClass,[0,1]),raceId:heroRace,appearanceId:heroAppearance},{...demoActor('mira',companions.mira.classId,[-2,2]),...companions.mira},{...demoActor('oren',companions.oren.classId,[2,2]),...companions.oren}];
 const face=useMemo(()=>{const points=save?facePoints({party:save.party,enemies:save.enemies,entities:save.scene.entities,combat:save.mode==='combat',selected}):new Map<string,Point>();if(save&&cue){const targetId=cue.missTargetId??cue.changes.find(c=>c.delta<0&&c.actorId!==cue.actorId)?.actorId,target=[...save.party,...save.enemies].find(a=>a.id===targetId);if(target)points.set(cue.actorId,target.position);}return points;},[save,selected,cue]);
 if(!save&&display){
  const {page:{actor},view,onModel}=display;
  return <CastStage display={display} reduced={reduced}>
   {actor&&<Character key={actor.id} actor={actor} face={[0,-1]} onModel={onModel} selected={false} onSelect={()=>{}} reduced={reduced} labelMode="none" pose={view.pose}/>}
  </CastStage>;
 }
 if(!save)return <TitleParty party={party} reduced={reduced}/>;
 if(crossing){
  const lead=(crossing.guide&&(crossing.stage==='site'||crossing.stage==='reply')&&!roll?party.find(a=>a.id===crossing.guide):undefined)??party[0];
  const actor={...lead,position:[-1.04,0] as Point,motion:undefined};
  const nell={...demoActor('chime-nell','scout',[1.04,.12]),name:'Nell Vale',appearanceId:'saffron'};
  const guest=crossing.guest;
  const speaker=guest?{...demoActor('encounter',guest.modelClassId??'scout',nell.position),name:guest.name,side:'enemy' as const,appearanceId:guest.appearanceId??'ash'}:nell;
  return <CrossingStage save={save} journey={crossing} reduced={reduced}>
   <Character key={'lead-'+actor.id} actor={actor} selected={false} onSelect={()=>{}} face={[.72,-2.7]} reduced={reduced} labelMode="none" talking={lead.id===crossing.guide}/>
   <Character key={speaker.id} actor={speaker} face={[-.72,-2.7]} selected={false} onSelect={()=>{}} reduced={reduced} labelMode="none" talking={!crossing.guide}/>
   {roll&&<group position={[0,-.05,0]}><WorldDie key={roll.key} roll={roll} save={{...save,party:[actor]}} reduced={reduced}/></group>}
  </CrossingStage>;
 }
 const sceneId=save.scene.id,room=roomFor(sceneId),mood={...chapterMood(sceneId),...room.mood?.(sceneId)};
 return <><RoomLighting mood={mood}/><Suspense fallback={null}><room.Room scene={sceneId} save={save} reduced={reduced}/><PrepareScene stage={sceneId}/></Suspense>

 {save?.tactical&&save.mode==='combat'&&<TacticalTerrain grid={save.tactical.grid}/>}
 {save?.tactical&&save.mode==='combat'&&<TacticalOverlay save={save} onAction={onAction}/>}
 {save?.scene.inkGarden&&save.mode!=='combat'&&<InkGarden state={save.scene.inkGarden}/>}
 {save?.scene.infirmary&&save.mode!=='combat'&&<InfirmaryMechanism state={save.scene.infirmary}/>}
 {save?.scene.bellIndex&&save.mode!=='combat'&&<BellIndexConsole state={save.scene.bellIndex}/>}
 {save?.scene.counterweight&&<CounterweightMechanism state={save.scene.counterweight} reduced={reduced} onSelect={()=>onSelect('chain')}/>}
 {party.map(a=>{const animation=latestAnimation(save?.logs??[],a);return <Character key={(save?.scene.id??'creation')+a.id} actor={{...a,name:actorDisplayName(a,save?.enemies??[])}} attackId={animation?.id} attackCue={animation?.cue} face={face.get(a.id)} selected={a.id===selected||save?.turn?.actorId===a.id} onSelect={()=>onSelect(a.id)} reduced={reduced} labelMode="actor" showHp={save?.mode==='combat'}/>;})}
 {save?.scene.entities.filter(e=>e.kind==='npc'&&!(save.enemies.length&&['guards','vark'].includes(e.id))).map(e=><group key={'npc-'+e.id} position={[0,e.elevation??0,0]}><Character actor={{...demoActor(e.id,npcPortraitSubject(e).classId,e.position),...npcPortraitSubject(e)}} face={face.get('npc:'+e.id)} selected={selected===e.id} onSelect={()=>onSelect(e.id)} reduced={reduced} labelMode="entity"/></group>)}
 {save?.scene.id==='cookfire'&&save.scene.entities.some(e=>e.id==='guards')&&save.enemies.length===0&&<Character actor={{...demoActor('guard-extra','goblin',[2.4,2.3]),side:'enemy'}} face={face.get('npc:guards')} selected={false} onSelect={()=>onSelect('guards')} reduced={reduced} labelMode="entity"/>}
 {save?.enemies.map(a=>{const animation=latestAnimation(save?.logs??[],a);return <Character key={(save?.scene.id??'creation')+a.id} actor={{...a,name:actorDisplayName(a,save?.enemies??[])}} attackId={animation?.id} attackCue={animation?.cue} face={face.get(a.id)} selected={a.id===selected||save?.turn?.actorId===a.id} onSelect={()=>onSelect(a.id)} reduced={reduced} showHp={save?.mode==='combat'}/>;})}

 {save?.mode!=='combat'&&save?.scene.entities.map(e=><FieldMarker room={save.scene.id} reduced={reduced} key={save.scene.id+e.id} entity={e} selected={e.id===selected} onSelect={()=>onSelect(e.id)}/>)}
 {save&&roll&&<WorldDie key={'die:'+roll.key} roll={roll} save={save} reduced={reduced}/>}
 {save&&cue&&<CombatCues key={'cue:'+cue.key} cue={cue} save={save} reduced={reduced}/>}
 <SceneFraming save={save} orbit={orbit} reduced={reduced} userMoved={userMoved}/>
 <OrbitControls ref={orbit} onStart={()=>{cameraMotion.current=false;userMoved.current=true;}} makeDefault target={[0,.4,-.5]} enablePan={false} minDistance={12} maxDistance={25} minPolarAngle={.45} maxPolarAngle={1.15} enableDamping={!reduced} maxAzimuthAngle={Math.PI*.6} minAzimuthAngle={-Math.PI*.6}/>
 </>;
}
export default memo(function World(props:{display?:Display;playingTurn?:boolean;onAction?:(a:ActionOption)=>void;save:PublicSave|null,selected:string,onSelect:(id:string)=>void,reduced:boolean,heroClass:Actor['classId'],heroRace:Actor['raceId'],heroAppearance:string,companions:{mira:CompanionSetup;oren:CompanionSetup},focus:Speaker|null,roll?:WorldRoll|null,cue?:WorldCue|null}){return <Canvas shadows dpr={[1,1.5]} camera={{position:[6.8,10,14],fov:43}} gl={{antialias:true,alpha:true}}><WorldLabelProvider muteActors={!!(props.roll||props.cue)}><Scene {...props}/>{(!props.save||props.save.scene.id==='approach'&&props.save.journey&&props.save.journey.stage!=='road')&&<PrepareArrival/>}<PrepareScene stage={props.save?[props.save.scene.id,props.save.mode,props.save.journey?.stage].join(':'):props.display?'gallery':'title'}/><PortraitStudio paused={!!(props.roll||props.cue||props.playingTurn)}/></WorldLabelProvider></Canvas>;});
