import type {BackgroundId,ClassId} from '../shared/types.js';
import type {ChimeSite} from '../shared/journey.js';
import type {ChimeState} from './chime.js';
import type {Save} from './game.js';
import {roomFork,type PlaystyleLedger} from './playstyle.js';
import {absentAt,living} from './room-company.js';

const origins:Record<BackgroundId,string>={
 delver:'The door you marked in chalk still opens in your dreams. These days you recognise the landing.',
 envoy:'You take your name off the census and sign the correction in the same ink.',
 survivor:'One morning you leave the house without trying your old key on the way out.',
};
const vocations:Record<ClassId,string>={
 guardian:'At the school you teach a roomful of apprentices how to carry someone down a dark stair. They take turns being rescued.',
 scout:'A year later, the town pays you to test the locks on its records office. You send the invoice from inside.',
 adept:'Your first lecture on time runs a little long. When you finish, the students outside are still waiting to come in.',
 cleric:'You leave the little shrine open all night. Someone has been leaving warm bread there for the early shift.',
};
const letters={
 post:'Harl votes to stay. Nell votes to leave. They meet for breakfast on the landing every morning, and for the first time in years have news to tell each other.',
 lamps:'Nell’s first delivery is a bill. Her second is an invitation to supper at every house on the street. She does the round twice.',
 court:'Nell opens a post office under the tower. Only the addressee can break her blue seals. She turns away the mayor three times.',
 house:'You get a postcard without a stamp. “Rain in the west. Twelve for supper. Dad has found a place by the sea.”',
 door:'Nell takes a week off. When you call, her father is downstairs doing the washing up. From above comes the extravagant sound of someone sleeping in.',
 relay:'Nell takes the key and goes door to door. The last time you see her, a dozen neighbours in yellow coats have joined the search.',
};
/** NAU-508: who each detour's rescue set free, as the ending page names them. */
const freed:Record<ChimeSite,string>={belfry:'Kes',post:'Corin',barge:'Anja’s crew',press:'Vela',kiln:'Harl',mint:'Bess and the minters',orchard:'Jory',switch:'Lieutenant Ren and the evacuees from the cage',balcony:'the singers',crypt:'Sael',hearth:'the neighbours behind the kitchen wall',foundry:'Ione'};
const list=(names:string[])=>names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0];
/** NAU-508: the ending page's last word on a silent chime. Who the party saw go free is known; the rest of the Row is still looking, and nothing is decided for it. */
export function silentRow(c:ChimeState){
 if(c.vow!=='relay')return;
 const names=c.visits.flatMap(v=>v&&(v.result==='people'||v.result==='both')?[freed[v.site]]:[]);
 return ['The chime stays silent. No one decides for Larkspur Row.',
  names.length?'Nell keeps a list of everyone you saw go free: '+list(names)+'. Everyone else on the Row is still looking for a way out.':'Nobody you met there was seen going free. The whole Row is still looking for a way out.',
  ...(c.post?.dispatch==='ballot'?['Their ballots go uncounted.']:[])].join(' ');
}
/** Only attach these letters after the final delivery. Each voice pays off a different choice. */
export function chimeEpilogues(s:Save,c:ChimeState,l:PlaystyleLedger){
 const hero=s.party[0],helped=(who:'mira'|'oren')=>c.visits.filter(v=>v?.guide===who).length;
 const scout=living(s,'mira'),soldier=living(s,'oren'),planner=roomFork(s,'roots-4')?.key==='oren'?'oren':'mira';
 const mira=helped('mira')>=2?'Your post arrives in a cipher Mira taught you on the road. The first line is always a joke. The second is always a map.':
  s.flags['roots-4:choice:0']&&absentAt(s,'roots-4',planner)?'Tavin keeps the channel open. A little launch takes families across, free of charge.':
  s.flags['roots-4:choice:0']?(planner==='oren'?'Tavin keeps the schedule he and Oren drew up. A little launch takes families across the old prison channel on time, free of charge.':'Mira and Tavin keep their promise. A little launch takes families across the old prison channel, free of charge.'):'Mira sets her brother’s evacuation map beside her own. By autumn the two of them have drawn a new road home.';
 const oren=helped('oren')>=2?'Oren turns the first landing into a rescue station. There is a spare coil of rope under the bench with your name on it.':
  s.flags['depth-7:choice:1']?'Oren volunteers for the first watch. On the stroke of six he puts his coat on, hands the keys to his relief and goes fishing.':'Oren puts a brass plate where the keeper stood. It lists the names he could find and leaves room for the rest.';
 const delivery=c.post?.dispatch==='ballot'&&c.vow!=='post'?' Nell ties the uncounted ballots with a ribbon and hands them back to the people who wrote them.':'';
 const close=l.mira===l.oren?'They sign the letter together.':l.companion==='mira'?'Mira encloses a second copy, just for you.':'Oren carries it to you himself.';
 const pip=c.promises?.find(p=>p.at==='approach');
 const delivered=pip?.topic==='bond'?'Pip comes home with a dog the size of a wardrobe.'+(scout?' Mira measures him twice, writes a very small apology in the margin of her map and puts the kettle on.':''):'A red thread runs from the letterbox to your boot. At the other end Pip has tied a perfect bow. For once, you find your way home in the dark.';
 const last=scout&&soldier?'In two familiar hands it says, “Another job. Bring boots.” '+close:scout||soldier?`You know ${scout?'Mira':'Oren'}’s hand at once. “Another job. Bring boots.”`:'Inside is a map of the road home. Someone has marked every place you stopped.';
 return [{who:hero.name,text:origins[hero.backgroundId]+' '+vocations[hero.classId as ClassId]},
  ...(scout?[{who:'Mira',text:mira}]:[]),...(soldier?[{who:'Oren',text:oren}]:[]),{who:'Nell Vale',text:letters[c.vow!]+delivery},
  ...(pip?[{who:'Pip, by return post',text:delivered}]:[]),
  {who:'The last letter',text:'A year to the day, a wet envelope slips under your door. '+last}];
}
