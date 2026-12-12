import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {useModal} from './Modal';
import {OddsBand} from './ActionPanel';
import {oddsFor} from '../shared/odds';
import {useNarrow} from './narrow-layout';
import type {oddsSample} from './guide';
import './onboarding.css';

// #68 First-run guide: four short steps, under a minute, over the real screen. The part a step talks about is lit where it is on screen; Escape or "Skip guide" ends it at any step.
const SAMPLE_ODDS=oddsFor({attribute:'insight',dc:10,modifier:3})!;
/** `pad`: room left around the lit part. A row inside the action list keeps it to the row's own gap, so the ring never crosses the next row or its member chips (#110). */
interface Step{title:string;target:string|null;narrow?:string|null;pad?:number;body:ReactNode;narrowBody?:ReactNode;demo?:ReactNode}
const steps=(sample:ReturnType<typeof oddsSample>):Step[]=>[
 {title:'Read, then go on',target:'.story-box',body:<>The story is told in a box at the foot of the screen. Press <kbd>Space</kbd> or <kbd>Enter</kbd>, or click <b>Go on</b>: the first press shows the whole page, the next turns it. <kbd>J</kbd> opens the journal, with everything so far.</>,
  demo:<div className="guide-demo guide-story"><p>The gate stands open. Cold air rises from the stair below.</p><span className="guide-next">Go on <span aria-hidden="true">›</span></span></div>},
 {title:'Choose what to do',target:'.actions-panel',narrow:'.drawer-toggle',narrowBody:<>Your choices open from <b>What will you do?</b> at the foot of the screen, grouped as <b>Look</b>, <b>Talk</b>, <b>Act</b> and <b>Move</b>. Click one, or press its number, <kbd>1</kbd> to <kbd>9</kbd>. A choice that costs something asks before it happens.</>,body:<>Your choices wait at the side, grouped as <b>Look</b>, <b>Talk</b>, <b>Act</b> and <b>Move</b>. Click one, or press its number, <kbd>1</kbd> to <kbd>9</kbd>. A choice that costs something asks before it happens.</>},
 {title:'Read the odds',target:'.actions-panel .action:has(.odds-line)',narrow:null,pad:2,body:<>A risky choice shows its odds before you commit, and who in the party is best placed to try. Hover the word for the exact chance.</>,
  demo:<div className="guide-demo guide-odds"><span>{sample?.label??'Insight · DC 10'}</span><span className="odds-line">{sample?.who&&<span className="odds-who">{sample.who}</span>}<OddsBand odds={sample?.odds??SAMPLE_ODDS} always/></span></div>},
 {title:'One roll decides',target:null,body:<>When you commit, the die is thrown once, in the room. The roll stands: there are no second tries. A natural 20 or a natural 1 is an event of its own.</>,
  demo:<div className="guide-demo guide-roll"><span className="guide-die" aria-hidden="true">17</span><span className="mech-tag">Insight · 17 + 3 = 20 vs DC 10</span></div>},
];
/** `edge`: the left edge of the panel holding the lit part, so the card sits clear of the whole panel. */
type Spot={top:number;left:number;width:number;height:number;edge:number};
/** The lit target: the first match that is on screen, padded a little. A closed drawer or a missing panel lights nothing. */
function spotFor(selector:string|null,pad=6):Spot|null{
 const el=selector?[...document.querySelectorAll<HTMLElement>(selector)].find(e=>e.getClientRects().length&&!e.closest('.guide')):null;if(!el)return null;
 const r=el.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.top>innerHeight)return null;
 return {top:r.top-pad,left:r.left-pad,width:r.width+pad*2,height:r.height+pad*2,edge:(el.closest('.actions-panel')??el).getBoundingClientRect().left-6};
}

const chimeSteps=(sample:ReturnType<typeof oddsSample>):Step[]=>[
 {title:'Follow the letter',target:'.chime-scene',narrow:null,body:<>At the start of each chapter, choose a detour with Nell or stay on the main road. The roads meet again, but the people you help will remember you.</>},
 {title:'Two things to save',target:'.chime-choices',narrow:null,body:<>Take one reward for certain or roll a twenty-sided die for both. Light three lanterns or collect three testimonies to change the last bell. Your journal keeps count. Press <kbd>J</kbd> to open it.</>},
 {title:'Ask your friends',target:null,body:<>Mira lets you roll twice and keep the better die. Oren can rescue someone on a miss. Choose one helper before you roll. Click a choice or press its number to see what it costs.</>},
 {...steps(sample)[2],target:null,title:'Beat the difficulty',body:<>Add your bonus to the die. Match or beat the difficulty (DC) to succeed. Once a roll lands, it stands. Back on the main road, read with <kbd>Space</kbd> and check the map with <kbd>M</kbd>.</>},
];
export default function Onboarding({sample,onClose,chime=false}:{chime?:boolean;sample:ReturnType<typeof oddsSample>;onClose:()=>void}){
 const [step,setStep]=useState(0),[spot,setSpot]=useState<Spot|null>(null);
 const card=useRef<HTMLElement>(null);useModal(card,{onClose,initial:'[data-autofocus]'});
 const narrow=useNarrow(),STEPS=chime?chimeSteps(sample):steps(sample),current=STEPS[step]!,last=step===STEPS.length-1,target=narrow&&current.narrow!==undefined?current.narrow:current.target;
 // Back disappears on the first step: focus it left behind moves to Next, so Enter keeps going.
 useEffect(()=>{const el=card.current;if(el&&!el.contains(document.activeElement))el.querySelector<HTMLElement>('[data-autofocus]')?.focus({preventScroll:true});},[step]);
 useLayoutEffect(()=>{const place=()=>setSpot(spotFor(target,current.pad));place();addEventListener('resize',place);return()=>removeEventListener('resize',place);},[target,current.pad]);

 // Beside a lit part when there is room for the card, otherwise centred above the story box.
 const side=!narrow&&spot&&spot.edge>380?{top:Math.max(76,Math.min(spot.top+spot.height/2-150,innerHeight-360)),left:spot.edge-372}:null;
 return <div className={'guide'+(spot?' lit':'')}>
  {spot&&<div className="guide-spot" style={{top:spot.top,left:spot.left,width:spot.width,height:spot.height}} aria-hidden="true"/>}
  <section ref={card} tabIndex={-1} className="modal guide-card" style={side??undefined} data-side={side?'':undefined} role="dialog" aria-modal="true" aria-labelledby="guide-title" aria-describedby="guide-body">
   <div className="guide-head"><span className="eyebrow">How to play</span><span className="guide-steps"><span className="sr-only">Step {step+1} of {STEPS.length}</span>{STEPS.map((_,i)=><i key={i} aria-hidden="true" className={i===step?'on':i<step?'done':undefined}/>)}</span></div>
   <h2 id="guide-title">{current.title}</h2>
   <div id="guide-body" aria-live="polite"><p>{narrow&&current.narrowBody?current.narrowBody:current.body}</p>{current.demo}</div>
   <div className="guide-actions"><button className="guide-skip" onClick={onClose}>Skip guide</button><span>{step>0&&<button className="guide-back" onClick={()=>setStep(step-1)}>Back</button>}<button data-autofocus className="primary" onClick={()=>last?onClose():setStep(step+1)}>{last?'Begin':<>Next <span aria-hidden="true">›</span></>}</button></span></div>
  </section>
 </div>;
}
