import {PrepareArrival,PrepareScene,RoomLighting} from './PrepareStages';
import PaperWren from './PaperWren';
import {createGuardContactProbe,guardPrivateDeathLift,guardV3PrivateContact,guardV3PrivateContactUrl} from './guard-private-contact';
import {isRoguePreview,rangedPresentation,registerRangedSocket,registerPreviewAnimation} from './rogue-preview';
import {useReadingRole} from './ReadingVoice';
import {hasNarrator} from './recording-cues';
import FieldMarker from './FieldMarker';
import CrossingStage from './CrossingStage';
import EndingStage from './EndingStage';
import {CompanyPlayer} from './rooms/Company';
import {StreetWitness,witnessAt} from './StreetWitness';
import {crossingCompany} from './crossing-company';
import StageLens from './StageLens';
import {Grounding} from './rooms/SetPieces';
import {Overlook} from './rooms/Briarwatch';
import CastStage,{type Display} from './CastStage';
import {demoActor,type Pose} from './CastBook';
import {characterPresentation,companionSignature,stockDetail} from './character-preview';
import {setFrameTime} from './frame-time';
import InkGarden from './InkGarden';
import InfirmaryMechanism from './InfirmaryMechanism';
import BellIndexConsole from './BellIndexConsole';
import {type Activity,type StoryPose,witnessActivity,performance as actorPerformance,performanceClip,isPeaceful} from './character-performance';
import {combatOffset,movementFor,timeCue,type RunningCue} from './combat-cue';
import TacticalTerrain from './TacticalTerrain';
import TacticalOverlay from './TacticalOverlay';
import {chapterMood} from './ChapterAtmosphere';
import {roomFor} from './rooms/registry';
import CounterweightMechanism from './CounterweightMechanism';
import {advanceMovement,type Point} from '../shared/movement';
import {explorationShot,raisedStage} from './exploration-shot';
import {atBrokenCart,tableView} from './echo-formation';
import {companionScene,type Conversation} from './companion-scene';
import {facePoints,yawToward,turnToward} from './actor-facing';
import {WorldLabel,WorldLabelProvider,WorldLabelSilhouette} from './WorldLabels';
import IsolatedAsset from './IsolatedAsset';
import {actorHeight,actorDisplayName} from '../shared/visual-identity';
import WorldDie,{type WorldRoll} from './WorldDie';
import CombatCues,{type WorldCue} from './CombatCues';
import SceneFraming from './SceneFraming';
import {Suspense,lazy,memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type ElementRef} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {OrbitControls,useGLTF,useAnimations,Billboard,Sparkles} from '@react-three/drei';
import * as THREE from 'three';
import {disposeOutfit,dressCharacter,fitHead,raceBreadth,wardrobe,modelDimensions} from './character-dress';
import PortraitStudio from './PortraitStudio';
import {requestPortrait} from './portrait-store';
import {npcPortraitSubject} from './portrait-look';
import type {Actor,ActionOption,Entity,PublicSave,Speaker,CompanionSetup} from '../shared/types';

const targetPosition=new THREE.Vector3(),KAYKIT=new Set(['guardian','scout','adept','cleric']);

/** Compact always-facing HP bar shown over combatants during combat. */
function HealthBar({hp,maxHp,enemy,height}:{hp:number;maxHp:number;enemy:boolean;height:number}){const ratio=Math.max(0,Math.min(1,hp/Math.max(1,maxHp)));return <Billboard position={[0,height,0]}><mesh renderOrder={10}><planeGeometry args={[.86,.11]}/><meshBasicMaterial color="#0b1412" transparent opacity={.85} depthTest={false}/></mesh><mesh renderOrder={11} position={[-.4*(1-ratio),0,.001]} scale={[ratio,1,1]}><planeGeometry args={[.8,.06]}/><meshBasicMaterial color={enemy?'#d0634c':'#74c2a8'} transparent depthTest={false} toneMapped={false}/></mesh></Billboard>;}

const TeaService=lazy(()=>import('./rooms/AshMarket').then(m=>({default:m.TeaService})));
const chaliceUrl='/assets/env/kenney-graveyard-kit/detail-chalice.glb';
/** The bundled party already has a right-hand socket and a Use_Item clip. */
function HealingCup({hand,action}:{hand:THREE.Object3D;action:THREE.AnimationAction}){
 const {scene}=useGLTF(chaliceUrl);
 const cup=useMemo(()=>{
  const mount=new THREE.Group(),model=scene.clone();
  model.position.y=-.082;mount.add(model);return mount;
 },[scene]);
 useLayoutEffect(()=>{hand.add(cup);return()=>{hand.remove(cup);};},[hand,cup]);
 useFrame(()=>{
  const k=action.time/action.getClip().duration;
  const lift=THREE.MathUtils.smoothstep(k,.035,.22)*(1-THREE.MathUtils.smoothstep(k,.68,.91));
  cup.scale.setScalar(lift*1.5);
  hand.getWorldQuaternion(cup.quaternion).invert();
 });
 return null;
}
/** Contact beats in the medic's Tap clip. Follow the mixer clock so the rings
 * pause with the performance and disappear when the water drains. */
function TapRipple({action}:{action:THREE.AnimationAction}){
 const ring=useRef<THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>>(null);
 useFrame(()=>{
  const mesh=ring.current;if(!mesh)return;
  const t=action.time,progress=(t-(t>=2.427?2.427:t>=1.079?1.079:.737))/.421;
  mesh.visible=progress>=0&&progress<1;
  if(!mesh.visible)return;
  mesh.scale.setScalar(.058+.316*progress);
  mesh.material.opacity=.82*(1-progress);
 });
 return <mesh position={[-.453,1.39,.672]} rotation={[-.136,-.113,0]} ref={ring} visible={false}>
  <ringGeometry args={[.927,1,40]}/><meshBasicMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#93fffe"/>
 </mesh>;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 66, limit 40); shrink it, never grow it
function CharacterModel({url,customPreview=false,actor,enterFrom,onMotion,selected,onSelect,reduced,labelMode='actor',cue,showHp=false,talking=false,pose,activity,face,onModel}:{onMotion?:(walking:boolean)=>void;onModel?:(url:string)=>void,pose?:Pose|StoryPose,activity?:Activity,talking?:boolean,url:string,customPreview?:boolean,face?:Point,enterFrom?:Point,actor:Actor,selected:boolean,onSelect:()=>void,reduced:boolean,labelMode?:'actor'|'entity'|'none',cue?:RunningCue,showHp?:boolean}){
  const gltf=useGLTF(url);const [hovered,setHovered]=useState(false);
  useEffect(()=>onModel?.(url),[url,onModel]);
  const detail=stockDetail(actor);
  const object=useMemo(()=>fitHead(dressCharacter(gltf.scene,actor,customPreview||isRoguePreview(actor)),url),[gltf.scene,url,actor.appearanceId,actor.classId,customPreview,detail]);
  useEffect(()=>()=>disposeOutfit(object),[object]);
  const {gl,camera,scene}=useThree();
  // Models resolve independently of the room's Suspense boundary.
  useLayoutEffect(()=>{gl.compile(object,camera,scene);},[gl,object,camera,scene]);
  const start=enterFrom??actor.position;
  const initialPosition=useRef<[number,number,number]>([start[0],0,-start[1]]);const motionSeen=useRef(actor.motion?.id);const waypoints=useRef<Point[]>([]);useEffect(()=>{if(actor.motion?.id&&actor.motion.id!==motionSeen.current){motionSeen.current=actor.motion.id;waypoints.current=actor.motion.points.map(p=>[...p]);}},[actor.motion?.id]);
  const originalBounds=useMemo(()=>modelDimensions(gltf.scene,gltf.animations,url),[gltf.scene,gltf.animations,url]);
  const group=useRef<THREE.Group>(null);const {actions,mixer}=useAnimations(originalBounds.animations,object);
  const impulse=useRef<THREE.Group>(null);
  const contactLayer=useRef<THREE.Group>(null),deathStarted=useRef<number|null>(null);const contactProbe=useMemo(()=>import.meta.env.DEV&&customPreview&&url===guardV3PrivateContactUrl?createGuardContactProbe(object):undefined,[customPreview,url,object]);
  useEffect(()=>registerRangedSocket(actor.id,object),[actor.id,object]);
  useEffect(()=>registerPreviewAnimation(actor.id,actions,mixer),[actor.id,actions,mixer]);
  const modelHeight=actorHeight(actor);
  const signature=companionSignature(actor);
  const breadth=(isRoguePreview(actor)&&!customPreview?1:raceBreadth(actor.raceId,url))*(signature?.breadth??1);
  const bounds={scale:modelHeight/Math.max(.001,originalBounds.height),min:originalBounds.min,center:originalBounds.center};
  const [moving,setMoving]=useState(false),[ready,setReady]=useState(''),[completed,setCompleted]=useState('');
  const beat=movementFor(actor,cue),posed=useRef(false);
  const waiting=!!beat&&beat.delay>0&&ready!==beat.key;
  const hp=actor.hp+(waiting?beat.damage:0),live=beat&&!waiting&&completed!==beat.key?beat:undefined;
  const state=actorPerformance({...actor,hp},{pose,activity,combat:showHp,moving:moving&&!reduced,talking:talking&&!reduced,move:live?.kind});
  const name=performanceClip(Object.keys(actions),state,actor),death=state==='death';
  // Shared bodies can fall back to Rest for the opening's Investigate/Tend.
  const restYaw=signature&&(state==='rest'||name==='Rest')?signature.restYaw:0;
  // The bundled chair clip places its seat behind the figure's feet.
  const chairOffset=state==='seated'&&name==='Sit_Chair_Idle'&&!customPreview;
  const event=death?undefined:live?.key,once=death||!!event||name==='Pour'||name==='Nod';
  // Use the renderer's clock for both the projectile and reactions. A throttled tab
  // must not show the character falling before the visible shot arrives.
  useFrame(()=>{if(waiting&&cue&&cue.elapsed>=beat.delay)setReady(beat.key);});
  const wear=useMemo(()=>wardrobe(object),[object]);
  useLayoutEffect(()=>{wear(name==='Pour'?'tea':isPeaceful(state)?'social':state==='ranged'?'ranged':state==='item'?'item':'combat');},[wear,state,name]);
  // The revealed beat owns its action. Only a new beat restarts a one-shot,
  // and a fallen actor holds the final frame through subsequent turns.
  const interrupted=useRef<{action:THREE.AnimationAction;event?:string;time:number}|null>(null);
  useLayoutEffect(()=>{
    const a=name?actions[name]:undefined;if(!a)return;
    // stop() resets the mixer action. Carry its playhead across motion changes only.
    const prior=interrupted.current;
    const resume=prior?.action===a&&prior.event===event?prior.time:0;
    deathStarted.current=contactProbe&&death&&name==='Death'?mixer.time-resume:null;
    const hold=death&&(!posed.current||resume>=a.getClip().duration),fade=posed.current&&!reduced&&!resume;
    a.reset().setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);
    a.time=resume;
    a.clampWhenFinished=once;
    if(fade)a.fadeIn(.14);else a.stopFading().setEffectiveWeight(1);
    if(reduced||hold){
      a.paused=true;
      a.time=Math.max(resume,a.getClip().duration*(death||name==='Pour'?1:state==='ranged'?.48:(once||pose) ? .5 : 0));
    }
    a.play();mixer.update(0);posed.current=true;
    const finish=(e:{action:THREE.AnimationAction})=>{if(event&&e.action===a)setCompleted(event);};
    if(event&&!reduced)mixer.addEventListener('finished',finish);
    const timer=event&&reduced?setTimeout(()=>setCompleted(event),380):undefined;
    return()=>{
      interrupted.current=event||death?{action:a,event,time:a.time}:null;
      clearTimeout(timer);mixer.removeEventListener('finished',finish);if(reduced)a.stop();else a.fadeOut(.14);
    };
  },[actions,state,name,event,once,contactProbe,mixer,reduced,death,pose]);
  const facing=useRef(false),pace=useRef(0);
  const handle=state==='item'&&!customPreview&&name&&actions[name]?object.getObjectByName('handslotr'):undefined;
  // oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 52, limit 40); shrink it, never grow it
  useFrame((_,delta)=>{
    const body=group.current;if(!body)return;
    if(import.meta.env.DEV&&contactLayer.current&&contactProbe){
      const elapsed=deathStarted.current===null?0:mixer.time-deathStarted.current;
      contactLayer.current.position.y=elapsed>0&&elapsed<guardV3PrivateContact.duration?guardPrivateDeathLift(elapsed,contactProbe()):0;
    }
    if(impulse.current&&(beat||impulse.current.position.x||impulse.current.position.z)){
      const offset=cue&&beat&&!reduced?combatOffset(cue,beat.kind,death):0;
      impulse.current.position.set(beat?.kind==='dodge'?offset:0,0,beat?.kind==='dodge'?0:offset);
    }
    const target=targetPosition.set(actor.position[0],0,-actor.position[1]);
    const here:Point=[body.position.x,-body.position.z],path=waypoints.current;
    const distance=body.position.distanceTo(target),walking=!reduced&&hp>0&&(path.length>0||distance>(moving?.02:.15));
    // Cover long approaches during the roll, with a matching increase in cadence.
    if(!moving)pace.current=Math.max(showHp?2.88:2.32,showHp&&!path.length?distance/.99:0);
    const step=(onMotion&&moving?delta:Math.min(delta,.1))*pace.current;
    if((state==='walk'||state==='stroll')&&name&&actions[name]&&!pose)actions[name]!.timeScale=THREE.MathUtils.clamp(pace.current/(modelHeight*1.17),1,1.85);
    if(reduced||!walking){body.position.copy(target);waypoints.current=[];}
    else if(path.length){
      const next=advanceMovement(here,path,step);
      body.position.set(next.position[0],0,-next.position[1]);waypoints.current=next.remaining;
    }else body.position.lerp(target,Math.min(1,step/distance));
    if(walking!==moving)setMoving(walking);
    if(onMotion&&(!walking||!moving||distance<=step))onMotion(walking&&distance>step);
    const facingYaw=walking?yawToward(here,[body.position.x,-body.position.z]):face?yawToward(here,face):actor.side==='enemy'||KAYKIT.has(actor.classId)?0:Math.PI;
    const goal=facingYaw+(walking?0:restYaw);
    const r=body.rotation;
    if(reduced||!facing.current)r.y=goal;
    else if(!death)r.y=turnToward(r.y,goal,1-Math.exp(-delta*(walking?14:live?12:5)));
    facing.current=true;
  });
  return <group ref={group} onPointerOver={labelMode==='actor'?()=>setHovered(true):undefined} onPointerOut={labelMode==='actor'?()=>setHovered(false):undefined} position={initialPosition.current} onClick={labelMode==='none'?undefined:e=>{e.stopPropagation();if(e.delta<5)onSelect();}}>
    {state==='pour'&&<Suspense fallback={null}><TeaService action={!reduced&&name==='Pour'?actions[name]??undefined:undefined} spout={object.getObjectByName('Spout')}/></Suspense>}
    {state==='tap'&&!reduced&&name==='Tap'&&actions[name]&&<TapRipple action={actions[name]!}/>}
    {handle&&<IsolatedAsset url={chaliceUrl} id={actor.id+'-cup'} name="Cup" position={[0,0,0]} loading={<></>} fallback={<></>}><HealingCup hand={handle} action={actions[name!]!}/></IsolatedAsset>}
    {!(state==='struggle'&&(actor.id==='local-belfry'||actor.id==='local-barge'))&&<Grounding size={modelHeight*(hp>0?.37:.5)*breadth}/>}
    <group ref={impulse}><group scale={[bounds.scale*breadth,bounds.scale,bounds.scale]} position={[-bounds.center.x*bounds.scale*breadth,-bounds.min*bounds.scale+(chairOffset?.129:0),-bounds.center.z*bounds.scale+(chairOffset?.329:0)]}>{contactProbe?<group ref={contactLayer}><primitive object={object}/></group>:<primitive object={object}/>}</group></group>
    {labelMode!=='none'&&<WorldLabelSilhouette id={actor.id} radius={hp<=0?modelHeight*.55:Math.max(.55*breadth,Math.max(originalBounds.size.x*breadth,originalBounds.size.z)*bounds.scale/2)} height={hp<=0?.6:modelHeight}/>}
    {labelMode!=='none'&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.015,0]}><ringGeometry args={[actor.classId==='vark'?.65:.4,actor.classId==='vark'?.72:.46,40]}/><meshBasicMaterial color={selected?'#f0ce85':actor.side==='enemy'?'#b95642':'#6aada0'} transparent opacity={selected?.9:.35}/></mesh>}
    {showHp&&hp>0&&<HealthBar hp={hp} maxHp={actor.maxHp} enemy={actor.side==='enemy'} height={modelHeight+.3}/>}
    {labelMode==='actor'&&(selected||hovered)&&<WorldLabel actor id={'actor:'+actor.id} text={actor.name} priority={selected?100:60} position={[0,hp<=0?.45:modelHeight+(showHp?.45:.2),0]} onSelect={onSelect}/>}
  </group>;
}
function Character(props:Omit<Parameters<typeof CharacterModel>[0],'url'|'customPreview'>){
 const {actor}=props,{primary,baseline}=characterPresentation(actor),position:[number,number,number]=[actor.position[0],actorHeight(actor)+.2,-actor.position[1]];
 // The animation mixer binds clips to a particular dressed skeleton. A new palette
 // clones that skeleton even when the asset URL and all clip names stay the same.
 const outfit=actor.classId+':'+actor.appearanceId+':'+stockDetail(actor);
 // NPCs already have a selectable field marker. Keep combatants selectable
 // while their bodies stream in, without a second label over each witness.
 const loading=props.labelMode==='none'||props.labelMode==='entity'?null:<WorldLabel id={'actor:'+actor.id} text={actor.name} priority={30} position={position} onSelect={props.onSelect}/>;
 const fallback=<IsolatedAsset loading={loading} url={baseline.asset} id={actor.id} name={actor.name} position={position}><CharacterModel key={outfit} {...props} url={baseline.asset}/></IsolatedAsset>;
 return primary!==baseline?<IsolatedAsset loading={loading} url={primary.asset} id={actor.id} name={actor.name} position={position} fallback={fallback}><CharacterModel key={outfit} {...props} url={primary.asset} customPreview/></IsolatedAsset>:fallback;
}
/** Keep a captive on the cot until it lands. A fresh visit to an open
 * room starts in its final state, without replaying the rescue. */
function Witness({entity,activity,face,talking,selected,reduced,onSelect,farewell}:{entity:Entity;farewell?:boolean;activity?:Activity;face?:Point;talking:boolean;selected:boolean;reduced:boolean;onSelect:()=>void}){
 const platform=useRef<THREE.Group>(null),start=useRef(entity),[released,release]=useState(false);
 const {id,elevation=0}=entity,delay=useRef(0);
 const leaving=!reduced&&!released&&((start.current.elevation??0)>elevation||id==='courier'&&start.current.position[1]>2&&entity.position[1]<2);
 useFrame((_,dt)=>{
  const root=platform.current;if(!root)return;
  if(leaving){
   delay.current+=dt;
   if(id==='field-medic')root.position.y+=(.658-root.position.y)*(1-Math.exp(-dt*4.5));
   if(delay.current>(id==='field-medic'?.566:.326))release(true);
  }else if(root.position.y!==elevation){
   root.position.y=reduced?elevation:THREE.MathUtils.damp(root.position.y,elevation,5.65,dt);
   if(Math.abs(root.position.y-elevation)<.005)root.position.y=elevation;
  }
 });
 const subject=npcPortraitSubject(entity);
 const trapped=id==='field-medic'&&(leaving||elevation>0);
 // Place the medic by the front lip of his cot without changing the playable grid.
 const pos:Point=trapped?[-3,1.788]:leaving?start.current.position:entity.position;
 return <group ref={platform} position-y={start.current.elevation??0}>
  <Character activity={activity} actor={{...demoActor(id,subject.classId,pos),...subject}} face={trapped?[-3,0]:face} talking={talking} selected={selected} onSelect={onSelect} reduced={reduced} labelMode={farewell?'none':'entity'}/>
 </group>;
}

/** Use the actual party at the overlook and restore the dungeon lens on entry. */
function TitleParty({party,reduced}:{party:Actor[];reduced:boolean}){
 useEffect(()=>{for(const actor of party)requestPortrait(actor);},[party]);
 return <>
  <StageLens view="arrival" subject="town" reduced={reduced}/>
  <fog attach="fog" args={['#455c85',12,41]}/>
  <hemisphereLight args={['#c5dbff','#714c58',.82]}/>
  <directionalLight position={[4,6,3]} color="#ffe4c7" intensity={1.93} castShadow shadow-mapSize={[1024,1024]} shadow-camera-near={.1} shadow-camera-far={26} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={7} shadow-camera-bottom={-5} shadow-normalBias={.021}/>
  <directionalLight position={[-4,3,1]} color="#849eff" intensity={.91}/>
  <directionalLight position={[-2,3,-5]} color="#ffb169" intensity={3.13}/>
  <pointLight position={[-.32,2.49,2.39]} color="#ffe5d1" intensity={12.8} distance={5.21}/>
  <Overlook reduced={reduced} arrival/>
  {!reduced&&<Sparkles position={[0,1.1,.3]} count={34} scale={[6,2.5,2]} size={2.6} color="#ffde91" opacity={.64} speed={.24}/>}
  {party.map((a,i)=><Character key={a.id} actor={{...a,position:[[.42,-.61],[-1.27,.23],[1.85,.89]][i] as Point}} selected={false} onSelect={()=>{}} face={[1.1,-5]} reduced={reduced} labelMode="none"/>)}
 </>;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 112, limit 40); shrink it, never grow it
function Scene({onGuideMotion,conversation,epilogue,onAction,save:state,selected,onSelect,reduced,heroClass,heroRace,heroAppearance,companions,focus,roll,cue,display,closer,chapterView}:{onGuideMotion?:(walking:boolean)=>void;conversation?:Conversation;epilogue?:boolean;closer?:boolean;chapterView?:boolean;display?:Display;onAction?:(a:ActionOption)=>void;save:PublicSave|null,selected:string,onSelect:(id:string)=>void,reduced:boolean,heroClass:Actor['classId'],heroRace:Actor['raceId'],heroAppearance:string,companions:{mira:CompanionSetup;oren:CompanionSetup},focus:Speaker|null,roll?:WorldRoll|null,cue?:WorldCue|null}){
 const frameSamples=useRef<number[]>([]);useFrame((_,delta)=>{if(document.hidden||delta>.5)return;frameSamples.current.push(delta*1000);if(frameSamples.current.length>=180){const sorted=frameSamples.current.slice().sort((a,b)=>a-b);setFrameTime(sorted[Math.floor(sorted.length*.95)]);frameSamples.current=[];}});
 const save=useMemo(()=>tableView(state,cue?.changes),[state,cue]);
 const voice=useReadingRole();
 const {camera,size}=useThree();const orbit=useRef<ElementRef<typeof OrbitControls>>(null);const cameraMotion=useRef(false),userMoved=useRef(false);const cameraTarget=useRef(new THREE.Vector3(6.8,10,14));const crossing=save?.journey&&save.journey.stage!=='road'?save.journey:undefined;
 const who=roll||cue?undefined:conversation;
 const exchange=useMemo(()=>save&&who?companionScene(save,who,size.width,size.height):undefined,[save,who,size.width,size.height]);
 const shot=useMemo(()=>exchange?.shot??(closer&&!roll&&!chapterView?explorationShot(save,selected,size.width,size.height):undefined),[exchange,closer,roll,chapterView,save,selected,size.width,size.height]);
 useEffect(()=>{if(!save||crossing||epilogue){cameraMotion.current=false;return;}cameraTarget.current.copy(shot?new THREE.Vector3(...shot.eye):focus?new THREE.Vector3(4.9,7.5,10.1):save.mode==='combat'?(save.tactical?new THREE.Vector3(7,14,15):new THREE.Vector3(5.5,10.5,11.3)):raisedStage(save.scene.id)?new THREE.Vector3(3.8,9.75,17.4):new THREE.Vector3(6.8,10,14));if(save.mode==='combat'){
   // Leave room for the far squares on a phone or in a narrow desktop split.
   const target=cameraTarget.current;
   const distance=Math.min(24.6,(save.tactical?21:18)/Math.max(.7,size.width/size.height));
   if(distance>target.length())target.setLength(distance);
  }else if(!shot&&!focus&&save.mode==='explore'){
   // Keep the party and its witnesses together in a tall viewport. Leave
   // the original desktop composition, close looks and manual orbit alone.
   const target=cameraTarget.current,distance=Math.min(23.8,10.9*size.height/size.width);
   if(distance>target.length())target.setLength(distance);
  }
  cameraMotion.current=true;},[epilogue,focus,shot,save?.scene.id,save?.mode,!!crossing,save?.tactical!==undefined,size.width,size.height]);useFrame((_,delta)=>{if(epilogue||crossing||!cameraMotion.current)return;if(reduced)camera.position.copy(cameraTarget.current);else camera.position.lerp(cameraTarget.current,Math.min(1,delta*3));orbit.current?.update();if(camera.position.distanceTo(cameraTarget.current)<.05)cameraMotion.current=false;});
 const party=exchange?.party??save?.party??[{...demoActor('hero',heroClass,[0,1]),raceId:heroRace,appearanceId:heroAppearance},{...demoActor('mira',companions.mira.classId,[-2,2]),...companions.mira},{...demoActor('oren',companions.oren.classId,[2,2]),...companions.oren}];
 const opening=atBrokenCart(state);
 // Snapshot the cast and motion preference at reveal. The final save can arrive
 // before the cue clears, and must not restart its contact clock or sound.
 const timed=useMemo(()=>save&&cue?{...timeCue(cue,[...save.party,...save.enemies],reduced,rangedPresentation),elapsed:-1}:undefined,[cue]);
 const face=useMemo(()=>{
   if(!save)return new Map<string,Point>();
   const points=facePoints({party:save.party,enemies:save.enemies,entities:save.scene.entities,combat:save.mode==='combat',selected});
   // The seal is fixed to the floor. Vark can't turn away from it with his palm raised.
   if(save.scene.id==='bell'&&save.mode==='explore')points.set('npc:vark',[-.103,1.933]);
   if(opening){
    points.set('mira',[-2.135,1.065]);
    points.set('oren',[2,-1]);
   }
   if(exchange)for(const [actor,target] of exchange.face)points.set(actor,target);
   if(cue?.targetId){
    const cast=[...save.party,...save.enemies],source=cast.find(a=>a.id===cue.actorId),target=cast.find(a=>a.id===cue.targetId);
    if(source&&target){points.set(source.id,target.position);points.set(target.id,source.position);}
   }
   return points;
 },[save,selected,cue,opening,exchange]);
 if(!save&&display){
  const {page:{actor},view,onModel}=display;
  return <CastStage display={display} reduced={reduced}>
   {actor&&<Character key={actor.id} actor={actor} face={[0,-1]} onModel={onModel} selected={false} onSelect={()=>{}} reduced={reduced} labelMode="none" pose={view.pose==='idle'&&voice&&display.page.poses.includes('talk')?'talk':view.pose}/>}
  </CastStage>;
 }
 if(!save)return <TitleParty party={party} reduced={reduced}/>;
 if(epilogue&&save.recap)return <EndingStage key={save.recap.endingId} id={save.recap.endingId} party={party} reduced={reduced} paperWing={save.journey?.paperWing} boatLost={save.recap.boatLost} Character={Character}/>;
 if(crossing){
  const witness=witnessAt(crossing);
  const {hero,guide,company,host,enterFrom,advising,heroFace,guideFace,waitingFace,hostFace}=crossingCompany(party,crossing,witness?.at??null,!!roll,save);
  const nell={...demoActor('chime-nell','scout',host),name:'Nell Vale',appearanceId:'saffron'};
  const guest=crossing.guest,concerned=crossing.stage==='setback',place=save.id+':'+(crossing.location??guest?.name??crossing.stop??'');
  const tea=guest?.name==='The glassblower';
  const post=tea?'pour':!guest&&crossing.stage==='fork'?(crossing.chapter===1?'letter':crossing.chapter===2?'map':undefined):undefined;
  const speaker=guest?{...demoActor('encounter',guest.modelClassId??'scout',nell.position),name:guest.name,side:'enemy' as const,appearanceId:guest.appearanceId??'ash'}:nell;
  return <CrossingStage closer={!!closer&&!roll} chapterView={chapterView} save={save} journey={crossing} reduced={reduced}>
   <StreetWitness speaking={hasNarrator?!!voice&&voice===crossing.voice?.who&&!crossing.guide:undefined} journey={crossing} reduced={reduced} Character={Character}/>
   {(guest?.name==='Nell Vale'||crossing.stage==='fork'&&crossing.chapter===2&&crossing.paperWing)&&
    <PaperWren at={crossing.paperWing==='map'?[-.14,2.15,.035]:[.12,1.73,-.28]} mark={crossing.paperWing} reduced={reduced} turn={-.52} size={.93}/>}
   <group visible={!(closer&&witness&&!roll&&!chapterView)}>
   <group visible={!(tea&&closer&&!roll&&!chapterView)}>
    <Character key="hero" actor={hero} selected={false} onSelect={()=>{}} face={heroFace} reduced={reduced} labelMode="none" activity={concerned?'worried':!roll&&(advising&&!onGuideMotion||post==='letter')?'listen':undefined}/>
    {company.map(member=>{
     const stepping=member===guide;
     return <Character key={place+':'+member.id} actor={member} selected={false} labelMode="none" onSelect={()=>{}} face={stepping?guideFace:waitingFace} reduced={reduced}
      enterFrom={stepping&&onGuideMotion?enterFrom:undefined} onMotion={stepping?onGuideMotion:undefined} activity={concerned?'worried':undefined}
      talking={stepping&&advising&&!onGuideMotion&&(!hasNarrator||voice===member.name)}/>;
    })}
   </group>
   <Character key={speaker.id} actor={speaker} pose={post} face={tea?[.137,-2.739]:hostFace} selected={false} onSelect={()=>{}} reduced={reduced} labelMode="none" talking={hasNarrator?voice===speaker.name:!guide}/>
   </group>
   {roll&&<WorldDie key={roll.key} roll={roll} save={{...save,party:[hero,speaker,...company]}} reduced={reduced}/>}
  </CrossingStage>;
 }
 const sceneId=save.scene.id,room=roomFor(sceneId),mood={...chapterMood(sceneId),...room.mood?.(sceneId)};
 const witnesses=save.scene.entities.filter(e=>e.kind==='npc'&&!(save.enemies.length&&['guards','vark'].includes(e.id)));
 const sentries=sceneId==='bell'&&save.mode==='explore'&&!save.enemies.length?[demoActor('bell-sentry','goblin',[1.65,1.551])]:[];
 if(sentries.length&&save.scene.bellReinforced)sentries.push({...demoActor('bell-runner','goblin',[-1.35,1.55]),enemyRole:save.tactical?'goblin_scout':undefined});
 const farewell=exchange?.farewell;
 if(farewell)witnesses.push(farewell);
 return <><RoomLighting mood={mood} conversation={typeof who==='object'} reduced={reduced}/><Suspense fallback={null}><CompanyPlayer.Provider value={Character}><room.Room scene={sceneId} save={save} reduced={reduced}/></CompanyPlayer.Provider><PrepareScene stage={sceneId} exploring={save.mode==='explore'}/></Suspense>

 {save?.tactical&&save.mode==='combat'&&<TacticalTerrain grid={save.tactical.grid} scene={save.scene.id}/>}
 {save?.tactical&&save.mode==='combat'&&<TacticalOverlay save={save} onAction={onAction}/>}
 {save?.scene.inkGarden&&save.mode!=='combat'&&<InkGarden state={save.scene.inkGarden} reduced={reduced}/>}
 {save?.scene.infirmary&&save.mode!=='combat'&&<InfirmaryMechanism state={save.scene.infirmary} reduced={reduced}/>}
 {save?.scene.bellIndex&&save.mode!=='combat'&&<BellIndexConsole state={save.scene.bellIndex}/>}
 {save?.scene.counterweight&&<CounterweightMechanism state={save.scene.counterweight} reduced={reduced} onSelect={()=>onSelect('chain')}/>}
 {sceneId==='hall'&&save.journey?.paperWing==='thread'&&save.mode==='explore'&&<PaperWren at={[.66,.99,.21]} size={.865} mark="thread" reduced={reduced} turn={-.54}/>}
 {party.map(a=><Character activity={exchange&&a.id==='hero'?'listen':opening&&exchange?.who!==a.id?(a.id==='mira'?'investigate':a.id==='oren'?'tend':undefined):undefined} key={(save?.scene.id??'creation')+a.id} actor={{...a,name:actorDisplayName(a,save?.enemies??[])}} cue={timed} talking={exchange?.who===a.id||focus===a.id||((a.id==='mira'||a.id==='oren')&&voice===a.name)} face={face.get(a.id)} selected={a.id===selected||save?.turn?.actorId===a.id} onSelect={()=>onSelect(a.id)} reduced={reduced} labelMode={exchange?'none':'actor'} showHp={save?.mode==='combat'}/>)}
 {save.mode!=='combat'&&witnesses.map(e=><Witness key={save.scene.id+'-npc-'+e.id} entity={e} farewell={e===farewell} activity={witnessActivity(e,save.scene)} face={face.get('npc:'+e.id)} talking={exchange?.who===e.id||focus===e.id||voice===e.name||(e.id==='courier'&&voice==='Courier')||(e.id==='vark'&&voice==='Vark')} selected={selected===e.id} onSelect={()=>onSelect(e.id)} reduced={reduced}/>)}
 {save?.scene.id==='cookfire'&&save.scene.entities.some(e=>e.id==='guards')&&save.enemies.length===0&&<Character activity={save.scene.entities.some(e=>e.id==='passage'&&e.open)?undefined:'braced'} actor={{...demoActor('guard-extra','goblin',[2.738,2.41]),side:'enemy'}} face={face.get('npc:guards')} selected={false} onSelect={()=>onSelect('guards')} reduced={reduced} labelMode="entity"/>}
 {sentries.map(a=><Character key={a.id} actor={{...a,side:'enemy'}} activity="braced" face={party[0].position} selected={false} onSelect={()=>onSelect('vark')} reduced={reduced} labelMode="entity"/>)}
 {save?.enemies.map(a=><Character key={(save?.scene.id??'creation')+a.id} actor={{...a,name:actorDisplayName(a,save?.enemies??[])}} cue={timed} talking={focus===a.id} face={face.get(a.id)} selected={a.id===selected||save?.turn?.actorId===a.id} onSelect={()=>onSelect(a.id)} reduced={reduced} showHp={save?.mode==='combat'}/>)}

 {save?.mode!=='combat'&&save?.scene.entities.map(e=><FieldMarker room={save.scene.id} broken={save.scene.id==='archive-5'&&save.scene.resolution===0} reduced={reduced} key={save.scene.id+e.id} entity={e} selected={e.id===selected} onSelect={()=>onSelect(e.id)}/>)}
 {save&&roll&&<WorldDie key={'die:'+roll.key} roll={roll} save={save} reduced={reduced}/>}
 {save&&timed&&<CombatCues key={'cue:'+timed.key} cue={timed} save={save} reduced={reduced}/>}
 <SceneFraming shot={shot} save={save} orbit={orbit} reduced={reduced} userMoved={userMoved}/>
 <OrbitControls ref={orbit} onStart={()=>{cameraMotion.current=false;userMoved.current=true;}} makeDefault target={[0,.4,-.5]} enablePan={false} minDistance={shot?3.32:12} maxDistance={25} minPolarAngle={.45} maxPolarAngle={shot?1.48:1.15} enableDamping={!reduced} maxAzimuthAngle={Math.PI*(shot?.9:.6)} minAzimuthAngle={-Math.PI*(shot?.9:.6)}/>
 </>;
}
export default memo(function World(props:{onGuideMotion?:(walking:boolean)=>void;conversation?:Conversation;epilogue?:boolean;closer?:boolean;chapterView?:boolean;display?:Display;playingTurn?:boolean;onAction?:(a:ActionOption)=>void;save:PublicSave|null,selected:string,onSelect:(id:string)=>void,reduced:boolean,heroClass:Actor['classId'],heroRace:Actor['raceId'],heroAppearance:string,companions:{mira:CompanionSetup;oren:CompanionSetup},focus:Speaker|null,roll?:WorldRoll|null,cue?:WorldCue|null}){return <Canvas shadows dpr={[1,1.5]} camera={{position:[6.8,10,14],fov:43}} gl={{antialias:true,alpha:true}}>{(!props.save||props.save.scene.id==='approach'&&props.save.journey&&props.save.journey.stage!=='road')&&<PrepareArrival/>}<WorldLabelProvider muteActors={!!(props.roll||props.cue)}><Scene {...props}/><PrepareScene stage={props.save?[props.save.scene.id,props.save.mode,props.save.journey?.stage].join(':'):props.display?'gallery':'title'}/><PortraitStudio paused={!!(props.roll||props.cue||props.playingTurn)}/></WorldLabelProvider></Canvas>;});
