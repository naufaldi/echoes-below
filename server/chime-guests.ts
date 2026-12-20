import type {ActionOption,Entity,Scene,SceneId} from '../shared/types.js';
import type {Journey,Receipt} from '../shared/journey.js';
import {closes,log,sceneTitle,type Save} from './game.js';

type Bond='mira'|'oren';
type Topic='bond'|'lesson';
export type PromiseMade={at:string;topic:Topic};
interface Meeting {
 chapter:number;name:string;role:NonNullable<Entity['modelClassId']>;tone?:string;
 title:string;scene:string;voice:string;companion:Bond;later:SceneId;
 bond:[string,string];lesson:[string,string];
}
const guests:Record<string,Meeting>={
 approach:{
  chapter:1,name:'Nell Vale',role:'scout',tone:'saffron',title:'The smallest postman',
  scene:'Something in Nell’s satchel sneezes. A wren folded from a letter hops out. Every time he opens his wings, you catch another word in your own handwriting.',
  voice:'His name’s Pip. Eleven years I’ve been trying to deliver him. This morning he finally let me read the date under his wing. It’s tomorrow.',
  companion:'mira',later:'hall',
  bond:['Let Mira draw Pip a way home','Mira draws a crooked lane along one wing. Pip adds a little square with his beak. “A house?” Nell asks. “A dog,” says Mira. “He’s got the scale wrong.”'],
  lesson:['Send Pip to scout the hall','Pip slips under the door. When he returns, a red thread trails from his foot. He stretches it across the crack between two flagstones, then steps delicately over it.']
 },
 'archive-1':{
  chapter:2,name:'The ferryman',role:'scout',tone:'harbour',title:'One seat for the missing',
  scene:'The ferryman will take three passengers. There are four benches in his boat. On the last one, in a neat hand, somebody has painted a single word. Reserved.',
  voice:'My wife comes home on the late ferry. I know. I run the late ferry. I can see how that might look.',
  companion:'oren',later:'archive-2',
  bond:['Put Oren’s coat on the empty bench','Oren folds his coat over the reserved bench and tucks the sleeves in. The ferryman looks at it for a long moment, then straightens the collar with his own hands. The coat stays on the bench.'],
  lesson:['Ask how she read the river','“Watch the black reeds. They bend towards the last person who read them.” The ferryman gives you a page folded into a little boat. Its prow turns towards the garden.']
 },
 'archive-7':{
  chapter:2,name:'Archivist Sel',role:'adept',tone:'harbour',title:'A question of interest',
  scene:'Sel fits a key to the side of his bronze cage. A drawer slides out. In it sits a glass vial containing the smell of freshly washed hair.',
  voice:'My mother sold me her memory of my first bath. I was twenty when I bought it. She has asked me what it was like every year since.',
  companion:'mira',later:'archive-8',
  bond:['Let Mira tell him about bath night','Mira describes the kitchen tub, Tavin in a pair of enormous boots and the evening he tried to teach a fish to swim. Sel takes down every word. He puts his pen away before the last line.'],
  lesson:['Ask what a memory weighs','“One grain of salt for every time you tell it.” He lends you his scales. The landing clerk takes payment by weight. You know now which names to carry in silence.']
 },
 'market-2':{
  chapter:3,name:'The glassblower',role:'cleric',tone:'ember',title:'Two cups on a windowsill',
  scene:'One cup is a little crooked. The other has no bottom. The glassblower pours tea into the crooked one and nudges the other towards a patch of sunlight.',
  voice:'I made those at six. Our old master kept every child’s first attempt. A useful man to lose when the council came asking who could work the big furnace.',
  companion:'oren',later:'market-4',
  bond:['Trade her Oren’s first carved spoon','The handle is twice the length of the bowl. Oren shows her how a child on the bottom bunk could steal soup from the top one. You hear her laughing all the way to the stairs.'],
  lesson:['Ask what gets through the bottomless cup','She breathes on the rim. A fine glass net catches soot from the air. “For water you want the holes twice as big.” She hands you a strip of mesh for the well.']
 },
 'market-7':{
  chapter:3,name:'Council Marshal Rusk',role:'guardian',tone:'lilac',title:'At the foot of the balcony',
  scene:'Marshal Rusk turns out his pockets before he goes up to face the council. Three copper buttons. A crust of bread. A letter with its seal still warm.',
  voice:'Every morning I send the same resignation. Every evening my boy brings it back. It’s good work for a runner. I’m terrified they’ll accept.',
  companion:'mira',later:'market-8',
  bond:['Ask Mira to hire a runner','Mira needs a map taken up to Briarwatch. She counts out the fare in front of Rusk, twice, until he understands he can let go of the letter.'],
  lesson:['Learn the runners’ signal','Rusk taps his buttons against the rail. Two quick strikes and a third after a breath. “Do that at the cage and they’ll hold the lift.”']
 },
 'roots-4':{
  chapter:4,name:'Tavin',role:'scout',tone:'cedar',title:'The spare pencil',
  scene:'There are two places set at Tavin’s desk. Two chipped mugs. Two pencils sharpened down to the wood. A small scattering of toast crumbs on just one side.',
  voice:'I kept trying to work out exactly what I’d say when she got here. You’ve had a whole journey together. Does she still take sugar?',
  companion:'mira',later:'roots-6',
  bond:['Slide the second mug towards Mira','“Four,” Mira says. “Since when?” “Since there was nobody there to stop me.” Tavin gives her the whole bowl. She leans against his shoulder and lets the tea go cold.'],
  lesson:['Ask about meals at the warden’s table','“She always offers the thing you miss most. Ask her where she learned to cook it.” He passes you a kitchen roster. The first name is his.']
 },
 'roots-6':{
  chapter:4,name:'Warden Ys',role:'cleric',tone:'cedar',title:'The guest book',
  scene:'The warden has written the name of every guest in a red book. The entry for each begins on a clean page. All the dates of departure are in pencil.',
  voice:'You think I like keeping the gate shut. Have you ever sat beside a bed all night knowing who will be waiting outside in the morning?',
  companion:'oren',later:'roots-7',
  bond:['Invite Oren to sign himself out','Oren writes tomorrow’s date in ink. He holds the page open for the next prisoner. By the time the ink dries it is a very crowded page.'],
  lesson:['Examine the oldest signature','Ys turns back to the first page. “The bridge guard. He was my very first guest.” Beneath the seal you find the name he used before he took the watch.']
 },
 'choir-7':{
  chapter:5,name:'Conductor Aras',role:'adept',tone:'lilac',title:'A voice between notes',
  scene:'Aras conducts with one hand. With the other he scratches a tune into the brass rail. It is short enough to whistle on the way to work.',
  voice:'I wrote that for my daughter. I promised to sing it to her when the rehearsal finished. She’s old enough to have grandchildren by now.',
  companion:'mira',later:'choir-8',
  bond:['Let Mira learn the tune for the road','Mira misses the third note every time. On the fourth attempt Aras misses it too. They make a small, unnecessary change to the song and laugh at the result.'],
  lesson:['Learn where he takes a breath','Aras opens his hand on the fourth beat. Air pours out of the pipes. He shows you how to carry that silence all the way to the five stones.']
 },
 'depth-4':{
  chapter:6,name:'Keeper Neris',role:'cleric',tone:'harbour',title:'Five minutes off',
  scene:'Neris asks you to describe the sky. She stops you at the first cloud. For a moment she has forgotten what it is called when a cloud reaches the ground.',
  voice:'There used to be a little street up there. Front steps steep as ladders. The milkman carried a piece of chalk to leave the bill on the bottom stair.',
  companion:'oren',later:'depth-7',
  bond:['Ask Oren to stand with her in the fog','Oren breathes on the cold brass. The two of them draw a row of crooked houses on the misted surface. Neris puts a light in every window.'],
  lesson:['Draw the heart of the machine in the mist','Neris takes your hand. She guides your finger past the last stone, back to the first. “Whoever built it stopped one inch short.” You mark the gap on your palm.']
 }
};

/** The speaker is drawn at the main choice. A friendly ferryman may already
 * have stepped forward in the original fork, so use the same figure there. */
export function roomGuest(s:Save){
 if(!s.chime||s.mode!=='explore'||s.companionStoryId||s.chime.current||s.chime.post?.stage||s.flags[s.sceneId+':resolved']||s.flags[s.sceneId+':defendersDefeated'])return;
 if(s.sceneId==='approach'&&!s.chime.visits[0])return;
 return guests[s.sceneId];
}
export function placeGuest(s:Save,scene:Scene){
 const guest=roomGuest(s);if(!guest)return;
 if(s.sceneId==='approach'){
  scene.entities.push({id:'chime-nell',kind:'npc',name:guest.name,position:[-2.54,-1.07],description:guest.title,modelClassId:guest.role,appearanceId:guest.tone});
  return;
 }
 const marker=scene.entities.find(e=>e.id==='encounter');if(!marker)return;
 scene.entities=scene.entities.filter(e=>e.id!=='fork-ally'||e.name!==guest.name);
 Object.assign(marker,{kind:'npc',name:guest.name,modelClassId:guest.role,appearanceId:guest.tone??'ash',description:guest.title});
}
const friend=(g:Meeting)=>g.companion==='mira'?'Mira':'Oren';
export function lessonHelp(s:Save,id:string){
 return s.chime?.promises?.some(p=>p.topic==='lesson'&&guests[p.at]?.later===id)?2:0;
}
export function promisedTrust(s:Save,rooms:string[],who:Bond){
 // The ledger's first cut-off is the entrance to Chapter II.
 return s.chime?.promises?.filter(p=>p.topic==='bond'&&(p.at==='approach'||rooms.includes(p.at))&&guests[p.at]?.companion===who).length??0;
}
function gain(g:Meeting,topic:Topic){
 if(g.later==='hall'&&topic==='lesson')return 'Pip marks a seam. Inspecting the floor in the next hall is 2 DC easier.';
 return topic==='lesson'?'Lower the main check’s DC by 2 at '+sceneTitle(g.later).replace(/^The /,'the ')+'.':friend(g)+' trusts you more.';
}
export function remembers(p:PromiseMade):Receipt{
 const g=guests[p.at],answer=g[p.topic];
 return {chapter:g.chapter,title:g.name,choice:answer[0],text:answer[1]+' '+gain(g,p.topic)};
}
export function projectMeeting(s:Save,scene:Scene,j:Journey){
 const c=s.chime!,guest=guests[s.sceneId];
 j.guest={name:guest.name,modelClassId:guest.role,appearanceId:guest.tone??'ash'};
 scene.title=guest.title;
 if(c.meeting==='reply'){
  const p=c.promises!.at(-1)!;
  if(p.topic==='bond')j.guide=guest.companion;
  scene.description=guest[p.topic][1];scene.objective=gain(guest,p.topic);
 }else{
  scene.description=guest.scene;scene.objective='There’s time for one answer.';
  j.voice={who:guest.name,text:guest.voice};
 }
}
export function meetingActions(s:Save):ActionOption[]{
 const g=roomGuest(s),c=s.chime;
 if(!c||!g||c.promises?.some(p=>p.at===s.sceneId)&&!c.meeting)return [];
 const say=(key:string,label:string,description:string):ActionOption=>({id:'chime:meet:'+key,kind:'talk',label,description});
 if(!c.meeting)return [s.sceneId==='approach'?{...say('open','Ask Nell about the rustling','A small passenger stirs in her satchel.'),targetId:'chime-nell'}:
  {...say('open','Speak with '+g.name.replace(/^The /,'the '),'Talk before you decide.'),targetId:'encounter'}];
 if(c.meeting==='reply')return [say('return','Return to '+sceneTitle(s.sceneId),'Rejoin the others.')];
 const actions:ActionOption[]=[];
 for(const topic of ['bond','lesson'] as const){
  if(topic==='bond'&&!s.party.some(a=>a.id===g.companion&&a.hp>0&&!s.tactical?.actors[a.id]?.dead))continue;
  actions.push({kind:'interact',id:'chime:meet:'+topic,label:g[topic][0],description:closes(gain(g,topic),['another answer here']),dangerous:true});
 }
 return [...actions,say('leave','Step away',s.sceneId==='approach'?'Return before you leave camp.':'You can come back before deciding or fighting.')];
}
export function answerGuest(s:Save,key:string,readRoom:(s:Save)=>string){
 const c=s.chime!,g=guests[s.sceneId];
 if(key==='open'){c.meeting='question';return;}
 if(key==='leave'||key==='return'){
  delete c.meeting;
  // The camp has its own short page; elsewhere the room was read on arrival and its decision still waits.
  if(s.sceneId==='approach'){if(key==='return')log(s,readRoom(s),'dm',[],'authored');return;}
  const who=g.name.replace(/^The /,'the ');
  log(s,(key==='return'?'You leave '+who+' with your answer.':'You step away from '+who+' for now.')+' The decision here still waits for you.','dm',[],'authored');
  return;
 }
 const p={at:s.sceneId,topic:key as Topic};(c.promises??=[]).push(p);c.meeting='reply';
 if(p.topic==='bond')s.relationships[g.companion]=Math.min(20,s.relationships[g.companion]+1);
 const note=remembers(p);
 s.facts.push({id:'chime:meet:'+p.at,text:g.name+' · '+note.text});
 log(s,g.voice,g.name,[],'authored');
 log(s,note.choice,'hero',[],'authored');
 log(s,g[p.topic][1],'dm',[],'authored');
}
