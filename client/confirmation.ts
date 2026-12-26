import type {ActionOption} from '../shared/types.js';
/** Branch closers end their description with "Closes: …" or a conditional "Success closes: …" (server/game.ts `closes`). Keep that clause verbatim so the condition stays visible. */
export function splitCloses(description:string):{text:string;closes?:string}{
 const at=description.search(/(?:^|(?<=[.!?])\s+)[^.!?]*\bcloses:/i);
 return at<0?{text:description}:{text:description.slice(0,at).trim(),closes:description.slice(at).trim()};
}
/** Show the quiet fallback only when that action is actually offered. */
export function confirmationCopy(a:ActionOption,options:readonly ActionOption[]=[]){
 if(a.id==='pick'&&options.some(o=>o.id==='unlock'))return {text:'A miss costs time. You can still use the guard key to slip in quietly.'};
 return splitCloses(a.description);
}
/** Routine checks get a light confirmation; risky or branch-closing actions keep the strong centered modal. */
export const strongConfirmation=(a:ActionOption)=>!!a.dangerous||splitCloses(a.description).closes!==undefined;
/**
 * Authored `interact` actions that only read, ask or answer: check-ins, companion conversations, the Counterweight plate and its controls,
 * and the puzzle rooms' inspect and question steps. The engine offers the Counterweight controls only after the plate is read, so their order is known.
 * Every other `interact` (a story choice, an ally's help, a puzzle step that commits) keeps its card.
 */
const READS=/^(checkin:|bond_(begin|reply):|exp_talk$|counterweight:(read|pawl|weight|pin|reset)$|scrit:(supplies|captive|ward)$|courier:|parley:(prisoner|ward|evidence)$|infirmary:(inspect|signal)$|ink:(inspect|ask)$|index:read$|side:[^:]+:investigate$)/;
/**
 * Free actions commit without a card (#62, #96): no dice, nothing spent, no branch closed. A check, a danger flag or a `closes` clause always vetoes.
 * Searches and reads (`inspect` without a check) and questions (`talk`) are free by kind; `interact` only for the authored ids above.
 */
export function freeAction(a:Pick<ActionOption,'id'|'kind'|'description'|'check'|'dangerous'>){
 if(a.check||a.dangerous||splitCloses(a.description).closes!==undefined)return false;
 return a.kind==='inspect'||a.kind==='talk'||a.kind==='interact'&&READS.test(a.id);
}
export type Confirmation='none'|'light'|'strong';
export function confirmationFor(a:ActionOption):Confirmation{return freeAction(a)?'none':strongConfirmation(a)?'strong':'light';}

/** Present only consequences the server has already disclosed. A protected
 * choice needn't be a threat. Never use the wording here to authorize a move. */
// oxlint-disable-next-line eslint/complexity -- existing hotspot (complexity 43, limit 40); shrink it, never grow it
export function decisionNote(a:ActionOption){
 const {closes}=splitCloses(a.description);
 if(!closes)return;
 const parts=/^(?:(Success|Victory) )?closes:\s*(.+)$/i.exec(closes);
 const note=(title:string,lines:string[],accept='Choose this',back='Go back')=>({title,lines,accept,back});
 if(!parts)return note('Before you decide',[closes]);
 const [,when,clause]=parts,lost=clause.replace(/\.$/,'').split('; ');
 const named=lost.map(name=>'“'+name+'”').join(' and ');
 const id=a.id;
 if(when)return note(when.toLowerCase()==='victory'?'If you win the fight':'If the check succeeds',lost.map(loss),a.check?'Roll':'Start battle');
 if(id.startsWith('chime:go:'))return note('One stop at this crossing',['You’ll skip '+named+' on this journey.'],'Take this road');
 if(id==='chime:pass')return note('No stops this time',['You’ll skip '+named+' on this journey.'],'Stay on the road');
 if(id==='enter')return note(lost.length===1&&lost[0].startsWith('the chance to ask Nell')?'Optional conversation':'Before you leave camp',lost.map(loss),'Descend now','Stay in camp');
 if(id.startsWith('chime:ask:')&&lost.length===1){
  const other=id==='chime:ask:mira'?'Oren':'Mira';
  if(lost[0]===other+'’s help here')return note('One companion can help',[other+' will sit out this attempt and stay in your party.'],id.endsWith('mira')?'Ask Mira':'Ask Oren');
 }
 if(id.startsWith('chime:meet:')&&clause==='another answer here.')return note('One answer',['Once you reply, you can’t pick the other answer here.'],'Give this answer');
 if(id.startsWith('chime:vow:'))return note('Your final choice',['This is your answer to the last chime. You can choose a different ending on another journey.'],'Make this vow');
 if(id==='chime:roll')return note('A chance at both',['If you roll, you give up the chance to take one reward for certain.'],'Roll');
 if(id==='chime:lost')return note('Before you leave',['The Row won’t get a lantern or testimony from this stop.'],'Leave now');
 if(id.startsWith('chime:mail:')){
  const label=id.slice('chime:mail:'.length);
  if(lost[0]==='using another address')return note('One address',['Nell can carry this letter to one address.'],'Send letter');
  if(lost[0]==='trying another door without help')return note('One try',['You’ll need help to try a different door.'],'Choose door');
  if(label==='correct')return note('A second chance',['The letter will go to the right door.'],'Send again');
  if(label==='release')return note('A lost vote',['The Row will lose its vote at the last bell.'],'Release bird');
  return note('One delivery',lost.map(loss),'Send letter');
 }
 if(id==='chime:people'||id==='chime:proof')return note('One reward',lost.map(item=>item==='the rescue here'?'You’ll leave the people here without a rescue.':item==='the testimony here'?'You’ll leave without the testimony.':loss(item)),'Choose this');
 if(id==='secure'||id==='entrust')return note('Who keeps the seal?',[id==='secure'?'Scrit will leave the seal in your care.':'The seal will stay with Scrit while you descend.'],id==='secure'?'Keep the seal':'Trust Scrit');
 if(id==='bell')return note('Before you leave',lost.map(loss),'Leave now','Stay here');
 if(id==='force')return note('The alarm will sound',['An extra sentry will join Vark. You won’t be able to call off the alarm.'],'Break the gate');
 if(id==='exp_next')return note('Before you leave',lost.map(loss),'Continue');
 const fight=a.kind==='attack'||id==='maintenance';
 return note(fight?'If you fight':a.check?'What’s at stake':'What you’ll give up',lost.map(loss),a.check?'Roll':fight?'Start battle':a.kind==='move'?'Continue':a.kind==='rest'||id==='camp:long'?'Rest now':'Choose this');
}
function loss(item:string){
 if(item==='the chance to ask Nell about her passenger')return 'Nell is still at camp. If you descend now, you won’t get to ask what’s rustling in her satchel.';
 if(item.startsWith('the chance to finish ')){
  const quest=item.slice('the chance to finish '.length).replace(/ if you leave the hall$/,'');
  return (item.endsWith(' if you leave the hall')?'If you leave the hall, you':'You')+' won’t be able to finish “'+quest+'”.';
 }
 if(item==='the last ration, which someone below may need')return 'You’ll use your last ration. Someone below may need it.';
 if(item.startsWith('the ration to Scrit,')||item.startsWith('the ration to Scrit and'))return 'You won’t get to feed Scrit or ask him to guard the seal.'+(item.includes('negotiation with Vark')?' Vark won’t negotiate for it.':'');
 if(item==='the courier’s testimony and any negotiated seal transfer with Vark')return 'You’ll leave without the courier’s testimony. Vark won’t negotiate a seal transfer.';
 if(item.startsWith('Nell’s delivery at '))return 'You’ll miss '+item+'.';
 if(item==='the negotiated seal transfer')return 'You won’t be able to negotiate with Vark for the seal.';
 if(item.startsWith('your chance to speak with ')){
  const actor=item.slice('your chance to speak with '.length).replace(/ if the check succeeds$/,'');
  return (item.endsWith(' if the check succeeds')?'On a success, you':'You')+' won’t get to speak with '+actor+' here.';
 }
 if(item.startsWith('this option if the check fails')){
  const fight=item.includes('defeat the defenders'),prepare=item.includes('prepare a safer way');
  return fight||prepare?'If the check fails, you can only try this again '+(fight&&prepare?'by defeating the defenders or preparing a safer way.':fight?'by defeating the defenders.':'after preparing a safer way.'):'You can’t try this option again if the check fails.';
 }
 return 'You’ll give up '+item+'.';
}
