import {living} from './room-company.js';
import {answerGuest,lessonHelp,meetingActions,projectMeeting,remembers,type PromiseMade} from './chime-guests.js';
import {letterActions,letterHelp,postalHistory,deliverLetter,projectLetter,type PostState} from './chime-post.js';
import {CROSSINGS,FIRST_ROAD,IONE_WATCH,ORIGINS,PLEA,RECKONING,SITES} from './chime-story.js';
import {closes,GameError,log,partyPromises,rationLoss,resolveOffered,sceneTitle,type Save} from './game.js';
import {rollD20,type Dice} from './rules.js';
import {furnaceArrival} from './furnace-trail.js';
import {outcomeCheck} from './outcome.js';
import {modifier,type Ability} from '../shared/curated-rules.js';
import type {ActionOption,Actor,BackgroundId,ClassId,PublicCheck,Scene} from '../shared/types.js';
import type {ChimeSite,ChimeResult,Journey} from '../shared/journey.js';

type Guide='mira'|'oren';
type Visit={site:ChimeSite;guide?:Guide;result:ChimeResult};
type Current={site:ChimeSite;guide?:Guide}&({stage:'site'|'setback'}|{stage:'result';result:ChimeResult});
type Vow='post'|'lamps'|'court'|'house'|'door'|'relay';
/** A completed leg (or a deliberate pass) consumes one crossing. The main scene stays
 * parked at its entrance until the party returns, so no camp, XP or quest can fire twice.
 * `camp` marks that the party has spoken with Nell at the first camp, so the departure from crossing I is told once.
 * `sent` is the revision that left the Return Post with the plea, so the stairs open with it on that page only. */
export interface ChimeState {visits:(Visit|null)[];current?:Current;post?:PostState;vow?:Vow;meeting?:'question'|'reply';promises?:PromiseMade[];camp?:true;sent?:number}
const rescues=(r:ChimeResult)=>r==='people'||r==='both';
const records=(r:ChimeResult)=>r==='proof'||r==='both';
function history(c:ChimeState):Journey['history']{
 const visits=[...c.visits];if(c.current?.stage==='result')visits.push(c.current);
 return visits.map((v,i)=>{
  if(!v)return {chapter:i+1,title:CROSSINGS[i].title,result:'passed',summary:'You kept to the main road.'};
  const site=SITES[v.site],{result}=v;
  return {chapter:i+1,site:v.site,title:site.title,result,summary:result==='both'||result==='lost'?site[result]:site[result][1]};
 });
}
export function tally(c:ChimeState){
 const past=history(c);
 return {history:past,lanterns:Number(c.post?.dispatch==='invitation')+past.filter(v=>v.result!=='passed'&&rescues(v.result)).length,proof:Number(c.post?.dispatch==='record')+past.filter(v=>v.result!=='passed'&&records(v.result)).length};
}
export function chimeStage(s:Save):Journey['stage']{
 const c=s.chime;
 if(!c||s.mode!=='explore'||s.companionStoryId)return 'road';
 if(c.meeting)return c.meeting;
 if(c.post?.stage)return c.post.stage;
 if(c.current)return c.current.stage;
 if(s.sceneId==='depth-8'&&s.flags['depth-8:resolved']&&!c.vow&&c.visits.some(Boolean))return 'vow';
 return CROSSINGS[c.visits.length]?.at===s.sceneId?'fork':'road';
}
/** Testimony shows how to approach this chapter's first obstacle and never stacks on a revisit. */
export function chimeHelp(s:Save,id=s.sceneId){
 if(!s.chime)return 0;
 const visit=s.chime.visits[CROSSINGS.findIndex(c=>c.at===id)];
 return visit&&records(visit.result)?2:Math.max(letterHelp(s,id),lessonHelp(s,id));
}
function callback(c:ChimeState){
 const prev=c.visits.at(-1);if(!prev)return '';
 const site=SITES[prev.site];
 return [rescues(prev.result)&&site.echo[0],records(prev.result)&&site.echo[1]].filter(Boolean).join(' ');
}
const talents:Record<ClassId,{name:string;echo:keyof Actor['attributes'];ability:Ability}>={
 guardian:{name:'Fighter',echo:'might',ability:'strength'},scout:{name:'Rogue',echo:'agility',ability:'dexterity'},
 adept:{name:'Wizard',echo:'insight',ability:'intelligence'},cleric:{name:'Cleric',echo:'presence',ability:'wisdom'},
};
const background:Record<ChimeSite,BackgroundId>={
 belfry:'survivor',post:'envoy',barge:'survivor',press:'delver',kiln:'delver',mint:'envoy',
 orchard:'survivor',switch:'delver',balcony:'envoy',crypt:'delver',hearth:'envoy',foundry:'survivor',
};
const upper=(s:string)=>s[0].toUpperCase()+s.slice(1);
function checkFor(s:Save,site:ChimeSite):PublicCheck{
 const h=s.party[0],talent=talents[h.classId as ClassId],curated=s.tactical?.actors.hero;
 const attribute=curated?talent.ability:talent.echo;
 const parts=[{label:upper(attribute),value:curated?modifier(curated.abilities[talent.ability]):h.attributes[talent.echo]},
  {label:'Proficiency',value:curated?.proficiency??2+Math.floor(((s.level??1)-1)/4)}];
 if(h.backgroundId===background[site])parts.push({label:upper(h.backgroundId),value:2});
 return {attribute,parts,modifier:parts.reduce((n,p)=>n+p.value,0),dc:12+s.chime!.visits.length,...(s.chime!.current?.guide==='mira'?{advantage:'Mira'}:{})};
}
const food=(s:Save)=>s.party.find(a=>a.rations>0&&!s.tactical?.actors[a.id]?.dead);
const choice=(id:string,label:string,description:string,lost:string[]=[]):ActionOption=>({id:'chime:'+id,label,kind:'interact',description:closes(description,lost),...(lost.length?{dangerous:true}:{})});
/** The six answers at the last bell, as the player chose them. The chapter recap retells the one given (NAU-519). */
export const LAST_DELIVERY='The last delivery';
export const VOW_LABELS:Record<Vow,string>={post:'Count the replies',door:'Turn the key together',lamps:'Light the way home',court:'Put the council on trial',house:'Give the key to Nell',relay:'Leave the chime silent'};
function vows(s:Save,c:ChimeState){
 const {lanterns,proof}=tally(c),options:ActionOption[]=[];
 const add=(key:Vow,text:string)=>options.push(choice('vow:'+key,VOW_LABELS[key],text,['every other answer to the final chime']));
 if(c.post?.dispatch==='ballot')add('post','The night post brought the votes. Let each household on the Row decide for itself.');
 if(lanterns>=3&&proof>=3&&s.flags['depth-7:choice:0'])add('door','The circuit is closed. The witnesses and the street can choose where the doorway opens.');
 if(lanterns>=3)add('lamps','Ask the neighbours you helped to build a way back above. The council keeps its secrets.');
 if(proof>=3)add('court','Ring out the testimony in the public square. Everyone will hear it, including those who asked for privacy.');
 add('house','Let the Row choose a new home beyond the council’s reach. Its old address will be lost.');
 add('relay','Let your dealings at the relay and the heart decide what follows. The Row will be left to find its own way.');
 return options;
}
/** Only places the party reached and people it heard. Seeing is not keeping: `kept` marks testimony the party chose to carry. */
function reckoning(s:Save,c:ChimeState):NonNullable<Journey['reckoning']>{
 const seen=[{text:RECKONING.always,kept:false}];
 for(const v of c.visits)if(v)seen.push({text:RECKONING.seen[v.site],kept:records(v.result)});
 if(c.promises?.some(p=>p.at==='depth-4'))seen.push({text:RECKONING.neris,kept:false});
 const mould=c.visits.find(v=>v?.site==='foundry'),left=mould&&(mould.result==='proof'||mould.result==='lost')?mould.result:undefined;
 return {seen,inferred:RECKONING.inferred(c.visits.some(v=>v&&RECKONING.council.includes(v.site))?'the council':'someone in Briarwatch'),
  ...(left?{watch:[IONE_WATCH.known[left],IONE_WATCH.heart[s.flags['depth-7:choice:1']?1:0],IONE_WATCH.still].join(' ')}:{})};
}
/** Help is a commitment too. Mira improves the roll, Oren guarantees a rescue on a miss. */
export function chimeActions(s:Save):ActionOption[]{
 const stage=chimeStage(s),c=s.chime;
 if(!c)return [];
 if(c.meeting)return meetingActions(s);
 if(stage==='road')return [...meetingActions(s),...letterActions(s)];
 if(c.post?.stage)return letterActions(s);
 if(stage==='vow')return vows(s,c);
 const cross=CROSSINGS[c.visits.length],cur=c.current;
 if(!cur)return [...cross.roads.map((key,i)=>choice('go:'+key,SITES[key].title,SITES[key].lead,[SITES[cross.roads[1-i]].title])),
  choice('pass','Keep to the main road','Pass this crossing without a lantern or testimony.',cross.roads.map(key=>SITES[key].title))];
 const site=SITES[cur.site];
 if(cur.stage==='result')return [{...choice('return','Return to '+sceneTitle(s.sceneId),'Rejoin the party on the main road.'),kind:'talk'}];
 const actions:ActionOption[]=[],miss=cur.stage==='setback',guard=cur.guide==='oren',h=s.party[0];
 if(!miss&&living(s,'hero')){
  const risk=guard?'On a miss, Oren can still secure the rescue.':food(s)?'On a miss, spend a ration to salvage one or leave empty-handed.':'On a miss, both are lost without help.';
  const move=choice('roll',site.move[h.classId as ClassId],'Try for both the rescue and the testimony. '+risk,['the chance to take one reward for certain']);
  actions.push({...move,actorId:h.id,check:checkFor(s,cur.site)});
  if(!cur.guide){
   if(living(s,'mira'))actions.push(choice('ask:mira','Let Mira guide you','Roll with advantage. Keep the higher die.',living(s,'oren')?['Oren’s help here']:[]));
   if(living(s,'oren'))actions.push(choice('ask:oren','Have Oren stand ready','After a miss, protect the people here without spending a ration.',living(s,'mira')?['Mira’s help here']:[]));
  }
 }
 for(const plan of ['people','proof'] as const){
  const cost=miss&&!(guard&&plan==='people');if(cost&&!food(s))continue;
  const text=plan==='people'?'Light a lantern for the Row.'+(miss?'':' Gain a ration for the road.'):'Keep testimony for the hearing. '+(cross.at==='approach'?'Inspecting the tracks is 2 DC easier.':'Lower the first obstacle’s DC by 2.');
  actions.push(choice(plan,site[plan][0],(cost?'Spend a ration. ':'')+text,[plan==='people'?'the testimony here':'the rescue here',...(cost?rationLoss(s,1):[])]));
 }
 if(miss&&!guard)actions.push(choice('lost','Leave empty-handed','Carry on without spending food.',['this chance to help the Row']));
 return actions;
}

function siteText(cur:Current){
 const site=SITES[cur.site];
 if(cur.stage==='result')return cur.result==='both'||cur.result==='lost'?site[cur.result]:site[cur.result][1];
 if(cur.stage==='site'&&cur.site==='orchard'&&cur.guide==='mira')return site.scene+' Mira traces a loop in the roots, the same knot surveyors tie in their measuring lines.';
 return cur.stage==='setback'?site.miss:site.scene;
}
function crossingText(s:Save,c:ChimeState){
 const index=c.visits.length,cross=CROSSINGS[index];
 const lead=index===0?ORIGINS[s.party[0].backgroundId]:callback(c);
 const pip=index===1?c.promises?.find(p=>p.at==='approach'):undefined;
 const footnote=pip&&(pip.topic==='bond'?'Pip dips one wing into the water. Somewhere on the far bank, a dog barks.':'A red thread crosses the flooded stair. At the dry end, Pip is patiently untangling his toes.');
 return [lead,footnote,cross.opening].filter(Boolean).join(' ');
}
export function projectChime(s:Save,scene:Scene):Journey|undefined{
 const c=s.chime;if(!c)return;
 const stage=chimeStage(s),cur=c.current;
 const chapter=Math.min(6,c.visits.length+(stage==='road'||c.post?.stage||c.meeting?0:1));
 const view:Journey={stage,chapter,...tally(c),...postalHistory(s)};
 if(c.promises?.length)view.meetings=c.promises.map(remembers);
 const pip=c.promises?.find(p=>p.at==='approach');
 if(pip)view.paperWing=pip.topic==='bond'?'map':'thread';
 if(stage==='road'){
  const first=c.visits[0];
  if(s.sceneId===CROSSINGS[5].at&&c.sent===s.revision)scene.description=PLEA+' '+scene.description;
  if(s.sceneId===CROSSINGS[0].at&&c.visits.length){scene.description=c.camp?FIRST_ROAD.camp:[first?FIRST_ROAD.leave[first.site as 'belfry'|'post'][first.result]:FIRST_ROAD.passed,FIRST_ROAD.bell,first?FIRST_ROAD.lead:FIRST_ROAD.alone,FIRST_ROAD.cart].join(' ');scene.objective=FIRST_ROAD.objective;}
  return view;
 }
 // Replacing the interactables keeps room puzzles and hidden witnesses out of the detour.
 scene.entities=[];scene.subtitle='The Seventh Chime';
 if(c.meeting){projectMeeting(s,scene,view);return view;}
 if(c.post?.stage){projectLetter(s,scene,view);return view;}
 if(stage==='vow'){
  scene.title=LAST_DELIVERY;scene.description=[callback(c),'At first light the brass key is still warm. In the square a bell begins to swing. Nell opens her satchel. “Where shall I send them?”'].filter(Boolean).join(' ');
  scene.objective='Choose what becomes of Larkspur Row.';view.reckoning=reckoning(s,c);return view;
 }
 if(!cur){
  scene.title=CROSSINGS[c.visits.length].title;scene.description=crossingText(s,c);
  scene.objective='There’s time for one stop. Choose a place to visit or stay on the main road.';return view;
 }
 const site=SITES[cur.site];
 scene.title=site.title;scene.description=siteText(cur);
 scene.objective=cur.stage==='result'?'Return to the main road.':cur.stage==='setback'?'Decide what you can still carry out.':'Choose what to keep, or risk a roll for both.';
 view.location=cur.site;view.guide=cur.guide;
 if(cur.stage==='site')view.voice=cur.guide?{who:upper(cur.guide),text:site.help[cur.guide]}:{who:site.witness,text:site.quote};
 return view;
}

function resolveSite(s:Save,c:ChimeState,cur:Current,result:ChimeResult,rolled=false){
 const visit={site:cur.site,guide:cur.guide,result,stage:'result' as const};
 c.current=visit;
 const text=siteText(visit);
 s.facts.push({id:'chime:'+cur.site,text:SITES[cur.site].title+' · '+text});
 if(!rolled)log(s,text,'dm',[],'authored');
 if(rescues(result)&&cur.stage!=='setback'){
  const carrier=s.party.filter(a=>!s.tactical?.actors[a.id]?.dead).sort((a,b)=>a.rations-b.rations)[0];if(carrier)carrier.rations++;
 }
 if(cur.guide)s.relationships[cur.guide]=Math.min(20,s.relationships[cur.guide]+1);
}

/** All writes, including a missed roll, go through the normal command/revision boundary. */
export function resolveChime(original:Save,id:string,dice:Dice,readRoom:(s:Save)=>string,finish:(s:Save)=>void):Save{
 const offered=chimeActions(original),action=offered.find(a=>a.id===id);
 if(!action)throw new GameError(422,'CHIME_UNAVAILABLE','That road is no longer open.');
 return resolveOffered(original,id,()=>offered,'CHIME_UNAVAILABLE','That road is no longer open.',s=>{
  const c=s.chime!,cur=c.current,[,verb,arg]=id.split(':');
  if(verb==='meet'){if(s.sceneId===CROSSINGS[0].at)c.camp=true;answerGuest(s,arg,readRoom);}
  else if(verb==='mail')deliverLetter(s,action);
  else if(verb==='go'){
   const site=arg as ChimeSite;c.current={site,stage:'site'};
   log(s,SITES[site].scene,'dm',[],'authored');log(s,SITES[site].quote,SITES[site].witness,[],'authored');
  }else if(verb==='return'||verb==='pass'){
   c.visits.push(cur?.stage==='result'?{site:cur.site,guide:cur.guide,result:cur.result}:null);
   delete c.current;
   // Crossing I has its own departure (FIRST_ROAD). Later stops walk back before the room is read for the first time.
   if(cur?.stage==='result'&&c.visits.length>1)log(s,'You leave '+SITES[cur.site].title.replace(/^The /,'the ')+' and walk back to the main road.','dm',[],'authored',undefined,undefined,undefined,{lead:true});
   const last=c.visits.length===CROSSINGS.length,sent=last&&c.visits.some(Boolean);
   if(sent)c.sent=s.revision+1;
   else if(last)log(s,'The letter stays blank. The brass key goes cold in your hand.','dm',[],'authored',undefined,undefined,undefined,{lead:true});
   log(s,(sent?PLEA+' ':'')+readRoom(s),'dm',[],'authored');
   const furnace=furnaceArrival(s);if(furnace)log(s,furnace,'dm',[],'authored');
   if(c.visits.length===1)partyPromises(s);
  }else if(verb==='vow'){
   c.vow=arg as Vow;log(s,action.label+'.','hero',[],'authored');finish(s);
  }else if(cur&&verb==='ask'){
   cur.guide=arg as Guide;log(s,SITES[cur.site].help[cur.guide],cur.guide,[],'authored');
  }else if(cur&&verb==='roll'){
   const check=action.check!,roll=rollD20(dice,check.modifier!,action.label,!!check.advantage),success=roll.total>=check.dc;
   const site=SITES[cur.site],prose=success?site.both:site.miss;
   log(s,prose,'hero',[roll],'rules',undefined,undefined,{prose,check:outcomeCheck('check','hero',check.attribute,roll,check.dc,success,{advantage:!!check.advantage})});
   if(success)resolveSite(s,c,cur,'both',true);else c.current={...cur,stage:'setback'};
  }else if(cur){
   if(cur.stage==='setback'&&verb!=='lost'&&!(cur.guide==='oren'&&verb==='people'))food(s)!.rations--;
   resolveSite(s,c,cur,verb as ChimeResult);
  }
 });
}
