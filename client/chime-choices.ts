import type {ActionOption,Actor,PublicSave} from '../shared/types.js';
import type {Journey} from '../shared/journey.js';

type Helper=NonNullable<Journey['guide']>;
const HELPERS:readonly Helper[]=['mira','oren'];
/** A place on the crossing page. Its position is its number key, so a settled helper keeps the place their question had. */
export type ChoiceSlot={kind:'action';action:ActionOption}|{kind:'helper';member:Actor;chosen:boolean};
/**
 * The page's places in order (#278). Once a helper is chosen the engine stops offering both questions; their places stay as status, right after the roll,
 * so every remaining choice keeps its number. Read from the public save alone, so a reload shows the same page.
 */
export function choiceSlots(save:Pick<PublicSave,'actions'|'party'|'tactical'>,j:Pick<Journey,'stage'|'guide'>):ChoiceSlot[]{
 const slots:ChoiceSlot[]=save.actions.map(action=>({kind:'action',action})),roll=save.actions.findIndex(a=>a.id==='chime:roll');
 if(j.stage!=='site'||!j.guide||roll<0)return slots;
 const helpers=HELPERS.flatMap(id=>{const member=save.party.find(a=>a.id===id);return member&&(id===j.guide||member.hp>0&&!save.tactical?.actors[id]?.dead)?[{kind:'helper' as const,member,chosen:id===j.guide}]:[];});
 slots.splice(roll+1,0,...helpers);return slots;
}
/** The choice a number key picks: nothing for a helper's settled place, so an old habit never lands on another choice. */
export const keyedChoice=(slots:readonly ChoiceSlot[],key:string)=>{const slot=/^[1-9]$/.test(key)?slots[Number(key)-1]:undefined;return slot?.kind==='action'?slot.action:undefined;};
type Moment={id:string;journey?:Pick<Journey,'stage'|'location'|'guide'>};
/** Choosing a helper stays on the same page: it keeps its scroll and focus. Every other step opens a new page at its heading. */
export const helperJustChosen=(before:Moment|undefined,after:Moment)=>!!before&&before.id===after.id&&before.journey?.stage==='site'&&after.journey?.stage==='site'&&before.journey.location===after.journey.location&&!before.journey.guide&&!!after.journey.guide;
/** `offer` is the question as it was asked. It holds the card's height, so the settled words never move the choices below. */
export const HELPER_COPY:Record<Helper,{offer:[string,string];chosen:string;resting:string}>={
 mira:{offer:['Let Mira guide you','Roll with advantage. Keep the higher die.'],chosen:'Mira is guiding you',resting:'Mira sits this out'},
 oren:{offer:['Have Oren stand ready','After a miss, protect the people here without spending a ration.'],chosen:'Oren stands ready',resting:'Oren sits this out'},
};
