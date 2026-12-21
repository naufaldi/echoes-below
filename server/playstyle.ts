import {EXPEDITION,expeditionRoom,type ExpeditionId,type ExpeditionRoom} from '../shared/campaign.js';
import {CURATED_ENCOUNTERS} from './encounters.js';
import {promisedTrust} from './chime-guests.js';
import {chimeEpilogues,silentRow} from './chime-endings.js';
import type {Save} from './game.js';
import type {CampaignRecap,EndingId} from '../shared/endings.js';
import {COMPANION_STORIES} from '../shared/companion-stories.js';
import {ferryChoices} from './witness-testimony.js';
import {groundedRoom} from './room-leads.js';
import {companyRoom,living} from './room-company.js';

/** Derived from flags every Release 1 save already records; nothing here is persisted. */
export interface PlaystyleLedger {mercy:number;force:number;stance:'mercy'|'force';mira:number;oren:number;companion:Companion;scrit:'guardian'|'friend'|'scattered'|'stranger';}
type Axis = 'stance'|'scrit'|'companion';
export type ForkVariant = 'mercy'|'force'|'ally'|'wary'|'mira'|'oren';
interface RoomVariant {description:string;choice:[string,string];outcomes:[string,string];dc:number;ally?:{name:string;description:string};}
interface RoomFork {room:ExpeditionId;axis:Axis;variants:Partial<Record<ForkVariant,RoomVariant>>;}
/** Chapter I trust that game.ts already writes as `trust:<key>` flags. */
const MIRA_TRUST=['trap','warning'],OREN_TRUST=['rescue','scrit','vark'];
type Companion = 'mira'|'oren';
/**
 * Issue #57: which companion each room's options win over, read from the `<room>:choice:<n>` flags every save already
 * records. Mercy (sparing, releasing, comforting) and insight (naming, exposing, seeing through) raise Mira's trust;
 * protection (rescuing, guarding, securing a route) and duty (oaths, records owed to families, accountability) raise
 * Oren's. A pragmatic or forceful option raises neither (—). Fork variants reword the options but keep this meaning.
 *
 * | Room      | Option 0                                   | Option 1                                       |
 * |-----------|--------------------------------------------|------------------------------------------------|
 * | archive-1 | Mira: raise the sluice for the ferryman    | Oren: divert the current, keep the records     |
 * | archive-2 | Mira: share the lantern                    | Oren: preserve the living pages                |
 * | archive-3 | Mira: restore the librarian's name         | —: take the drawer, leave the vigil            |
 * | archive-4 | Oren: break the pocket, rescue the medic   | —: open the drain first                        |
 * | archive-5 | Mira: release the copied witnesses         | Oren: keep the testimony for the families      |
 * | archive-6 | Mira: trust Mira to lead                   | Oren: Oren secures a line                      |
 * | archive-7 | Mira: challenge the altered contract       | —: pay with the false history                  |
 * | archive-8 | Mira: send the names home                  | Oren: hold the council to account              |
 * | market-1  | Oren: sponsor the refugees                 | Mira: expose the altered tally                 |
 * | market-2  | Mira: repair the refugee lanterns          | —: finish Tavin's map first                    |
 * | market-3  | Oren: return the fallen soldier's shield   | —: buy the record as evidence                  |
 * | market-4  | Mira: close the council's pipe             | Oren: build a filter for everyone              |
 * | market-5  | Mira: perform the true testimony           | Oren: keep the route secret                    |
 * | market-6  | —: convert the furnace to coal             | Mira: shut it until the prisoners are free     |
 * | market-7  | Oren: demand a public accounting           | Mira: negotiate restitution                    |
 * | market-8  | Mira: carry the letters into the prison    | Oren: keep the letters safe with a courier     |
 * | roots-1   | Mira: teach the prisoners shared silence   | —: cut the irrigation line                     |
 * | roots-2   | Mira: quiet the copied voices              | Oren: keep one recording as evidence           |
 * | roots-3   | Oren: organise a shared evacuation         | Mira: let the healer leave with the injured    |
 * | roots-4   | Mira: open the channel with Tavin          | Oren: have Tavin guide the evacuation          |
 * | roots-5   | Mira: open the valves in sequence          | —: shatter the reservoir                       |
 * | roots-6   | Oren: refuse the bargain before everyone   | Mira: offer Ys a place                         |
 * | roots-7   | Mira: relieve the guard of its duty        | Oren: break the seal, open the gate for all    |
 * | roots-8   | Mira: stay for the reunion meal            | Oren: send the captives up first               |
 * | choir-1   | Mira: let the novice enter on her terms    | Mira: expose the false trial                   |
 * | choir-2   | Mira: teach the missing rest               | Oren: keep the score for the machine           |
 * | choir-3   | Mira: tell the child's joke                | Oren: ask the elders to lift the rule for all  |
 * | choir-4   | Mira: demonstrate the complete circuit     | Oren: refuse the conductor another sacrifice   |
 * | choir-5   | Oren: name the dead, renew Oren's oath     | Oren: carry the record to the families         |
 * | choir-6   | Mira: let each singer speak apart          | —: cooperate without forgiving                 |
 * | choir-7   | Mira: perform the rest, release Aras       | —: break the cage by force                     |
 * | choir-8   | Oren: keep the evacuation route manned     | —: prepare the circuit                         |
 * | depth-1   | Mira: recover the founders' names          | Oren: map the emergency exits                  |
 * | depth-2   | Mira: offer the guards safe passage        | Oren: hold the escape route                    |
 * | depth-3   | Mira: name the contradictions together     | —: cover the glass                             |
 * | depth-4   | Mira: explain the release to Neris         | Oren: secure Neris's escape first              |
 * | depth-5   | Mira: read the maintenance anchors         | Oren: hold the bridge while the party crosses  |
 * | depth-6   | Mira: speak the release command            | —: dismantle the guardian                      |
 * | depth-7   | Mira: free every keeper                    | Oren: seal the core under a shared watch       |
 * | depth-8   | —: go home together                        | Oren: stay to help the settlements             |
 */
/** Every room must appear; tests/backend-playstyle.test.ts checks that, because ExpeditionId is too wide for the compiler to. */
export const CHOICE_TRUST:Record<string,readonly [Companion|null,Companion|null]>={
 'archive-1':['mira','oren'],'archive-2':['mira','oren'],'archive-3':['mira',null],'archive-4':['oren',null],'archive-5':['mira','oren'],'archive-6':['mira','oren'],'archive-7':['mira',null],'archive-8':['mira','oren'],
 'market-1':['oren','mira'],'market-2':['mira',null],'market-3':['oren',null],'market-4':['mira','oren'],'market-5':['mira','oren'],'market-6':[null,'mira'],'market-7':['oren','mira'],'market-8':['mira','oren'],
 'roots-1':['mira',null],'roots-2':['mira','oren'],'roots-3':['oren','mira'],'roots-4':['mira','oren'],'roots-5':['mira',null],'roots-6':['oren','mira'],'roots-7':['mira','oren'],'roots-8':['mira','oren'],
 'choir-1':['mira','mira'],'choir-2':['mira','oren'],'choir-3':['mira','oren'],'choir-4':['mira','oren'],'choir-5':['oren','oren'],'choir-6':['mira',null],'choir-7':['mira',null],'choir-8':['oren',null],
 'depth-1':['mira','oren'],'depth-2':['mira','oren'],'depth-3':['mira',null],'depth-4':['mira','oren'],'depth-5':['mira','oren'],'depth-6':['mira',null],'depth-7':['mira','oren'],'depth-8':[null,'oren'],
};
/** Rooms before the cut-off whose saved choice won this companion over. */
const earned=(f:Save['flags'],rooms:string[],who:Companion)=>rooms.filter(id=>(CHOICE_TRUST[id]??[]).some((c,i)=>c===who&&f[`${id}:choice:${i}`])).length;
export const chapterOneDone=(s:Save)=>!!expeditionRoom(s.sceneId)||s.sceneId==='aftermath'&&s.mode==='complete';
/** A room only counts toward Mercy when a fight was actually on offer there; Curated rooms without an authored encounter count for neither side. */
const fightOffered=(s:Save,id:string)=>!s.tactical||!!CURATED_ENCOUNTERS[id];
/** Reads Chapter I and every expedition room before `before`, so a fork cannot change while the party stands in it. */
export function playstyleLedger(s:Save,before?:string):PlaystyleLedger{
 const f=s.flags,end=before?EXPEDITION.findIndex(r=>r.id===before):EXPEDITION.length,rooms=EXPEDITION.slice(0,end<0?EXPEDITION.length:end).map(r=>r.id);
 const varkFought=chapterOneDone(s)&&!f.negotiated;
 const mercy=+!!f.fed+ +!!f.negotiated+ +(!!f.passage&&!f.guardsDefeated&&!f.fed)+rooms.filter(id=>f[`${id}:resolved`]&&!f[`${id}:defendersDefeated`]&&fightOffered(s,id)).length;
 const force=+!!f.guardsDefeated+ +varkFought+rooms.filter(id=>f[`${id}:defendersDefeated`]).length;
 // Each crossing precedes the chapter's first room. A chapter recap stops BEFORE the next crossing.
 const through=end>=0&&end<EXPEDITION.length?EXPEDITION[end].chapter-(EXPEDITION[end].id.endsWith('-1')?1:0):6;
 const guides=s.chime?.visits.slice(0,through)??[];
 const mira=promisedTrust(s,rooms,'mira')+guides.filter(v=>v?.guide==='mira').length+MIRA_TRUST.filter(k=>f[`trust:${k}`]).length+earned(f,rooms,'mira');
 const oren=promisedTrust(s,rooms,'oren')+guides.filter(v=>v?.guide==='oren').length+OREN_TRUST.filter(k=>f[`trust:${k}`]).length+earned(f,rooms,'oren');
 return {mercy,force,stance:force>mercy?'force':'mercy',mira,oren,companion:oren>mira?'oren':'mira',scrit:scritFate(s)};
}
const scritFate=(s:Save):PlaystyleLedger['scrit']=>s.flags.guardsDefeated?'scattered':s.flags.fed?(chapterOneDone(s)&&!s.inventory.seal?'guardian':'friend'):'stranger';
/** NAU-470: when the party entrusted the seal, it stays seated at Briarwatch under Scrit's watch. Its note reaches the party; its weight stays behind. */
export const sealAtRelay=(s:Save)=>scritFate(s)==='guardian';
/** NAU-471: the trust a companion's private conversations open on. The whole run's ledger plus conversations already answered, never below what an older save recorded. */
export function companionTrust(s:Save):Record<Companion,number>{
 const l=playstyleLedger(s),answered=(who:Companion)=>COMPANION_STORIES.filter(story=>story.speaker===who&&s.flags[`bond:${story.id}`]).length;
 return {mira:Math.max(s.relationships.mira,l.mira+answered('mira')),oren:Math.max(s.relationships.oren,l.oren+answered('oren'))};
}
const scritAlly=(l:PlaystyleLedger)=>l.scrit==='guardian'||l.scrit==='friend';
export const watchArrival=(s:Save)=>scritAlly(playstyleLedger(s,'depth-2'))
 ?'“The runner brought news,” a guard says. “Our orders were to guard the seal. The order to go home never came.”'
 :'A voice comes from behind a shield. “We were told to guard the seal. The order to go home never came. Who sent you?”';
const axisVariant=(axis:Axis,l:PlaystyleLedger):ForkVariant=>axis==='stance'?l.stance:axis==='companion'?l.companion:scritAlly(l)?'ally':'wary';

/** One ledger-driven room per chapter. Choice indices keep their original meaning, so CHOICE_TRUST, XP and cross-room consequences are unchanged. */
export const ROOM_FORKS:RoomFork[]=[
 {room:'archive-1',axis:'stance',variants:{
  mercy:{description:'Black water laps at the steps below Briarwatch. Word has come down from the relay that your party chose talk over steel wherever it could. The ferryman has already loosened his chain and holds a lantern high for you. The seal still makes his boat list.',choice:['Raise the sluice with the ferryman’s help','Divert the current through the empty crypt'],outcomes:['The ferryman works the far wheel while you raise the sluice. His boat rides level, and he promises to carry future refugees. The lower records are soaked.','The ferryman helps you divert the current, then lets his boat go. The records survive. He says the relay’s peace was worth one boat; you are not sure he means it.'],dc:-2,ally:{name:'The ferryman',description:'He heard how you left the relay and has come to the steps to help.'}},
  force:{description:'Black water laps at the steps below Briarwatch. Word of the fighting at the relay has reached the water before you. The ferryman has chained his boat to the far post and keeps a gaff hook across his knees. The seal makes his boat list, and he does not intend to carry armed strangers.',choice:['Persuade the ferryman to raise the sluice with you','Force the current through the empty crypt'],outcomes:['The ferryman lowers the hook and raises the sluice beside you. He saves his boat and promises to carry future refugees, though he watches your weapons the whole way. The lower records are soaked.','You force the current through the crypt. The ferryman cuts his boat loose rather than carry you. The records survive, but his livelihood does not.'],dc:2},
 }},
 {room:'market-5',axis:'scrit',variants:{
  ally:{description:'A travelling troupe rehearses the fall of Briarwatch. A goblin in a borrowed crown waves from the wings: Scrit’s cousin carried the relay’s story down to the market, and the troupe has crossed out the villains the council wrote for you. Behind the curtain, the writer admits the council still expects its own version.',choice:['Perform the true testimony with Scrit’s cousin','Keep the route secret and change the ending'],outcomes:['Scrit’s cousin plays the cook who shared a ration. The audience hears the missing travellers’ names, and the council can no longer dismiss them as rumours.','The play ends in reconciliation, with a goblin cook taking the final bow. The secret route remains safe, but the public truth is postponed.'],dc:-2,ally:{name:'Scrit’s cousin',description:'A goblin player who carried the relay’s story to the market.'}},
  wary:{description:'A travelling troupe performs the fall of Briarwatch. In the council’s script your party are raiders who emptied the relay, and the audience hisses on cue. No one from the relay has come down to tell it differently. Behind the curtain, the writer admits the council supplied every line.',choice:['Win the crowd back with the true testimony','Keep the route secret and change the ending'],outcomes:['The hissing stops when the missing travellers’ names are read. The council can no longer dismiss them as rumours, though some still watch you as the villains of the first act.','The play ends in reconciliation without you in it. The secret route remains safe, and the market keeps its story about you.'],dc:2},
 }},
 {room:'roots-4',axis:'companion',variants:{
  mira:{description:'A lamp burns beside a half-finished map. Tavin sits at the desk, alive and exhausted. Mira reaches him first; she has followed your lead through every hard mercy since Briarwatch, and she does not wait for permission. He tells her that leaving now will doom the other prisoners.',choice:['Let Mira promise to open the channel together','Convince Tavin to guide the evacuation'],outcomes:['Mira makes the promise in their family’s old shorthand. Tavin laughs, then cries, then picks up his pen. For the first time, he accepts help.','Tavin gives you the map and starts leading prisoners to the lift. Mira walks the first stretch beside him before letting him go ahead.'],dc:-2},
  oren:{description:'A lamp burns beside a half-finished map. Tavin sits at the desk, alive and exhausted. Mira stops at the edge of the lamplight, suddenly unable to cross it. Oren, who has stood beside your harder decisions, goes in first and sits down across from Tavin as if this were a debriefing. Tavin says leaving now will doom the other prisoners.',choice:['Help Oren draw up a release plan with Tavin','Have Oren organise an orderly evacuation'],outcomes:['Oren and Tavin argue over the map like old colleagues until the release channel has a schedule. Mira finally sits down beside her brother.','Oren sorts the prisoners into watches and Tavin leads the first group to the lift. Mira follows the last group, still deciding what to say to him.'],dc:0},
 }},
 {room:'choir-4',axis:'stance',variants:{
  mercy:{description:'Bound guardians surround the fifth tuning stone, but their weapons are already lowered. Novices from the Hall of Breaths have spread word of a party that would rather talk than fight. The conductor still insists that one person must replace the keeper for everyone else to leave. Six sockets ring its base, one for each tuning stone, cut so the weight a keeper carries could rest on the stones instead.',choice:['Demonstrate the complete circuit with the novices','Challenge the conductor’s authority'],outcomes:['The novices hold each socket while you light the sequence. The guardians step aside before the circuit is complete.','The choir refuses another sacrifice, and the novices stand with you. The conductor must defend the machine instead of commanding obedience.'],dc:-2,ally:{name:'Choir novices',description:'Singers who heard how you have travelled and came to help.'}},
  force:{description:'Bound guardians surround the fifth tuning stone with their weapons raised. The choir has heard how you came through the deep: steel first. The conductor has sounded the alarm and insists that one person must replace the keeper for everyone else to leave. Six sockets ring its base, one for each tuning stone, cut so the weight a keeper carries could rest on the stones instead.',choice:['Demonstrate the complete circuit under guard','Break the conductor’s hold on the guardians'],outcomes:['You light the sockets one by one with blades at your back. Only when the circuit shines do the guardians lower their weapons.','The guardians’ binding breaks under force. The choir refuses another sacrifice, but some singers keep their distance from you.'],dc:2},
 }},
 {room:'depth-2',axis:'scrit',variants:{
  ally:{description:'A final band of goblins guards a room full of packed bags. One of them wears a scrap of cloth stitched with Scrit’s mark. A runner from the relay reached them days ago with word that the people from above shared food at the cookfire. They lower their spears before you speak.',choice:['Offer the guards safe passage upward','Ask them to help hold the escape route'],outcomes:['The guards shoulder their bags and leave with Scrit’s directions to the market. The runner promises the cookfire will be lit when they arrive.','The guards agree to one final watch, this time with a clear end, a road home and Scrit’s people waiting at the top.'],dc:-2,ally:{name:'Scrit’s runner',description:'A goblin runner carrying word from the relay cookfire.'}},
  wary:{description:'A final band of goblins guards a room full of packed bags. No word has come from the relay or from Vark, and they fear your arrival means both are lost. They form a shield wall the moment they see your weapons.',choice:['Lower your weapons and offer safe passage upward','Order them to hold the escape route'],outcomes:['One by one the guards lower their spears. They leave with directions to the market, still glancing back at you.','The guards hold the route because you leave them no other choice. Their watch has an end now, but they will not remember who gave it kindly.'],dc:2},
 }},
];
/** Issue #15: Scrit's people only help at the ferry when Scrit was actually befriended. */
/** NAU-525: what a room says when the seal stayed at the relay (NAU-470). Four stones travel in the pack, the fifth answers from Briarwatch, the core completes the circuit. Keyed by room, then by fork variant where the room forks. */
const AT_RELAY:Record<string,string>={
 'archive-1:mercy':'Black water laps at the steps below Briarwatch. Word has come down from the relay that your party chose talk over steel wherever it could. The ferryman has already loosened his chain and holds a lantern high for you. The current still tips his boat, and the chain hums back toward the bell far above.',
 'archive-1:force':'Black water laps at the steps below Briarwatch. Word of the fighting at the relay has reached the water before you. The ferryman has chained his boat to the far post and keeps a gaff hook across his knees. The current tips his boat, the chain hums back toward the bell far above, and he does not intend to carry armed strangers.',
 'choir-8':'Four stones answer from your pack. The fifth note comes from Briarwatch. The final key fits. The choir offers supplies for a descent none of them has dared to make.',
 'depth-7':'Five stones surround a hollow where the hungry force pushes against the world. The sixth answers from Briarwatch, and its note lights the last plinth. The refuge built to outlast one war still offers safety in exchange for a new keeper, though the complete circuit is ready.',
};
const atRelay=(s:Save,id:string,variant?:string)=>sealAtRelay(s)?AT_RELAY[variant?id+':'+variant:id]:undefined;
/** The words these rooms used for an entrusted seal before NAU-525 (the carried-seal text, and NAU-487's interim door). */
const BEFORE_RELAY:Record<string,string[]>={'choir-8':['Five stones answer one another and the final key fits. The choir offers supplies for a descent none of them has dared to make.']};
/** An entry logged with an earlier description of this room, rewritten to what the room says now that the seal stays at the relay. */
export function relayEntryText(s:Save,id:string,text:string):string|undefined{
 if(!sealAtRelay(s))return;
 const fork=roomFork(s,id),now=atRelay(s,id,fork?.key);if(!now)return;
 for(const old of [fork?.variant.description,expeditionRoom(id)?.description,...BEFORE_RELAY[id]??[]])if(old&&old!==now&&text.startsWith(old))return now+text.slice(old.length);
}
const ARCHIVE_8_WITHOUT_SCRIT='The families above receive word. The ferryman and two Briarwatch lamplighters help carry the pages out of the flooded relay.';

/** NAU-488: option 1 at the Sluice Stair costs the ferryman his boat in either variant. The landing and The Long Way Home remember it. */
const LOST_BOAT={mercy:'The ferryman has no boat now, only an oar across his shoulders. He walks the landing beside you.',force:'The ferryman has no boat now, only an oar across his shoulders. He keeps his distance from your weapons.'};
const withoutBoat=(text:string)=>text.replace('a ferryman with his boat','a ferryman with an oar and no boat');
const STEEL_WATCH='The core is sealed, the stairs are guarded, and every threat between Briarwatch and the deep has met your steel.';
const MIXED_WATCH='The core is sealed and the stairs are guarded. You remember the ring of steel on the way down. You remember the faces of those you spared.';
export function shownEnding(s:Save){
 if(s.ending?.startsWith(`${ENDINGS['iron-watch'].title}. ${STEEL_WATCH}`)&&playstyleLedger(s).mercy)return s.ending.replace(STEEL_WATCH,MIXED_WATCH);
 return s.ending&&lostBoat(s)&&s.ending.startsWith(`${ENDINGS['long-way-home'].title}. `)?withoutBoat(s.ending):s.ending;
}
export function lostBoat(s:Save){if(s.flags['archive-1:choice:1'])return LOST_BOAT[roomFork(s,'archive-1')?.key==='force'?'force':'mercy'];}
export function roomFork(s:Save,id:string){const fork=ROOM_FORKS.find(f=>f.room===id);if(!fork)return;const key=axisVariant(fork.axis,playstyleLedger(s,id));return {fork,key,variant:fork.variants[key]!};}
/** The room as this run experiences it: the base template with any fork variant and continuity applied, naming only what the party knows (NAU-496). */
export function playedRoom(s:Save,id:string):ExpeditionRoom|undefined{const room=forkedRoom(s,id);return room&&groundedRoom(s,companyRoom(s,room,id==='roots-4'?roomFork(s,id)?.key:undefined));}
function forkedRoom(s:Save,id:string):ExpeditionRoom|undefined{
 const room=expeditionRoom(id);if(!room)return;
 const fork=roomFork(s,id);
 if(fork){const v=fork.variant;return {...room,description:atRelay(s,id,fork.key)??v.description,choice:v.choice,outcomes:v.outcomes,dc:room.dc+v.dc};}
 if(id==='archive-8')return {...room,choice:ferryChoices(s),...(scritAlly(playstyleLedger(s,id))?{}:{outcomes:[ARCHIVE_8_WITHOUT_SCRIT,room.outcomes[1]] as [string,string]})};
 const relay=atRelay(s,id);return relay?{...room,description:relay}:room;
}
export function projectFork(s:Save,scene:{id:string;description:string;entities:{id:string;name:string;kind:string;position:[number,number];description:string;modelClassId?:string}[]}){
 const fork=roomFork(s,scene.id),way=scene.entities.find(e=>e.id==='encounter'),played=playedRoom(s,scene.id);
 if(way&&played)way.description=played.choice[0];
 if(played)scene.description=played.description;
 if(!fork)return;
 const v=fork.variant;
 if(v.ally&&s.mode==='explore'&&!s.flags[`${scene.id}:resolved`])scene.entities.push({id:'fork-ally',name:v.ally.name,kind:'npc',modelClassId:'scout',position:[4,2],description:v.ally.description});
}

export interface CampaignEnding {id:EndingId;title:string;text:string;}
export const ENDINGS:Record<CampaignEnding['id'],CampaignEnding>={
 'night-post':{id:'night-post',title:'The Night Post',text:'Nell empties her bag onto the steps. Sixty houses ask to come up. Forty ask to stay. The cat votes twice. For a long time nobody speaks. Then the bakers bring down a bench and the miners bring up a table, and they meet halfway to set the hours of the post. Some mornings the street is in two places at once. A child can cross between them for the price of a stamp.'},
 'street-of-lamps':{id:'street-of-lamps',title:'The Street of Lamps',text:'The first lamp goes up on a broom handle. A second appears across the ravine. Then every hand you freed on the way down finds something to carry a flame in. By dawn there is a crooked street of light all the way to Briarwatch. The old deeds stay locked in the council vault. Next winter the Row gets its first bill for lamp oil. Harl Vale hangs it proudly over the mantel.'},
 'brass-verdict':{id:'brass-verdict',title:'The Brass Verdict',text:'Every scrap of testimony sounds in a different voice. At noon the bell repeats a councillor’s promise to trade one street for another year of safety. By dusk the town has voted to give the houses back. Then the bell goes on ringing. A private quarrel. An apology at a bedside. A love letter someone took to the grave. Nell climbs the tower herself and ties the clapper still.'},
 'wandering-house':{id:'wandering-house',title:'The Wandering House',text:'Nell turns the key in a stretch of empty air. Beyond it the neighbours are holding a meeting in a kitchen. They take a vote. By a margin of one, Larkspur Row resigns from Briarwatch. On the first wet night of every month a blue door appears wherever someone has no roof. A man in an apron asks how many places to set.'},
 'seventh-door':{id:'seventh-door',title:'The Seventh Door',text:'The six stones fall quiet. In the space where a keeper used to stand, you set down the key. A hundred hands turn it from the other side. Larkspur Row comes through one house at a time, laundry still out, a cat asleep on a sill. The neighbours carry their evidence straight to the square. They keep the originals. From now on the council gets a copy.'},
 'open-relay':{id:'open-relay',title:'The Open Relay',text:'Scrit’s cookfire burns at the top of the stairs, and the relay is a crossroads again instead of a border. Market workers, freed prisoners and goblin cooks share the same road to Briarwatch. Every fight you could have started and did not is someone walking home. When the Bell rings now, it announces arrivals.'},
 'long-way-home':{id:'long-way-home',title:'The Long Way Home',text:'The people you spared walk ahead of you: prisoners, singers, a ferryman with his boat. The relay is quiet, and the goblins who kept it have gone somewhere no one thought to ask about. Briarwatch will learn a gentle story of the descent with one conversation still unfinished. The Bell stays silent until someone goes back down to finish it.'},
 'broken-chain':{id:'broken-chain',title:'The Broken Chain',text:'You fought your way to the heart of the machine, and at the end you broke the oldest bargain instead of another enemy. No keeper remains below. Briarwatch is safe, and wary of the party who made it so; the market tells your story with the weapons left in. Some below will remember the cost. Neris will remember the morning.'},
 'iron-watch':{id:'iron-watch',title:'The Iron Watch',text:`${STEEL_WATCH} Oren draws up a rota that no one is bound to keep forever, and Mira signs it last. The town above sleeps soundly. The deep remembers you as the party that won, and keeps quiet when your watch passes.`},
};
/** The whole run decides the ending: the ledger's stance, Scrit's fate and the Heart Below decision. The final room's choice closes it. */
export function selectEnding(s:Save):CampaignEnding{
 const vow=s.chime?.vow;
 if(vow&&vow!=='relay')return ENDINGS[({post:'night-post',door:'seventh-door',lamps:'street-of-lamps',court:'brass-verdict',house:'wandering-house'} as const)[vow]];
 const l=playstyleLedger(s);
 if(l.stance==='mercy'){const home=ENDINGS[scritAlly(l)?'open-relay':'long-way-home'];return lostBoat(s)?{...home,text:withoutBoat(home.text)}:home;}
 if(s.flags['depth-7:choice:0'])return ENDINGS['broken-chain'];
 const watch=ENDINGS['iron-watch'],text=l.mercy?watch.text.replace(STEEL_WATCH,MIXED_WATCH):watch.text;
 return {...watch,text:living(s,'mira')&&living(s,'oren')?text:text.replace('Oren draws up a rota that no one is bound to keep forever, and Mira signs it last.','The first watch ends at dawn. The next names are already on the rota.')};
}
/** NAU-507: endings whose own text already says what the Heart Below settled. Every other ending tells it before the First Morning. */
const HEART_SETTLED:ReadonlySet<EndingId>=new Set(['broken-chain','iron-watch','seventh-door']);
const decided=(s:Save,id:string)=>s.facts.find(f=>f.id==='decision:'+id)?.text??playedRoom(s,id)!.outcomes[s.flags[`${id}:choice:0`]?0:1];
export function endingText(s:Save){const ending=selectEnding(s),[heart,last]=EXPEDITION.slice(-2).map(r=>decided(s,r.id));return [`${ending.title}.`,ending.text,...HEART_SETTLED.has(ending.id)?[]:[heart],last,...s.chime?[silentRow(s.chime)??[]]:[]].flat().join(' ');}
const FIRST_MORNING={
 delver:['On the last stair you spot a chalk arrow pointing to the market.','At the fork you spot a chalk arrow pointing back to the lift.'],
 envoy:['At the town gate you hear the same greeting in different accents.','Below the relay you hear different names for the same stretch of road.'],
 survivor:['At the town gate you hear the latch rattle before it holds.','You spot a loose spring in the latch of the lift gate.'],
};
/** #69: the ending page's recap. Only for a finished descent whose saved ending carries this title; a Release 1 run keeps the untitled ending it was shown and gets none. */
export function campaignRecap(s:Save):CampaignRecap|undefined{
 if(s.mode!=='complete'||s.sceneId!==EXPEDITION.at(-1)!.id)return;
 const ending=selectEnding(s);if(!s.ending?.startsWith(`${ending.title}. `))return;
 const l=playstyleLedger(s),row=s.chime&&silentRow(s.chime);return {endingId:ending.id,title:ending.title,stance:l.stance,spared:l.mercy,fought:l.force,companion:l.companion,mira:l.mira,oren:l.oren,scrit:l.scrit,
  ...(!s.chime&&{morning:FIRST_MORNING[s.party[0].backgroundId][s.flags['depth-8:choice:0']?0:1]}),
  vark:`In Briarwatch, Vark ${s.flags.negotiated&&s.flags['parley:evidence']?'keeps his promise and ':''}stands before the council. “I ordered the gate locked. The courier tried to warn you. I stopped them.”`,
  ...(l.scrit==='stranger'&&s.flags.scritTalk?{heardScrit:true}:{}),...(lostBoat(s)?{boatLost:true}:{}),...(s.chime?.vow?{epilogues:chimeEpilogues(s,s.chime,l)}:{}),...(row&&s.ending.endsWith(' '+row)?{row}:{})};
}
