import type {Actor,PublicSave} from '../shared/types.js';
import type {Journey} from '../shared/journey.js';
import {familyMoment} from './family-moments.js';

type Point=Actor['position'];
const mark=(a:Actor,position:Point):Actor=>({...a,position,motion:undefined});
const lookout=(id:string):Point=>id==='mira'?[-1.43,.65]:[.68,-1.82];
export const stagesGuides=(j:Journey)=>j.stage==='site'&&(j.location==='belfry'||j.location==='orchard');

/** Keep the hero on the left. The helper joins the exchange in the open
 * foreground. Witnesses use world coordinates, actors use [x, -z]. */
export function crossingCompany(party:readonly Actor[],j:Journey,witness:readonly [number,number,number]|null,rolling:boolean,site?:Pick<PublicSave,'actions'|'tactical'>){
 const seal=j.stop==='roost'&&j.delivery&&'mark' in j.delivery?j.delivery.mark:undefined;
 const writer=seal==='wing'?'mira':seal==='hand'?'oren':undefined;
 const id=writer??j.guide;
 const helper=id&&party.find(a=>a.id===id&&a.id!==party[0].id);
 const staged=stagesGuides(j);
 const waiting=staged?party.filter(a=>(a.id==='mira'||a.id==='oren')&&a.id!==id&&
  (id?a.hp>0&&!site?.tactical?.actors[a.id]?.dead:site?.actions.some(action=>action.id==='chime:ask:'+a.id))
 ).map(a=>mark(a,lookout(a.id))):[];
 const family=familyMoment(j),group=!!(witness||helper||family);
 const hero=mark(party[0],group?[-1.159,-1.157]:[-.91,-.76]);
 const host:Point=family?.nell??(group?[1.395,-.18]:[1.09,.08]);
 // Step up to give advice, then yield the clear space to the person returning.
 const conferring=j.stage==='site'||j.stage==='setback';
 const beside:Point=family?.beat==='glass'?[1.07,-1.435]:family?.nell?[2.68,-.518]:[.53,-1.41];
 const guide=helper?mark(helper,writer?[-1.769,1.48]:conferring?[-.32,.31]:beside):undefined;
 const enterFrom:Point=staged&&id?lookout(id):writer?[-2.233,-.175]:conferring?beside:[.79,-2.57];
 const focus=family?.at??witness??(j.stop==='roost'?[-.712,1.63,-3.076]:j.stop==='junction'?[-1.17,1,-2.58]:j.stop==='observatory'?[-.68,1.28,-2.1]:undefined);
 const resident:Point|undefined=focus?[focus[0],-focus[2]]:undefined;
 const advising=!!guide&&j.stage==='site'&&!rolling;
 const speaking=guide&&(advising||j.stage==='reply')?guide:undefined;
 const heroFace=speaking?.position??resident??host;
 const guideFace=writer?host:advising&&!staged?hero.position:resident??host;
 const hostFace=family?.beat==='supper'?hero.position:family?.face??speaking?.position??resident??hero.position;
 return {hero,guide,waiting,host,enterFrom,advising,heroFace,guideFace,hostFace};
}
