import {useRef} from 'react';
import {CLASS_BY_ID} from './classes';
import {BellMark,Flourish} from './BookArt';
import {localCast,previewSlot} from './character-preview';
import {useModal} from './Modal';
import GameButton from './GameButton';
import {ReadControl,useReadingVoice} from './ReadingVoice';
import type {Actor,BackgroundId,CompanionSetup} from '../shared/types';

import type {Pose} from './character-performance';
export type {Pose} from './character-performance';
export interface Page {
 title:string;role:string;text:string;quote:string;poses:Pose[];
 actor?:Actor;prop?:string;height?:number;slot?:string;speaker?:string;
}
export interface Exhibit {index:number;pose:Pose;angle:number;closeUp:boolean}
export const firstPage:Exhibit={index:0,pose:'idle',angle:0,closeUp:false};
export const demoActor=(id:string,classId:Actor['classId'],position:[number,number]):Actor=>({id,name:id==='hero'?'Your character':id==='mira'?'Mira':id==='oren'?'Oren':'Goblin guard',classId,backgroundId:'delver',appearanceId:'ember',side:'party',hp:24,maxHp:24,defense:14,focus:2,maxFocus:2,potions:2,rations:1,attributes:{might:3,agility:1,insight:0,presence:1},position,guard:false,aim:false});
const origins:Record<BackgroundId,[string,string]>={
 delver:['A good guide knows when to turn back. On your last job you drew an arrow in chalk and took the whole crew down a stranger’s stairs. You still dream about the landing.','I can get us out. Give me a dry wall and a little time.'],
 survivor:['When they pulled you out of the hillside you were clutching a little iron key. Three winters later it still travels with you, sewn to the inside of your cuff.','I remember the smell of onions frying. How can there be a kitchen down there?'],
 envoy:['The council gave you a silver pen for a census finished a day early. One line was empty when you signed. You have come to Briarwatch to find out whose name belonged there.','Every line needs a witness. Even a blank one.']
};
export function castPages(name:string,hero:CompanionSetup,background:BackgroundId,others:{mira:CompanionSetup;oren:CompanionSetup}){
 const slots=localCast(),pages:Page[]=[];
 const add=(actor:Actor,role:string,text:string,quote:string,poses:Pose[])=>pages.push({title:actor.name,actor,role,text,quote,poses,slot:previewSlot(actor,slots)});
 const party=(id:string,who:string,setup:CompanionSetup,role:string,text:string,quote:string)=>{
  const actor={...demoActor(id,setup.classId,[0,0]),...setup,name:who};
  const poses:Pose[]=['idle','walk','signature','talk','guard','dodge','hit','item'];
  add(actor,role+' · '+CLASS_BY_ID.get(setup.classId)!.name,text,quote,poses);
 };
 party('hero',name.trim()||'Alden',hero,'Your hero',...origins[background]);
 party('mira','Mira',others.mira,'Pathfinder','Mira draws the roads as she walks them. The margins of her maps fill up with good places to sleep, the names of dogs and, lately, questions about her brother.','A path looks different on the way back. Turn round once in a while.');
 party('oren','Oren',others.oren,'Keeper of the watch','Oren remembers the weight of every person he has carried out of a ruin. He will let you take the first watch. He will stay up and keep you company anyway.','One more cup. I salted the soup a little and we’ll need to drink it all.');
 const nell={...demoActor('chime-nell','scout',[0,0]),name:'Nell Vale',appearanceId:'saffron'};
 add(nell,'Postwoman · Larkspur Row','Every morning Nell puts on her yellow coat and walks the same six streets in the same order. This week she noticed that her own street was missing. The maps had lost it long before she did. She has kept up the round.','You can tell a love letter by the fold. Four tries, usually.',previewSlot(nell,slots)?['idle','walk','talk','letter','map']:['idle','walk']);
 const scrit={...demoActor('scrit','goblin',[0,0]),name:'Scrit',side:'enemy' as const,appearanceId:'moss'};
 add(scrit,'Camp cook · The relay','Scrit used to put a pebble in his pocket for every mouth at the fire. Now he keeps one for every bowl he can still fill.','Stir from the bottom. That’s where the good bits hide.',previewSlot(scrit,slots)?['idle','walk','talk','taste','share']:['idle','walk']);
 if(slots.length){
  const prop=(slot:string,title:string,role:string,height:number,text:string,speaker:string,quote:string)=>{if(slots.includes(slot))pages.push({prop:slot,slot,title,role,text,quote,height,speaker,poses:[]});};
  prop('briarwatch-belfry','The Rain Belfry','Briarwatch · West ridge',2.38,'The masons built a roof to keep the rain off the bell. It rained inside the tower for nine straight days. On the tenth they took the roof down.','Kes','Leave the bell a little sky. It sounds better.');
  prop('broken-supply-cart','The last cart','Briarwatch · Old road',1.36,'There are still three days of provisions under the broken seat. The horse is missing. So are the other nine carts in a line that ran from here to the tollhouse.','Mira','Someone took the trouble to feed the horse.');
  prop('wayfarer-shelter','Oren’s old tent','Briarwatch · Sheltered camp',1.46,'Half the cloth came from a market stall. The rest came from the cloak of a very tall friend. The roof leaks over precisely one bedroll.','Oren','A dry tent for two. Or a thoroughly diplomatic tent for three.');
  prop('briarwatch-pine','A weather pine','Briarwatch · North slope',2.3,'A single row of old pines marks the original post road. On foggy days the carriers used to find the next tree by following the smell of sap.','Nell','Three scratches for the post. Four for a safe bed.');
  const move:Pose[]=['idle','walk','signature','talk','guard','dodge','hit'];
  const local=(actor:Actor,role:string,story:string,quote:string,poses=move)=>{
   if(previewSlot(actor,slots))add(actor,role,story,quote,poses);
  };
  local({...demoActor('courier','scout',[0,0]),name:'The courier',side:'enemy',appearanceId:'ash'},'Witness · Prison Alcove','The last courier still wears the brass button of the west post. Someone has polished it with a thumb until the number is almost gone.','Let me tell it once without you writing anything down.',['idle','walk','talk','captive','injured']);
  local({...demoActor('guards','goblin',[0,0]),name:'Pell',side:'enemy',enemyRole:'goblin_guard'},'Passage guard · The relay','Pell put his name down for the night watch because it came with a second helping. Now he keeps watch over a nearly empty pot.','Count the bowls. We’re expecting one more.');
  local({...demoActor('guard-extra','goblin',[0,0]),name:'Minn',side:'enemy',enemyRole:'goblin_scout'},'Lookout · The relay','Minn marks each trip to the surface with a knot in her hood. Her little sister thinks the knots are lucky. Minn has stopped counting.','You can see the kitchen chimney from the top step.');
  local({...demoActor('vark','vark',[0,0]),name:'Commander Vark',side:'enemy'},'Commander · The bell watch','At his first posting Vark had to learn the sound of every bell in the valley. One night the bronze under his feet answered him.','Wait for the sound to die away. Tell me what you hear after that.',[...move,'press']);
  local({...demoActor('ink-apprentice','adept',[0,0]),name:'The apprentice',side:'enemy',appearanceId:'moon'},'Copyist · The Ink Garden','She was hired for the steadiness of her hand. Her first month’s pay went on oil, a wick, and one little lamp of her own.','A sentence can grow back. A name takes longer.',['idle','walk','talk','listen']);
  const neighbour:Pose[]=['idle','walk','talk','worried','struggle'];
  local({...demoActor('local-belfry','scout',[0,0]),name:'Kes',side:'enemy',appearanceId:'harbour'},'Roofer · The Rain Belfry','When the rain comes up from below, Kes charges double. She gives the second half to the apprentice who has to hold the bucket upside down.','I know where the sky leaks.',neighbour);
  local({...demoActor('local-post','cleric',[0,0]),name:'Corin',side:'enemy',appearanceId:'lilac'},'Night clerk · The Dead Letter Office','Corin can sort a roomful of letters by touch. At midnight he makes a pot of tea for two. He has been on this shift alone since the census.','Go on. Sit down before it gets cold.',neighbour);
  pages.push({title:'Pip',role:'Special delivery · Briarwatch',text:'Every post office needs a small, determined bird. Pip can slip under a locked door at full speed. His landings still need work.',quote:'He gets cross when I call him a letter. Officially, he’s staff.',speaker:'Nell Vale',poses:[],prop:'paper-wren'});
  local({...demoActor('archive-7-foe-1','skeleton',[0,0]),name:'Archivist Sel',side:'enemy'},'Keeper of debts · The Drowned Archive','Sel writes receipts on the backs of old letters. Once, a debtor turned one over and found her mother’s handwriting.','Of course you can read the small print. I have a glass here somewhere.');
  local({...demoActor('encounter','cleric',[0,0]),name:'The glassblower',side:'enemy'},'Artisan · The Ember Market','She will replace any broken cup for free. All she asks in exchange is the story of how it broke. The shelves behind her are full of wedding china.','Tea tastes different out of a cup you made yourself.',['idle','walk','talk','pour','worried']);
  local({...demoActor('watch-archer','skeleton',[0,0]),name:'The Bone Archer',side:'enemy',enemyRole:'bone_archer'},'Lookout · The old watch','The archer carves a notch for every sunrise he sees from the gallery. The last one is still warm to the touch. The gallery has been underground for a century.','I can wait.');
  local({...demoActor('patrol-leader','vark',[0,0]),name:'The Commander',side:'enemy',enemyRole:'hobgoblin_commander'},'Patrol · The old watch','The smallest recruit in the company keeps a drum under his bunk. Every morning the commander gets him up early to practise, two floors away from the others.','Even a retreat deserves a good tune.');
  local({...demoActor('roots-6-foe-1','skeleton',[0,0]),name:'The Rootbound Warden',side:'enemy'},'Gaoler · The Rootbound Prison','A sapling has grown through a gap in the Warden’s collar. Each spring the watch changes just long enough to prune it.','The roots know which way you came in.');
  local({...demoActor('choir-7-foe-1','adept',[0,0]),name:'Conductor Aras',side:'enemy',enemyRole:'resonant_adept'},'Choirmaster · The Hollow Choir','Aras always leaves one chair in the front row empty. Before a performance he leans down to it, listens closely, then adjusts the tempo.','My mother has a very good ear.');
 }
 return pages;
}

export default function CastBook({pages,view,show,close,tripo}:{pages:Page[];view:Exhibit;show:(v:Exhibit)=>void;close:()=>void;tripo:boolean}){
 const ref=useRef<HTMLElement>(null),drag=useRef({x:0,angle:0});
 useModal(ref,{onClose:close,initial:'#book-title'});
 const {angle,index,pose,closeUp}=view,page=pages[index],count=pages.length;
 const next=(dir:number)=>show({...firstPage,index:(index+count+dir)%count});
 const turn=(n:number)=>show({...view,angle:((n%360)+360)%360});
 const speaker=page.actor?.id==='hero'?'Traveler':page.speaker??page.title;
 const voice=useReadingVoice([{text:page.text},{text:page.quote,role:speaker}],true,false);
 const controls:Record<Pose,string>={idle:'At rest',walk:'Walk',signature:'Attack',talk:'Talk',guard:'Defend',dodge:'Dodge',hit:'Hit',item:'Potion',letter:'Letter',map:'Map',taste:'Taste',share:'Share',press:'Hold seal',listen:'Listen',captive:'Captive',injured:'Freed',pour:'Pour tea',worried:'Worry',struggle:'Struggle'};
 return <section ref={ref} className="cast-book" tabIndex={-1} role="dialog" aria-modal="true" aria-label="Meet the cast" onKeyDown={e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();next(e.key==='ArrowLeft'?-1:1);}
 }}>
  <div className="cast-head"><GameButton className="cast-back" onClick={close}>‹ &nbsp; Back to your party</GameButton><span>Echoes Below</span></div>
  <div className="cast-story">
   <div className="chime-kicker"><BellMark/>{page.prop?'From the road':'Meet the cast'}<Flourish/></div>
   <div aria-live="polite" aria-atomic="true">
    <h2 id="book-title" tabIndex={-1}>{page.title}</h2>
    <div className="cast-role"><strong>{page.role}</strong><ReadControl player={voice}/></div>
    <p>{page.text}</p><blockquote>“{page.quote}”{page.speaker&&<cite>{page.speaker}</cite>}</blockquote>
   </div>
   {page.poses.length>0&&<div className="cast-poses" role="group" aria-label="Animation">
    {page.poses.map(p=><GameButton key={p} data-pose={p} aria-pressed={pose===p} onClick={()=>show({...view,pose:p})}>{controls[p]}</GameButton>)}
   </div>}
   <div className="cast-pages">
    <GameButton aria-label="Previous page" onClick={()=>next(-1)}>←</GameButton>
    <div><span>{String(index+1).padStart(2,'0')} / {String(count).padStart(2,'0')}</span><div aria-hidden="true">{pages.map((_,i)=><i className={index===i?'marked':''} key={i}/>)}</div></div>
    <GameButton aria-label="Next page" onClick={()=>next(1)}>→</GameButton>
   </div>
  </div>
  <div className="cast-stage" aria-hidden="true" onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,angle};}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))turn(drag.current.angle+Math.round((e.clientX-drag.current.x)*.65));}}/>
  <div className="cast-tools">
   {tripo&&<span className="cast-credit">Made with Tripo 3D</span>}
   <div role="group" aria-label="Inspect model">
    <GameButton aria-label="Turn left" onClick={()=>turn(angle-30)}>↶</GameButton>
    <GameButton aria-label="Reset view" onClick={()=>show({...view,angle:0,closeUp:false})}>{angle?angle+'° · Reset':'Drag to turn'}</GameButton>
    <GameButton aria-label="Turn right" onClick={()=>turn(angle+30)}>↷</GameButton>
    <GameButton aria-label="Close-up" aria-pressed={closeUp} onClick={()=>show({...view,closeUp:!closeUp})}>
     <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/>{!closeUp&&<path d="M10 7v6"/>}</svg>
    </GameButton>
   </div>
  </div>
 </section>;
}
