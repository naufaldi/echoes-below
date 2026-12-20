import {EXPEDITION} from '../shared/campaign.js';
import type {ActionOption,Scene} from '../shared/types.js';
import type {Dispatch,Journey,LetterStage,PostalMark,PostalReply,PostStop,Receipt} from '../shared/journey.js';
import {closes,log,sceneTitle,type Save} from './game.js';

type Recipient='mira'|'oren'|'home';
export interface PostState {
 stage?:LetterStage;
 closed?:boolean;
 recipient?:Recipient;
 reply?:PostalReply;
 dispatch?:Dispatch;
}
const stops={
 roost:{at:'archive-5',chapter:2,title:'The pigeon loft',entry:'Take Nell’s letter upstairs'},
 junction:{at:'roots-4',chapter:4,title:'The three doors',entry:'Follow the post bird into the roots'},
 observatory:{at:'depth-4',chapter:6,title:'The night post',entry:'Climb to the postal observatory'}
} as const;
/** Back from the post, after the room's decision: never the room's first page again. */
const back:Record<PostStop,string>={roost:'You come back down from the pigeon loft.',junction:'You leave the three doors and follow the roots back to the survey camp.',observatory:'You climb back down from the postal observatory.'};
const stopAt=(s:Save):PostStop|undefined=>s.sceneId==='archive-5'?'roost':s.sceneId==='roots-4'?'junction':s.sceneId==='depth-4'?'observatory':undefined;
const mark:Record<Recipient,PostalMark>={mira:'wing',oren:'hand',home:'key'};
const origin={
 delver:['Sketch the landing you remember','Your chalk arrow ends at an old iron keyhole.'],
 survivor:['Press your old key into the wax','The little iron key fits the wax seal on the first try.'],
 envoy:['Write in the blank line on the census','The little key beside your signature turns in the ink.']
} as const;
const activeFood=(s:Save)=>s.party.find(a=>a.rations>0&&!s.tactical?.actors[a.id]?.dead);
const redirected=(s:Save,p:PostState)=>p.recipient==='home'||!!s.chime?.visits.some(v=>v&&(v.site==='post'||v.site==='press')&&(v.result==='proof'||v.result==='both'));
const canWrite=(s:Save,id:Recipient)=>s.party.some(a=>a.id===id&&a.hp>0&&!s.tactical?.actors[a.id]?.dead);

/** A letter is offered after the room's main decision. Walking away is always a choice.
 * Only a delivered first letter can bring the pigeon back in a later chapter. */
export function offeredLetter(s:Save){
 const c=s.chime,stop=stopAt(s),p=c?.post;
 if(!stop||!c||c.current||p?.stage||p?.closed||s.companionStoryId||s.mode!=='explore'||!s.flags[s.sceneId+':resolved']||!c.visits.some(Boolean))return;
 if(stop==='roost'?!p?.recipient:stop==='junction'?p?.recipient&&!p.reply:p?.reply&&!p.dispatch)return stops[stop];
}
export function letterHelp(s:Save,id:string){
 const p=s.chime?.post;
 const helped=id==='archive-6'&&p?.recipient==='mira'||id==='archive-7'&&p?.recipient==='oren'||id==='roots-5'&&p?.reply==='found';
 return helped?2:0;
}
function receipt(s:Save,p:PostState,stop:PostStop):Receipt|undefined{
 const {title,chapter}=stops[stop];
 const note=(choice:string,text:string)=>({title,chapter,choice,text});
 if(stop==='roost'){
  switch(p.recipient){
   case 'mira':return note('Write to the survey office','Mira folds her drawing along the river. The bird pecks a wing into the wax. “The survey office uses the wing door. Tavin made me carve it twice.” She marks a dry path across the Glass Causeway on the spare sheet.');
   case 'oren':return note('Write to the night watch','Oren stamps a small open hand in the wax. “An empty hand can take a letter. We kept the hand door open all night for runners.” He copies a clause from the old charter for your meeting with the Keeper of Debts.');
   case 'home':return note(origin[s.party[0].backgroundId][0],origin[s.party[0].backgroundId][1]+' “Home delivery,” says Nell. “That’s the key door.” She tucks a spare redirection stamp under your collar.');
  }
 }
 if(stop==='junction'){
  switch(p.reply){
   case 'found':return note('Use the '+mark[p.recipient!]+' door','The right door opens. A hundred small hands of paper wave through the gap. Everyone in the Row wants a say, even the woman who wants to stay. A sketch on the back of the ballot shows how to open the Sap Reservoir.');
   case 'redirected':return note('Bring the bird back','The pigeon returns, looking offended. This time Nell carries it to the '+mark[p.recipient!]+' door. A bundle of blank ballots spills out. One is already folded into a paper bird.');
   case 'stranded':return note('Let the pigeon go','The bird flies out of reach with the ballots. Nell knocks on all three doors. At the third, someone slips her two blank sheets. The Row can still send an invitation or a statement.');
  }
 }
 if(stop==='observatory'){
  switch(p.dispatch){
   case 'ballot':return note('Give every house a vote','Nell counts the envelopes twice. A hundred and one. One bears no address, just a paw print. She lets that one go too. At the last bell you can give the decision to the voters.');
   case 'invitation':return note('Invite everyone to supper','A warm smell of onions comes through the letter slot. Harl has a table long enough for the whole street. A new lantern burns at the far end.');
   case 'record':return note('Send the signed statement','Neris signs for the years below. A tiny sloping hand appears beside hers. Then another. The clerk in the square runs out of places to put the copies.');
  }
 }
}

/** The room whose decision a chapter's post stop follows. */
export const postRoom=(chapter:number)=>Object.values(stops).find(p=>p.chapter===chapter)?.at;
export function postalHistory(s:Save){
 const c=s.chime,p=c?.post;
 const notes=(['roost','junction','observatory'] as const).flatMap(key=>p?receipt(s,p,key)??[]:[]);
 const target=!p?.recipient?'roost':!p.reply?'junction':!p.dispatch?'observatory':undefined;
 const nextPost=target&&!p?.closed&&c?.visits.some(Boolean)&&EXPEDITION.findIndex(r=>r.id===s.sceneId)<=EXPEDITION.findIndex(r=>r.id===stops[target].at)&&!(s.mode==='complete'&&s.sceneId==='depth-8')?
  (c!.visits.length<stops[target].chapter?'Look for Nell’s post in Chapter '+['I','II','III','IV','V','VI'][stops[target].chapter-1]+'.':
  'Look for Nell’s post in '+sceneTitle(stops[target].at)+' after the main decision, before leaving the room.'):undefined;
 return {...(notes.length?{letters:notes}:{}),...(nextPost?{nextPost}:{})};
}

const option=(id:string,label:string,description:string,lost?:string):ActionOption=>({
 id:'chime:mail:'+id,label,description:closes(description,lost?[lost]:[]),kind:lost?'interact':'talk',...(lost?{dangerous:true}:{})
});
export function letterActions(s:Save):ActionOption[]{
 const p=s.chime?.post,stop=stopAt(s);
 if(!p?.stage||!stop){
  const entry=offeredLetter(s);
  return entry?[option('open',entry.entry,'A letter waits for collection. You can come back before you leave this room.')]:[];
 }
 if(p.stage==='sent')return [option('return','Return to '+sceneTitle(s.sceneId),'Rejoin the others.')];
 const a:ActionOption[]=[];
 if(p.stage==='mislaid'){
  const free=redirected(s,p);
  if(free||activeFood(s))a.push(option('correct',free?'Use the redirection stamp':'Lure the bird back with crumbs',free?'Send it to the right door at no cost.':'Spend one ration and save the ballots.','leaving this delivery behind'));
  a.push(option('release','Let the bird go','Keep your supplies. Two other messages can still reach the Row.','a vote at the last bell'));
  return a;
 }
 if(stop==='roost'){
  const lost='using another address';
  if(canWrite(s,'mira'))a.push(option('mira','Have Mira write to the survey office','Her map lowers the Glass Causeway’s DC by 2.',lost));
  if(canWrite(s,'oren'))a.push(option('oren','Have Oren write to the night watch','His charter lowers the Keeper of Debts’ DC by 2.',lost));
  a.push(option('home',origin[s.party[0].backgroundId][0],'Write directly to the Row. Nell gives you a spare redirection stamp.',lost));
 }else if(stop==='junction'){
  for(const id of ['wing','hand','key'] as const)a.push(option(id,'Choose the '+id+' door','Match the mark in the loft. A wrong turn may cost a ration.','trying another door without help'));
 }else{
  if(p.reply!=='stranded')a.push(option('ballot','Send a ballot to each house','Let the street vote on its future at the last bell.','the extra lantern or testimony'));
  a.push(option('invitation','Invite the Row to supper','Bring one more household into the light. Gain a lantern.','the other messages'));
  a.push(option('record','Ask Neris to sign a statement','Add a keeper’s voice to the hearing. Gain one testimony.','the other messages'));
 }
 a.push(option('later','Leave it for now','You can come back before you leave this room.'));
 return a;
}
export function projectLetter(s:Save,scene:Scene,j:Journey){
 const p=s.chime!.post!,stop=stopAt(s)!;
 j.stop=stop;scene.title=stops[stop].title;
 // Only show a seal after the address or door has been resolved.
 if(stop==='observatory'&&p.reply==='stranded')j.twoSheets=true;
 if(p.stage==='sent'){
  if(stop==='observatory')j.delivery={dispatch:p.dispatch!};
  else j.delivery={mark:mark[p.recipient!],...(stop==='junction'?{reply:p.reply}:{})};
  scene.description=receipt(s,p,stop)!.text;
  scene.objective='Nell has put a copy in your journal.';
  return;
 }
 if(p.stage==='mislaid'){
  scene.description='The pigeon comes out through the chimney with the envelope still tied to its leg. It makes a wide, indignant circle and sets its course for the open sky.';
  scene.objective='Get the ballots back, or let them go.';
  if(redirected(s,p))j.voice={who:'Nell Vale',text:p.recipient==='home'?'“The spare stamp is under your collar. Hold it where he can see it.”':'“That paper you rescued has a redirection stamp. Hold it where he can see it.”'};
  return;
 }
 if(stop==='roost'){
  scene.description='A white pigeon waits on the sill. A letter tied to its foot reads, “Please ask us before you promise to bring us back.” Rain has washed the return address away.';
  scene.objective='Where will you send your answer?';
  j.voice={who:'Nell Vale',text:'“Three routes reach my street. Choose one. The pigeon will stamp our copy so we know which door to try at the next stop.”'};
 }else if(stop==='junction'){
  scene.description=(s.flags['roots-4:choice:0']?'Tavin has marked three tiny doors beside the release channel.':'A child at the back of Tavin’s column points out three tiny doors.')+' The pigeon beats at the branches. A wing, a hand and a key shine on the locks. Only one door leads to the people who got your letter.';
  scene.objective='Look up the pigeon loft in your journal to find the mark.';
  j.voice={who:'Nell Vale',text:'“We need those ballots. He’ll take the tiniest excuse to fly straight home for his dinner.”'};
 }else{
  scene.description=(p.reply==='stranded'?'Nell lays the two sheets side by side.':'Nell sets the bundle of ballots beneath a little brass sun.')+' Neris winds the rings. Every window on Larkspur Row appears as a pin of light. One last delivery can reach them all.';
  scene.objective='What do you want the Row to receive?';
  j.voice={who:'Nell Vale',text:'“Dad will say he’s happy wherever I am. It would be lovely, just once, to get him to pick.”'};
 }
}

/** Only called with an offered action. Opening and backing out never consumes a chance. */
export function deliverLetter(s:Save,action:ActionOption){
 const key=action.id.split(':')[2],stop=stopAt(s)!,p=s.chime!.post??={};
 if(key==='open'){p.stage='mail';return;}
 if(key==='later'||key==='return'){
  delete p.stage;
  log(s,(key==='later'?'Nell tucks the post back into her satchel for now. ':'')+back[stop],'dm',[],'authored');
  return;
 }
 if(stop==='roost')p.recipient=key as Recipient;
 if(stop==='junction'){
  if(key==='correct'){
   if(!redirected(s,p))activeFood(s)!.rations--;
   p.reply='redirected';
  }else if(key==='release')p.reply='stranded';
  else if(key===mark[p.recipient!])p.reply='found';
  else{
   p.stage='mislaid';log(s,'The bird flies out through the chimney. It still has your letter.','dm',[],'authored');return;
  }
 }
 if(stop==='observatory')p.dispatch=key as Dispatch;
 p.stage='sent';
 const note=receipt(s,p,stop)!;
 s.facts.push({id:'chime:letter:'+stop,text:note.title+' · '+note.text});
 log(s,note.choice+'.','hero',[],'authored');
 log(s,note.text,'dm',[],'authored');
}
