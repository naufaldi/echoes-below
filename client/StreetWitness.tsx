import type {ComponentType} from 'react';
import type {Actor} from '../shared/types';
import type {Journey} from '../shared/journey';
import {demoActor} from './CastBook';
import type {Vec3} from './rooms/kit';
import type {StoryPose} from './character-performance';

type Resident={name:string;at:Vec3;yaw:number;role:Actor['classId'];dye:string;height?:number};
const residents:Record<string,Resident>={
 belfry:{name:'Kes',at:[.712,.98,-2.474],yaw:.47,role:'scout',dye:'harbour'},
 post:{name:'Corin',at:[-2.521,0,-1.814],yaw:.975,role:'cleric',dye:'lilac',height:.96},
 barge:{name:'Anja',at:[-.844,.042,-4.26],yaw:.25,role:'guardian',dye:'harbour',height:.95},
 press:{name:'Vela',at:[.89,0,-2.84],yaw:-.5,role:'scout',dye:'cedar'},
 window:{name:'Harl Vale',at:[-1.232,0,-2.511],yaw:.32,role:'cleric',dye:'cedar'},
 kiln:{name:'Harl Vale',at:[-.471,0,-2.52],yaw:.32,role:'cleric',dye:'cedar'},
 mint:{name:'Bess',at:[.556,0,-2.155],yaw:-.32,role:'guardian',dye:'cedar'},
 orchard:{name:'Jory',at:[.008,0,-2.56],yaw:.06,role:'cleric',dye:'moss',height:.901},
 switch:{name:'Ren',at:[.073,0,-2.145],yaw:-.36,role:'guardian',dye:'harbour'},
 audience:{name:'Little Nell',at:[-.624,1.42,-2.91],yaw:.63,role:'scout',dye:'saffron',height:.616},
 balcony:{name:'Little Nell',at:[-.533,.612,-2.507],yaw:.64,role:'scout',dye:'saffron',height:.676},
 crypt:{name:'Sael',at:[.669,0,-2.57],yaw:-.47,role:'scout',dye:'lilac'},
 hearth:{name:'Harl Vale',at:[-.546,0,-2.846],yaw:.448,role:'cleric',dye:'cedar'},
 foundry:{name:'Ione',at:[.541,.162,-2.357],yaw:-.547,role:'guardian',dye:'cedar'}
};
// The rescue leaves an open line between the hero and the helper.
const freed:Vec3=[-1.56,0,-1.38];
type Cast={actor:Actor;selected:boolean;face:[number,number];onSelect:()=>void;labelMode:'none';reduced:boolean;talking?:boolean;pose?:StoryPose};
/** A witness is part of the scene, never an extra combatant or a new selectable target. */
export function witnessAt(j:Journey){
 if(j.guest||j.stop||j.stage==='vow')return null;
 const place=j.location??(j.chapter===3?'window':j.chapter===5?'audience':'');
 const person=residents[place],done=j.stage==='result',outcome=j.history.at(-1)?.result;
 // The choice to take the proof can leave someone at their post.
 const held=done&&['proof','lost'].includes(outcome??'')&&['switch','foundry','orchard'].includes(place);
 const left=done&&!held&&(outcome==='lost'||outcome==='proof'||['kiln','balcony','hearth'].includes(place));
 if(!person||left)return null;
 const free=done&&!held;
 return {person,place,free,at:free?freed:person.at};
}
/** Frame the person and the device they are touching together. */
export function closeMark(j:Journey){
 if(j.guest?.name==='The glassblower')return {at:[1,0,.1] as Vec3,turn:-.04};
 const witness=witnessAt(j);
 if(!witness)return;
 const {person,place,free}=witness;
 if(free)return {at:freed,turn:.87};
 const x=place==='post'?.76:place==='belfry'?-.55:place==='press'?-.69:place==='mint'?-.59:0;
 const at:Vec3=[person.at[0]+x,person.at[1]+(place==='barge'?.336:0),person.at[2]];
 const turn=place==='post'?.6:place==='belfry'?.357:place==='mint'?.18:place==='press'?.14:place==='switch'?.21:Math.max(.18,person.yaw);
 return {at,turn};
}
export function StreetWitness({journey:j,speaking,reduced,Character}:{speaking?:boolean;journey:Journey;reduced:boolean;Character:ComponentType<Cast>}){
 const witness=witnessAt(j);
 if(!witness)return null;
 const {person,place,free}=witness;
 const {name,yaw,role,dye,height=1}=person;
 const actor={...demoActor(name==='Little Nell'?'little-nell':'local-'+place,role,[0,0]),side:'enemy' as const,name,appearanceId:dye};
 const pose=free?undefined:name==='Little Nell'||place==='hearth'?'worried':'struggle';
 return <group position={witness.at} rotation-y={free?.41:yaw} scale={height}>
  <Character actor={actor} selected={false} face={[0,-1]} onSelect={()=>{}} labelMode="none" reduced={reduced} talking={speaking??free} pose={pose}/>
 </group>;
}
