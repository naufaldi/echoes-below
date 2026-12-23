import type {Actor} from '../shared/types.js';
import type {Journey} from '../shared/journey.js';
import {aftermath,animalAt,pilotMark,shoal,underSail} from './crossing-memories.js';
import {familyMoment} from './family-moments.js';

export type Vec3=[number,number,number];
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
export const freed:Vec3=[-1.56,0,-1.38];
/** Only a solo close-up hides the rest of the party. For a shared shot
 * crossingCompany provides both marks and Nell stays visible. */
export function witnessAt(j:Journey){
 return familyMoment(j)?.nell?null:residentAt(j);
}
const residentFor=(j:Journey)=>{
 const place=j.location??(j.chapter===3?'window':j.chapter===5?'audience':'');
 return {place,person:residents[place] as Resident|undefined};
};
/** The mark a resident keeps from the first look until the choice is settled. */
export function siteResident(j:Journey){
 return j.location?residentFor(j).person:undefined;
}
/** A witness is part of the scene, never an extra combatant or a new selectable target. */
export function residentAt(j:Journey){
 if(j.guest||j.stop||j.stage==='vow')return null;
 const {place,person}=residentFor(j),done=j.stage==='result';
 const family=familyMoment(j);
 if(family?.beat==='coat')return null;
 if(!person)return null;
 if(family)return {person,place,free:false,at:family.at,yaw:family.yaw};
 const stays=aftermath(j);
 if(stays==='gone')return null;
 if(stays==='shore')return {person,place,free:false,at:shoal,yaw:person.yaw};
 if(typeof stays==='object')return {person,place,free:false,at:stays.at,yaw:stays.yaw};
 const free=done&&!stays;
 const yaw=place==='orchard'&&animalAt(j)==='blackbird'?.096:free?.41:person.yaw;
 return {person,place,free,at:underSail(j)?pilotMark:free?freed:person.at,yaw};
}
