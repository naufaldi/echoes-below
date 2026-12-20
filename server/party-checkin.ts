import {living} from './room-company.js';
import {GameError,log,varkTalksClosed,type Save} from './game.js';
import type {ActionOption} from '../shared/types.js';
import {cookfireCleared} from './scrit-inquiry.js';

const lines:Record<string,[string,string]>={
 approach:["Before we go down, choose what matters to you: answers, people, or simply getting us home. I can look for a route; I cannot choose your reason.","There is no shame in checking our supplies before a dark doorway. Tell me when you are ready. We enter together."],
 hall:["A room can threaten us without an enemy in it. Let us look carefully before deciding where to put our weight.","Do not rush a dangerous crossing to impress anyone. Asking for help is a decision, too."],
 cookfire:["We can listen before reaching for weapons. If a conversation fails, we can still decide what to do next.","I will stand with you, but I would rather understand someone before fighting them. Your call."],
 prison:["Let us keep the person in front of us in mind, not just the door between us. A useful clue is not the only reason to help.","A locked gate is a problem, not an excuse to abandon someone. Let us consider the tools we actually have."],
 bell:["Before committing, think about what we have learned. A loud answer is not always a certain one.","Whatever you decide here, make it your decision. I can offer strength; I cannot lend you conviction."],
 archive:["I prefer a question with room for doubt to an answer that demands obedience. Let us compare what we learn before deciding whom to trust.","Records can matter to living people. I want us to remember that when a page becomes more convenient than a person."],
 market:["A bargain can sound fair until you ask who pays for it. Let us ask that question before we agree.","We can refuse an offer without making an enemy of everyone here. Patience costs less than a fight."],
 roots:["Let us leave ourselves a way back. Curiosity works better when everyone has a chance to return with what we learn.","Check on the others before pressing ahead. Reaching a destination alone is not the victory I came for."],
 choir:["I want to hear what people mean, not only how convincingly they say it. We can ask another question before choosing a side.","A promise should survive the quiet after it is spoken. Let us make only the promises we mean to keep."],
 depth:["We have come a long way. That does not mean we owe the next demand our agreement. We can still choose carefully.","I am here with you now. Take the time you need; I would rather understand the last choice than rush toward it."],
};
/** NAU-498: once a room's question is answered, companions react to what happened and who is still here instead of advising the closed choice. Lines for unchanged moments stay word for word, so their recordings still match. */
const settled:Record<string,[string,string]>={
 archive:["That choice is made, and the archive has already written it down. I would rather read the next page than keep rereading this one.","We decided here, and we carry it honestly, whatever it kept for us or cost us. The water will ask its next question soon enough."],
 market:["The bargain is struck. Now we watch who actually pays for it, and remember that at the next stall.","We have given our answer here. Let us keep the account straight, and not haggle with a choice already made."],
 roots:["That one is settled. Let us count heads before the next door, and make sure the way back is still there.","We made our call. I would rather check our footing ahead than keep looking back at it."],
 choir:["We have said our part here. Let it ring out; the next room will ask its own question.","We gave our answer in this room. Now we live with it in the quiet that follows, and we do not reopen it to sound braver."],
 depth:["That choice is behind us now. Let us save our doubts for the doors still ahead.","It is decided. Take a breath with me; the next demand can wait until we are steady."],
};
function moment(s:Save):[string,string]{
 const f=s.flags,chapter=s.sceneId.split('-')[0];
 if(f[`${s.sceneId}:resolved`]&&settled[chapter])return settled[chapter];
 switch(s.sceneId){
  case'cookfire':
   if(cookfireCleared(s))return["Scrit ran when the guards fell. Whatever else he knew went deeper into the relay with him.","The guards are down and the passage is clear. The courier is still waiting beyond it."];
   if(f.fed)return["Scrit's pot is thinner for sharing, and his guards look at us differently now. That meal bought more than a door.","Scrit trusted us with a key and the truth. Let us reach the courier and keep faith with both."];
   if(f.passage&&s.inventory.guardKey)return["The guards let us through on our word. Scrit watched every step; I doubt he forgets who walked past his pot.","The guards gave us a key and a little trust. Let us not make them regret either."];
   if(f.passage)return["Sparks and a spilled pot. It worked, but nobody here will mistake it for friendship.","We are through, though not with their blessing. Let us be quick and quiet before they think better of it."];
   break;
  case'prison':
   if(f.rescued)return[f['rescue:force']?"Everyone below heard that gate. The courier is free, and whoever waits at the bell knows we are coming.":f['rescue:pick']?"Quiet hands and a stubborn lock. The courier is free, and we added no noise of our own.":f['rescue:unlock']?"The key turned without a sound. The courier is free, and nothing had to break.":"The courier is free. Let us keep them close; they have seen enough of locked doors.",varkTalksClosed(f)?"Vark has heard all he will hear from us. The courier is free and stays close; whatever happens at the bell now, they will not be left behind a gate again.":"The gate is open and the courier stands with us. Let us carry their account to the bell chamber and see who listens."];
   break;
  case'bell':
   if(varkTalksClosed(f))return["Vark will not hear terms from us now. Whatever we do next, we do it with our eyes open.","The talking is over in this chamber. Whatever comes next, we face it together."];
   break;
  case'aftermath':
   return f.fed?["The seal is quiet, not finished. Scrit shared his pot with us; he could sit with it here, or we could carry it down ourselves.","Keeping it with us is a promise. Leaving it with Scrit is a promise too. Choose the one we can keep."]:["The seal is quiet, not finished. If it comes with us, we carry whatever is under it as well.","We carry it, and we carry it carefully. I would rather hold a weight we understand than leave it to chance."];
 }
 return lines[s.sceneId]??lines[chapter]??lines.approach;
}
const checkInKey=(s:Save,id:string)=>`checkin:${s.sceneId.split('-')[0]}:${id}`;
export function checkInActions(s:Save):ActionOption[]{
 if(s.mode!=='explore'||s.companionStoryId||s.party[0].hp<=0)return[];
 return (['mira','oren'] as const).filter(id=>living(s,id)&&!s.flags[checkInKey(s,id)]).map(id=>({id:`checkin:${id}`,label:`Check in with ${id==='mira'?'Mira':'Oren'}`,description:`Sit with ${id==='mira'?'Mira':'Oren'} a moment and hear what is on ${id==='mira'?'her':'his'} mind. No roll and no reward.`,kind:'interact',actorId:id,targetId:id}));
}
export function resolveCheckIn(original:Save,id:string):Save{
 if(!checkInActions(original).some(a=>a.id===id))throw new GameError(422,'ACTION','That companion conversation is not available now.');
 const s=structuredClone(original),who=id.split(':')[1] as 'mira'|'oren';s.presentation=[];
 const text=moment(s)[who==='mira'?0:1];
 s.flags[checkInKey(s,who)]=true;
 log(s,text,who,[],'authored');s.revision++;s.updatedAt=new Date().toISOString();return s;
}
