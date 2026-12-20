import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {passageTakes} from '../client/recording-cues.js';
import {CROSSINGS,ORIGINS,SITES} from '../server/chime-story.js';
import type {BackgroundId,CompanionSetup} from '../shared/types.js';

/** NAU-518: Nell noticed her street was gone this week; the maps had lost it long before. The cast book and the opening share that view without Pip, a year or a new cause. */
register('data:text/javascript,'+encodeURIComponent("export async function load(u,c,n){return u.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:n(u,c);}"));
/** The cast book is a TSX module; the server typecheck has no JSX, so name only the shape the test reads. */
const {castPages}=await import('../client/'+'CastBook.js') as {castPages:(name:string,hero:CompanionSetup,background:BackgroundId,others:{mira:CompanionSetup;oren:CompanionSetup})=>{title:string;text:string;quote:string}[]};
const setup:CompanionSetup={classId:'scout',raceId:'human',appearanceId:'ember'};
const nell=(background:BackgroundId)=>castPages('Alden',setup,background,{mira:setup,oren:setup}).find(p=>p.title==='Nell Vale')!;
const NOTICED='Every morning Nell puts on her yellow coat and walks the same six streets in the same order. This week she noticed that her own street was missing. The maps had lost it long before she did. She has kept up the round.';

for(const background of ['delver','envoy','survivor'] as const)test(`NAU-518: playing as ${background}, you meet Nell as someone who only just noticed a street the maps lost long ago`,()=>{
 const page=nell(background);
 assert.equal(page.text,NOTICED);
 assert.doesNotMatch(page.text+' '+page.quote,/Pip|eleven|years? ago|\b1\d{3}\b/i);
});

test('NAU-518: the opening keeps its words and its narration, and asks where the Row is without dating it',async()=>{
 const opening=CROSSINGS[0].opening;
 assert.equal(opening,'A woman in a yellow coat steps out of the rain. “Nell Vale. Post.” She hands you an envelope. You recognize your own handwriting. A brass key hangs from the red cord. The letter inside says, “Find Larkspur Row before the last bell.” “Funny,” Nell says. “I live there. Can you show me where it is?”');
 assert.equal((await passageTakes({text:opening})).length,1);
});

test('NAU-518: the old cast narration no longer plays over the new words, and Nell still speaks her own line',async()=>{
 const page=nell('envoy');
 assert.deepEqual(await passageTakes({text:page.text}),[]);
 assert.equal((await passageTakes({text:page.quote,role:'Nell Vale'})).length,1);
});

test('NAU-518: the backgrounds and Harl’s unfinished evening still leave the length of the absence open',()=>{
 assert.deepEqual(ORIGINS,{
  delver:'You once chalked a way out for a crew under Briarwatch. A door you marked still opens in your dreams.',
  envoy:'You witnessed the last census. There was a blank line where a street should have been. You signed it anyway.',
  survivor:'You woke under the hill with a door key in your fist. For years you have tried it in every lock you pass.',
 });
 assert.equal(SITES.kiln.quote,'“Nell, you’ve had a haircut.” He presses his palm to the pane. “How long was I at the sink?”');
 assert.equal(SITES.hearth.quote,'“I put your plate in the oven, Nell. I thought you’d just gone down the street.”');
});
