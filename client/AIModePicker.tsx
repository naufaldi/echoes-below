import {useId} from 'react';
import type {AIMode} from './ai-mode';
/** NAU-521: the three options are who pays for optional live AI, not three ways to play. The story, rules and dice are the same in every one. `inSettings`: the key form sits just below, so the own-key card points down to it rather than back to Settings. */
export default function AIModePicker({value,onChange,sponsored,connected,inSettings=false}:{value:AIMode;onChange:(m:AIMode)=>void;sponsored:boolean;connected:boolean;inSettings?:boolean}){const name=useId();return <fieldset className="choice-cards ai-mode-picker"><legend className={inSettings?'ai-mode-legend':'sr-only'}>Who pays for live AI</legend><label><input type="radio" name={name} checked={value==='off'} onChange={()=>onChange('off')}/><span><strong>Free, live AI off</strong><small>The whole story. No key and no charges.</small></span></label><label><input type="radio" name={name} checked={value==='personal'} onChange={()=>onChange('personal')}/><span><strong>My OpenAI key</strong><small>OpenAI bills your account for each live AI request, including ones fights send on their own. {connected?'Connected for this visit.':inSettings?'Enter your key below.':'Connect a key in Settings.'}</small></span></label><label className={!sponsored?'unavailable':''}><input type="radio" name={name} checked={value==='sponsored'} disabled={!sponsored} onChange={()=>onChange('sponsored')}/><span><strong>The host’s allowance</strong><small>{sponsored?'The host pays from a small shared allowance, fight requests included. No key needed.':'Not offered here: the host hasn’t turned it on.'}</small></span></label></fieldset>}

/** What stays free, what live AI adds (with one worked example) and what it never touches. Settings shows it above the picker. */
export function LiveAIExplainer(){return <div className="live-ai-explainer">
 <p className="live-ai-lead">Every chapter, ending and party conversation, and the narrator reading the story aloud, is free with no key. Live AI only adds extras; it never unlocks story or a different path.</p>
 <dl>
  <div><dt>Adds</dt><dd>Your own words. Type or say “Can I distract the guard?” and, if a matching choice is already on the page, it is offered for you to confirm. Plus questions to Mira, Oren or the Dungeon Master, replies in a generated voice, fresh descriptions, and companions choosing among their allowed moves in fights, which sends requests on its own.</dd></div>
  <div><dt>Never changes</dt><dd>The game rolls every die and applies the rules to settle every outcome. Live AI can’t roll, grant items, change facts or open new paths.</dd></div>
 </dl>
</div>;}

/** The current state in one line: whether live AI is on, who pays, and any requests it may send without you asking. */
export function liveAIStatus(mode:AIMode,{connected,ready}:{connected:boolean;ready:boolean}){
 if(mode==='off')return 'Now: live AI is off. Nothing is charged.';
 if(mode==='personal')return connected?'Now: live AI is on and your key pays. Fights also send requests on their own, so companions can pick their moves. OpenAI bills these charges; they are not measured here.':'Now: live AI stays off until your key connects.';
 return ready?'Now: live AI is on and the host’s allowance pays, fight requests included, until its shared limit is reached.':'Now: the host’s allowance isn’t available, so live AI is off.';
}
