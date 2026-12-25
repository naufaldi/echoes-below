import type {PublicSave} from '../shared/types';
import {checkBreakdown,oddsFor,signed} from '../shared/odds';
import {splitCloses} from './confirmation';
import type {Choose} from './ActionPanel';
import {HELPER_COPY,type ChoiceSlot} from './chime-choices';
import GameButton from './GameButton';
import {PortraitImage} from './Portrait';

/** A helper's place after the party has chosen: status, not a control. The chosen one can take focus from the button they replace. */
function HelperStatus({slot}:{slot:Extract<ChoiceSlot,{kind:'helper'}>}){
 const {member,chosen}=slot,copy=HELPER_COPY[member.id as keyof typeof HELPER_COPY],title=chosen?copy.chosen:copy.resting,note=chosen?copy.offer[1]:'Still in your party.';
 return <div className="chime-choice ask helper" data-helper={member.id} data-chosen={chosen||undefined} role="group" aria-label={title+'. '+note} tabIndex={chosen?-1:undefined}>
  <kbd aria-hidden="true">✓</kbd><span className="guide-face"><PortraitImage subject={member} fallback={member.name[0]}/></span>
  <span className="helper-words"><span className="helper-offer" aria-hidden="true"><strong>{copy.offer[0]}</strong><small>{copy.offer[1]}</small></span><span><strong>{title}</strong><small>{note}</small></span></span>
 </div>;
}
export default function ChimeChoices({slots,party,busy,onChoose}:{slots:readonly ChoiceSlot[];party:PublicSave['party'];busy:boolean;onChoose:Choose}){
 return <div className="chime-choices" role="group" aria-label="Choose your path">
  {slots.map((slot,i)=>{
   if(slot.kind==='helper')return <HelperStatus key={slot.member.id} slot={slot}/>;
   const a=slot.action,copy=splitCloses(a.description),odds=oddsFor(a.check),ally=a.id.startsWith('chime:ask:')?party.find(p=>a.id.endsWith(':'+p.id)):undefined;
   const returning=a.id==='chime:meet:return'||a.id==='chime:return'||a.id==='chime:mail:return';
   return <GameButton key={a.id} className={'chime-choice'+(a.check?' roll':'')+(ally?' ask':'')+(a.id==='chime:pass'||a.id==='chime:mail:later'||a.id==='chime:meet:leave'?' pass':'')+(returning?' primary':'')} data-choice={a.id} disabled={busy} aria-keyshortcuts={String(i+1)} onClick={e=>onChoose(a,e.currentTarget,e.detail===0)}>
    <kbd aria-hidden="true">{i+1}</kbd>{ally&&<span className="guide-face"><PortraitImage subject={ally} fallback={ally.name[0]}/></span>}
    <span><strong>{a.label}</strong>
     {a.check&&<span className="chime-odds" title={checkBreakdown(a.check).join(' · ')}>{a.check.attribute} {signed(a.check.modifier??0)} · DC {a.check.dc}{a.check.advantage?' · advantage':''}{odds&&<span className="odds always">{odds.percent}% chance</span>}</span>}
     {!returning&&<small>{copy.text}</small>}
    </span>
    {!ally&&<span aria-hidden="true" className="chime-chevron">›</span>}
   </GameButton>;
  })}
 </div>;
}
