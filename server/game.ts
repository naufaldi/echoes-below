import {companionAttackReach,companionHealReach} from'../shared/companion-options.js';
import {expeditionSupplyReward,collectExpeditionSupplies,gainPotions,leftBehind} from'./expedition-supplies.js';
import {inkActions,resolveInk,inkPrepared,projectInk,INK_RESCUE,INK_RESCUE_LABEL} from'./ink-garden.js';
import {courierActions,resolveCourier} from'./courier-inquiry.js';
import {infirmaryActions,resolveInfirmary,infirmaryPrepared,projectInfirmary,PREPARED_RESCUE,PREPARED_RESCUE_LABEL} from'./infirmary.js';
import {indexActions,resolveIndex} from'./bell-index.js';
import {bellIndexState} from'../shared/bell-index.js';
import {scritActions,resolveScrit,canSpeakToScrit,cookfireCleared} from'./scrit-inquiry.js';
import {parleyActions,resolveParley,parleyDC} from'./vark-parley.js';
import {counterweightActions,resolveCounterweight} from'./counterweight-puzzle.js';
import {checkInActions,resolveCheckIn} from'./party-checkin.js';
import {nameDefenders} from './echo-defenders.js';
import {fightOffer,fightAftermath} from './defender-bridge.js';
import {CURATED_ENCOUNTERS,encounterEnemies} from'./encounters.js';
import {speakerLabel} from'../shared/speaker-label.js';
import {feetFromMetres} from'../shared/movement.js';
import {explorationHealingActions,resolveExplorationHealing} from'./exploration-healing.js';
import {sideActions,sideEntities,resolveSide,sidePreparationLoss} from'./side-adventures.js';
import {questProgress,updateQuests,questActions,declineQuest,openingQuestLoss,expeditionQuestLoss} from'./quests.js';
import {advancementActions,applyAdvancement} from'./advancement.js';
import {logisticsFor,logisticsActions,applyLogistics,grantLogisticsLoot} from'./logistics.js';
import {makeCharacter,restoreClassResources,classResources} from'../shared/curated-rules.js';
import {projectTactical,initializeTactical,startTacticalCombat,tacticalActions,applyTactical,tacticalProposal} from'./tactical.js';
import {CAMPAIGN_CONSEQUENCES,availableConsequences,campaignEffects,preparationOffer,preparationResult} from'./campaign-consequences.js';
import {playedRoom,projectFork,relayEntryText,endingText,shownEnding,campaignRecap,companionTrust,lostBoat,watchArrival,CHOICE_TRUST} from'./playstyle.js';
import {uncovered} from'./room-leads.js';
import {evidenceX,projectObjective,roomHeading} from './room-objectives.js';
import {meetingActions,placeGuest,roomGuest} from './chime-guests.js';
import {offeredLetter} from './chime-post.js';
import {chimeActions,chimeStage,chimeHelp,projectChime,resolveChime,type ChimeState} from'./chime.js';
import {chapterRecaps,experienceAward} from'./chapter-recap.js';
import {COMPANION_STORIES} from'../shared/companion-stories.js';
import {bondAnswer,bondOpening,living,recordCompany,roomSpeaker} from './room-company.js';
import {stoneHandoff,ferryAnswer} from "./stone-handoffs.js";
import {doorAtStake,HEART_DOOR} from "./heart-door.js";
import {stallTrail,lampHandoff,firstGroupUp,rootliftArrival,lastCageUp} from "./tavin-trail.js";
import {lettersPayoff} from "./rootlift-letters.js";
import {furnaceArrival} from "./furnace-trail.js";
import {testimonyAfter,theatreReading} from "./witness-testimony.js";
import {refectoryAfter} from "./refectory-rule.js";
import {EXPEDITION,expeditionRoom,expeditionScene} from"../shared/campaign.js";
import {outcomeCheck,attackProse,trapProse,type Outcome} from'./outcome.js';
import {randomUUID} from"node:crypto";
import type {Actor,ActionOption,CreateSaveRequest,PublicCheck,GameLog,JournalPage,JournalPages,PublicSave,Scene,SceneId,Roll,} from"../shared/types.js";
import {attackRoll,damageRoll,distance,rollD20,type Dice,} from"./rules.js";
export class GameError extends Error{
 constructor(public status:number,public code:string,message:string,){ super(message); }
}
export interface Save extends Omit<PublicSave,"scene"|"actions"|"checkpoints">{
 chime?:ChimeState;
 sceneId:SceneId;
 flags:Record<string,boolean>;
 attempts:string[];
 turnIndex:number;
 checkpointIds:{id:string;label:string}[];
 campaignId?:string;
 plans?:Record<string,string>;
 /** NAU-517: lines past the live window, oldest first, and the fight lines (with their room) still inside it. Absent on saves made before pages were kept. */
 journal?:{pages:JournalPage[];fight:[string,SceneId][];missing?:true};
}
function stamp(s:Save):Save{ s.revision++; s.updatedAt=new Date().toISOString(); return s; }
export function resolveOffered(original:Save,id:string,offered:(s:Save)=>ActionOption[],code:string,message:string,apply:(s:Save)=>void):Save{ if(!offered(original).some(a=>a.id===id))throw new GameError(422,code,message); const s=structuredClone(original); s.presentation=[]; apply(s); return stamp(s); }
export function assertSaveVersion(s:Save){ const tactical=s.rulesVersion==='curated-srd-5.2.1-v1'; if(s.schemaVersion!==1||s.contentVersion!=='briarwatch-1'||(!tactical&&s.rulesVersion!=='echo-v1')||tactical!==!!s.tactical||tactical&&s.party.some(a=>!s.tactical!.actors[a.id]))throw new GameError(409,'INCOMPATIBLE_SAVE','This save uses an unsupported or incomplete rules version.'); }
const CLASSES={cleric:{hp:20,defense:13,attributes:{might:1,agility:0,insight:3,presence:2}},guardian:{hp:24,defense:14,attributes:{might:3,agility:1,insight:0,presence:1},},scout:{hp:18,defense:12,attributes:{might:1,agility:3,insight:2,presence:0},},adept:{hp:16,defense:11,attributes:{might:0,agility:1,insight:3,presence:2},},};
export function actor(id:string,name:string,classId:CreateSaveRequest["classId"],backgroundId:CreateSaveRequest["backgroundId"],appearanceId="moss",):Actor{
 const c=CLASSES[classId];
 return{id,name,classId,backgroundId,appearanceId,side:"party",hp:c.hp,maxHp:c.hp,defense:c.defense,attributes:{...c.attributes},focus:2,maxFocus:2,potions:2,rations:1,position:[id==="mira"?-1:id==="oren"?1:0,-2],guard:false,aim:false,};
}
function enemy(id:string,vark=false):Actor{
 return{...actor(id,vark?"Commander Vark":id==="guard-2"?"Goblin guard":"Goblin sentry","guardian","survivor",),classId:vark?"vark":"goblin",side:"enemy",hp:vark?28:8,maxHp:vark?28:8,defense:vark?13:11,attributes:{might:vark?3:2,agility:1,insight:0,presence:0},focus:0,potions:0,rations:0,position:[id.endsWith("2")?2:id.endsWith("3")?-2:0,2],};
}
const baseScenes:Record<SceneId,Scene>={
 ...Object.fromEntries(EXPEDITION.map(r=>[r.id,expeditionScene(r)]))as Record<SceneId,Scene>,
 approach:{
  id:"approach",
  index:1,
  title:"Broken Approach",
  subtitle:"THE BELL BENEATH BRIARWATCH",
  description:"Rain gathers in the ruts of a shattered supply cart. Far beneath the hillside, a bell sounds once, though no wind reaches it. Mira kneels beside a trail of bootprints. Oren tends a sheltered campfire.",
  objective:"Find a way into the abandoned relay.",
  entities:[
  {id:"tracks",name:"Cart tracks",kind:"clue",position:[-2,1],description:"Bootprints and wheel ruts disappear toward the old relay.",},
  {id:"camp",name:"Sheltered camp",kind:"camp",position:[2,-1],description:"A quiet place to share your supplies and recover.",},
  {id:"entrance",name:"Relay entrance",kind:"exit",position:[0,4],description:"Stone steps descend beneath the hill.",},],},
 hall:{
  id:"hall",
  index:2,
  title:"Counterweight Hall",
  subtitle:"STONE REMEMBERS EVERY FOOTSTEP",
  description:"Iron chains vanish into a vaulted ceiling. Long seams cross the dusty floor, and narrow slits scar the walls. A ledge follows the western wall. Beyond the chamber, smoke carries the smell of onions.",
  objective:"Cross the hall safely, or accept the risk.",
  entities:[
  {id:"floor",name:"Seamed floor",kind:"trap",position:[0,0],description:"Dust has collected unevenly around the flagstones.",},
  {id:"ledge",name:"Side ledge",kind:"exit",position:[-3,1],description:"A visible narrow route around the chamber. Slow, but safe.",},
  {id:"chain",name:"Counterweight chain",kind:"clue",position:[2,2],description:"A hanging chain is connected to the old relay mechanism.",},],},
 cookfire:{
  id:"cookfire",
  index:3,
  title:"Goblin Cookfire",
  subtitle:"A MEAL BETWEEN ENEMIES",
  description:"Two goblin guards rise as you enter. Behind them, Scrit grips an empty ladle. His pot holds more water than food. “Weapons down,” he says. “We have enough trouble below.”",
  objective:"Get past the guards. How you treat Scrit matters.",
  entities:[
  {id:"scrit",name:"Scrit, hungry cook",kind:"npc",position:[-2,1],description:"A tired goblin guarding a thin pot of soup.",},
  {id:"guards",name:"Goblin guards",kind:"npc",position:[1,2],description:"Two armed guards watch the passage to the prison.",},
  {id:"passage",name:"Prison passage",kind:"door",position:[0,4],description:"Cold air moves through a barred arch.",},],},
 prison:{
  id:"prison",
  index:4,
  title:"Prison Alcove",
  subtitle:"A VOICE BEHIND IRON",
  description:"A courier sits behind a locked gate, one arm bound in torn cloth. A ledger lies on a nearby desk. “Please,” the courier says. “I thought Vark was stocking up for a raid, and he locked me in before I could warn Briarwatch. He is holding that thing shut. He is as trapped as we are.”",
  objective:"Free the courier and learn what the bell guards.",
  entities:[
  {id:"gate",name:"Courier’s locked gate",kind:"door",position:[0,2],description:"An iron lock secures the captive courier.",},
  {id:"courier",name:"Captive courier",kind:"npc",position:[0,3],description:"A witness to what happened beneath the relay.",},
  {id:"ledger",name:"Supply ledger",kind:"clue",position:[-2,0],description:"Caravan movements are recorded in a hurried hand.",},],},
 bell:{
  id:"bell",
  index:5,
  title:"Bell Chamber",
  subtitle:"THE THING THAT HOLDS THE DARK",
  description:"The bell hangs above a circle of pale light. Commander Vark stands beneath it, one gauntlet pressed against a trembling seal. A sentry draws a blade. “Turn back,” Vark says. “This brace passes only to hands that know its weight. One more step, and all of us hear what is underneath.”",
  objective:"Resolve the standoff and secure the resonance seal.",
  entities:[
  {id:"vark",name:"Commander Vark",kind:"npc",position:[0,2],description:"An armored commander stands between you and the resonance seal.",},
  {id:"seal",name:"Resonance seal",kind:"seal",position:[0,4],description:"A circle of pale light pulses in time with the bell.",},
  {id:"maintenance",name:"Service wall",kind:"clue",position:[-3,1],description:"Old relay fittings line the western wall.",},],},
 aftermath:{
  id:"aftermath",
  index:6,
  title:"After the Last Echo",
  subtitle:"SOME DOORS SHOULD OPEN SLOWLY",
  description:"The bell settles. In the silence, a deeper door unlocks beneath the relay. Your companions gather around the seal, battered but alive. The next decision belongs to you.",
  objective:"Choose who will guard the seal and finish this adventure.",
  entities:[
  {id:"seal",name:"Resonance seal",kind:"seal",position:[0,1],description:"Quiet now, but still holding something below.",},
  {id:"deeper-door",name:"Deeper door",kind:"door",position:[0,4],description:"Wet stone steps lead down past the open door. Cold air and the sound of moving water rise from below.",},],},};
/** Writes a line and plays an action as a step. A line repeating the prose of the check just before it is that check's event, already shown (NAU-478). */
export function log(s:Save,text:string,speaker="dm",rolls:Roll[]=[],source:GameLog["source"]="rules",animation?:GameLog["animation"],actionKind?:GameLog["actionKind"],outcome?:Outcome,extra:Pick<GameLog,"levelUp"|"xp"|"questAward"|"lead">={},){
 const repeat=s.logs.at(-1)?.prose===text;
 record(s,text,speaker,rolls,source,animation,actionKind,outcome,extra);
 if(animation||rolls.length||(!repeat&&/moves|guards|aims|runs|restores/.test(text)&&chimeStage(s)==='road'))present(s,speaker);
}
/** Writes a line to the history and story box without a playback step. A room's description establishes it once on arrival; it is never an action, whatever its wording (NAU-478). */
function record(s:Save,text:string,speaker:string,rolls:Roll[],source:GameLog["source"],animation?:GameLog["animation"],actionKind?:GameLog["actionKind"],outcome?:Outcome,extra:Pick<GameLog,"levelUp"|"xp"|"questAward"|"lead">={},){
 const journal=s.journal??={pages:[],fight:[],...(s.logs.length>=LOG_WINDOW?{missing:true as const}:{})},id=randomUUID();
 s.logs.push({id,revision:s.revision+1,speaker,...(animation?{animation}:{}),...(actionKind?{actionKind}:{}),speakerName:speakerLabel({speaker,source},s.party,s.enemies),text,source,rolls,...(outcome?.prose?{prose:outcome.prose}:{}),...(outcome?.check?{check:outcome.check}:{}),...extra,});
 if(source!=="authored"&&!extra.xp&&!extra.levelUp&&!extra.lead&&!extra.questAward&&(s.mode==="combat"||outcome?.check?.kind==="attack"))journal.fight.push([id,s.sceneId]);
 if(s.logs.length>LOG_WINDOW)keepPage(journal,s.logs.shift()!);
}
const LOG_WINDOW=250,JOURNAL_PAGES=1500;
/** A line leaving the live window becomes a journal page. Consecutive fight lines from one room fold into a single battle record; nothing is rewritten. */
function keepPage(journal:NonNullable<Save["journal"]>,line:GameLog){
 const at=journal.fight.findIndex(([id])=>id===line.id);
 if(at>=0){const title=sceneTitle(journal.fight.splice(at,1)[0]![1]),last=journal.pages.at(-1);if(last&&"battle" in last&&last.battle.title===title)last.battle.exchanges++;else journal.pages.push({battle:{title,exchanges:1}});}
 else{const {id:_id,revision:_revision,rolls,animation:_animation,actionKind:_actionKind,...kept}=line;journal.pages.push(rolls.length?{...kept,rolls}:kept);}
 if(journal.pages.length>JOURNAL_PAGES){journal.pages.splice(0,journal.pages.length-JOURNAL_PAGES);journal.missing=true;}
}
/** The journal's earlier pages for this save only. A save from before pages were kept, whose window is already full, says its oldest pages are gone. */
export function journalPages(s:Save):JournalPages{return {pages:s.journal?.pages??[],missing:s.journal?!!s.journal.missing:s.logs.length>=LOG_WINDOW,revision:s.revision};}
/** Plays the newest log line as a playback step. */
function present(s:Save,speaker:string,anchor?:[number,number]){
 if(!s.presentation)return;
 const party=structuredClone(s.party);
 if(anchor)placeExplorationParty({party},party.find(a=>a.hp>0)??party[0],anchor);
 s.presentation.push({...(s.tactical?{tactical:structuredClone(s.tactical)}:{}),mode:s.mode,turn:structuredClone(s.turn),actorId:speaker,sceneId:s.sceneId,party,enemies:structuredClone(s.enemies),log:structuredClone(s.logs.at(-1)!)});
}
/** Mira's search and Oren's promise, said once where the party first gathers at the cart: Classic at creation, the Chime on arriving from crossing I. */
const PARTY_PROMISES=[["mira","“My brother travelled with these caravans,” Mira says. “His name is Tavin. I would like to find more than his footprints.”"],["oren","“We bring back everyone we can,” Oren answers. “That is the promise I can keep.”"]] as const;
/** A Chime save made before the promises moved to the cart still holds them unread from creation, perhaps in Mira's earlier wording; they are said again here, once. */
export function partyPromises(s:Save){
 s.logs=s.logs.filter(l=>!PARTY_PROMISES.some(([,text])=>l.text.split('”')[0]===text.split('”')[0]));
 for(const [who,text] of PARTY_PROMISES)log(s,text,who,[],"authored");
}
const promisedNow=(s:Save)=>s.revision>0&&s.logs.some(l=>l.revision===s.revision&&l.text===PARTY_PROMISES[1][1]);
export function createSave(input:CreateSaveRequest):Save{
 const now=new Date().toISOString();
 const s:Save={id:randomUUID(),name:input.name,revision:0,xp:0,level:1,schemaVersion:1,rulesVersion:"echo-v1",contentVersion:"briarwatch-1",mode:"explore",sceneId:"approach",party:[actor("hero",input.name,input.classId,input.backgroundId,input.appearanceId,),actor("mira","Mira",input.companions?.mira.classId??"scout","survivor",input.companions?.mira.appearanceId??"moss"),actor("oren","Oren",
  input.companions?.oren.classId??"guardian","envoy",input.companions?.oren.appearanceId??"ember"),],enemies:[],logs:[],journal:{pages:[],fight:[]},facts:[],relationships:{mira:0,oren:0},ticks:0,turn:null,turnIndex:0,inventory:{guardKey:false,ledger:false,seal:false},ending:null,flags:{},attempts:[],checkpointIds:[],createdAt:now,updatedAt:now,};
 if(input.campaign!=='seventh-chime')partyPromises(s);
 s.party[0]!.raceId=input.raceId??"human";
 s.party[1]!.raceId=input.companions?.mira.raceId??"elf";
 s.party[2]!.raceId=input.companions?.oren.raceId??"dwarf";
 if(input.campaign==='seventh-chime'){
  s.chime={visits:[]};
  log(s,publicSave(s).scene.description,'dm',[],'authored');
 }
 s.logs.forEach(entry=>{
  entry.revision=0;
 });
 if(input.rulesVersion==="curated-srd-5.2.1-v1"){ initializeTactical(s); placeExplorationParty(s,s.party[0],[0,-1.5]); s.logistics=logisticsFor(s); s.quests=questProgress(s); }
 return s;
}
function opt(id:string,label:string,description:string,kind="interact",targetId?:string,actorId?:string,dc?:number,attribute?:string,dangerous=false,):ActionOption{
 return{id,label,description,kind,...(targetId?{targetId}:{}),...(actorId?{actorId}:{}),...(dc?{check:{dc,attribute:attribute!}}:{}),...(dangerous?{dangerous}:{}),};
}
function attempted(s:Save,key:string){ return s.attempts.includes(key); }
const canHaltInHall=(s:Save)=>!s.flags.plate&&!s.flags.trapSpent&&!s.flags.cautionTried;
// Branch closers (Track B, B-03): an option that permanently removes a route says so in the confirmation text.
const listed=(items:string[])=>items.length>1?`${items.slice(0,-1).join(', ')} and ${items.at(-1)}`:items[0]??'';
export function closes(text:string,lost:string[],when=''){
 return lost.length?`${text} ${when?`${when} closes`:'Closes'}: ${lost.join('; ')}.`:text;
}
// Echo Rules learns about the seal only from Scrit's meal; Curated tactics can also learn it from Scrit's or the courier's account.
// #64 G8: before the cookfire the party has not met Scrit or Vark, so the warning names neither.
export function scritLoss(s:Save){ return s.flags.fed||!s.party.some(a=>a.rations>0)?[]:['approach','hall'].includes(s.sceneId)?['the last ration, which someone below may need']:[listed(['the ration to Scrit','his offer to guard the seal',...(s.tactical?[]:['the seal negotiation with Vark'])])]; }
/** #64 U2: "An Insight check", "A Might check". */
export const checkPhrase=(skill:string)=>`${/^[aeiou]/i.test(skill)?'An':'A'} ${skill.charAt(0).toUpperCase()}${skill.slice(1)} check`;
export function rationLoss(s:Save,cost:number){ return['approach','hall','cookfire'].includes(s.sceneId)&&s.party.reduce((n,a)=>n+a.rations,0)-cost<1?scritLoss(s):[]; }
// Keep a broad triangle within the authored approach area. Tactical cells are
// deliberately untouched: combat establishes its own formation on entry.
function placeExplorationParty(s:Pick<Save,'party'>,leader:Actor,anchor:[number,number]){
 leader.position=[...anchor];
 let follower=0;
 for(const member of s.party){ if(member.id===leader.id)continue; const side=follower++===0?-1:1; member.position=[Math.max(-3,Math.min(3,anchor[0]+side*1.4)),anchor[1]-1.4]; }
}
export const wantsCompanionPlans=(s:Save,actionId:string)=>s.mode==='combat'&&(!s.tactical||s.party.some(a=>a.id===s.turn?.actorId&&a.id!=='hero'&&a.hp>0))&&!s.flags.retreatRequested&&['end_turn','continue','tactical:auto'].includes(actionId);
export const sceneTitle=(id:SceneId)=>baseScenes[id].title;
/** A detour shares its parent room's id. Show the actual page in the save list
 * without cloning the entire party, log or set of tactical frames. */
export function adventureTitle(s:Save){
 if(s.mode==='complete'){
  const ending=campaignRecap(s);
  if(ending)return ending.title;
 }
 if(!s.chime)return sceneTitle(s.sceneId);
 const scene={...baseScenes[s.sceneId]};
 projectChime(s,scene);
 return 'The Seventh Chime · '+scene.title;
}
// Authored interaction anchors stay inside each room's walkable approach area.
// In the hall, inspection never steps across the unresolved pressure-plate line.
function approachTarget(s:Save,option:ActionOption){
 if(option.kind==="move"||option.id==="fight"||option.id==="negotiate")return;
 const entity=baseScenes[s.sceneId].entities.find((e)=>e.id===option.targetId,);
 if(!entity)return;
 const leader=s.party.find((a)=>a.id===(option.actorId??"hero")&&a.hp>0)??s.party.find((a)=>a.hp>0);
 if(!leader)return;
 const x=Math.max(-2.3,Math.min(2.3,s.chime&&entity.id==='evidence'?evidenceX:entity.position[0]));
 let z=Math.max(-2.3,Math.min(2.8,entity.position[1]-1.2));
 if(s.sceneId==="hall"&&!s.flags.trapSpent)z=Math.min(z,-1.2);
 if(s.tactical){ placeExplorationParty(s,leader,[x,z]); return; }
 leader.position=[x,z];
 let follower=0;
 for(const member of s.party){ if(member.id===leader.id)continue; member.position=[x+(follower++===0?-0.65:0.65),Math.max(-3,z-0.7),]; }
}
export function legalActions(s:Save):ActionOption[]{ return offeredActions(s).map(a=>withOdds(s,a)); }
function offeredActions(s:Save):ActionOption[]{
 if(chimeStage(s)!=='road')return chimeActions(s);
 const side=sideActions(s);
 const actions=[...baseActions(s,side),...checkInActions(s),...counterweightActions(s),...parleyActions(s),...scritActions(s),...indexActions(s),...infirmaryActions(s),...courierActions(s),...inkActions(s)];
 return s.tactical?[...actions.filter(a=>a.id!=='rest'&&a.id!=='exp_rest'&&!a.id.startsWith('campheal:')&&a.id!=='potion'),...logisticsActions(s),...advancementActions(s),...questActions(s),...side,...explorationHealingActions(s)]:actions;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 192, limit 40); shrink it, never grow it
function baseActions(s:Save,side:ActionOption[]):ActionOption[]{
 if(s.tactical&&s.mode==="combat")return tacticalActions(s);
 const a:ActionOption[]=[];
 const h=s.party[0]!;
 const f=s.flags;
 if(s.mode==="complete"&&s.sceneId==="aftermath")return[opt("continue_campaign","Continue to the Drowned Archive","Begin Chapter II with your party, choices and experience intact.","move")];
 if(s.mode==="defeat"||s.mode==="complete"||s.party.every((x)=>x.hp<=0))return a;
 if(s.companionStoryId){
  const story=COMPANION_STORIES.find(story=>story.id===s.companionStoryId);
  if(story)return story.responses.map((response,i)=>opt(`bond_reply:${i}`,response.label,'Answer honestly. This reply becomes part of your shared history.','interact',story.speaker));
 }
 if(s.mode==="combat"){
  if(s.party.filter((x)=>x.hp>0).every((x)=>x.position[1]<=-2))a.push(opt("retreat","Retreat through the entrance","Recover downed companions and return to the previous chamber.","retreat",),);else if(!f.retreatRequested)a.push(opt("regroup","Gather party at the exit","Ask standing companions to move toward the exit and Guard on their turns. Move your hero to the exit, then retreat.","retreat",
  ),);
  if(f.retreatRequested)a.push(opt("cancel_regroup","Cancel retreat plan","Companions resume their normal tactics on their next turns.","retreat",),);
  if(h.hp===0)return[...a,opt("continue","Let companions act","Continue the battle while your hero is downed.","end_turn",),];
  if(s.turn?.actorId!=="hero")return a;
  if(s.turn.actionRemaining){
   const ranged=h.classId!=="guardian";
   for(const e of s.enemies.filter((e)=>e.hp>0))if(distance(h,e)<=(ranged?8:1.5))a.push({...opt(`attack:${e.id}`,`Attack ${e.name}`,`Attack against Defense ${e.defense+(e.guard?2:0)}. One action.`,"attack",e.id,"hero",),check:strikeCheck(h,e)});
   a.push(opt("guard","Guard","Gain +2 Defense until the start of your next turn.","guard",),);
   if(h.classId==="scout")a.push(opt("aim","Aim","Spend your action; your next attack has advantage.","aim",),);
   if(h.classId!=="scout"&&h.focus>0)for(const ally of s.party)if(ally.hp<ally.maxHp&&distance(h,ally)<=(h.classId==="guardian"?1.5:6))a.push(opt(`heal:${ally.id}`,`${h.classId==="guardian"?"Rally":"Mend"} ${ally.name}`,"Restore 1d6+2 health; costs 1 focus and your action.","heal",ally.id,),);
   if(h.potions>0&&h.hp<h.maxHp)a.push(opt("potion","Drink healing potion","Restore 1d6+2 health. Costs one potion and your action.","use_item",),);
   a.push(opt("run","Run",`Spend your action to gain ${feetFromMetres(6)} ft of movement.`,"run"),);
  }
  if(s.turn.movementM>0){
   for(const[id,pos,label]of movementAnchors(s)){
    const dist=Math.hypot(pos[0]-h.position[0],pos[1]-h.position[1]);
    if(dist>0.1&&dist<=s.turn.movementM+0.001)a.push(opt(`move:${id}`,label,`Move ${feetFromMetres(dist)} ft. Movement does not use your action.`,"move",id,),);
   }
  }
  a.push(opt("end_turn","End turn","Let companions and enemies take their turns.","end_turn",),);
  return a;
 }
 const safeForConversation=s.sceneId==='approach'||s.sceneId==='aftermath'||s.sceneId==='prison'&&f.rescued||!!f[`${s.sceneId}:resolved`];
 const trust=safeForConversation?companionTrust(s):s.relationships;
 for(const story of COMPANION_STORIES){
  if(safeForConversation&&!promisedNow(s)&&trust[story.speaker]>=story.threshold&&(!story.fact||s.facts.some(fact=>fact.id===story.fact))&&!f[`bond:${story.id}`]&&living(s,story.speaker))a.push(opt(`bond_begin:${story.id}`,story.title,`A private conversation with ${story.speaker==='mira'?'Mira':'Oren'}. Unlocked by trust and shared experiences.`,'interact',story.speaker));
 }
 if(!expeditionRoom(s.sceneId)&&!f[`cache:${s.sceneId}`])a.push(opt('loot_cache','Search the forgotten chest','Recover one healing potion. Each room’s chest can be searched once.','inspect','cache'));
 for(const healer of s.party.filter((x)=>x.hp>0&&x.classId!=="scout"&&x.focus>0,))for(const target of s.party.filter((x)=>x.hp<x.maxHp))a.push(opt(`campheal:${healer.id}:${target.id}`,`${healer.name}: heal ${target.name}`,"Restore 1d6+2 health; uses one focus.","heal",target.id,healer.id,),);
 if(h.potions>0&&h.hp>0&&h.hp<h.maxHp)a.push(opt("potion","Drink healing potion","Restore 1d6+2 health. Uses one personal potion.","use_item",),);
 const inspect=(key:string,target:string,label:string,dc:number)=>{
  for(const actor of s.party.filter((x)=>x.hp>0))if(!attempted(s,`${key}:${actor.id}`))a.push(opt(`${key}:${actor.id}`,`${label} · ${actor.name}`,`One attempt per character. Insight check, DC ${dc}.`,"inspect",target,actor.id,dc,"insight",),);
 };
 const expedition=playedRoom(s,s.sceneId);
 if(expedition){
  const prefix=s.sceneId;
  const effects=campaignEffects(prefix,f);
  const reduction=effects.dcReduction+chimeHelp(s),dc=expedition.dc-reduction;
  const defeated=!!f[`${prefix}:defendersDefeated`];
  if(!f[`${prefix}:resolved`])for(const help of availableConsequences(s))a.push(opt('exp_ally:'+help.id,help.label,[help.arrival,help.effect==='preparation'?preparationOffer(s,prefix,true):''].filter(Boolean).join(' '),'interact',help.name==='Mira'?'mira':'ally:'+help.id));
  const meetings=meetingActions(s);
  a.push(...meetings);
  const clue=roomHeading(s)?.[0];
  const reading=f[`${prefix}:evidence`]?undefined:evidenceCheck(s);
  if(reading?.actor){
   const terms=expeditionTerms(s,reading.actor,'insight',false),o=opt('exp_evidence',clue?'Inspect the '+clue.toLowerCase():'Examine the evidence',`One try. An Insight check, DC ${reading.dc}. ${f[`${prefix}:resolved`]?'Success reveals the whole clue; failure only part of it.':'Success reveals the clue and grants advantage on this room’s check; failure leaves only part of it.'}`,'inspect','evidence',reading.actor.id,reading.dc,
   'insight');
   o.check={...o.check!,modifier:terms.modifier,parts:terms.parts};
   a.push(o);
  }
  if(!f[`${prefix}:talk`]&&living(s,roomSpeaker(expedition)))a.push(opt('exp_talk',s.chime?'Listen to '+(roomSpeaker(expedition)==='mira'?'Mira':'Oren'):'Hear your companions','Listen to the party’s personal response.','interact','encounter'));
  if(!f[`${prefix}:supplies`])a.push(opt('exp_supplies','Search the supplies',expeditionSupplyReward(s).description,'inspect','supplies'));
  if(!f[`${prefix}:resolved`]){
   const named=prefix==='archive-3'&&!!f['index:solved'],prepared=infirmaryPrepared(s),garden=inkPrepared(s),certain=defeated||named||prepared||garden;
   const fightable=!defeated&&(!s.tactical||!!CURATED_ENCOUNTERS[s.sceneId]),prepared0=!!preparation(s,prefix),unused=availableConsequences(s).map(c=>`help from ${c.name.replace(/^The /,'the ')} offered here`);
   const guest=meetings.some(a=>a.id==='chime:meet:open')?roomGuest(s):undefined;
   const conversation=guest?'your chance to speak with '+guest.name.replace(/^The /,'the '):'';
   const handIns=sidePreparationLoss(s),ifSuccess=(choice:0|1)=>!choice&&!certain?' if the check succeeds':'';
   const forgone=(choice:0|1)=>[...CAMPAIGN_CONSEQUENCES.filter(c=>c.source===prefix&&c.choice!==choice).map(c=>`help from ${c.name.replace(/^The /,'the ')} at ${baseScenes[c.target].title}`),...unused,...handIns.map(h=>h+ifSuccess(choice)),...(conversation?[conversation+ifSuccess(choice)]:[])];
   const roller=roomRoller(s,expedition.challenge),door=doorAtStake(s);
   if(defeated||(roller&&(named||prepared||garden||!f[`${prefix}:tried`])))a.push(opt('exp_choice:0',prepared?PREPARED_RESCUE_LABEL:garden?INK_RESCUE_LABEL:expedition.choice[0],closes((garden?'The lantern burns steadily and the pages are protected. Leave together without a check or destroying records.':prepared?'The cot is secured and the pocket drained. Rescue the medic without a check; his medicine remains with him.':named?'The catalogue preserves Ilyra’s name. Choose to restore it without another check.':defeated?'The defenders are defeated. Choose this outcome without another check.':`${checkPhrase(expedition.challenge)}, DC ${dc}. Evidence grants advantage. Failure costs health; the alternative remains available.`)+(door?' '+HEART_DOOR.close:''),
   [...(certain?[]:[`this option if the check fails${fightable||prepared0?`, unless you ${[fightable?'defeat the defenders':'',prepared0?'prepare a safer way':''].filter(Boolean).join(' or ')}`:''}`]),...forgone(0)]),'interact',s.tactical&&prefix==='archive-2'?'ink-apprentice':s.tactical&&prefix==='archive-4'?'field-medic':s.tactical&&prefix==='archive-3'?'index-librarian':'encounter',certain?undefined:roller!.id,certain?undefined:dc,certain?undefined:expedition.challenge,!certain||forgone(0).length>0));
   const attempt=a.find(o=>o.id==='exp_choice:0');
   if(attempt?.check){
    const terms=expeditionTerms(s,roller!,expedition.challenge);
    attempt.check={...attempt.check,modifier:terms.modifier,parts:terms.parts,...(terms.advantage?{advantage:'Evidence'}:{}),...(reduction?{dcHelp:reduction}:{})};
   }
   if(!prepared&&!garden)a.push(opt('exp_choice:1',expedition.choice[1],closes('Commit to this alternative and its consequences without a check.'+(door?' '+HEART_DOOR.watch:''),[...(door?[HEART_DOOR.loss]:[]),...forgone(1)]),'interact',s.tactical&&prefix==='archive-2'?'ink-apprentice':s.tactical&&prefix==='archive-4'?'field-medic':s.tactical&&prefix==='archive-3'?'index-librarian':'encounter',undefined,undefined,undefined,door||forgone(1).length>0));
   const offer=fightable?fightOffer(s,prefix,fightRoster(s)):undefined;
   if(offer)a.push(opt('exp_fight',offer.label,closes(offer.description+(door&&f[`${prefix}:tried`]?' '+HEART_DOOR.recover:''),conversation?[conversation]:[],'Victory'),'attack',s.tactical&&prefix==='archive-3'?'index-sentinel':'encounter',undefined,undefined,undefined,true));
  }else{
   if(!f[`${prefix}:rest`])a.push(opt('exp_rest','Rest with your companions','Recover health and focus; the sheltered rest is available once.','rest','camp'));
   const letter=offeredLetter(s);
   if(letter)a.push(...chimeActions(s));
   const leaving=[...(letter?['Nell’s delivery at '+letter.title]:[]),...expeditionQuestLoss(side)];
   a.push(opt('exp_next',EXPEDITION.at(-1)!.id===s.sceneId?'Finish the campaign':'Continue the descent',closes('Travel onward. What you chose here goes with you.',leaving),'move','encounter',undefined,undefined,undefined,leaving.length>0));
  }
  return a;
 }
 switch(s.sceneId){case"approach":{
  const guest=meetingActions(s);a.push(...guest);
  if(!f.tracks)inspect("tracks","tracks","Inspect tracks",10-chimeHelp(s));
  if(!f.rested&&s.party.every((x)=>x.rations>0)){ const lost=rationLoss(s,s.party.length); a.push(opt("rest","Rest at camp",closes("Consume one ration per character; fully restore health and focus. This takes a while.",lost),"rest","camp",undefined,undefined,undefined,lost.length>0,),); }
  const leaving=[...(guest.length?['the chance to ask Nell about her passenger']:[]),...openingQuestLoss(s)];
  a.push(opt("enter","Descend into the relay",closes("Leave the camp and enter the counterweight hall.",leaving),"move","entrance",undefined,undefined,undefined,leaving.length>0));
  break;}
  case"hall":{
  if(!f.plate&&!f.trapSpent)inspect("inspect","floor","Inspect floor",13-chimeHelp(s));
  if(f.plate&&!f.trapSpent)for(const actor of s.party.filter((x)=>x.hp>0))if(!attempted(s,`disarm:${actor.id}`))a.push(opt(`disarm:${actor.id}`,`Disarm plate · ${actor.name}`,"Agility DC 13. Failure triggers 1d6 damage and raises alarm.","disarm","floor",actor.id,13,"agility",true,),);
  const leaving=openingQuestLoss(s),cautious=canHaltInHall(s)?leaving.map(item=>item+' if you leave the hall'):leaving;
  a.push(opt("ledge","Take the side ledge",closes("A safe longer route. This takes a long while.",leaving),"move","ledge",undefined,undefined,undefined,leaving.length>0));
  a.push(opt("cautious","Cross cautiously",closes("This takes a while. When undiscovered, one Insight DC13 check can detect the trap and halt travel.",cautious),"move","floor",undefined,undefined,undefined,cautious.length>0));
  a.push(opt("quick","Cross quickly",closes(f.trapSpent?"The spent mechanism is safe. This is quick.":"This is quick. An active pressure plate may trigger.",leaving),"move","floor",undefined,undefined,undefined,!f.trapSpent||leaving.length>0));
  if(!f.maintenance)inspect("chain","chain","Study the mechanism",10);
  break;}
  case"cookfire":
  if(s.tactical?canSpeakToScrit(s):!f.passage){ if(!f.fed&&s.party.some((x)=>x.rations>0))a.push(opt("offer","Offer a ration","Give one party ration for peaceful passage. No roll.","offer","scrit",),); if(!f.scritTalk)a.push(opt("scrit-talk","Talk to Scrit","Ask the cook what brought the goblins here. No roll.","talk","scrit",),); }
  if(f.passage){ const leaving=s.tactical&&canSpeakToScrit(s)?[...scritLoss(s),...openingQuestLoss(s)]:[]; a.push(opt("prison","Continue to the prison",closes("Follow the passage beyond the cookfire.",leaving),"move","passage",undefined,undefined,undefined,leaving.length>0,),); break; }
  if(h.hp>0&&f.tracks&&!f.persuadeFailed)a.push(opt("persuade","Mention the captive tracks",closes("Use your evidence to argue for passage. Presence DC13; failure raises alarm.",s.tactical?[]:scritLoss(s),"Success"),"persuade","guards","hero",13,"presence",true,),);
  const decoy=chapterRoller(s,"agility","distract");
  if(decoy&&!f.distractTried)a.push(opt("distract","Distract the guards",closes("Agility DC13. Success gains passage, but no supplies. Failure raises alarm.",scritLoss(s),"Success"),"distract","guards",decoy.id,13,"agility",true,),);
  a.push(opt("fight","Attack the guards",closes("Begin combat against two goblins. Scrit flees if the guards fall.",scritLoss(s)),"attack","guards",undefined,undefined,undefined,true,),);
  break;
  case"prison":
  if(!f.rescued){
   if(s.inventory.guardKey)a.push(opt("unlock","Use the guard key","Open the courier’s gate with the recovered key.","interact","gate",),);
   const picker=chapterRoller(s,"agility","pick");
   if(picker&&!f.pickTried)a.push(opt("pick","Pick the gate lock","One Agility DC13 attempt. A failure costs time; you can then break the gate.","interact","gate",picker.id,13,"agility",),);
   a.push(opt("force","Break open the gate",closes("Free the courier without a roll. This is quick, but the noise raises the alarm.",f.alarm?[]:["a quiet approach to Vark (an extra sentry joins him, and the alarm can no longer be called off)"]),"force","gate",undefined,undefined,undefined,true,),);
  }
  if(!s.inventory.ledger)a.push(opt("ledger","Read the ledger","Discover where the missing supplies were sent.","inspect","ledger",),);
  a.push(opt("bell","Enter the bell chamber",f.rescued?"Take the courier’s testimony to Vark."+(f.sealKnowledge?"":" It tells what he did, not what the seal holds."):closes("Leave the courier behind and confront Vark.",["the courier’s testimony and any negotiated seal transfer with Vark",...openingQuestLoss(s)]),"move","bell",undefined,undefined,undefined,!f.rescued,),);
  break;
  case"bell":{
   const parley=h.hp>0&&f.rescued&&f.sealKnowledge&&!varkTalksClosed(f)?["the negotiated seal transfer"]:[],missing=[...(f.rescued?[]:["the courier’s word"]),...(f.sealKnowledge?[]:["proof of what the seal holds"])];
   a.push(opt("fight","Fight Vark",closes((h.hp>0&&missing.length&&!varkTalksClosed(f)?`Vark will not hear terms without ${missing.join(" and ")}. `:"")+"Begin combat. "+(f.alarm?"The alarm brought a second sentry to Vark’s side.":"Vark has one sentry."),parley),"attack","vark",undefined,undefined,undefined,true,),);
   if(parley.length)a.push(opt("negotiate","Negotiate a seal transfer",`Present the courier’s testimony and the evidence about the seal. Presence DC${parleyDC(s)}; failure begins combat and ends the talks.`,"persuade","vark","hero",parleyDC(s),"presence",true,),);
   if(f.maintenance)a.push(opt("maintenance","Use the maintenance entrance",closes("The diagram shows a passage from the threshold along the west wall. Begin combat with advantage on party initiative. No surprise damage.",parley),"move","maintenance",undefined,undefined,undefined,true,),);
   break;
  }case"aftermath":
  a.push(opt("secure","Secure the seal",closes("Keep the seal under your party’s protection. Finish the opening adventure.",f.fed?["leaving Scrit as the seal’s guardian"]:[]),"interact","seal",undefined,undefined,undefined,!!f.fed,),);
  if(f.fed)a.push(opt("entrust","Entrust Scrit with its guard",closes("Let Scrit guard the seal while you investigate the deeper door. Finish the adventure.",["keeping the seal with your party"]),"interact","seal",undefined,undefined,undefined,true,),);
  break;
 }
 return a;
}
/** NAU-482: once the party has failed a negotiation, fought Vark or used the maintenance entrance, the same testimony cannot reopen the talks. */
export const varkTalksClosed=(f:Save['flags'])=>!f.negotiated&&!!(f['vark:negotiate']||f['vark:fight']||f['vark:maintenance']);
function movementAnchors(s:Save):[string,[number,number],string][]{
 const entries:[string,[number,number],string][]=[["exit",[0,-3],"Move to the exit"],["center",[0,0],"Move to the center"],["left",[-2,0],"Move left"],["right",[2,0],"Move right"],];
 for(const e of s.enemies.filter((x)=>x.hp>0))entries.push([e.id,[e.position[0],e.position[1]-1.2],`Approach ${e.name}`,]);
 return entries;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 82, limit 40); shrink it, never grow it
export function publicSave(s:Save):PublicSave{
 const{flags,attempts,sceneId,turnIndex,checkpointIds,plans,campaignId,chime,journal:_journal,...visible}=s;
 const scene=structuredClone(baseScenes[sceneId]);
 projectFork(s,scene);
 scene.description=rootliftArrival(s,sceneId)??scene.description;
 if(sceneId==='bell'&&flags.alarm&&s.mode==='explore')scene.bellReinforced=true;
 projectObjective(s,scene);
 if(sceneId.startsWith('archive-')&&flags[sceneId+':resolved']&&s.facts.some(f=>f.id==='decision:'+sceneId)){
  if(flags[sceneId+':choice:0'])scene.resolution=0;
  else if(flags[sceneId+':choice:1'])scene.resolution=1;
 }
 if(sceneId==='aftermath'&&flags.aftermathUnhurt)scene.description=UNHURT_AFTERMATH;
 if(sceneId==='aftermath'&&s.inventory.ledger)scene.entities.find(e=>e.id==='deeper-door')!.description='The ledger’s last entry points down these steps to the Drowned Archive.';
 if(s.tactical&&sceneId==='archive-3'){
  scene.bellIndex=bellIndexState(flags);
  scene.entities.push({id:'index-console',name:scene.bellIndex.solved?'Catalogue · name recovered':'Catalogue plates',kind:'clue',position:[-3,-2],description:'Three bronze plates preserve the librarian’s identity.'});
 }
 if(sceneId==='archive-3'&&s.mode!=='combat'){
  if(flags['archive-3:resolved'])scene.description=expeditionRoom(sceneId)!.outcomes[flags['archive-3:choice:0']?0:1];
  scene.entities.push({id:'index-librarian',name:flags['archive-3:choice:0']?'Ilyra, restored librarian':'Bronze librarian',kind:'npc',modelClassId:'guardian',appearanceId:'bronze',position:[-2.4,3],description:'The keeper of the catalogue waits beside the suspended chains.'});
  if(!flags['archive-3:resolved']&&!flags['archive-3:defendersDefeated'])scene.entities.push({id:'index-sentinel',name:'Catalogue sentinel',kind:'npc',modelClassId:'skeleton',position:[2.3,3],description:'A bound skeleton guards the missing catalogue drawer.'});
 }
 if(sceneId==='archive-4'&&flags['archive-4:resolved'])scene.description=expeditionRoom(sceneId)!.outcomes[flags['archive-4:choice:0']?0:1];
 projectInfirmary(s,scene);
 if(sceneId==='hall'){
  const locked=!!flags['counterweight:solved'];
  scene.counterweight={pawlReleased:locked||!!flags['counterweight:pawl'],weightSeated:locked||!!flags['counterweight:weight'],locked};
  const chain=scene.entities.find(e=>e.id==='chain')!;
  chain.name=locked?'Counterweight · secured':scene.counterweight.weightSeated?'Counterweight · weight seated':scene.counterweight.pawlReleased?'Counterweight · pawl released':'Counterweight controls';
  if(flags.trapSpent){ const floor=scene.entities.find(e=>e.id==='floor')!; floor.name='Safe floor'; floor.description='The pressure-plate mechanism is spent and cannot fire again.'; }
 }
 projectInk(s,scene);
 scene.entities.push(...sideEntities(s));
 if(expeditionRoom(sceneId)&&s.mode==='explore'&&!flags[`${sceneId}:resolved`]){
  const aid=availableConsequences(s);
  aid.filter(c=>c.name!=='Mira').forEach((c,i)=>scene.entities.push({id:'ally:'+c.id,name:c.name,kind:'npc',modelClassId:c.effect==='healing'?'cleric':c.effect==='preparation'?'adept':'scout',position:[-4,1+i*1.5],description:c.arrival}));
  if(aid.length)scene.description+=' '+aid.map(c=>c.arrival).join(' ');
  if(flags[`${sceneId}:defendersDefeated`])scene.objective='The defenders are defeated. Decide what happens here before continuing.';
 }
 if(!expeditionRoom(sceneId)&&s.mode==='explore'&&!flags[`cache:${sceneId}`])scene.entities.push({id:'cache',name:'Forgotten chest',kind:'clue',position:[4.6,-.7],description:'A dusty chest with a salvageable healing potion.'});
 if(sceneId==='prison'&&flags.rescued){
  const courier=scene.entities.find(e=>e.id==='courier')!;
  courier.name='Rescued courier';
  courier.position=[-1.2,1];
  courier.description='Free of the cell and ready to testify about Vark.';
  const gate=scene.entities.find(e=>e.id==='gate')!;
  gate.open=true;
  gate.name='Courier’s open gate';
  gate.description='The gate is open. The courier is free.';
  scene.description='The courier stands free beside the open gate, ready to testify about Vark and the dangerous force below. A ledger lies on the nearby desk.';
  scene.objective='Follow the courier’s testimony to the bell chamber.';
 }
 if(sceneId==='cookfire'&&flags.passage){
  const passage=scene.entities.find(e=>e.id==='passage');
  if(passage)passage.open=true;
 }
 if(sceneId==='cookfire'&&cookfireCleared(s)){
  scene.entities=scene.entities.filter(e=>!['scrit','guards'].includes(e.id));
  scene.description='The guards have fallen. Scrit has fled deeper into the relay. The passage to the prison is clear.';
  scene.objective='Continue through the open prison passage.';
 }else if(sceneId==='cookfire'&&s.mode==='explore'&&flags.passage){
  const peaceful=canSpeakToScrit(s),talk=s.tactical&&peaceful&&(!flags.scritTalk||scritActions(s).length>0);
  scene.objective=talk?'Speak with Scrit or continue to the captive courier.':'Continue through the open prison passage.';
  if(flags.fed){
   const cook=scene.entities.find(e=>e.id==='scrit')!;
   cook.name='Scrit, camp cook';cook.description='Scrit shares the donated food around the cookfire.';
   scene.mealShared=true;
   scene.description=talk?'Scrit tends the shared meal. The guards have granted passage to the prison; the cook is willing to talk before you leave.':'Scrit stirs the shared meal. At a nod from the cook, the guards step aside.';
  }else scene.description=peaceful?'The guards have lowered their spears and handed over the prison key. Scrit waits beside his thin pot of soup.':'Sparks scatter across the hearth. The guards beat them out while the passage to the prison stands open.';
 }
 if(s.mode==='combat'){
  scene.entities=scene.entities.filter(e=>!['guards','vark'].includes(e.id));
  if(s.chime)scene.objective=flags.retreatRequested?'Gather at the entrance. Each standing companion must reach it.':s.party[0].hp===0?'Let your companions act. They can still get you back on your feet.':s.tactical?'Hold the field. Move on the grid and use your action before ending the turn.':'Bring down the defenders or gather at the exit to retreat.';
 }
 const recap=campaignRecap(s),chapters=chapterRecaps(s),journey=projectChime(s,scene);
 if(journey?.stage==='road')placeGuest(s,scene);
 // A failed bargain changes the ferryman's offer. He still waits at the last landing.
 const boatless=sceneId==='archive-8'&&!!lostBoat(s);if(boatless)scene.boatLost=true;
 if(sceneId==='archive-8'&&s.mode==='explore'&&!scene.entities.some(e=>e.id==='ally:ferry-return'||e.id==='side:ferry-return')){
  scene.entities.push({id:'archive-boatman',name:'The ferryman',kind:'npc',modelClassId:'scout',position:[-1.815,3.692],description:boatless?'He stands by the last post with an oar and no boat, listening to the stone.':'He holds the boat steady by the last post, listening to the stone.'});
 }
 const view:PublicSave={...structuredClone(visible),ending:shownEnding(s),relationships:companionTrust(s),tacticalProposal:tacticalProposal(s),...(s.tactical?{logistics:structuredClone(logisticsFor(s)),quests:questProgress(s)}:{}),scene,...(journey?{journey}:{}),...(recap?{recap}:{}),...(chapters?.length?{chapterRecaps:chapters}:{}),actions:legalActions(s),checkpoints:checkpointIds,};
 // NAU-525: a save that entered this room before NAU-470 was settled logged the old words; its current entry reads the relay text, so the story box still opens on the room. Earlier history keeps what was read.
 for(const l of view.logs)if(l.revision===s.revision&&l.speaker==='dm'&&l.source==='authored'){const now=relayEntryText(s,sceneId,l.text);if(now)l.text=now;}
 return view;
}
export function fact(s:Save,id:string,text:string){
 if(!s.facts.some((x)=>x.id===id)){
  s.facts.push({id,text});
  log(s,text);
  awardExperience(s,`fact:${id}`);
 }
}
export const LEVEL_THRESHOLDS=[0,300,900,2700,6500,14000,23000,34000];
function awardExperience(s:Save,key:string){
 if(s.flags[`xp:${key}`])return;
 const amount=experienceAward(key)?.amount;
 if(amount===undefined)throw Error(`No experience award for ${key}`);
 s.flags[`xp:${key}`]=true;
 s.xp=(s.xp??0)+amount;
 const level=LEVEL_THRESHOLDS.filter(n=>s.xp!>=n).length;
 const gained=level-(s.level??1);
 log(s,`The party gains ${amount} XP.`,'dm',[],'rules',undefined,undefined,undefined,{xp:amount});
 if(gained>0){
  for(const member of s.party){
   if(s.tactical){
    const old=s.tactical.actors[member.id],next=makeCharacter(old.classId,level,old.improvements);
    const increase=next.maxHp-old.maxHp;
    next.hp=old.dead||old.hp<=0?0:Math.min(next.maxHp,old.hp+increase);
    next.slots=next.maxSlots.map((n,i)=>Math.min(n,(old.slots[i]??0)+n-(old.maxSlots[i]??0)));
    next.features={...classResources(old),secondWind:classResources(old).secondWind+Math.max(0,classResources(next).secondWind-(old.classId==="fighter"?(old.level>=4?3:2):0)),actionSurge:classResources(old).actionSurge+(old.classId==="fighter"&&old.level<2&&level>=2?1:0)};
    next.death=next.hp>0?{successes:0,failures:0,stable:false}:old.death;
    next.dead=old.dead;
    next.concentration=old.concentration;
    s.tactical.actors[member.id]=next;
    member.hp=next.hp;
    member.maxHp=next.maxHp;
   }else{ member.maxHp+=gained*6; member.hp=Math.min(member.maxHp,member.hp+gained*6); member.maxFocus+=gained; member.focus+=gained; }
  }
  // #64 U4: its own line with a structured `levelUp`, so the story box can show it as a tag instead of prose. The text stays for older clients and the journal.
  log(s,s.tactical?`Level ${level}! Your class health and spell slot capacity increase.`:`Level ${level}! Everyone gains ${gained*6} maximum health and ${gained} focus.`,'dm',[],'rules',undefined,undefined,undefined,{levelUp:s.tactical?{level}:{level,maxHp:gained*6,focus:gained}});
 }
 s.level=level;
 if(gained>0&&s.tactical)projectTactical(s,false);
}
/** #64 U7: companion memories are written about "the hero"; the journal uses the hero's name. */
export const heroNamed=(s:Save,text:string)=>{ const name=s.party.find(a=>a.id==='hero')?.name; return name?text.replace(/\bthe hero\b/g,name).replace(/^The hero\b/,name):text; };
function trust(s:Save,who:"mira"|"oren",key:string){
 if(!s.flags[`trust:${key}`]){
  s.flags[`trust:${key}`]=true;
  s.relationships[who]=Math.min(3,s.relationships[who]+1);
  log(s,`${who==="mira"?"Mira":"Oren"} trusts you more.`,who);
 }
}
const TRAINED_BACKGROUND:Record<string,Actor["backgroundId"]>={inspect:"delver",persuade:"envoy",disarm:"survivor"};
const titled=(attribute:string)=>attribute[0]!.toUpperCase()+attribute.slice(1);
/** The public bonus of an exploration check; `check()` rolls exactly this, and the option advertises it (odds band, #61). */
export function checkTerms(a:Actor,attribute:keyof Actor["attributes"],training:string){
 const parts=[{label:titled(attribute),value:a.attributes[attribute]},...(TRAINED_BACKGROUND[training]===a.backgroundId?[{label:"Proficiency",value:2}]:[])];
 return{modifier:parts.reduce((n,p)=>n+p.value,0),parts};
}
/** A Chapter II–VI room's single check: the roller's attribute plus half the party level, with advantage once the evidence has been read. */
function expeditionTerms(s:Save,h:Actor,attribute:keyof Actor["attributes"],evidence=true){
 const parts=[{label:titled(attribute),value:h.attributes[attribute]},{label:"Proficiency",value:Math.floor((s.level??1)/2)}];
 return{modifier:parts.reduce((n,p)=>n+p.value,0),parts,advantage:evidence&&evidenceRead(s,s.sceneId)};
}
/** #95: a missed reading grants no advantage. Older saves only carry `:evidence`, which always meant the clue was read. */
const evidenceRead=(s:Save,prefix:string)=>!!s.flags[`${prefix}:evidence`]&&!s.flags[`${prefix}:evidenceMissed`];
/** #95: a party check is made by the living member with the best public modifier; ties keep the hero. */
export function bestMember(s:Save,modifier:(a:Actor)=>number){ let best:Actor|undefined; for(const a of s.party)if(a.hp>0&&!s.tactical?.actors[a.id]?.dead&&(!best||modifier(a)>modifier(best)))best=a; return best; }
/** Presence stays with the hero, who speaks for the party. */
const roomRoller=(s:Save,attribute:keyof Actor["attributes"])=>attribute==="presence"?s.party.find(a=>a.id==="hero"&&a.hp>0):bestMember(s,a=>expeditionTerms(s,a,attribute).modifier);
/** #95: examining the evidence is one Insight check by the sharpest eye, two below the room's own check (minimum 8). */
export function evidenceCheck(s:Save){
 const room=playedRoom(s,s.sceneId)!;
 return{dc:Math.max(8,room.dc-campaignEffects(s.sceneId,s.flags).dcReduction-chimeHelp(s)-2),actor:bestMember(s,a=>expeditionTerms(s,a,"insight",false).modifier)};
}
/** A missed reading keeps the clue's first sentence. */
export function partialClue(clue:string){
 const[first,...rest]=clue.split(/(?<=[.!?])\s+/);
 return rest.length?`${first} The rest will not come together.`:'The signs are here, but they will not come together.';
}
/** #95: physical Chapter I checks go to the best-placed member; Presence stays with the hero, who speaks for the party. */
const chapterRoller=(s:Save,attribute:keyof Actor["attributes"],training:string)=>bestMember(s,a=>checkTerms(a,attribute,training).modifier);
/** Option kinds name the training their check uses (`inspect`, `disarm`, `persuade`, `distract`); "Pick the gate lock" is untrained. */
function withOdds(s:Save,a:ActionOption):ActionOption{
 if(!a.check||a.check.modifier!==undefined||a.kind==="attack")return a;
 const actor=s.party.find(x=>x.id===a.actorId);
 if(!actor)return a;
 return{...a,check:{...a.check,...checkTerms(actor,a.check.attribute as keyof Actor["attributes"],a.kind)}};
}
function check(s:Save,dice:Dice,a:Actor,attribute:keyof Actor["attributes"],dc:number,training:string,purpose:string,prose:{pass:string;fail:string},){
 if(a.hp<=0)throw new GameError(422,"ACTOR_DOWNED","A downed character cannot attempt a check.",);
 const r=rollD20(dice,checkTerms(a,attribute,training).modifier,purpose);
 const success=r.total>=dc;
 const outcome=outcomeCheck("check",a.id,attribute,r,dc,success);
 // Record the alternative at the time of the roll. Later inventory changes
 // must not rewrite the hint in the journal or reveal an unearned key.
 if(!success&&s.sceneId==="prison"&&training==="pick"&&s.inventory.guardKey)outcome.recovery='guard-key';
 log(s,`${a.name}: ${purpose} ${success?"succeeded":"failed"} (${r.total} vs DC ${dc}).`,a.id,[r],"rules",undefined,undefined,{prose:success?prose.pass:prose.fail,check:outcome},);
 return success;
}
function enterScene(s:Save,id:SceneId){
 // #95: the aftermath only calls the party battered when someone is hurt; fixed on entry so the description stays stable.
 if(id==='aftermath'){ if(s.party.every(a=>a.hp>=a.maxHp))s.flags.aftermathUnhurt=true;else delete s.flags.aftermathUnhurt; }
 awardExperience(s,`entered:${id}`);
 delete s.flags.retreatRequested;
 s.sceneId=id;
 s.enemies=[];
 s.turn=null;
 s.mode="explore";
 s.party.forEach((a,i)=>{
  a.position=[i===1?-1:i===2?1:0,-2];
  a.guard=false;
  a.aim=false;
 });
 if(s.tactical)placeExplorationParty(s,s.party[0],[0,-1.5]);
 if(id==="bell")record(s,s.flags.rescued
  ?"The courier stops at the threshold. “I’m not going in there. Tell Vark I spoke anyway.”"
  :"The courier’s hand rests on the bars. You leave the gate locked and walk on toward the bell.",
  "dm",[],"authored",undefined,undefined,undefined,{lead:true});
 record(s,publicSave(s).scene.description,"dm",[],"authored");
 if(id==="bell"&&s.flags.alarm&&!s.flags["bell:alarmAnswered"]){
  s.flags["bell:alarmAnswered"]=true;
  record(s,"A second sentry steps up beside the first, still catching his breath. “Heard the alarm, Commander. Came as fast as I could.”","dm",[],"authored");
 }
}
const UNHURT_AFTERMATH="The bell settles. In the silence, a deeper door unlocks beneath the relay. Your companions gather around the seal, unhurt and watchful. The next decision belongs to you.";
const CAPTIVES="One set of bootprints falters between two steady trails. It looks like the guards marched a prisoner into the relay.";
const PLATE="A pressure plate is connected to the wall slits. The side ledge avoids it.";
const HALT="You halt at a hidden pressure plate. The side ledge avoids it.";
const MAINTENANCE="A relay diagram marks a maintenance entrance into the bell chamber.";
const GUARDS_YIELD="The guards lower their spears and hand over the gate key.";
const JAMMED="The lock jams. You can still break the gate.";
const COURIER="The rescued courier testifies that Vark is containing a dangerous force, not ringing the bell to summon an army.";
const SEAL_TRANSFER="Vark studies the courier’s testimony, then nods. Together, you transfer the seal without breaking its ward.";
export function alertWatch(s:Save,cause:"chain"|"guard"){
 if(s.flags.alarm)return;
 s.flags.alarm=true;
 record(s,cause==="chain"?"A whistle answers the clatter of the chain. “Alarm!” a voice calls. “To the bell!”":"A guard blows a shrill blast on his whistle. “Alarm! To the bell!”","dm",[],"rules",undefined,undefined,undefined,{lead:true});
}
function trap(s:Save,a:Actor,dice:Dice,cross=false){
 const r=damageRoll(dice,6,0,"Pressure plate");
 a.hp=Math.max(0,a.hp-r.total);
 s.flags.trapSpent=true;
 log(s,`The plate drops. A dart strikes ${a.name} for ${r.total} damage. The chain crashes; the mechanism is spent.`,a.id,[r],);
 if(cross&&s.party.some(x=>x.hp>0))enterScene(s,"cookfire");
 alertWatch(s,"chain");
}
/** #66: `how` records which gate option freed the courier, for the chapter recap. Older saves lack it. */
function rescue(s:Save,how:"unlock"|"pick"|"force"){
 s.flags.rescued=true;
 s.flags[`rescue:${how}`]=true;
 fact(s,"courier",COURIER);
 trust(s,"oren","rescue");
}
/** The opponents a Chapter II–VI room's fight spawns. NAU-500 names them before the party commits, so the offer and the fight read the same roster. */
function fightRoster(s:Save):Actor[]{
 if(s.tactical)return encounterEnemies(s.sceneId,enemy('template'),campaignEffects(s.sceneId,s.flags).fewerEnemies,!!s.flags.alarm);
 const room=expeditionRoom(s.sceneId)!,level=s.level??1;
 const roster=Array.from({length:(room.enemy==='vark'?2:3)-campaignEffects(s.sceneId,s.flags).fewerEnemies},(_,i)=>({...enemy(`exp-${i}`),name:room.enemy==='vark'?(i===0?'Resonant guardian':'Bound sentry'):room.enemy==='skeleton'?'Bound skeleton':room.enemy==='slime'?'Luminous slime':room.enemy==='spider'?'Cavern spider':'Goblin defender',classId:i&&room.enemy==='vark'?'skeleton':room.enemy,hp:10+level*3+(room.enemy==='vark'&&i===0?12:0),
  maxHp:10+level*3+(room.enemy==='vark'&&i===0?12:0),defense:11+Math.floor(level/3),attributes:{might:2+Math.floor(level/3),agility:1,insight:0,presence:0},position:[(i-1)*2,2]as[number,number]}));
 if(s.chime)nameDefenders(room,roster);
 return roster;
}
function startCombat(s:Save,dice:Dice,advantage=false){
 s.mode="combat";
 s.enemies=s.sceneId==="cookfire"?[enemy("guard-1"),enemy("guard-2")]:[enemy("vark",true),enemy("sentry-1"),...(s.flags.alarm?[enemy("sentry-2")]:[]),];
 if(s.tactical||expeditionRoom(s.sceneId))s.enemies=fightRoster(s);
 if(s.tactical){ if(!s.enemies.length)throw new GameError(422,'NO_ENCOUNTER','There is no fight to start in this room.'); startTacticalCombat(s,dice,advantage); return; }
 const rolls=[...s.party,...s.enemies].map((a)=>{
  const r=rollD20(dice,a.attributes.agility,"Initiative",advantage&&a.side==="party",);
  log(s,`${a.name} rolls initiative ${r.total}.`,a.id,[r]);
  return{a,total:r.total};
 }).sort((a,b)=>b.total-a.total||b.a.attributes.agility-a.a.attributes.agility||a.a.id.localeCompare(b.a.id),);
 s.turnIndex=0;
 s.turn={actorId:rolls[0]!.a.id,order:rolls.map((x)=>x.a.id),round:1,movementM:6,actionRemaining:true,};
 log(s,"Combat begins. Movement and one action are available each turn.");
 autoTurns(s,dice);
}
// NAU-497: a missed room check names only the ways forward this room still offers.
const PREPARATION:Record<string,{offered:(s:Save)=>ActionOption[];hint:string}>={
 'archive-2':{offered:inkActions,hint:'Steadying the lantern may still let the apprentice leave without a check.'},
 'archive-3':{offered:indexActions,hint:'Completing the catalogue may still name the witness without a check.'},
 'archive-4':{offered:infirmaryActions,hint:'Draining the pocket safely may still free the medic without a check.'},
};
/** Hinted only while a preparation step is on offer right now, so a downed hero or a finished preparation never promises one. */
function preparation(s:Save,prefix:string){const p=PREPARATION[prefix];return p?.offered(s).length?p.hint:undefined;}
function roomRecovery(s:Save,prefix:string){
 const fight=!s.flags[`${prefix}:defendersDefeated`]&&(!s.tactical||!!CURATED_ENCOUNTERS[prefix]),prep=preparation(s,prefix);
 const door=doorAtStake(s,prefix)?' '+HEART_DOOR.missed+(fight?' '+HEART_DOOR.fight:''):'';
 return (prep?`${prep} You can also ${fight?'confront the defenders or ':''}choose the alternative.`:`You can choose the alternative${fight?' or confront the defenders':''}.`)+door;
}
function allActors(s:Save){ return[...s.party,...s.enemies]; }
export function finishCheck(s:Save){
 if(s.party.every((a)=>a.hp===0)){ s.mode="defeat"; s.turn=null; log(s,"The party falls. The story can resume from an earlier moment."); return true; }
 if(s.enemies.every((a)=>a.hp===0)){
  awardExperience(s,`encounter:${s.sceneId}`);
  s.mode="explore";
  s.turn=null;
  s.party.forEach((a)=>{
   a.guard=false;
   a.aim=false;
  });
  if(expeditionRoom(s.sceneId)){
   s.flags[`${s.sceneId}:defendersDefeated`]=true;
   fact(s,`victory:${s.sceneId}`,fightAftermath(s,s.sceneId,s.enemies));
  }else if(s.sceneId==="cookfire"){
   s.flags.passage=true;
   s.flags.guardsDefeated=true;
   s.inventory.guardKey=true;
   log(s,"The guards fall. You recover a prison key. Scrit flees deeper into the relay.",);
  }else{ sealHandoff(s); enterScene(s,"aftermath"); }
  return true;
 }
 return false;
}
/** STORY_BIBLE A-2: whoever still stands takes the brace's weight on the story page. It names no last enemy, Vark's fate or the seal's keeper. */
function sealHandoff(s:Save){
 const holder=s.party.find((a)=>a.id==="hero"&&a.hp>0)??s.party.find((a)=>a.hp>0)!;
 log(s,`No one is holding the brace now, and the ring beneath the bell starts to lift. ${holder.id==="hero"?"You set both hands on the brace and take its weight.":`${holder.name} sets both hands on the brace and takes its weight.`} The hum under the floor sinks back into the stone.`,holder.id,[],"authored");
 present(s,holder.id);
}
function nextTurn(s:Save){
 if(!s.turn)return;
 const t=s.turn;
 s.turnIndex=(s.turnIndex+1)%t.order.length;
 if(s.turnIndex===0)t.round++;
 t.actorId=t.order[s.turnIndex]!;
 t.actionRemaining=true;
 t.movementM=6;
 const a=allActors(s).find((x)=>x.id===t.actorId);
 if(a)a.guard=false;
}
const strikeAttribute=(a:Actor)=>a.classId==="scout"?"agility":a.classId==="adept"||a.classId==="cleric"?"insight":"might";
/** Echo Rules attack odds: the same modifier, defense and Aim advantage `strike()` rolls; a natural 20 hits and a natural 1 misses. */
function strikeCheck(a:Actor,b:Actor):PublicCheck{
 const attribute=strikeAttribute(a),value=a.attributes[attribute];
 return{dc:b.defense+(b.guard?2:0),attribute:"attack",modifier:value,parts:[{label:titled(attribute),value}],...(a.aim?{advantage:"Aim"}:{}),critOn:20};
}
function strike(s:Save,a:Actor,b:Actor,dice:Dice){
 const modifier=a.attributes[strikeAttribute(a)];
 const sides=a.classId==="guardian"||a.classId==="vark"?8:a.classId==="goblin"?4:6;
 const result=attackRoll(dice,modifier,b.defense+(b.guard?2:0),sides,a.aim,a.classId==="goblin"?1:a.classId==="vark"?2:modifier,);
 const aimed=a.aim,armorClass=b.defense+(b.guard?2:0);
 a.aim=false;
 b.hp=Math.max(0,b.hp-result.damage);
 log(s,`${a.name} attacks ${b.name}: ${result.hit?`${result.damage} damage${b.hp===0?"; downed":""}` :"miss"}.`,a.id,result.rolls,"rules",undefined,undefined,{prose:attackProse(a,b,result.hit,result.hit&&b.hp===0),check:outcomeCheck("attack",a.id,"attack",result.rolls[0]!,armorClass,result.hit,{targetId:b.id,critical:result.rolls[0]!.kept===20,advantage:aimed})},);
}
function heal(s:Save,a:Actor,b:Actor,dice:Dice,potion=false){
 const r=damageRoll(dice,6,2,potion?"Healing potion":"Healing");
 const before=b.hp;
 b.hp=Math.min(b.maxHp,b.hp+r.total);
 if(potion)a.potions--;else a.focus--;
 log(s,`${a.name} restores ${b.hp-before} health to ${b.name}.`,a.id,[r]);
}
function moveToward(a:Actor,b:Actor,max=6,stop=1.2){ const d=distance(a,b); if(d<=stop)return; const travel=Math.min(max,d-stop); a.position=[a.position[0]+((b.position[0]-a.position[0])/d)*travel,a.position[1]+((b.position[1]-a.position[1])/d)*travel,]; }
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 52, limit 40); shrink it, never grow it
function autoTurns(s:Save,dice:Dice,skipHero=false){
 let turns=0;
 while(s.mode==="combat"&&s.turn&&turns++<100){
  if(finishCheck(s))return;
  const a=allActors(s).find((x)=>x.id===s.turn!.actorId)!;
  if(a.id==="hero"&&!skipHero)return;
  skipHero=false;
  if(a.hp>0){
   if(a.side==="party"&&a.id!=="hero"&&s.flags.retreatRequested){
    const exit={...a,position:[a.id==="mira"?-1:1,-3]as[number,number],};
    moveToward(a,exit,6,0);
    a.guard=true;
    log(s,`${a.name} moves toward the exit and guards.`,a.id);
    nextTurn(s);
    continue;
   }
   const planned=s.plans?.[a.id];
   if(planned){
    delete s.plans![a.id];
    const[choice,targetId]=planned.split(":");
    const target=allActors(s).find((x)=>x.id===targetId);
    let used=false;
    if(choice==="guard"){
     a.guard=true;
     log(s,`${a.name} chooses to guard.`,a.id,[],"ai");
     used=true;
    }else if(choice==="attack"&&target?.side==="enemy"&&target.hp>0&&distance(a,target)<=companionAttackReach(a)){
     moveToward(a,target,6,a.classId==="scout"?7:1.2);
     strike(s,a,target,dice);
     used=true;
    }else if(choice==="heal"&&a.classId==="guardian"&&a.focus>0&&target?.side==="party"&&target.hp<target.maxHp&&distance(a,target)<=companionHealReach){ moveToward(a,target); heal(s,a,target,dice); used=true; }
    if(used){
     log(s,`${a.name} followed an AI-selected legal action.`,a.id);
     if(finishCheck(s))return;
     nextTurn(s);
     continue;
    }
    log(s,`${a.name}'s planned target changed; using a legal tactical fallback.`,a.id,);
   }
   const foes=(a.side==="party"?s.enemies:s.party).filter((x)=>x.hp>0,);
   const target=foes.sort((x,y)=>x.hp-y.hp||x.id.localeCompare(y.id),)[0]!;
   const hurt=s.party.filter((x)=>x.hp<x.maxHp/2).sort((x,y)=>x.hp-y.hp||x.id.localeCompare(y.id))[0];
   if(a.id==="oren"&&a.focus>0&&hurt){
    moveToward(a,hurt);
    if(distance(a,hurt)<=1.5)heal(s,a,hurt,dice);else{
     a.guard=true;
     log(s,`${a.name} guards while closing in.`,a.id);
    }
   }else{
    if(a.classId==="guardian"||a.classId==="skeleton"||a.classId==="slime"||a.classId==="spider"||a.classId==="goblin"||a.classId==="vark")moveToward(a,target);else if(distance(a,target)>8)moveToward(a,target,6,7);
    if(distance(a,target)<=(a.classId==="scout"||(a.classId==="adept"||a.classId==="cleric")?8:1.5))strike(s,a,target,dice);else{
     a.guard=true;
     log(s,`${a.name} guards.`,a.id);
    }
   }
  }
  if(finishCheck(s))return;
  nextTurn(s);
  if(s.turn?.actorId==="hero"&&s.party[0]!.hp===0)return;
 }
 if(turns>=100)throw new GameError(500,"TURN_LIMIT","Combat could not advance safely.");
}
export function applyAction(original:Save,id:string,dice:Dice):Save{
 const result=resolveAction(original,id,dice);
 if(result.logistics&&id!=='camp:short'&&!id.startsWith('camp:hitdie:'))delete result.logistics.shortRestScene;
 updateQuests(result,original);
 // Resolution helpers commit before post-action quest/loot hooks run. Stamp all
 // newly emitted records at this boundary so no reward leaks into the next turn.
 const existing=new Set(original.logs.map(entry=>entry.id));
 for(const entry of result.logs)if(!existing.has(entry.id))entry.revision=result.revision;
 for(const frame of result.presentation??[])if(!existing.has(frame.log.id))frame.log.revision=result.revision;
 return result;
}
const PREFIX_RESOLVERS:ReadonlyArray<readonly[string,(s:Save,id:string,dice:Dice)=>Save]>=[['ink:',resolveInk],['courier:',resolveCourier],['infirmary:',resolveInfirmary],['index:',resolveIndex],['scrit:',resolveScrit],['parley:',resolveParley],['counterweight:',resolveCounterweight],['checkin:',resolveCheckIn],['recover:',resolveExplorationHealing],['side:',resolveSide],['quest:',
declineQuest],];
function finishCampaign(s:Save){s.mode='complete';s.ending=endingText(s);log(s,'The descent is complete. Your choices remain in the journal.','dm',[],'authored');}
function resolveAction(original:Save,id:string,dice:Dice):Save{
 if(id.startsWith('chime:')||chimeStage(original)!=='road')return resolveChime(original,id,dice,s=>publicSave(s).scene.description,finishCampaign);
 for(const[prefix,resolve]of PREFIX_RESOLVERS)if(id.startsWith(prefix))return resolve(original,id,dice);
 if(original.tactical&&id.startsWith('advance:'))return applyAdvancement(original,id);
 if(original.tactical&&(id.startsWith('gear:')||id.startsWith('camp:')))return applyLogistics(original,id,dice);
 if(original.tactical&&original.mode==='combat')return applyTactical(original,id,dice);
 const result=applyLegacyAction(original,id,dice);
 grantLogisticsLoot(result,original);
 if(result.tactical&&result.mode!=='combat')for(const actor of result.party){
  const c=result.tactical.actors[actor.id];
  if(c.dead)actor.hp=0;
  c.hp=actor.hp;
  c.maxHp=actor.maxHp;
  if(c.hp>0)c.death={successes:0,failures:0,stable:false};
  if(c.hp===0)c.concentration=null;
  if(id==='rest'||id==='exp_rest'||id==='continue_campaign'){ c.slots=[...c.maxSlots]; c.hitDice=c.level; restoreClassResources(c); }
 }
 return result;
}
/** A successful skill check is credited with the XP its consequence earned in the same action, on the journal entry and its playback frame. */
function creditCheckXp(s:Save,original:Save){
 const xp=(s.xp??0)-(original.xp??0),existing=new Set(original.logs.map((entry)=>entry.id));
 const checks=s.logs.filter((entry)=>entry.check?.kind==="check"&&!existing.has(entry.id));
 if(xp<=0||checks.length!==1||!checks[0]!.check!.success)return;
 for(const entry of[checks[0]!,...(s.presentation??[]).filter((frame)=>frame.log.id===checks[0]!.id).map((frame)=>frame.log)])entry.check!.xp=xp;
}
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 147, limit 40); shrink it, never grow it
function applyLegacyAction(original:Save,id:string,dice:Dice):Save{
 const s=structuredClone(original);
 s.presentation=[];
 const option=legalActions(s).find((x)=>x.id===id);
 if(!option)throw new GameError(422,"ILLEGAL_ACTION","That action is not available in the current state.",);
 const h=s.party[0]!;
 const f=s.flags;
 const[kind,actorId]=id.split(":");
 const a=s.party.find((x)=>x.id===actorId)??h;
 const leader=s.party.find((x)=>x.hp>0)??h;
 if(kind==='bond_begin'){ const story=COMPANION_STORIES.find(story=>story.id===actorId)!; s.companionStoryId=story.id; log(s,bondOpening(s,story),story.speaker,[],'authored'); return stamp(s); }
 if(kind==='bond_reply'){
  const story=COMPANION_STORIES.find(story=>story.id===s.companionStoryId)!;
  const choice=Number(actorId)as 0|1;
  log(s,story.responses[choice].label,'hero',[],'authored');
  log(s,bondAnswer(s,story,choice),story.speaker,[],'authored');
  s.flags[`bond:${story.id}`]=true;
  s.companionStoryId=null;
  s.relationships[story.speaker]=Math.min(20,s.relationships[story.speaker]+1);
  const member=s.party.find(member=>member.id===story.speaker)!;
  if(story.speaker==='mira'){
   member.maxHp+=2;
   member.hp+=2;
  }else{ member.maxFocus++; member.focus++; }
  s.facts.push({id:`bond:${story.id}`,text:heroNamed(s,story.memory[choice])});
  log(s,story.speaker==='mira'?`${member.name} gains Steady Nerves: +2 maximum health from your strengthened bond.`:`${member.name} gains Shared Resolve: +1 maximum focus from your strengthened bond.`,story.speaker);
  return stamp(s);
 }
 if(kind==='continue_campaign'){
  s.ending=null;
  enterScene(s,'archive-1');
  s.party.forEach(member=>{
   member.hp=member.maxHp;
   member.focus=member.maxFocus;
  });
 }else if(kind.startsWith('exp_')){
  const room=playedRoom(s,s.sceneId)!;
  const prefix=s.sceneId;
  approachTarget(s,option);
  if(kind==='exp_ally'){
   const help=availableConsequences(s).find(c=>c.id===actorId)!,[story,spent]=help.effect==='preparation'?preparationResult(s,prefix,help.result,help.eases):[help.result];
   f[`aid:${help.id}`]=true;
   const supplies=help.effect==='supplies'?gainPotions(s,s.party.length,{each:true}):undefined;
   if(help.effect==='healing')s.party.forEach(member=>member.hp=member.maxHp);
   fact(s,'consequence:'+help.id,story);
   if(spent){s.facts.find(x=>x.id==='consequence:'+help.id)!.text+=' '+spent;log(s,spent);}
   if(supplies?.left)log(s,leftBehind(supplies.given));
  }else if(kind==='exp_evidence'){
   const{dc,actor}=evidenceCheck(s),r=rollD20(dice,expeditionTerms(s,actor!,'insight',false).modifier,'Examine the evidence'),success=r.total>=dc,clue=success?room.clue:partialClue(room.clue);
   f[`${prefix}:evidence`]=true;
   if(!success)f[`${prefix}:evidenceMissed`]=true;
   log(s,`${actor!.name}: Examine the evidence ${success?'succeeded':'failed'} (${r.total} vs DC ${dc}).`,actor!.id,[r],'rules',undefined,undefined,{prose:clue,check:outcomeCheck('check',actor!.id,'insight',r,dc,success)});
   fact(s,`evidence:${prefix}`,clue);
  }else if(kind==='exp_talk'){
   f[`${prefix}:talk`]=true;
   log(s,room.voice,roomSpeaker(room),[],'authored');
  }else if(kind==='exp_supplies'){
   f[`${prefix}:supplies`]=true;
   collectExpeditionSupplies(s);
  }else if(kind==='exp_rest'){
   f[`${prefix}:rest`]=true;
   s.party.forEach(member=>{
    member.hp=member.maxHp;
    member.focus=member.maxFocus;
   });
   log(s,'The party shares a sheltered rest. Health and focus are restored.');
  }else if(kind==='exp_fight')startCombat(s,dice);else if(kind==='exp_choice'){
   const choice=Number(actorId)as 0|1;
   let success=true,roller=h;
   if(choice===0&&!f[`${prefix}:defendersDefeated`]&&!(prefix==='archive-3'&&f['index:solved'])&&!infirmaryPrepared(s)&&!inkPrepared(s)){
    f[`${prefix}:tried`]=true;
    roller=roomRoller(s,room.challenge)!;
    const terms=expeditionTerms(s,roller,room.challenge);
    const r=rollD20(dice,terms.modifier,room.choice[0],terms.advantage);
    const dc=option.check!.dc;
    success=r.total>=dc;
    log(s,`${roller.name}: ${room.choice[0]} ${success?'succeeded':'failed'} (${r.total} vs DC ${dc}).`,roller.id,[r],'rules',undefined,undefined,{prose:success?room.outcomes[choice]:'The attempt fails.',
     check:outcomeCheck('check',roller.id,room.challenge,r,dc,success,{advantage:terms.advantage})});
   }
   if(success){
    // NAU-496: judged before this choice is recorded, because a recorded choice that uncovers the fact also counts as knowing it.
    const found=uncovered(s,prefix,choice);
    recordCompany(s);
    f[`${prefix}:resolved`]=true;
    f[`${prefix}:choice:${choice}`]=true;
    fact(s,`decision:${prefix}`,choice===0&&inkPrepared(s)?INK_RESCUE:choice===0&&infirmaryPrepared(s)?PREPARED_RESCUE:room.outcomes[choice]);
    // NAU-496: what the action uncovered when the party had not found it, after the recorded outcome so it keeps its narration.
    if(found)log(s,found,'dm',[],'authored');
    awardExperience(s,`room:${prefix}`);
    if(choice===0&&!f[`xp:encounter:${prefix}`]&&(!s.tactical||CURATED_ENCOUNTERS[prefix]))awardExperience(s,`resolution:${prefix}`);
    const won=CHOICE_TRUST[prefix]?.[choice];if(won)s.relationships[won]=Math.min(20,s.relationships[won]+1);
    // The journal keeps the handoff for the chapter recap; the line itself is logged once, in the speaker's own voice.
    const handoff=stoneHandoff(s,prefix);if(handoff){log(s,handoff.text,handoff.speaker,[],handoff.speaker==='dm'?'rules':'authored');if(!s.facts.some(x=>x.id===`handoff:${prefix}`))s.facts.push({id:`handoff:${prefix}`,text:handoff.text});}
    const lamp=lampHandoff(prefix,choice);if(lamp)log(s,lamp,'dm',[],'authored');
    const letters=lettersPayoff(s,prefix,choice);if(letters)log(s,letters,'dm',[],'authored');
    // NAU-494: who goes up from the survey camp or the rootlift, after the recorded outcome and the letters.
    const up=firstGroupUp(s,prefix,choice)??lastCageUp(s,prefix,choice);if(up)log(s,up,'dm',[],'authored');
    // NAU-491: what the witnesses left, after the recorded outcome and any stone handoff.
    const testimony=testimonyAfter(s,prefix,choice);if(testimony)log(s,testimony,'dm',[],'authored');
    // NAU-495: the stones stay still whichever way the refectory's rule was set aside, after the recorded outcome.
    const refectory=refectoryAfter(s,prefix,choice);if(refectory)log(s,refectory,'dm',[],'authored');
    // NAU-506: a working watch is not a closed circuit, after the recorded outcome so it keeps its narration.
    if(choice===1&&doorAtStake(s,prefix))log(s,HEART_DOOR.watched,'dm',[],'authored');
   }else{
    const r=damageRoll(dice,6,0,'Setback');
    const before=roller.hp;roller.hp=Math.max(1,roller.hp-r.total);const lost=before-roller.hp;
    log(s,`${lost?`The attempt costs ${roller.id==='hero'?'':`${roller.name} `}${lost} health.`:`The attempt leaves ${roller.id==='hero'?'you':roller.name} shaken but standing.`} ${roomRecovery(s,prefix)}`,roller.id,[r]);
   }
  }else if(kind==='exp_next'){
   if(s.chime&&offeredLetter(s))(s.chime.post??={}).closed=true;
   const next=EXPEDITION[EXPEDITION.findIndex(r=>r.id===s.sceneId)+1];
   if(next){
    enterScene(s,next.id);
    // NAU-488: its own line after the room page, so the landing keeps its recorded narration. Forward entry only, never on a retreat.
    const boatless=next.id==='archive-8'?lostBoat(s):undefined;if(boatless)record(s,boatless,"dm",[],"authored");
    // NAU-525: a companion's line after the room page and any lost-boat line, so the landing keeps its recorded narration.
    const answer=ferryAnswer(s);if(answer)record(s,answer.text,answer.speaker,[],"authored");
    // NAU-490: what led the party to the glassblower, after the stall's recorded page.
    if(next.id==='market-2')record(s,stallTrail(s),"dm",[],"authored");
    // NAU-491: what the troupe can read, after the theatre's recorded page. Forward entry only.
    const reading=next.id==='market-5'?theatreReading(s):undefined;if(reading)record(s,reading,"dm",[],"authored");
    if(next.id==='depth-2'){
     const brace=s.flags.negotiated?'He helped us take the weight.':s.flags['vark:negotiate']?'He refused our terms. We fought for the brace.':'We fought him for the brace.';
     record(s,`You tell the guards, “The seal held. We left Vark alive. ${brace}”`,"dm",[],"authored",undefined,undefined,undefined,{lead:true});
     record(s,watchArrival(s),"dm",[],"authored");
    }
    // NAU-493: the furnace still works at the gate, and the engineer's discovery follows the well. In the Chime the gate page waits until the crossing is left.
    const furnace=chimeStage(s)==='road'?furnaceArrival(s):undefined;if(furnace)record(s,furnace,"dm",[],"authored");
   }else finishCampaign(s);
  }
  creditCheckXp(s,original);
  return stamp(s);
 }else if(s.mode==="explore")approachTarget(s,option);
 if(kind==="continue_campaign"){ return stamp(s); }
 if(s.mode==="combat"){
  if(kind==="regroup"){
   s.flags.retreatRequested=true;
   log(s,"The party prepares to retreat. Companions will move to the entrance on their next turns.",);
  }else if(kind==="cancel_regroup"){
   delete s.flags.retreatRequested;
   log(s,"The party resumes its normal tactics.");
  }else if(kind==="attack"){
   strike(s,h,s.enemies.find((e)=>e.id===actorId)!,dice);
   s.turn!.actionRemaining=false;
   finishCheck(s);
  }else if(kind==="heal"){
   heal(s,h,s.party.find((e)=>e.id===actorId)!,dice);
   s.turn!.actionRemaining=false;
  }else if(kind==="potion"){
   heal(s,h,h,dice,true);
   s.turn!.actionRemaining=false;
  }else if(kind==="guard"){
   h.guard=true;
   s.turn!.actionRemaining=false;
   log(s,`${h.name} guards (+2 Defense).`,"hero");
  }else if(kind==="aim"){
   h.aim=true;
   s.turn!.actionRemaining=false;
   log(s,`${h.name} aims. The next attack has advantage.`,"hero");
  }else if(kind==="run"){
   s.turn!.movementM+=6;
   s.turn!.actionRemaining=false;
   log(s,`${h.name} runs: ${feetFromMetres(6)} ft of extra movement.`,"hero");
  }else if(kind==="move"){
   const pos=movementAnchors(s).find((x)=>x[0]===actorId)![1];
   s.turn!.movementM-=Math.hypot(pos[0]-h.position[0],pos[1]-h.position[1],);
   h.position=pos;
   log(s,`${h.name} moves to ${option.label.toLowerCase().replace("move to the ","")}.`,"hero",);
  }else if(kind==="end_turn"||kind==="continue"){
   nextTurn(s);
   autoTurns(s,dice);
  }else if(kind==="retreat"){
   s.party.forEach((x)=>{
    if(x.hp===0)x.hp=1;
   });
   enterScene(s,expeditionRoom(s.sceneId)?s.sceneId:s.sceneId==="cookfire"?"hall":"prison");
   log(s,"The party retreats and recovers its downed members.");
  }
 }else if(kind==="loot_cache"){
  s.flags[`cache:${s.sceneId}`]=true;
  const{left}=gainPotions(s,1,{first:h.id});
  log(s,left?`You find a sealed healing potion in the chest. ${leftBehind(0,true)}`:"You find a sealed healing potion in the chest.");
 }else if(kind==="campheal")heal(s,a,s.party.find((x)=>x.id===id.split(":")[2])!,dice);else if(kind==="potion")heal(s,h,h,dice,true);else switch(s.sceneId){case"approach":
  if(kind==="tracks"){
   s.attempts.push(id);
   if(check(s,dice,a,"insight",option.check!.dc,"inspect","Read the tracks",{pass:CAPTIVES,fail:"The trampled mud keeps its secrets."})){ f.tracks=true; fact(s,"captives",CAPTIVES); }
  }else if(kind==="rest"){
   s.party.forEach((a)=>{
    a.rations--;
    a.hp=a.maxHp;
    a.focus=a.maxFocus;
   });
   s.ticks+=2;
   f.rested=true;
   log(s,"You share a meal and rest. Everyone recovers health and focus.",);
  }else enterScene(s,"hall");
  break;
  case"hall":
  if(kind==="inspect"){
   s.attempts.push(id);
   if(check(s,dice,a,"insight",option.check!.dc,"inspect","Inspect the floor",{pass:PLATE,fail:"The dusty flagstones give nothing away."})){ f.plate=true; fact(s,"plate",PLATE); }
  }else if(kind==="chain"){
   s.attempts.push(id);
   if(check(s,dice,a,"insight",10,"inspect","Study the chain",{pass:MAINTENANCE,fail:"The chain’s purpose stays unclear."})){ f.maintenance=true; fact(s,"maintenance",MAINTENANCE); }
  }else if(kind==="disarm"){
   s.attempts.push(id);
   if(check(s,dice,a,"agility",13,"disarm","Disarm the plate",{pass:"The counterweight settles. The plate is safe.",fail:trapProse(a)})){
    f.trapSpent=true;
    trust(s,"mira","trap");
    log(s,"The counterweight settles. The plate is safe.");
   }else trap(s,a,dice);
  }else if(kind==="ledge"){
   s.ticks+=4;
   trust(s,"mira","warning");
   enterScene(s,"cookfire");
  }else if(kind==="cautious"&&canHaltInHall(s)){
   f.cautionTried=true;
   s.ticks+=2;
   if(check(s,dice,leader,"insight",13,"inspect","Cautious crossing",{pass:HALT,fail:trapProse(leader)},)){
    f.plate=true;
    fact(s,"plate",HALT);
   }else trap(s,leader,dice,true);
  }else{
   s.ticks+=kind==="quick"?1:2;
   // Only an unobserved plate fires on a careful crossing; a marked one is stepped around.
   if(!f.trapSpent&&!(kind==="cautious"&&f.plate))trap(s,leader,dice,true);
   else{
    if(!f.trapSpent)log(s,"You step around the marked pressure plate and cross the hall.");
    enterScene(s,"cookfire");
   }
  }
  break;
  case"cookfire":
  if(kind==="offer"){
   const alreadyHasKey=s.inventory.guardKey;
   s.party.find((x)=>x.rations>0)!.rations--;
   f.fed=true;
   f.passage=true;
   f.sealKnowledge=true;
   s.inventory.guardKey=true;
   fact(s,"seal-purpose","Scrit explains: the resonance seal suppresses a hungry force beneath the relay. Removing it carelessly would release that force.",);
   log(s,alreadyHasKey?"Scrit divides the ration around the fire. “You have the courier’s key. Tell Vark we can still choose better.”":"Scrit takes the ration, then offers a key. “The courier is through there. Tell Vark we can still choose better.”","scrit",[],"authored",);
   trust(s,"oren","scrit");
  }else if(kind==="persuade"){
   if(check(s,dice,h,"presence",13,"persuade","Persuade the guards",{pass:GUARDS_YIELD,fail:"The guards keep their spears level and refuse you."})){
    f.passage=true;
    s.inventory.guardKey=true;
    log(s,GUARDS_YIELD);
   }else{ f.persuadeFailed=true; alertWatch(s,"guard"); }
  }else if(kind==="distract"){
   f.distractTried=true;
   f.guardsDistracted=false;
   const decoy=s.party.find(member=>member.id===option.actorId)!;
   const pass=(decoy.id==="hero"?"You knock":decoy.name+" knocks")+" a pot into the fire. You slip past while the guards stamp out the sparks.";
   if(check(s,dice,decoy,"agility",13,"distract","Distract the guards",{pass,fail:"The guards do not take the bait."})){
    f.passage=true;
    f.guardsDistracted=true;
    log(s,pass,decoy.id,[],"authored");
   }else alertWatch(s,"guard");
  }else if(kind==="scrit-talk"){
   f.scritTalk=true;
   log(s,f.fed?"“Caravans stopped. Everyone blames us,” Scrit says. “Thank you for sharing your food. Maybe you will hear our side before you meet Vark.”":"“Caravans stopped. Everyone blames us,” Scrit says. “I just want my people to eat. Can you spare a ration?”","scrit",[],"authored",);
  }else if(kind==="fight")startCombat(s,dice);else{
   enterScene(s,"prison");
   record(s,"The drivers refused to cross the ridge once the road started humming. Vark took their flour and lamp oil for the watch. Nobody agreed to that.","courier",[],"authored");
  }
  break;
  case"prison":
  if(kind==="unlock")rescue(s,"unlock");else if(kind==="pick"){
   f.pickTried=true;
   if(check(s,dice,chapterRoller(s,"agility","pick")!,"agility",13,"pick","Pick the gate",{pass:COURIER,fail:JAMMED}))rescue(s,"pick");else{ s.ticks++; log(s,JAMMED); }
  }else if(kind==="force"){
   s.ticks++;
   log(s,f.alarm?"The gate breaks with a ringing crash.":"The gate breaks with a ringing crash. The bell chamber is alerted.",);
   f.alarm=true;
   rescue(s,"force");
  }else if(kind==="ledger"){
   s.inventory.ledger=true;
   fact(s,"ledger","The ledger accounts for the missing caravan stores: flour, lamp oil and watch rations, signed over to Vark’s watch at the bell on credit nobody gave. Its last entry points to the Drowned Archive beyond the relay: the next destination.",);
  }else enterScene(s,"bell");
  break;
  case"bell":
  // #66: which approach to Vark the party took, for the chapter recap. Older saves lack it.
  f[`vark:${kind}`]=true;
  if(kind==="negotiate"){
   if(check(s,dice,h,"presence",parleyDC(s),"persuade","Negotiate the seal transfer",{pass:SEAL_TRANSFER,fail:"Vark refuses the bargain and will not hear it again. Weapons come up."},)){
    f.negotiated=true;
    trust(s,"oren","vark");
    log(s,SEAL_TRANSFER,"dm",[],"authored",);
    enterScene(s,"aftermath");
   }else startCombat(s,dice);
  }else{
   if(kind==="maintenance"){
    log(s,"You step back over the threshold and slip behind the gears in the west wall. As you file out on the sentry’s flank, he wheels to face you.","dm",[],"authored");
    present(s,"dm",[-1.8,.5]);
   }
   startCombat(s,dice,kind==="maintenance");
  }
  break;
  case"aftermath":
  s.mode="complete";
  s.inventory.seal=kind==="secure";
  s.ending=kind==="secure"?"The Keepers of the Bell":"A Promise Shared";
  const read=s.inventory.ledger;
  log(s,kind==="secure"?(!living(s,'mira')||!living(s,'oren')?"You secure the resonance seal. Beneath your feet, the stairs lead down.":read?"You secure the resonance seal. Mira studies the ledger while Oren checks on the survivors. Beneath your feet, the road to the Drowned Archive waits.":"You secure the resonance seal. Mira listens at the deeper door for water far below while Oren checks on the survivors. Beneath your feet, the stairs lead down.")+" The first adventure is complete.":"Scrit accepts the watch with both hands. “We will keep it quiet,” he promises. "+(read?"Your party follows the ledger down to the Drowned Archive, leaving Scrit as guardian.":"Your party takes the stairs below, leaving a former enemy as the relay’s guardian.")+" The first adventure is complete.",
  "dm",[],"authored",);
  break;
 }
 if(s.party.every((x)=>x.hp<=0)){ s.mode="defeat"; s.turn=null; log(s,"The party falls. Restore a checkpoint to continue."); }
 creditCheckXp(s,original);
 return stamp(s);
}
