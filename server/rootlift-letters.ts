import type {Save} from './game.js';

/** NAU-492: what becomes of the refugees’ letters from the Rootlift, on a narrator page after the recorded departure from A Place Without Locks. Carried letters reach their people or go back unopened; letters left above get the list of names the party promised. Anyone who went up earlier with the healer or Tavin is accounted for. */
const LETTERS={
 carried:[
  'Before anyone eats, you untie the refugees’ bundle. Captives find their own names on the envelopes and read them at the table.',
  'At the lift you untie the refugees’ bundle and call out the names. Captives step forward to take their letters.',
 ],
 carriedEarly:' Envelopes for the prisoners who already went up ride the lift after them.',
 unanswered:' A few envelopes find no one. They go back up unopened, so the people who wrote them hear the truth instead of nothing.',
 above:[
  'Before anyone eats, you write down every captive’s name and send the list up on the empty lift. It is the answer you promised the courier keeping the letters above. Each name on it can claim its own envelope at the top.',
  'As the cage rises, you send up a list of every captive’s name with them. It is the answer you promised the courier keeping the letters above. Each name on it can claim its own envelope at the top.',
 ],
 aboveEarly:' The prisoners who already went up can claim theirs first.',
 unclaimed:' Letters with no name on the list will go back to their writers with the truth.',
} as const;
export function lettersPayoff(s:Save,room:string,choice:0|1){
 if(room!=='roots-8')return;
 const f=s.flags,early=!!(f['roots-3:choice:1']||f['roots-4:choice:1']);
 if(f['market-8:choice:0'])return LETTERS.carried[choice]+(early?LETTERS.carriedEarly:'')+LETTERS.unanswered;
 if(f['market-8:choice:1'])return LETTERS.above[choice]+(early?LETTERS.aboveEarly:'')+LETTERS.unclaimed;
}
