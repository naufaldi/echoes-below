import type {Actor} from '../shared/types.js';
import type {EndingId} from '../shared/endings.js';
import {demoActor} from './demo-actor.js';

// The finale receives only the recap already revealed by the server. Use the saved
// party for named roles so their class, height and colours follow the player's run.
export function lastCompany(id:EndingId,party:Actor[]):Actor[]{
 const nell={...demoActor('chime-nell','scout',[0,0]),name:'Nell Vale',appearanceId:'saffron'};
 const guest=(who:string,name:string,role:Actor['classId'],appearanceId:string):Actor=>({...demoActor(who,role,[0,0]),name,side:'enemy',appearanceId});
 const harl=guest('local-hearth','Harl Vale','cleric','cedar');
 const mira=party.find(a=>a.id==='mira'&&a.hp>0),oren=party.find(a=>a.id==='oren'&&a.hp>0);
 const on=(a:Actor,x:number,z:number):Actor=>({...a,motion:undefined,position:[x,-z]});
 switch(id){
 case 'open-relay':return [on(guest('scrit','Scrit','goblin','moss'),-1.263,.531),on(party[0],1.214,.05)];
 case 'long-way-home':return [on(guest('side:ferry-return','The Ferryman','guardian','harbour'),-1.21,.046),...(mira?[on(mira,.967,.17)]:[])];
 case 'broken-chain':return [on(guest('neris','Keeper Neris','adept','lilac'),.945,-.243)];
 case 'iron-watch':return [...(oren?[on(oren,-1.428,-1.246)]:[]),...(mira?[on(mira,.49,-1.407)]:[])];
 case 'brass-verdict':return [on(nell,.657,-.424)];
 case 'night-post':return [on(nell,1.162,-.489)];
 case 'wandering-house':return [on(harl,.937,-.289)];
 case 'street-of-lamps':return [on(harl,-.852,-.269),on(nell,.826,-.173)];
 case 'seventh-door':return [on(party[0],-1.17,-.04),on(nell,1.158,-.253)];
 }
}
/** Whoever's recorded line is playing. The narrator reads the prose and the letters without a
 * role, so the whole company rests. The player names the hero, so that name never picks a speaker. */
export const endingSpeaker=(actors:readonly Actor[],role:string|undefined)=>role?actors.find(a=>a.id!=='hero'&&a.name===role):undefined;
