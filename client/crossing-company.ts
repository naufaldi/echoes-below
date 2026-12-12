import type {Actor} from '../shared/types.js';
import type {Journey} from '../shared/journey.js';
import {familyMoment} from './family-moments.js';

type Point=Actor['position'];
const mark=(a:Actor,position:Point):Actor=>({...a,position,motion:undefined});

/** Keep the hero on the left. The helper joins the exchange in the open
 * foreground. Witnesses use world coordinates, actors use [x, -z]. */
export function crossingCompany(party:readonly Actor[],j:Journey,witness:readonly [number,number,number]|null,rolling:boolean){
 const helper=j.guide&&party.find(a=>a.id===j.guide&&a.id!==party[0].id);
 const family=familyMoment(j),group=!!(witness||helper||family);
 const hero=mark(party[0],group?[-1.159,-1.157]:[-.91,-.76]);
 const host:Point=family?.nell??(group?[1.395,-.18]:[1.09,.08]);
 // Step up to give advice, then yield the clear space to the person returning.
 const conferring=j.stage==='site'||j.stage==='setback';
 const beside:Point=family?.beat==='glass'?[1.07,-1.435]:family?.nell?[2.68,-.518]:[.53,-1.41];
 const guide=helper?mark(helper,conferring?[-.32,.31]:beside):undefined;
 const enterFrom:Point=conferring?beside:[.79,-2.57];
 const focus=family?.at??witness;
 const resident:Point|undefined=focus?[focus[0],-focus[2]]:undefined;
 const advising=!!guide&&j.stage==='site'&&!rolling;
 const speaking=guide&&(advising||j.stage==='reply')?guide:undefined;
 const heroFace=speaking?.position??resident??host;
 const guideFace=advising?hero.position:resident??host;
 const hostFace=family?.beat==='supper'?hero.position:family?.face??speaking?.position??resident??hero.position;
 return {hero,guide,host,enterFrom,advising,heroFace,guideFace,hostFace};
}
