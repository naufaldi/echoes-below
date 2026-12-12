import {useRef} from 'react';
import {CLASS_BY_ID} from './classes';
import {BellMark,Flourish} from './BookArt';
import {localCast,previewSlot} from './character-preview';
import {useModal} from './Modal';
import GameButton from './GameButton';
import type {Actor,BackgroundId,CompanionSetup} from '../shared/types';

export type Pose='idle'|'walk'|'signature'|'talk';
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
  const poses:Pose[]=['idle','walk','signature'];
  if(import.meta.env.DEV&&['mira-pathfinder','dwarf-fighter','wizard','cleric'].includes(previewSlot(actor,slots)??''))poses.push('talk');
  add(actor,role+' · '+CLASS_BY_ID.get(setup.classId)!.name,text,quote,poses);
 };
 party('hero',name.trim()||'Alden',hero,'Your hero',...origins[background]);
 party('mira','Mira',others.mira,'Pathfinder','Mira draws the roads as she walks them. The margins of her maps fill up with good places to sleep, the names of dogs and, lately, questions about her brother.','A path looks different on the way back. Turn round once in a while.');
 party('oren','Oren',others.oren,'Keeper of the watch','Oren remembers the weight of every person he has carried out of a ruin. He will let you take the first watch. He will stay up and keep you company anyway.','One more cup. I salted the soup a little and we’ll need to drink it all.');
 const nell={...demoActor('chime-nell','scout',[0,0]),name:'Nell Vale',appearanceId:'saffron'};
 add(nell,'Postwoman · Larkspur Row','Every morning Nell puts on her yellow coat and walks the same six streets in the same order. This week her street went missing. She has kept up the round.','You can tell a love letter by the fold. Four tries, usually.',previewSlot(nell,slots)?['idle','talk']:['idle','walk']);
 const scrit={...demoActor('scrit','goblin',[0,0]),name:'Scrit',side:'enemy' as const,appearanceId:'moss'};
 add(scrit,'Scout · The relay','Scrit counts the caravans by the sound of their wheels. He can tell you when a cart is empty and when the driver is crying. He charges extra for the second part.','Don’t look at my hands. Look at who’s taking notes.',previewSlot(scrit,slots)?['idle','walk','talk']:['idle','walk']);
 if(import.meta.env.DEV){
  const prop=(slot:string,title:string,role:string,height:number,text:string,speaker:string,quote:string)=>{if(slots.includes(slot))pages.push({prop:slot,slot,title,role,text,quote,height,speaker,poses:[]});};
  prop('briarwatch-belfry','The Rain Belfry','Briarwatch · West ridge',2.38,'The masons built a roof to keep the rain off the bell. It rained inside the tower for nine straight days. On the tenth they took the roof down.','Kes','Leave the bell a little sky. It sounds better.');
  prop('broken-supply-cart','The last cart','Briarwatch · Old road',1.36,'There are still three days of provisions under the broken seat. The horse is missing. So are the other nine carts in a line that ran from here to the tollhouse.','Mira','Someone took the trouble to feed the horse.');
  prop('wayfarer-shelter','Oren’s old tent','Briarwatch · Sheltered camp',1.46,'Half the cloth came from a market stall. The rest came from the cloak of a very tall friend. The roof leaks over precisely one bedroll.','Oren','A dry tent for two. Or a thoroughly diplomatic tent for three.');
  prop('briarwatch-pine','A weather pine','Briarwatch · North slope',2.3,'A single row of old pines marks the original post road. On foggy days the carriers used to find the next tree by following the smell of sap.','Nell','Three scratches for the post. Four for a safe bed.');
 }
 return pages;
}

export default function CastBook({pages,view,show,close,tripo}:{pages:Page[];view:Exhibit;show:(v:Exhibit)=>void;close:()=>void;tripo:boolean}){
 const ref=useRef<HTMLElement>(null),drag=useRef({x:0,angle:0});
 useModal(ref,{onClose:close,initial:'#book-title'});
 const {angle,index,pose,closeUp}=view,page=pages[index],count=pages.length;
 const next=(dir:number)=>show({...firstPage,index:(index+count+dir)%count});
 const turn=(n:number)=>show({...view,angle:((n%360)+360)%360});
 const controls={idle:'At rest',walk:'Walk',signature:'Class move',talk:'Talk'};
 return <section ref={ref} className="cast-book" tabIndex={-1} role="dialog" aria-modal="true" aria-label="Meet the cast" onKeyDown={e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();next(e.key==='ArrowLeft'?-1:1);}
 }}>
  <div className="cast-head"><GameButton className="cast-back" onClick={close}>‹ &nbsp; Back to your party</GameButton><span>Echoes Below</span></div>
  <div className="cast-story">
   <div className="chime-kicker"><BellMark/>{page.prop?'From the road':'Meet the cast'}<Flourish/></div>
   <div aria-live="polite" aria-atomic="true">
    <h2 id="book-title" tabIndex={-1}>{page.title}</h2>
    <strong>{page.role}</strong>
    <p>{page.text}</p><blockquote>“{page.quote}”{page.speaker&&<cite>{page.speaker}</cite>}</blockquote>
   </div>
   {page.poses.length>0&&<div className="cast-poses" role="group" aria-label="Animation">
    {page.poses.map(p=><GameButton key={p} aria-pressed={pose===p} onClick={()=>show({...view,pose:p})}>{controls[p]}</GameButton>)}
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
