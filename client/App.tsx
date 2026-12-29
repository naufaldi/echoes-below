import {BellMark} from './BookArt';
import {useReadingRole} from './ReadingVoice';
import {creditedModel} from './character-preview';
import CastBook,{castPages,firstPage,type Exhibit} from './CastBook';
import ChimeEncounter from './ChimeEncounter';
import {calledForward} from './crossing-company';
import GameButton from './GameButton';
import ConfirmCard from './ConfirmCard';
import CreationScreen from './CreationScreen';
import PartyPanel,{PartyExtras} from './PartyPanel';
import TurnOrder from './TurnOrder';
import JournalDialog from './JournalDialog';
import ActionPanel from './ActionPanel';
import {confirmationFor} from './confirmation';
import {naturalEvent,type NaturalEvent} from './audio-cues';
import StoryBox,{PinnedPassage,readAloudSeen,storyKey} from './StoryBox';
import {guardsArrival,waitsForPage} from './action-focus';
import {narrationEntries} from './session';
import {continuesTurn,TURN_CHAIN_LIMIT} from './turn-chain';
import {useBarks} from './use-barks';
import PackPanel from './PackPanel';
import DescentMap,{MapIcon,useMapKey} from './DescentMap';
import {CHAPTER_ONE} from './descent-map';
import EndingPage from './EndingPage';
import ChapterPages,{StoryView,useChapterPage} from './ChapterPage';
import {Overlay} from './Modal';
import {readMotion,reducedMotion,MOTION_KEY,type MotionChoice} from './motion-choice';
import {useOSReducedMotion} from './NarrativePassage';
import {drawerToggle,useNarrow} from './narrow-layout';
import {type AIMode} from './ai-mode';
import {usePlaytest} from './use-playtest';
import {useGameTools} from './webmcp';
import {useVoice} from './use-voice';
import {useRecorder} from './use-recorder';
import {usePersonalKey} from './use-personal-key';
import {CAMPAIGN_MAP as EXPEDITION,campaignRoom as expeditionRoom} from '../shared/campaign-map';
import {companionSpeaker,questSpeaker} from './companion-scene';
import {Component,useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import World from './World';
import {chapterMood} from './ChapterAtmosphere';
import type {WorldRoll} from './WorldDie';
import type {WorldCue} from './CombatCues';
import {TurnPlayback} from './TurnPlayback';
import {useGameAudio,playNatural} from './audio';
import SettingsPanel from './SettingsPanel';
import DebugPanel,{debugView} from './DebugPanel';
import Onboarding from './Onboarding';
import {guideDue,guideSeen,markGuideSeen,oddsSample} from './guide';
import {useReading} from './use-reading';
import {api,ApiFailure,offline,movedOn} from './api';
import type {PublicSave,ClassId,BackgroundId,ActionOption,Dialogue,Preview,Speaker,RaceId,CompanionSetup} from '../shared/types';

const chapters=CHAPTER_ONE.map(r=>r.title);
class SceneBoundary extends Component<{children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return{error:true};}render(){return this.state.error?<div className="scene-failure">The 3D scene could not load. Your save is safe. Reload the page to retry.</div>:this.props.children;}}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 277, limit 40); shrink it, never grow it
export default function App(){
 const[save,setSave]=useState<PublicSave|null>(null),[saves,setSaves]=useState<{id:string;name:string;sceneTitle:string;mode:string}[]>([]),[ready,setReady]=useState(false),[aiConfigured,setAIConfigured]=useState(false);
 const[hosted,setHosted]=useState(false);
 const {aiMode,ownConnected,keyDraft,setKeyDraft,keyChecking,keyStatus,reset,changeMode,connectPersonalKey}=usePersonalKey();
 const[playback,setPlayback]=useState<{before:PublicSave;after:PublicSave}|null>(null),[worldRoll,setWorldRoll]=useState<WorldRoll|null>(null),[worldCue,setWorldCue]=useState<WorldCue|null>(null);
 const playbackDone=useRef<(()=>void)|null>(null);
 /** The last passage read to its end (#96), and the passage a commit in this visit ended a chapter on: replies and the chapter card wait for them. */
 const[readKey,setReadKey]=useState(''),[closing,setClosing]=useState(''),[guard,setGuard]=useState('');
 /** The last committed action as a before/after pair, for companion barks (#67); set before its playback starts. */
 const[turnPair,setTurnPair]=useState<{before:PublicSave;after:PublicSave}|null>(null);const {autoAdvance}=useReading();
 /** The journal opened from the story box scrolls to the backlog; focus returns to the story box when it closes. */
 const questFocus=useRef(''),backlogFocus=useRef(false),keyState=useRef({save:false,blocked:false});
 const[companions,setCompanions]=useState<{mira:CompanionSetup;oren:CompanionSetup}>({mira:{classId:'scout',raceId:'elf',appearanceId:'moss'},oren:{classId:'guardian',raceId:'dwarf',appearanceId:'ember'}});
 const[chime,setChime]=useState(true);
 const[race,setRace]=useState<RaceId>('human');
 const[name,setName]=useState('Alden'),[classId,setClassId]=useState<ClassId>('adept'),[background,setBackground]=useState<BackgroundId>('delver'),[appearance,setAppearance]=useState<'ember'|'moss'|'moon'>('ember');
 const[book,setBook]=useState<Exhibit>(),[shownModel,setModel]=useState('');
 const pages=useMemo(()=>castPages(name,{classId,raceId:race,appearanceId:appearance},background,companions),[name,classId,race,appearance,background,companions]);
 const display=book&&!save?{view:book,page:pages[book.index],onModel:setModel}:undefined;
 const shownSlot=display?.page.slot;
 const tripo=!!shownSlot&&creditedModel(shownSlot,shownModel);
 const[selected,setSelected]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[failure,setFailure]=useState<''|'offline'|'moved'>(''),[pending,setPending]=useState<ActionOption|null>(null),[preview,setPreview]=useState<Preview|null>(null),[intent,setIntent]=useState(''),[speaker,setSpeaker]=useState<Speaker>('dm');
 const[rulesVersion,setRulesVersion]=useState<PublicSave['rulesVersion']>('echo-v1');
 const[packOpen,setPackOpen]=useState(false);
 const[dialogue,setDialogue]=useState<Dialogue|null>(null),[settings,setSettings]=useState(false),[journal,setJournal]=useState(false),[story,setStory]=useState(false),[motion,setMotion]=useState<MotionChoice>(()=>readMotion(localStorage)),[usage,setUsage]=useState(0);
 /** #97 Reduced motion follows the OS until the player chooses in Settings. */
 const osReduced=useOSReducedMotion(),reduced=reducedMotion(motion,osReduced);
 /** #97 Narrow windows (200% zoom): the action panel is a drawer the player opens, and the party panel's extras move into it. */
 const narrow=useNarrow(),[drawer,setDrawer]=useState(false);
 /** #68 The first-run guide: due once on a new adventure, or reopened from Settings ('again'). */
 const guideStore=useRef((()=>{try{return localStorage;}catch{return null;}})()).current,[guide,setGuide]=useState<''|'again'>(''),[guideDone,setGuideDone]=useState(()=>guideSeen(guideStore));
 const {voice,speaking,stopVoice,speak,generation,autoAllowed,onVoice}=useVoice({onError:setError});
 const {recording,transcribing,cancelRecording,record}=useRecorder({saveId:save?.id,busy,stopVoice,onText:setIntent,onError:setError});
 const previewCommand=useRef<{previewId:string;commandId:string}|null>(null);
 const confirmFrom=useRef<HTMLElement|null>(null),[instantConfirm,setInstantConfirm]=useState(false),[natural,setNatural]=useState<{key:string;event:NaturalEvent;name:string}|null>(null);
 const lock=useRef(false),lastCommand=useRef<{commandId:string;expectedRevision:number;actionId:string}|null>(null);
 function changeAIMode(mode:AIMode){stopVoice();cancelRecording();changeMode(mode);}
 const aiReady=aiMode==='personal'?ownConnected:aiMode==='sponsored'&&aiConfigured;
 // A companion question and the closing passage must keep the floor through their final page.
 const authored=!!save?.companionStoryId||save?.mode==='complete',canConverse=aiReady&&!authored;
 // Guest scenes temporarily borrow the room's id and replace its description.
 const heardIntro=useMemo(()=>new Set<string>(),[save?.id,save?.scene.id]);
 const adopt=(s:PublicSave)=>{
  cancelRecording();setNearScene('');
  // Same-room story choices deserve the full stage too. Keep the drawer for
  // routine actions, and only fold it after the server accepts the choice.
  const passage=s.mode==='explore'&&narrationEntries(s).some(l=>l.source==='authored'||l.lead);
  if(passage||s.scene.id!==save?.scene.id||s.companionStoryId||save?.companionStoryId||s.journey&&s.journey.stage!=='road')setDrawer(false);
  stopVoice();setDialogue(null);setIntent('');setSave(s);localStorage.setItem('echoes-save',s.id);setSelected('');
 };
 function connect(){setError('');void Promise.all([api<{ok:boolean;aiConfigured:boolean;hosted?:boolean}>('/api/health'),api<{saves:typeof saves}>('/api/saves')]).then(([h,list])=>{setAIConfigured(h.aiConfigured);setHosted(!!h.hosted);setSaves(list.saves);setReady(true);}).catch(()=>setError('Couldn’t reach the game. Check your connection and try again.'));}
 useEffect(connect,[]);
 // Local scene preview (#46): /?scene=archive-3&rules=curated on 127.0.0.1 opens a throwaway save in that room. The hosted Worker has no such route.
 const scenePreview=useRef(false);
 useEffect(()=>{const q=new URLSearchParams(location.search),scene=q.get('scene');if(!ready||hosted||!scene||scenePreview.current||location.hostname!=='127.0.0.1')return;scenePreview.current=true;void run('Opening the scene preview',async()=>{adopt(await api<PublicSave>(`/api/dev/preview/${encodeURIComponent(scene)}?rules=${q.get('rules')==='curated'?'curated':'echo'}&choice=${q.get('choice')==='0'?0:1}`,{}));});},[ready,hosted]);
 useEffect(()=>{let current=true;if(save&&debugView())api<{campaignUsd:number}>('/api/usage?saveId='+save.id).then(u=>{if(current)setUsage(u.campaignUsd);}).catch(()=>{});return()=>{current=false;};},[save?.id,save?.revision,dialogue,speaking,settings]);
 const[mapOpen,setMapOpen]=useState(false);useMapKey(!!save,mapOpen,setMapOpen);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!lock.current){reconsider();setSettings(false);setJournal(false);stopVoice();}
  // J opens and closes the journal (the backlog) unless a field has the keyboard. Digits belong to the action panel, M to the map.
  const t=e.target as HTMLElement|null;if((e.key==='j'||e.key==='J')&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&keyState.current.save&&!keyState.current.blocked&&!document.querySelector('[aria-modal="true"]:not(.journal)')&&!t?.closest?.('input,textarea,select,[contenteditable]')){e.preventDefault();setJournal(open=>{if(!open)backlogFocus.current=true;return !open;});}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 keyState.current={save:!!save,blocked:!!playback||!!pending||settings||packOpen||mapOpen};
 useEffect(()=>{if(!journal){questFocus.current='';if(backlogFocus.current){backlogFocus.current=false;document.querySelector<HTMLElement>('.story-box,#chime-title')?.focus({preventScroll:true});}return;}if(questFocus.current)document.querySelector('[data-current-quest]')?.scrollIntoView({block:'center'});else if(backlogFocus.current)document.getElementById('journal-backlog')?.scrollIntoView({block:'start'});},[journal]);
 const openBacklog=()=>{backlogFocus.current=true;setJournal(true);};
 async function run(label:string,fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(label);setError('');try{await fn();setFailure('');}catch(e){setError(e instanceof Error?e.message:'Something interrupted this action.');setFailure(offline(e)?'offline':movedOn(e)?'moved':'');if(e instanceof ApiFailure&&e.status===409&&save){try{adopt(await api<PublicSave>('/api/saves/'+save.id));if(movedOn(e)){setPending(null);setPreview(null);}}catch{}}}finally{lock.current=false;setBusy('');}}
 function restore(checkpoint:string){
  if(!save?.checkpoints.some(c=>c.id===checkpoint))return;
  void run('Returning to the party',async()=>{
   const next=await api<PublicSave>(`/api/saves/${save.id}/checkpoints/${checkpoint}/restore`,{});
   lastCommand.current=null;previewCommand.current=null;setTurnPair(null);setReadKey('');setClosing('');setGuard('');setDrawer(false);adopt(next);
  });
 }
 function returnToTitle(){lastCommand.current=null;previewCommand.current=null;setError('');setFailure('');setDrawer(false);setClosing('');setGuard('');setReadKey('');setTurnPair(null);cancelRecording();stopVoice();setSave(null);api<{saves:typeof saves}>('/api/saves').then(x=>setSaves(x.saves)).catch(()=>{});}
 async function start(){await run('Preparing your adventure',async()=>{adopt(await api<PublicSave>('/api/saves',{name:name.trim()||'Alden',classId,raceId:race,backgroundId:background,appearanceId:appearance,companions,rulesVersion,...(chime?{campaign:'seventh-chime'}:{})}));});}
 async function resume(id:string){await run('Returning to Briarwatch',async()=>{adopt(await api<PublicSave>('/api/saves/'+id));});}
 async function talk(who:Speaker,text?:string){if(!save||!canConverse||arrival)return;await run(who==='dm'?'The Dungeon Master is listening':`${who==='mira'?'Mira':'Oren'} is thinking`,async()=>{stopVoice();const gen=generation();const d=await api<Dialogue>('/api/saves/'+save.id+'/dialogue',{speaker:who,text:text||intent||'What do you think about our situation?'});setDialogue(d);setIntent('');if(autoAllowed(gen))void speak(d);});}
 async function confirm(direct?:ActionOption){const p=direct??pending;if(!save||!p)return;const s=save;const selectedPreview=direct?null:preview;await run('Resolving your action',async()=>{stopVoice();let next:PublicSave;if(selectedPreview){const command=previewCommand.current?.previewId===selectedPreview.previewId?previewCommand.current:{previewId:selectedPreview.previewId,commandId:crypto.randomUUID()};previewCommand.current=command;next=await api<PublicSave>('/api/actions/commit',command);previewCommand.current=null;}else{const body=lastCommand.current?.actionId===p.id&&lastCommand.current.expectedRevision===s.revision?lastCommand.current:{commandId:crypto.randomUUID(),expectedRevision:s.revision,actionId:p.id};const retry=body===lastCommand.current;lastCommand.current=body;next=await api<PublicSave>('/api/saves/'+s.id+'/actions',body,{save:s,retry});lastCommand.current=null;}
  // A creature's whole turn plays as one (#96): each further step is an ordinary committed action, and its frames join one playback. An error keeps what already landed.
  let failed:unknown=null;if(s.tactical&&p.id==='tactical:auto'){const frames=[...next.presentation??[]];for(let i=0;i<TURN_CHAIN_LIMIT&&continuesTurn(s,next);i++){try{const more=await api<PublicSave>('/api/saves/'+s.id+'/actions',{commandId:crypto.randomUUID(),expectedRevision:next.revision,actionId:'tactical:auto'},{save:next,retry:false});frames.push(...more.presentation??[]);next=more;}catch(e){failed=e;break;}}next={...next,presentation:frames};}
  if(next.mode==='complete'&&s.mode!=='complete')setClosing(s.journey?.stage==='vow'?'':storyKey(next,null));
  // A first arrival in this visit waits for its page; a reload, a restore or a replayed room does not.
  if(guardsArrival(s,next)&&!readAloudSeen(next.id,next.scene.id))setGuard(storyKey(next,null));
  const shown=next;setPending(null);setPreview(null);setDialogue(null);setTurnPair({before:s,after:shown});if(shown.presentation?.length){await new Promise<void>(resolve=>{playbackDone.current=resolve;setPlayback({before:s,after:shown});});}adopt(shown);if(failed)throw failed;});}
 async function interpret(){if(!save||!canConverse||!intent.trim()||arrival)return;const from=document.activeElement instanceof HTMLElement?document.activeElement:null;await run('Considering your idea',async()=>{const p=await api<Preview>('/api/actions/preview',{saveId:save.id,expectedRevision:save.revision,text:intent});confirmFrom.current=from;setPreview(p);setPending(p.action);});}
 /** `from` anchors the light confirmation; without it the focused control (a world label, the journal) is only the focus-return target. */
 /** Free, reversible actions (companion check-ins) skip the confirmation (#62). A keyboard choice opens the card without motion. */
 function choose(a:ActionOption,from?:HTMLElement,keyboard=false){if(busy||lock.current||waitsForPage(a,{reply:reading,arrival})||endingWaits)return;setPreview(null);setError('');if(save?.tactical&&a.id==='tactical:auto'||confirmationFor(a)==='none'){void confirm(a);return;}confirmFrom.current=from??(document.activeElement instanceof HTMLElement?document.activeElement:null);setInstantConfirm(keyboard);setPending(a);}
 const chooseRef=useRef(choose);chooseRef.current=choose;const onChoose=useCallback((a:ActionOption,from?:HTMLElement,keyboard=false)=>chooseRef.current(a,from,keyboard),[]);
 const onJournalChoose=useCallback((a:ActionOption)=>{setJournal(false);onChoose(a);},[onChoose]);
 /** TurnPlayback reports only the die; the frame's saved check says whether it landed on a natural 20 or 1 (#61). */
 function presentRoll(roll:WorldRoll|null,after:PublicSave){if(roll?.rolling)setNatural(null);const frame=roll&&!roll.rolling?after.presentation?.find(f=>f.log.id===roll.key):undefined,check=frame?.log.check,event=check&&check.natural===roll?.kept?naturalEvent(check):null;
  if(roll&&event){playNatural(event);setNatural({key:roll.key,event,name:[...after.party,...after.enemies].find(a=>a.id===check!.actorId)?.name??''});}setWorldRoll(roll&&event?{...roll,event}:roll);}
 function reconsider(){const from=confirmFrom.current;setPending(null);setPreview(null);requestAnimationFrame(()=>{if(from?.isConnected&&!from.closest('[inert]'))from.focus({preventScroll:true});});}
 useGameTools(save,!!busy,choose);
 const playtest=usePlaytest({saveId:save?.id??null,sceneId:save?.scene.id??null,completed:save?.mode==='complete'&&save.scene.id==='depth-8',playing:!!save&&save.mode!=='complete'&&!settings,phase:busy&&!playback?'waiting':speaking||recording||transcribing||!!dialogue||!!save?.companionStoryId?'conversation':save?.mode==='combat'?'combat':'exploration'});
 const readingRole=useReadingRole();
 useGameAudio(save,speaking||readingRole!==undefined);
 const barks=useBarks(turnPair?.before??null,turnPair?.after??null),settledBark=!playback&&save&&turnPair?.after.id===save.id&&turnPair.after.revision===save.revision?barks.find(b=>b.step===null)??null:null;
 const room=save?expeditionRoom(save.scene.id):undefined,chapterName=room?.chapterName??'The Bell Beneath Briarwatch',mood=save&&save.scene.subtitle.toLowerCase()!==chapterName.toLowerCase()?save.scene.subtitle:'';
 /** Replies wait for the question's last page (#96); the chapter card waits for this visit's closing playback and pages, while a reloaded ending shows at once. */
 const reading=!!save?.companionStoryId&&readKey!==storyKey(save,null);
 /** Read or skipped once, the arrival stays released: a later dialogue or narration in the same room never holds the choices again. */
 const arrival=!!save&&!!guard&&guard===storyKey(save,null);
 const toggle=drawerToggle({open:drawer,held:arrival,reply:!!save?.companionStoryId});
 useEffect(()=>{if(arrival)setDrawer(false);},[arrival]);
 const endingWaits=!!save&&save.mode==='complete'&&(!!playback||closing===storyKey(save,null)&&readKey!==closing);
 /** #66 Chapter pages wait for playback on the way into a room, and for the closing passage when a chapter ends the save. */
 const chapterPage=useChapterPage(save,!!playback||endingWaits);
 const [nearScene,setNearScene]=useState('');
 const crossing=save?.journey&&save.journey.stage!=='road'?save.journey:undefined;
 const [approach,setApproach]=useState({invitation:'',walking:false});
 /** Whoever was just called forward arrives before the exchange turns its page. */
 const invitation=calledForward(save,turnPair);
 const approaching=invitation&&(approach.invitation!==invitation||approach.walking)&&!reduced;
 useEffect(()=>{
  if(!invitation)return;
  const finish=()=>setApproach({invitation,walking:false});
  if(reduced){finish();return;}
  if(approach.invitation===invitation)return;
  const stalled=setTimeout(finish,5000);
  return()=>clearTimeout(stalled);
 },[invitation,approach.invitation,reduced]);
 const nearKey=crossing?[save?.id,save?.scene.id,crossing.location??crossing.stop??crossing.guest?.name??crossing.stage].join(':'):'';
 const roomKey=!crossing&&save?.mode==='explore'&&!chapterPage.page&&!playback&&!worldRoll&&!busy?[save.id,save.scene.id,'table'].join(':'):'';
 // An answer belongs to the current exchange until the player returns to the room.
 const [leftExchange,setLeftExchange]=useState('');
 const partner=companionSpeaker(save)??questSpeaker(save,turnPair?.before);
 const reply=partner&&save&&!save.companionStoryId?storyKey(save,null):'';
 const selectTarget=useCallback((id:string)=>{if(save?.companionStoryId)return;if(reply&&id)setLeftExchange(reply);setSelected(id);},[save?.companionStoryId,reply]);
 const closer=!!(nearKey||roomKey)&&(nearKey||roomKey)===nearScene;
 const conversation=closer||playback||chapterPage.page||dialogue||reply&&reply===leftExchange?undefined:partner;
 const guideOpen=guide==='again'||guideDue(save,{seen:guideDone,chapterPage:!!chapterPage.page,busy:!!busy||!!playback||settings||journal||story||mapOpen});if(guideOpen)keyState.current.blocked=true;
 /** Past the guide, focus goes where the player was: the story box on a first run, the settings gear when reopened. */
 const closeGuide=()=>{const again=guide==='again';markGuideSeen(guideStore);setGuideDone(true);setGuide('');requestAnimationFrame(()=>document.querySelector<HTMLElement>(again?'.top-controls [aria-label="Open settings"]':'.story-box,#chime-title')?.focus({preventScroll:true}));};
 const epilogue=!!save?.recap&&save.mode==='complete'&&!endingWaits&&!chapterPage.page;
 // A dialog temporarily covers the same page. Keep its scroll, playhead, pause choice and open letter.
 const pageActive=!journal&&!settings&&!mapOpen&&!packOpen&&!guideOpen&&!speaking;
 const partyExtras=save&&<PartyExtras save={save} previous={!playback?turnPair?.before:undefined} openQuest={id=>{questFocus.current=id;setJournal(true);}} busy={busy} holding={arrival} aiReady={canConverse} setSpeaker={setSpeaker} talk={talk} setPackOpen={setPackOpen}/>;
 return <main className={'app '+(!save?'title-mode':'')+(reduced?' reduced':'')} data-conversation={typeof conversation==='object'?conversation.id:conversation} data-epilogue={epilogue||undefined} data-chapter-view={chapterPage.page?.kind} data-gallery={display?'open':undefined} data-crossing={crossing?.stage} data-chapter={save?chapterMood(save.scene.id).kind:undefined} data-drawer={save&&narrow?toggle.open?'open':'closed':undefined}>
 {mapOpen&&save&&<DescentMap save={save} onClose={()=>setMapOpen(false)}/>}
 {packOpen&&save?.logistics&&<PackPanel save={save} onChoose={onChoose} onClose={()=>setPackOpen(false)}/>}
 {playback&&<TurnPlayback before={playback.before} after={playback.after} reduced={reduced} autoAdvance={autoAdvance} barks={barks} onFrame={setSave} onRoll={roll=>presentRoll(roll,playback.after)} onCue={setWorldCue} onDone={()=>{setPlayback(null);playbackDone.current?.();playbackDone.current=null;}}/>}
 <div className="world"><SceneBoundary><World onGuideMotion={approaching?walking=>setApproach({invitation,walking}):undefined} conversation={conversation} epilogue={epilogue} closer={closer} chapterView={chapterPage.page?.kind==='title'} display={display} playingTurn={!!playback} onAction={onChoose} save={save} selected={selected} onSelect={selectTarget} reduced={reduced} heroClass={classId} heroRace={race} heroAppearance={appearance} companions={companions} focus={dialogue?.speaker??(save?.companionStoryId?.startsWith('mira')?'mira':save?.companionStoryId?.startsWith('oren')?'oren':null)} roll={worldRoll} cue={worldCue}/></SceneBoundary></div><div className="vignette"/>
 {crossing&&!chapterPage.page&&!playback&&!guideOpen&&<div className="camera-view"><GameButton aria-pressed={closer} title="Drag to turn the scene. Scroll to zoom." onClick={()=>setNearScene(closer?'':nearKey)}>
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="6.75"/><path d="m15 15 6 6M6 10h8"/>{!closer&&<path d="M10 6v8"/>}</svg>{closer?'Table view':'Closer look'}</GameButton><small>Drag to turn</small></div>}
 <header className="topbar">{save&&<button className="brand" aria-label="Echoes Below, return to title" disabled={!!busy} onClick={returnToTitle}><BellMark/><span>Echoes Below</span></button>}{save&&<div className="top-center">Chapter {room?.chapter??1}<span> · </span>{chapterName}</div>}<div className="top-controls">{save&&(failure==='offline'?<span className="saved offline" title="Your last choice did not reach the table"><b>○</b> Offline</span>:<span className="saved"><b>●</b> Up to date</span>)}{roomKey&&!guideOpen&&<GameButton className="icon-btn room-lens" title={closer?'Return to the table':'Look closer at the selection. Drag to turn.'} aria-label={closer?'Return to table view':'Look closer'} aria-pressed={closer} onClick={()=>setNearScene(closer?'':roomKey)}>
 <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M6 10h8"/>{!closer&&<path d="M10 6v8"/>}</svg>
 </GameButton>}{save&&<button className="icon-btn" title="Map (M)" aria-label="Open map" onClick={()=>setMapOpen(true)}><MapIcon/><span className="tool-label">Map</span></button>}{save&&<button className="icon-btn" title="Journal" aria-label="Open journal" onClick={()=>setJournal(!journal)}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>{save&&<span className="tool-label">Journal</span>}</button>}<button className="icon-btn" title="Settings" aria-label="Open settings" onClick={()=>setSettings(!settings)}><span aria-hidden="true">⚙</span>{save&&<span className="tool-label">Settings</span>}</button></div></header>

 {display&&<CastBook view={display.view} pages={pages} tripo={tripo} show={setBook} close={()=>setBook(undefined)}/>}
 {!save?<CreationScreen openBook={()=>{setModel('');setBook(firstPage);}} chime={chime} setChime={setChime} name={name} setName={setName} classId={classId} setClassId={setClassId} race={race} setRace={setRace} appearance={appearance} setAppearance={setAppearance} background={background} setBackground={setBackground} rulesVersion={rulesVersion} setRulesVersion={setRulesVersion} companions={companions} setCompanions={setCompanions} aiMode={aiMode} changeAIMode={mode=>{changeAIMode(mode);if(mode==='personal')setSettings(true);}} aiConfigured={aiConfigured} ownConnected={ownConnected} ready={ready} busy={busy} start={start} resume={resume} saves={saves}/>:epilogue?null:crossing?<ChimeEncounter waitingForGuide={approaching?turnPair?.before:undefined} save={save} journey={crossing} busy={!!busy||!!playback} speaking={speaking} enabled={!busy&&!playback&&!pending&&!settings&&!journal&&!packOpen&&!mapOpen&&!chapterPage.page&&!guideOpen&&!story} onChoose={onChoose} onJournal={()=>setJournal(true)}/>:<>
 <section className="scene-heading"><div className="scene-title"><h1>{save.scene.title}</h1>{mood&&<p>{mood}</p>}</div>{busy&&!playback&&!narrow&&<div className="busy"><span className="spinner"/>{busy}…</div>}</section>

 <PartyPanel save={save} selected={selected} setSelected={selectTarget} narrow={narrow} order={<TurnOrder save={save} reduced={reduced} narrow={narrow}/>}>{partyExtras}</PartyPanel>
 {narrow&&<TurnOrder save={save} reduced={reduced} narrow={narrow}/>}{(!playback||save.mode==='defeat')&&<ActionPanel save={save} onLevelUp={save.logistics?()=>setPackOpen(true):undefined} selected={selected} onSelect={selectTarget} busy={!!busy} pendingId={pending?.id} keysEnabled={!busy&&!playback&&!pending&&!settings&&!journal&&!packOpen&&!mapOpen&&!story&&!chapterPage.page&&!guideOpen&&save.mode!=='complete'} reading={reading} arrival={arrival} onChoose={onChoose} onReveal={()=>{if(!arrival)setDrawer(true);}} pin={narrow?<PinnedPassage save={save}/>:undefined} onClose={narrow?()=>{setDrawer(false);requestAnimationFrame(()=>document.querySelector<HTMLElement>('.drawer-toggle')?.focus());}:undefined}>{narrow&&<div className="drawer-party">{partyExtras}</div>}{save.actions.length===0&&save.mode==='defeat'&&<p>Your party has fallen. Return to a checkpoint to try a different approach.</p>}{save.mode==='defeat'&&save.checkpoints.map(c=><button key={c.id} className="primary" onClick={()=>restore(c.id)}>{c.label} ↶</button>)}{authored?null:aiReady?<div className="custom-intent"><label className="field-label" htmlFor="intent">Your own action</label><textarea id="intent" value={intent} maxLength={1000} onChange={e=>setIntent(e.target.value)} placeholder="“Can I distract the guard?”"/><div><button className={'mic '+(recording?'recording':'')} onClick={record} disabled={!recording&&(!!busy||transcribing||!aiReady)} aria-label={recording?'Stop recording':'Record voice'}>{recording?'■ Stop':transcribing?'Transcribing…':'◉ Speak'}</button><button onClick={interpret} disabled={!intent.trim()||!!busy||!aiReady||arrival}>Try action</button></div><button className="text-chat" disabled={!!busy||!aiReady||arrival} onClick={()=>talk(speaker)}>Ask {speaker==='dm'?'the Dungeon Master':speaker==='mira'?'Mira':'Oren'} instead</button></div>:<div className="custom-intent"><button className="intent-off" onClick={()=>setSettings(true)}>Custom actions <span>Settings ›</span></button></div>}</ActionPanel>}
 {!playback&&!chapterPage.page&&!(guideOpen&&!guide)&&<StoryBox save={save} dialogue={dialogue} reduced={reduced} autoAdvance={autoAdvance} active={!recording&&!transcribing&&!story&&!pending&&!journal&&!settings&&!packOpen&&!mapOpen&&!busy&&!guideOpen} bark={settledBark} onBacklog={openBacklog} voice={{speaking,ready:aiReady,onToggle:()=>{if(speaking)stopVoice();else if(dialogue)void speak(dialogue);}}} heardIntro={heardIntro} narrate={!dialogue&&canConverse&&!busy&&!arrival?()=>void talk('dm','Describe what we see and what just happened in two atmospheric sentences. Do not add new facts.'):null} onRead={key=>{setReadKey(key);setGuard(g=>g===key?'':g);}} onExplore={conversation&&reply?()=>setLeftExchange(reply):undefined} holding={reading||endingWaits||arrival}/>}

 <footer className="chapter-track"><button className="track-map" onClick={()=>setMapOpen(true)}><MapIcon/>Map</button>{(save.scene.index<=6?chapters:EXPEDITION.filter(r=>r.chapter===room?.chapter).map(r=>r.title)).map((c,i)=>{const current=save.scene.index<=6?save.scene.index-1:(save.scene.index-7)%8;return <div key={c} role="img" aria-label={c+(i===current?' · current':i<current?' · cleared':' · ahead')} aria-current={i===current?'step':undefined} className={i===current?'current':i<current?'passed':''}><span></span><span className="room-name">{c}</span></div>})}<span className="camera-hint">Drag to orbit · Scroll to zoom</span>{narrow&&save.mode!=='complete'&&<button className="drawer-toggle" aria-expanded={toggle.open} aria-controls="actions-panel" disabled={toggle.disabled} onClick={()=>setDrawer(!drawer)}>{toggle.label} <span aria-hidden="true">{toggle.open?'▾':'▴'}</span></button>}</footer>
 </>}
 {busy&&!playback&&save&&(narrow||crossing)&&<div className="busy" role="status"><span className="spinner"/>{busy}…</div>}{error&&<div className="error" role="alert"><span>{error}</span>{failure==='moved'&&<button className="error-action" onClick={()=>location.reload()}>Reload</button>}{!ready?<button className="error-action" onClick={connect}>Retry</button>:<button onClick={()=>setError('')} aria-label="Dismiss error">×</button>}</div>}
 <ConfirmCard pending={pending} save={save} busy={busy} instantConfirm={instantConfirm} lock={lock} confirmFrom={confirmFrom} setPending={setPending} setPreview={setPreview} reconsider={reconsider} confirm={confirm}/>
 {natural&&<p key={natural.key} className="sr-only" role="status">{natural.name} rolls a natural {natural.event==='natural-20'?20:1}.</p>}
 {settings&&<SettingsPanel onClose={()=>setSettings(false)} aiMode={aiMode} onAIMode={changeAIMode} sponsored={aiConfigured} connected={ownConnected} aiReady={aiReady} hosted={hosted} keyPanel={aiMode==='personal'&&<section className="key-settings"><label htmlFor="own-key">Your OpenAI API key</label><input id="own-key" type="password" value={keyDraft} onChange={e=>setKeyDraft(e.target.value)} placeholder="Enter your own key" autoComplete="off"/><div><button className="primary" disabled={!keyDraft.trim()||keyChecking} onClick={()=>{stopVoice();cancelRecording();void connectPersonalKey();}}>{keyChecking?'Checking connection…':'Check & connect'}</button><button disabled={!ownConnected&&!keyChecking} onClick={()=>{reset('Disconnected. Your key has been cleared.');stopVoice();}}>Disconnect</button></div><p className="key-status" role="status" aria-live="polite">{keyStatus}</p><small>Connection check sends a tiny paid request to OpenAI to verify model access.</small><p>{ownConnected?'Your key is connected for this open page.':'Your own key is optional.'} It stays in this page’s memory and is sent directly to OpenAI, never to the game’s host. Reloading clears it. OpenAI processes your prompts and audio under its own policies. {hosted?'The host’s allowance uses the host’s own key, kept separately, with a shared limit.':'Local AI uses this computer’s private configuration.'}</p></section>} voice={voice} onVoice={onVoice} speaker={speaker} onSpeaker={setSpeaker} reduced={reduced} onReduced={on=>{const choice=on?'reduced':'full';setMotion(choice);try{localStorage.setItem(MOTION_KEY,choice);}catch{/* blocked storage: the choice lasts this visit */}}} onGuide={()=>{setSettings(false);setGuide('again');}} debug={<DebugPanel usage={usage} hosted={hosted} personal={aiMode==='personal'} playtest={playtest} hasSave={!!save}/>}/>}
 {guideOpen&&<Onboarding chime={!!crossing} sample={oddsSample(save,selected)} onClose={closeGuide}/>}
 <JournalDialog open={journal} quest={questFocus.current} save={save} dialogue={dialogue} aiReady={aiReady} onClose={()=>setJournal(false)} onChoose={onJournalChoose} speak={speak}/>
 {story&&save&&<StoryView save={save} onClose={()=>setStory(false)}/>}
 {save&&chapterPage.page&&!story&&<ChapterPages active={pageActive} page={chapterPage.page} save={save} busy={!!busy} onDone={chapterPage.done} onRead={()=>setStory(true)} onContinue={()=>{const a=save.actions.find(a=>a.id==='continue_campaign');if(a)choose(a);}} onRestart={returnToTitle}/>}
 {save?.mode==='complete'&&!endingWaits&&!chapterPage.page&&!story&&(save.recap?<EndingPage onRestore={restore} active={pageActive} save={save} recap={save.recap} busy={!!busy} onRead={()=>setStory(true)} onRestart={returnToTitle}/>:<Overlay className="ending" labelledBy="chapter-end-title"><div className="eyebrow">THE DESCENT · COMPLETE</div><h2 id="chapter-end-title" tabIndex={-1}>The bell is quiet.<br/><em>Your story isn't.</em></h2><p>{save.ending}</p><div className="ending-actions"><button className="primary" onClick={()=>setStory(true)}>Read your story →</button><button onClick={returnToTitle}>Begin another journey</button></div><small>Six chapters complete. Your journal records the consequences of this journey.</small></Overlay>)}
 </main>;
}
