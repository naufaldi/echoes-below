import type {Actor,PublicSave} from '../shared/types.js';
import type {ChimeSite,Journey} from '../shared/journey.js';
import {familyMoment} from './family-moments.js';

type Point=Actor['position'];
type Companion='mira'|'oren';
type Spots=Readonly<Record<Companion,Point>>;
const mark=(a:Actor,position:Point):Actor=>({...a,position,motion:undefined});
const isCompanion=(a:Actor):a is Actor&{id:Companion}=>a.id==='mira'||a.id==='oren';

/** Waiting places leave a clear walk to the hero, and stay off every mark the
 * witnesses and Nell reach at any outcome. By default Mira keeps to the scenery
 * behind the hero and Oren stands near the lens. */
const aside:Spots={mira:[-1.5,.46],oren:[.4,-2]};
const lookouts:Record<ChimeSite,Spots>={
 belfry:aside,barge:aside,press:aside,kiln:aside,mint:aside,crypt:aside,foundry:aside,
 // Corin works in the corner Mira would otherwise hide.
 post:{mira:[.3,-1.9],oren:[1.5,-1.9]},
 // Only Nell and the hero are left in the close-up when Jory is lost.
 orchard:{...aside,oren:[1.6,-1.8]},
 // The valve wheel reaches further out than the other sets.
 switch:{...aside,mira:[-1.6,.25]},
 // The Vale family plays its close-ups across the open floor in front.
 balcony:{...aside,oren:[1.9,.7]},
 hearth:{...aside,oren:[2.2,1]}
};
// A traveler talks to the hero at close quarters. Keep to either side of them.
const roadside:Spots={mira:[-2,-.5],oren:[1.8,1]};
// The root wall comes further in beside Tavin's and Ys's desks.
const rooted:Spots={...roadside,mira:[-1.8,-.5]};
// Whoever writes needs a straight walk to the desk.
const loft:Spots={mira:[-.7,1.1],oren:[.4,-2]};
function waitingSpots(j:Journey):Spots|undefined{
 return j.location?lookouts[j.location]:j.guest?j.chapter===4?rooted:roadside:j.stop==='roost'?loft:undefined;
}
/** Whoever this exchange has called forward. Known only once the choice is made. */
export function steppingIn(j:Journey):Companion|undefined{
 const seal=j.stop==='roost'&&j.delivery&&'mark' in j.delivery?j.delivery.mark:undefined;
 return seal==='wing'?'mira':seal==='hand'?'oren':j.guide;
}
/** Names one walk forward made during this visit, or '' when nobody is on the way.
 * A reload or a restored page has no earlier turn, so everyone starts in place. */
export function calledForward(save:PublicSave|null,turn:{before:PublicSave;after:PublicSave}|null){
 const now=save?.journey,asked=turn?.before.journey;
 if(!save||turn?.after!==save||!now||!asked||now.stage==='road'||steppingIn(asked)||!steppingIn(now))return '';
 return save.id+':'+save.revision;
}

/** Keep the hero on the left. Companions who could answer are already here. One
 * steps forward when asked, then returns to the same spot once the choice is
 * settled. Witnesses use world coordinates, actors use [x, -z]. */
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 49, limit 40); shrink it, never grow it
export function crossingCompany(party:readonly Actor[],j:Journey,witness:readonly [number,number,number]|null,rolling:boolean,site?:Pick<PublicSave,'tactical'>){
 const writing=j.stop==='roost',id=steppingIn(j),spots=waitingSpots(j);
 const helper=id&&party.find(a=>a.id===id&&a.id!==party[0].id);
 const waiting=spots?party.filter(isCompanion).filter(a=>a.id!==id&&a.hp>0&&!site?.tactical?.actors[a.id]?.dead).map(a=>mark(a,spots[a.id])):[];
 // A crossing keeps one set of marks through every outcome, even after the witness has gone.
 const family=familyMoment(j),group=!!(j.location||witness||family||writing&&(helper||waiting.length));
 const hero=mark(party[0],group?[-1.159,-1.157]:[-.91,-.76]);
 const host:Point=family?.nell??(group?[1.395,-.18]:[1.09,.08]);
 const conferring=j.stage==='site'||j.stage==='setback'||j.stage==='reply';
 // Pip hovers beside the usual mark.
 const forward:Point=writing?[-1.769,1.48]:j.guest?.name==='Nell Vale'?[-.6,.3]:[-.32,.31];
 const enterFrom:Point=id&&spots?spots[id]:forward;
 const guide=helper?mark(helper,writing||conferring?forward:enterFrom):undefined;
 const focus=family?.at??witness??(writing?[-.712,1.63,-3.076]:j.stop==='junction'?[-1.17,1,-2.58]:j.stop==='observatory'?[-.68,1.28,-2.1]:undefined);
 const resident:Point|undefined=focus?[focus[0],-focus[2]]:undefined;
 const advising=!!guide&&j.stage==='site'&&!rolling;
 const speaking=guide&&(advising||j.stage==='reply')?guide:undefined;
 const heroFace=speaking?.position??resident??host;
 const waitingFace=resident??host;
 const toWitness=j.location==='belfry'||j.location==='orchard';
 const guideFace=writing?host:advising&&!toWitness?hero.position:waitingFace;
 const hostFace=family?.beat==='supper'?hero.position:family?.face??speaking?.position??resident??hero.position;
 // Party order keeps each companion's body mounted in place as roles change.
 const company=party.flatMap(a=>a.id===guide?.id?guide:waiting.find(w=>w.id===a.id)??[]);
 return {hero,guide,waiting,company,host,enterFrom,advising,heroFace,guideFace,waitingFace,hostFace};
}
