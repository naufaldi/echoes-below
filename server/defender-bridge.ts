import type {Actor} from '../shared/types.js';
import type {Save} from './game.js';
import {playedRoom,roomFork} from './playstyle.js';

/** NAU-500: who a Chapter II–VI fight is against, and who stays out of it. Read from the roster the fight actually spawns, so Echo, the Chime's named defenders and Curated encounters each name their own opponents.
 * People (goblins, adepts and the named leaders) yield and stay able to answer; creatures and constructs go still. No one dies to make a room's choice possible (STORY_BIBLE §11 items 3 and 6). */
type Aside=[who:string,seen:RegExp,many?:true];
/** People the room page shows who take no part in the fight. Listed only while the played description still shows them. */
const ASIDE:Record<string,Aside[]>={
 'archive-1':[['the ferryman',/ferryman/]],'archive-2':[['the apprentice',/apprentice/]],'archive-3':[['the bronze librarian',/librarian/]],'archive-4':[['the field medic',/medic/]],
 'archive-7':[['Archivist Sel',/\bSel\b/]],'archive-8':[['the ferryman',/ferryman/]],
 'market-1':[['the refugees in the queue',/refugees/,true]],'market-2':[['the glassblower',/glassblower/]],'market-3':[['the auctioneer',/auctioneer/]],'market-4':[['the children on the stairs',/children/,true]],
 'market-5':[['the troupe',/troupe/],['Scrit’s cousin',/Scrit’s cousin/]],'market-6':[['the young engineer',/engineer/]],'market-7':[['the three councillors',/councillors/,true]],
 'roots-1':[['the gardener',/gardener/],['the prisoners',/prisoner/,true]],'roots-3':[['the healer',/tends the injured/],['her patients',/tends the injured/,true]],'roots-4':[['Tavin',/Tavin/]],
 'roots-6':[['Warden Ys',/\bYs\b/]],'roots-7':[['the captives',/captives/,true]],'roots-8':[['Tavin',/Tavin/],['the last captives',/captives/,true]],
 'choir-1':[['the novice',/novice/]],'choir-3':[['the singers',/singers/,true],['the child',/child/]],'choir-4':[['the conductor',/conductor/],['the novices',/Novices from/,true]],'choir-6':[['the two singers',/singers/,true]],
 'choir-7':[['Conductor Aras',/Aras/]],'choir-8':[['the choir',/choir/]],'depth-2':[['Scrit’s runner',/runner/]],'depth-4':[['Keeper Neris',/Neris/]],'depth-8':[['the people waiting along the road',/wait along the road/,true]],
};
/** Named people who can lead a room's resistance, and how each comes out of a lost fight. */
const LEADERS:Record<string,string>={
 'Archivist Sel':'Sel stays down and lowers his hands, winded but awake. The contract still lies open, and he can still answer for it.',
 'Council Marshal Rusk':'Rusk stays down and lets his blade go, winded, and sends no one else forward.',
 'Conductor Aras':'Aras sinks down inside the cage of sound, spent but breathing. The song still holds him.',
};
/** Fork variants where the people you would fight have already lowered their weapons. */
const LOWERED:Record<string,string>={'depth-2:ally':'They lowered their spears before you spoke. You would strike first.','choir-4:mercy':'Their weapons are already lowered. You would strike first.'};
const PEOPLE=new Set(['goblin_guard','goblin_scout','hobgoblin_commander','resonant_adept']);
const person=(a:Actor)=>!!LEADERS[a.name]||(a.enemyRole?PEOPLE.has(a.enemyRole):a.classId==='goblin');
const proper=(name:string)=>!!LEADERS[name]||name.startsWith('The ');
const COUNT=['','a','two','three','four'];
const plural=(noun:string)=>noun.endsWith('us')?noun.slice(0,-2)+'i':noun.endsWith('y')?noun.slice(0,-1)+'ies':noun+'s';
const cap=(t:string)=>t.charAt(0).toUpperCase()+t.slice(1);
const listed=(items:string[])=>items.length<2?items[0]??'':items.slice(0,-1).join(', ')+' and '+items.at(-1);
/** "Archivist Sel and a bone archer", "three bound skeletons", "the Rootbound Warden and a venom stalker". */
function named(actors:Actor[]){
 const groups:[string,number][]=[];
 for(const a of actors){const g=groups.find(([n])=>n===a.name);if(g)g[1]++;else groups.push([a.name,1]);}
 return listed(groups.map(([name,n])=>{
  if(proper(name))return name.startsWith('The ')?'the'+name.slice(3):name;
  const noun=name.toLowerCase();
  return n>1?`${COUNT[n]??n} ${plural(noun)}`:`${/^[aeiou]/.test(noun)?'an':'a'} ${noun}`;
 }));
}
function aside(s:Save,id:string,roster:Actor[]){
 const description=playedRoom(s,id)?.description??'';
 const shown=(ASIDE[id]??[]).filter(([name,seen])=>seen.test(description)&&!roster.some(a=>a.name===name));
 return shown.length?{who:cap(listed(shown.map(([name])=>name))),many:shown.length>1||!!shown[0]![2]}:undefined;
}
/** The fight action as offered: who would stand against the party, who stays out of it, and whether the party would strike first. */
export function fightOffer(s:Save,id:string,roster:Actor[]){
 const bystanders=aside(s,id,roster),fork=roomFork(s,id),lowered=fork?LOWERED[`${id}:${fork.key}`]:undefined,foes=named(roster);
 return {label:`Fight ${foes}`,description:`Turn-based combat against ${foes}, then choose the outcome.${lowered?' '+lowered:''}${bystanders?` ${bystanders.who} ${bystanders.many?'are':'is'} not part of the fight.`:''}`};
}
/** The page after a won fight: who yielded or went still, how a named leader came through it, and who is unhurt. The room's choice stays with the party. */
export function fightAftermath(s:Save,id:string,roster:Actor[]){
 const leaders=roster.filter(a=>LEADERS[a.name]),people=roster.filter(a=>person(a)&&!LEADERS[a.name]),still=roster.filter(a=>!person(a));
 const bystanders=aside(s,id,roster),line=(group:Actor[],one:string,many:string)=>group.length?`${cap(named(group))} ${group.length>1?many:one}`:'';
 return [line(people,'yields, bruised but breathing.','yield, bruised but breathing.'),line(still,'goes still.','go still.'),...leaders.map(a=>LEADERS[a.name]!),
  bystanders?`${bystanders.who} ${bystanders.many?'are':'is'} unhurt.`:'','The choice here is still yours.'].filter(Boolean).join(' ');
}
