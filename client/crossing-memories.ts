import type {Journey} from '../shared/journey.js';

/** The last public entry is the current result or the previous chapter at a fork.
 * Older responses without a site can still show the current rescue. */
export function animalAt(j:Journey){
 if(j.stop||j.guest)return;
 const leg=j.history.at(-1);
 if(!leg)return;
 const rescued=leg.result==='both'||leg.result==='people';
 const here=j.stage==='result'&&leg.chapter===j.chapter;
 const returning=j.stage==='fork'&&leg.chapter===j.chapter-1;
 const site=here?j.location:returning?leg.site:undefined;
 if(site==='orchard'&&(rescued||here&&leg.result==='proof'))return 'blackbird';
 if(site==='crypt'&&rescued)return 'dog';
}
export function underSail(j:Journey){
 const outcome=j.history.at(-1)?.result;
 return j.location==='barge'&&j.stage==='result'&&(outcome==='people'||outcome==='both');
}
// The lens, die and party look at the same place as the ferry’s destination.
export const landing={x:-1.51,z:-4.43};
export const channel={x:-2.24,z:-5.59};
export const pilotMark:[number,number,number]=[channel.x+.2*Math.cos(.22),-.16,channel.z-.2*Math.sin(.22)];

export const shoal:[number,number,number]=[-2.56,-.157,-6.01];
type Gesture='belfry'|'press'|'mint'|'crypt';
type Mark={at:[number,number,number];yaw:number;gesture:Gesture;result:'lost'|'proof'};
/** Taking evidence doesn't say who stays. Corin leaves, while Sael is
 * still asking for help. Only a finished result may place these actors.
 * The kiln, gallery and kitchen have their own family scenes. */
export function aftermath(j:Journey):Mark|'gone'|'trapped'|'shore'|undefined{
 const result=j.history.at(-1)?.result;
 if(j.stage!=='result'||(result!=='lost'&&result!=='proof'))return;
 const lost=result==='lost',gesture=j.location;
 switch(gesture){
  case 'belfry':return {gesture,result,at:[.66,.194,-2.82],yaw:.42};
  case 'barge':return 'shore';
  case 'press':return lost?'gone':{gesture,result,at:[.122,0,-1.236],yaw:.337};
  case 'mint':return lost?{gesture,result,at:[-.991,.324,-1.588],yaw:.32}:{gesture,result,at:[.556,0,-2.155],yaw:.19};
  case 'crypt':return lost?{gesture,result,at:[-1.18,.596,-2.421],yaw:.53}:{gesture,result,at:[-1.037,0,-1.404],yaw:.38};
  case 'orchard':return lost?'gone':'trapped';
  case 'switch':case 'foundry':return 'trapped';
  case 'post':case 'kiln':case 'balcony':case 'hearth':return 'gone';
 }
}
