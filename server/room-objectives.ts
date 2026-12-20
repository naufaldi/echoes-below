import {EXPEDITION} from '../shared/campaign.js';
import type {Scene} from '../shared/types.js';
import {offeredLetter} from './chime-post.js';
import type {Save} from './game.js';
import {sealAtRelay} from './playstyle.js';
import {logisticsActions} from './logistics.js';

// Name only what can be seen on entry. The clue and both outcomes wait for a decision.
const rooms:Record<string,[string,string]>={
 'archive-1':['Sluice marks','Get three people and a heavy seal across the black water.'],
 'archive-2':['Cut reeds','Find a light for the apprentice. What can you afford to burn?'],
 'archive-3':['Missing drawer','Decide whether the bronze librarian should wake.'],
 'archive-4':['Triage board','Bring the medic down from the ceiling.'],
 'archive-5':['Speaking mask','Answer the request of a voice that sounds like Tavin.'],
 'archive-6':['Extra shadow','Lead the party over the glass, one step at a time.'],
 'archive-7':['Bronze contract','Get the second stone without losing a cherished memory.'],
 'archive-8':['Recovered names','Choose who should hear the names first.'],
 'market-1':['Water tally','Get the people in the queue through the market gate.'],
 'market-2':['Cracked lamp','Decide whose light the glassblower should mend first.'],
 'market-3':['Old insignia','Decide whether to break the soldier’s binding or buy his service record as proof.'],
 'market-4':['Well water','Give the market clean water before the guilds come to blows.'],
 'market-5':['Stage directions','Choose which version of Briarwatch the crowd will take home.'],
 'market-6':['Heat gauge','Stop the furnace from drawing strength from prisoners.'],
 'market-7':['Council writ','Decide what the council must give up for the third stone.'],
 'market-8':['Survey mark','Find a safe route for the letters before the lift leaves.'],
 'roots-1':['Living knot','Help the prisoners defy the gardener.'],
 'roots-2':['Clay figure','Decide whether to keep a voice that was taken by force.'],
 'roots-3':['Thorn bandages','Find a way out for the healer and her patients.'],
 'roots-4':['Unfinished map','Help Mira’s brother choose between the channel and the road.'],
 'roots-5':['Valve marks','Free the fourth stone from its bed of amber.'],
 'roots-6':['Place settings','Answer the warden’s invitation with the whole prison watching.'],
 'roots-7':['Gate seal','Get the last of the prisoners across the bridge.'],
 'roots-8':['Folded map','Decide how to say goodbye before the descent resumes.'],
 'choir-1':['Breath pipe','Give the novice a say in her trial.'],
 'choir-2':['Hanging score','Decide who needs the missing measure most.'],
 'choir-3':['Chalk slate','Find a way for a child to hear someone laugh.'],
 'choir-4':['Stone circle','Claim the fifth stone without leaving a new keeper behind.'],
 'choir-5':['Sealed memorial','Choose where Oren’s company will be remembered.'],
 'choir-6':['Divided key','Help the two singers bring their halves of the key together.'],
 'choir-7':['Conductor’s rail','Bring the long performance to an end.'],
 'choir-8':['Five sockets','Give the choir a part in the final descent.'],
 'depth-1':['Chisel marks','Choose what to recover from the founders’ stair.'],
 'depth-2':['Packed bags','Give the goblins a way off the watch.'],
 'depth-3':['Dark glass','Help the party leave its perfect reflections behind.'],
 'depth-4':['Keeper’s circle','Plan how to get Neris out of the circle.'],
 'depth-5':['Strained anchor','Get everyone across the broken spans.'],
 'depth-6':['Turning blades','Find a way past the guardian to the sixth stone.'],
 'depth-7':['Open circuit','Decide who, if anyone, should keep the watch.'],
 'depth-8':['Morning register','Choose where to spend your first free morning.']
};

export const evidenceX=-3.3;
/** NAU-525: the seal stayed at the relay, so only people cross the black water. */
const AT_RELAY:Record<string,string>={'archive-1':'Get three people across the black water.'};
const aim=(s:Save):[string,string]|undefined=>{const heading=rooms[s.sceneId],relay=heading&&sealAtRelay(s)?AT_RELAY[s.sceneId]:undefined;return heading&&relay?[heading[0],relay]:heading;};
/** The Chime names the evidence after what is seen; both campaigns share each room's question (NAU-516). */
export function roomHeading(s:Save){return s.chime?aim(s):undefined;}
const canCamp=(s:Save)=>s.tactical?logisticsActions(s).some(a=>a.id==='camp:short'||a.id==='camp:long'):!s.flags[s.sceneId+':rest'];
export function projectObjective(s:Save,scene:Scene){
 const heading=aim(s);if(!heading)return;
 const [object,question]=heading,here=s.sceneId,resolved=s.flags[here+':resolved'];
 if(s.mode==='combat'&&!resolved){scene.objective=question;return;}
 if(s.mode!=='explore')return;
 const clue=s.chime?scene.entities.find(e=>e.id==='evidence'):undefined;
 if(clue){clue.position[0]=evidenceX;clue.name=s.flags[here+':evidence']?'Studied · '+object:object;}
 if(s.chime&&s.flags[here+':supplies']){
  const cache=scene.entities.find(e=>e.id==='supplies');if(cache)cache.name='Empty chest';
 }
 if(!resolved){scene.objective=question;return;}
 const i=EXPEDITION.findIndex(r=>r.id===here),next=EXPEDITION[i+1];
 if(offeredLetter(s))scene.objective='Nell has a letter here. Collect it before you leave.';
 else if(!next)scene.objective='Walk out into the morning.';
 else scene.objective=next.chapter===EXPEDITION[i].chapter?'Take the road to '+next.title.replace(/^The /,'the ')+'.':canCamp(s)?'Make camp or set out for the next chapter.':'Set out for the next chapter.';
}
