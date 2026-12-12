import {SIDE_ADVENTURES,sideNextMeeting} from './side-adventures.js';
import {canSpeakToScrit} from './scrit-inquiry.js';
import {EXPEDITION} from '../shared/campaign.js';
import type {QuestProgress} from '../shared/quests.js';
import type {ActionOption} from '../shared/types.js';
import {resolveOffered,log,type Save} from './game.js';

const opening=['approach','hall','cookfire','prison','bell','aftermath'];
const position=(s:Save)=>opening.includes(s.sceneId)?opening.indexOf(s.sceneId):6+EXPEDITION.findIndex(r=>r.id===s.sceneId);
type Definition={id:string;title:string;chapter:number;kind:'main'|'side';start:number;end:number;steps:{label:string;test:(s:Save)=>boolean;until?:number}[]};
const flag=(key:string)=>(s:Save)=>!!s.flags[key];
const reached=(n:number)=>(s:Save)=>position(s)>=n;
const step=(label:string,test:(s:Save)=>boolean,until?:number)=>({label,test,until});
const openingQuests:Definition[]=[
 {id:'relay-road',title:'The road beneath Briarwatch',chapter:1,kind:'main',start:0,end:1,steps:[step('Enter the abandoned relay',reached(1)),step('Find a route across the counterweight hall',reached(2))]},
 {id:'relay-courier',title:'A voice behind iron',chapter:1,kind:'main',start:2,end:3,steps:[step('Resolve the goblin passage',s=>!!s.flags.passage||position(s)>2),step('Free the captive courier',flag('rescued'))]},
 {id:'relay-seal',title:'Who keeps the bell?',chapter:1,kind:'main',start:4,end:5,steps:[step('Resolve the confrontation with Vark',reached(5)),step('Decide who will guard the seal',s=>position(s)>5||s.sceneId==='aftermath'&&s.mode==='complete')]},
 {id:'relay-trail',title:'A trail worth following',chapter:1,kind:'side',start:0,end:1,steps:[step('Read the captive tracks outside',flag('tracks'),0),step('Study the relay maintenance diagram',flag('maintenance'))]},
 {id:'relay-mercy',title:'More than enemies',chapter:1,kind:'side',start:2,end:3,steps:[step('Hear Scrit’s account',flag('scritTalk'),2),step('Share a ration with Scrit',flag('fed'),2),step('Free the courier',flag('rescued'))]},
];
const arcTitles=[
 ['Recover the lost index','Follow the witnesses','Settle the archive’s debt'],
 ['A city under pressure','The price of its warmth','Hold the council to account'],
 ['Find the living prisoners','Break the roots’ hold','Bring the captives home'],
 ['Listen beneath the song','Refuse another sacrifice','Open the final descent'],
 ['Remember why it was built','Reach the last keeper','End the hungry bargain'],
];
const sideTitles=[['Names beneath the water','The cost of remembrance'],['What the market hides','A stage for the truth'],['Voices are not people','A way home for everyone'],['Permission to be heard','Promises freely chosen'],['The founders’ intention','No one remains']];
export const QUESTS:Definition[]=[...openingQuests,...arcTitles.flatMap((titles,c)=>{
 const rooms=EXPEDITION.filter(r=>r.chapter===c+2),offset=6+c*8;
 const mains=titles.map((title,i):Definition=>{const from=[0,3,6][i],to=[2,5,7][i];return{id:`chapter-${c+2}-main-${i+1}`,title,chapter:c+2,kind:'main',start:offset+from,end:offset+to,steps:rooms.slice(from,to+1).map(r=>step(`Resolve ${r.title}`,flag(`${r.id}:resolved`)))};});
 const sides=sideTitles[c].map((title,i):Definition=>{const selected=rooms.slice(i*4,i*4+4);return{id:`chapter-${c+2}-side-${i+1}`,title,chapter:c+2,kind:'side',start:offset+i*4,end:offset+i*4+3,steps:selected.flatMap(r=>[step(`Record evidence in ${r.title}`,flag(`${r.id}:evidence`)),step(`Hear your companions in ${r.title}`,flag(`${r.id}:talk`))])};});
 return [...mains,...sides];
})];

// Read-only projection also supports saves written before quest tracking existed.
// Only encountered arcs are exposed; hidden definitions never enter AI/browser context.
export function questProgress(s:Save):QuestProgress[]{
 const current=position(s);
 return QUESTS.filter(q=>q.start<=current||s.quests?.some(old=>old.id===q.id)).map(q=>{
  const old=s.quests?.find(old=>old.id===q.id);
  const adventure=SIDE_ADVENTURES.find(a=>a.questId===q.id);
  const tasks=adventure?[step(`Accept the request from ${adventure.name}`,flag(`side:${adventure.id}:accepted`)),step(`Investigate in ${EXPEDITION.find(r=>r.id===adventure.investigate)!.title}`,flag(`side:${adventure.id}:evidence`)),step(`Return to ${adventure.name.split(',')[0]} and choose an outcome`,flag(`side:${adventure.id}:done`))]:q.steps;
  const steps=tasks.map(task=>({label:task.label,done:old?.status==='completed'||!!old?.steps.find(previous=>previous.label===task.label)?.done||task.test(s)}));
  const nextMeeting=adventure?sideNextMeeting(s,adventure):undefined;
  const deadline=nextMeeting?6+EXPEDITION.findIndex(room=>room.id===nextMeeting):Math.min(q.end,...tasks.filter((_,i)=>!steps[i].done).map(task=>task.until??q.end));
  let status:QuestProgress['status']=old?.status==='declined'?'declined':steps.every(task=>task.done)?'completed':(current>deadline||current===deadline&&s.mode==='complete')?'missed':'active';
  // Some choices close the last opportunity before the party leaves the room.
  if(status==='active'&&q.id==='relay-mercy'&&s.sceneId==='cookfire'&&(!canSpeakToScrit(s)||!s.flags.fed&&!s.party.some(a=>a.rations>0)))status='missed';
  if(status==='active'&&q.id==='relay-trail'&&s.sceneId==='approach'&&!s.flags.tracks&&s.party.every(a=>s.attempts.includes('tracks:'+a.id)))status='missed';
  if(old?.status==='completed'||old?.status==='missed')status=old.status;
  return{id:q.id,title:q.title,chapter:q.chapter,kind:q.kind,status,steps,reward:q.kind==='side'?'2 camp rations · awarded once':'Story XP is awarded by discoveries and encounters.'};
 });
}
/** Only warn about a public objective that is still open and due in this room. */
export function openingQuestLoss(s:Save):string[]{
 if(!s.tactical)return [];
 const here=position(s),quest=openingQuests.find(q=>q.kind==='side'&&q.start<=here&&here<=q.end);
 if(!quest)return [];
 const progress=questProgress(s).find(q=>q.id===quest.id);
 return progress?.status==='active'&&quest.steps.some((step,i)=>(step.until??quest.end)===here&&!progress.steps[i].done)?['the chance to finish '+progress.title]:[];
}
/** A meeting expires on departure. Two possible answers still close just one quest. */
export function expeditionQuestLoss(meetings:ActionOption[]):string[]{
 if(!meetings.length)return [];
 return SIDE_ADVENTURES.filter(a=>meetings.some(option=>option.targetId==='side:'+a.id))
  .map(a=>'the chance to finish '+QUESTS.find(q=>q.id===a.questId)!.title);
}
export function updateQuests(s:Save,previous:Save){
 if(!s.tactical)return;
 const before=questProgress(previous);s.quests=questProgress(s);
 for(const q of s.quests){
  if(q.status!=='completed'||before.find(old=>old.id===q.id)?.status==='completed')continue;
  const rations=q.kind==='side'?2:0;
  if(rations){
   if(s.flags[`quest-reward:${q.id}`])continue;
   s.flags[`quest-reward:${q.id}`]=true;s.party[0].rations+=rations;
  }
  const title=q.title,stop=/[.!?]$/.test(title)?'':'.';
  log(s,`Quest complete: ${title}${stop}`+(rations?' The party secures two camp rations.':''),'dm',[],'rules',undefined,undefined,undefined,{questAward:{title,rations}});
 }
}
export function questActions(s:Save):ActionOption[]{
 if(!s.tactical||s.mode!=='explore'||s.companionStoryId)return[];
 return questProgress(s).filter(q=>q.kind==='side'&&q.status==='active').map(q=>({id:`quest:decline:${q.id}`,label:`Leave “${q.title}” aside`,kind:'quest',description:'You can still follow the main story. You won’t be able to return to this request or earn its two camp rations.',dangerous:true}));
}
export function declineQuest(original:Save,id:string):Save{
 return resolveOffered(original,id,questActions,'QUEST_UNAVAILABLE','That optional quest can no longer be declined.',s=>{
 s.quests=questProgress(s);const q=s.quests.find(q=>q.id===id.slice('quest:decline:'.length))!;q.status='declined';log(s,`You leave aside ${q.title}. The main descent remains open.`);
 });
}
