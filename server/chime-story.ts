import type {BackgroundId,ClassId,SceneId} from '../shared/types.js';
import type {ChimeResult,ChimeSite} from '../shared/journey.js';

/** The party only learns what happened at a place it chose. Keep this book out of the client. */
interface Crossing {at:SceneId;title:string;opening:string;roads:[ChimeSite,ChimeSite]}
export const CROSSINGS:Crossing[]=[
 {at:'approach',title:'A letter in the rain',opening:'A woman in a yellow coat steps out of the rain. “Nell Vale. Post.” She hands you an envelope. You recognize your own handwriting. A brass key hangs from the red cord. The letter inside says, “Find Larkspur Row before the last bell.” “Funny,” Nell says. “I live there. Can you show me where it is?”',roads:['belfry','post']},
 {at:'archive-1',title:'The drowned address',opening:'Nell spreads an old tax map over the water. Between the tannery and the west wall a whole street has been scraped away. Ink wells up out of the scar. Somewhere below, a printing press starts up.',roads:['barge','press']},
 {at:'market-1',title:'The price of a window',opening:'The market sells the contents of Larkspur Row by the pound. Nell finds her kitchen window for sale. Through it, an old man is still doing the washing up. “Dad?” she says. The plate slips out of his hands.',roads:['kiln','mint']},
 {at:'roots-1',title:'The orchard under the street',opening:'Roots have grown around a row of front doors. Each keyhole exhales the smell of someone’s supper. Nell kneels at a blue door. Someone on the other side is pushing a spoon through the gap, handle first.',roads:['orchard','switch']},
 {at:'choir-1',title:'A girl in the audience',opening:'A choir rehearses the last evening on Larkspur Row. Every cough and dropped plate is in the score. Above you, a little girl in a yellow coat swings her feet. Beside you, Nell stops breathing for a moment.',roads:['balcony','crypt']},
 {at:'depth-1',title:'The return post',opening:'At the bottom of the stairs you find a desk, a pot of wet ink and the letter Nell gave you, still blank. The brass key fits the desk. Inside, a little bell can send a single envelope back through the rain.',roads:['hearth','foundry']},
];

/** Leaving the first crossing: what the party carries away, then why the bell draws it to the cart and under the hill. Nell only travels with a party that took her detour. */
export const FIRST_ROAD={
 leave:{
  belfry:{people:'From the gutter, Kes waves you off. You eat her flattened lunch on the walk downhill.',proof:'The strip of bronze house numbers clinks inside your coat all the way downhill.',both:'Kes walks you to the last roof, the bronze numbers clinking round her neck like a very fine necklace.',lost:'Kes climbs out of the catch net and waves you on. Nobody mentions the bronze.'},
  post:{people:'Corin’s brass postal badge rattles on your collar as you leave the watch post.',proof:'The council order is dry in your pocket. Return all mail unopened.',both:'Corin hands you the order with his teeth marks through the mayor’s seal, then holds the door.',lost:'You leave the watch post with hot wax on your boots. The watch has Corin now.'},
 } as Record<'belfry'|'post',Record<ChimeResult,string>>,
 passed:'You keep to the main road. The letter stays dry inside your coat, and the brass key knocks against it with every step.',
 bell:'Far beneath the hillside, a bell sounds once, though no wind reaches it.',
 lead:'“Before the last bell,” Nell says. “That was one. I’d rather not wait for the rest.” She takes the hill road at a postman’s pace until it breaks.',
 alone:'Before the last bell, the letter said. That was one. You take the hill road towards the sound until it breaks.',
 cart:'Rain gathers in the ruts of a shattered supply cart. Mira kneels beside a trail of bootprints. Oren tends a sheltered campfire.',
 camp:'Nell tucks Pip back into her satchel and nods at the stone steps. Below the hill, the bell has not rung again.',
 objective:'Follow the bell into the abandoned relay.',
};

/** Leaving the Return Post after at least one detour: the hero sends the letter that opened Chapter I. */
export const PLEA='You write the plea and lay the key on the letter. One chime. For an instant, you smell rain. The envelope is gone. A twin of the key sits in your palm.';

/** The last bell: what the party has seen with its own eyes, kept apart from what that adds up to.
 * Every vow route crossed the drowned map and the market, so the first line assumes no detour. */
export const RECKONING={
 always:'A tax map with a whole street scraped away, and the contents of Larkspur Row sold by the pound.',
 neris:'Keeper Neris, deep below, remembers a little street up there with front steps as steep as ladders.',
 seen:{
  belfry:'A bell splitting along a line of house numbers. Kes’s mother’s number is on it.',
  post:'A council order that sent every letter back, even the ones from the clerks’ own houses.',
  barge:'A burial crew sinking under a stone list that calls them volunteers. Nobody asked them what they wanted on their tomb.',
  press:'A press stamping black Xs through a street plan, and a printer losing a word with every blow.',
  kiln:'Nell’s kitchen window for sale, held in a kiln under a maker’s mark, with Harl still behind the glass.',
  mint:'The council paying its minters in coins made from their own front-door keys, with false rents cast into the mould.',
  orchard:'A garden planted over the front doors to put something green on the map, its roots shaped like a surveyor’s seal.',
  switch:'Lieutenant Ren at the switch, who locked the doors and thought they meant to let everyone out again.',
  balcony:'Little Nell kept singing the Row’s last evening, told to play until her father came home.',
  crypt:'The founders’ confessions shut in jars, and Sael’s voice paying for their silence.',
  hearth:'The council’s first bargain written into the plaster of Nell’s kitchen wall.',
  foundry:'Ione holding the Row inside a single note since the council came to collect a keeper.',
 } as Record<ChimeSite,string>,
 council:['post','mint','hearth','foundry'] as ChimeSite[],
 inferred:(who:string)=>'Side by side, it looks like a trade. While a keeper had to stand in the gap below to keep Briarwatch safe, '+who+' made a whole street disappear: one street for another year of safety.',
};

/** NAU-505: Ione left on the treadle (the cast taken, or lost) hears at the last bell what the Heart choice settled. Her note holds the Row, not the core, so neither choice stops it. */
export const IONE_WATCH={
 known:{proof:'The bronze cast in your pack still shows whose hand signed the order.',lost:'You reached the heart on the time Ione bought you. The cast that showed whose hand signed the order is gone.'},
 heart:['Below, the circuit closed and freed every keeper. Nobody is left for the council to collect.','Below, the core sits under a voluntary watch, with the circuit bearing its weight. Nobody can be collected for it now.'],
 still:'But Ione’s note was never part of the circuit. She is still on the treadle, holding the Row between two notes until it no longer needs to hide.',
};

export const ORIGINS:Record<BackgroundId,string>={
 delver:'You once chalked a way out for a crew under Briarwatch. A door you marked still opens in your dreams.',
 envoy:'You witnessed the last census. There was a blank line where a street should have been. You signed it anyway.',
 survivor:'You woke under the hill with a door key in your fist. For years you have tried it in every lock you pass.',
};
interface Site {
 title:string;lead:string;scene:string;witness:string;quote:string;
 help:{mira:string;oren:string};move:Record<ClassId,string>;
 people:[string,string];proof:[string,string];both:string;miss:string;lost:string;
 /** What reaches the next crossing from this one, according to the party’s decision. */
 echo:[string,string];
}
export const SITES:Record<ChimeSite,Site>={
 belfry:{
  title:'The Rain Belfry',lead:'Climb to the bell that rings without a rope.',
  scene:'A roofer dangles from a rotten beam. Below her, the bronze lip of a bell is splitting along a line of tiny house numbers. The same pin holds both.',
  witness:'Kes, the roofer',quote:'“My mother’s number is on that bell. Leave mine for the postman. I’m moving.”',
  help:{mira:'“See the dark streak? Water found the crack before we did. Work from the dry side.”',oren:'“Tie this round my waist. Even if the whole thing goes, I can get one line back.”'},
  move:{guardian:'Shoulder the beam and lift the bell',scout:'Knot the loose ends in midair',adept:'Hold the crack between two notes',cleric:'Call the house blessings in reverse'},
  people:['Swing Kes onto the roof','Kes lands hard and rolls laughing into a gutter. The bronze numbers scatter down the hill. She gives you her lunch, ruefully flattened.'],
  proof:['Pull the numbered rim free','You wrap the strip of numbers in your coat. Kes jumps into the net below. She waves you away with her good hand.'],
  both:'Kes swings onto the roof with the bronze strip round her neck. “Fine necklace,” she says, and bites it to see if it is real.',
  miss:'The beam shears. Kes catches the bell with her heels. There is time for a single pull.',
  lost:'Kes tumbles into the catch net. The last piece of bronze spins off into the rain.',
  echo:['A fresh line of roofers’ knots leads down to the water. Kes has been ahead of you.','The house numbers from the bell line up with holes in the map.'],
 },
 post:{
  title:'The Dead Letter Office',lead:'Follow a trail of wet envelopes into the watch post.',
  scene:'A sorting wheel drags a clerk by the sleeve towards its teeth. Red wax is dripping onto an order signed by the council. The brake releases the wheel and tips the wax pan.',
  witness:'Corin, night clerk',quote:'“It came down in a sealed bag. We had to send every letter back. Even the ones from our own houses.”',
  help:{mira:'“The wheel skips a tooth once a turn. Watch the red envelope.”',oren:'“My old coat will stand a little hot wax. It’s survived a great deal of bad soup.”'},
  move:{guardian:'Catch the axle against your shoulder',scout:'Pick the sleeve stitch by stitch',adept:'Freeze the wax above the page',cleric:'Wake the ward on the mailbag'},
  people:['Throw the brake for Corin','Corin stumbles out with a sleeve missing. The wax gulps down the order. He pins a brass postal badge to your collar.'],
  proof:['Slide the order out of the wax','The order is dry. Corin tears free and limps off cradling his arm. You can read the last instruction. Return all mail unopened.'],
  both:'Corin slips free with the order in his mouth. When he spits it out, his teeth have punched holes through the mayor’s seal.',
  miss:'The wheel bucks. The wax pan hangs at a dreadful angle above Corin’s shoulder.',
  lost:'The watch pulls Corin loose after you retreat. By then even the desk has vanished under the red wax.',
  echo:['Corin has stamped a dry path through the flooded stacks, each footprint marked urgent.','A torn seal on the sluice matches the one on the stolen order.'],
 },
 barge:{
  title:'The Midnight Barge',lead:'Board a funeral boat with someone knocking inside.',
  scene:'A crew in burial linen hammers at a bolted hatch. The barge is sinking under a stone list of passengers. Under their names someone has carved the word VOLUNTEERS.',
  witness:'Anja, pilot',quote:'“We took the job for a loaf and a crossing. Nobody asked us what we wanted on our tomb.”',
  help:{mira:'“This barge has a false bottom. Listen for the higher knock.”',oren:'“I can swim with a line. Anything heavier and you’ll have to pull.”'},
  move:{guardian:'Drive the stone through the hatch',scout:'Run the line through the rudder',adept:'Turn the bilge water into a cradle',cleric:'Ask the river to refuse its dead'},
  people:['Cut the stone loose and free the crew','The barge springs up. Anja gives every passenger a turn at the tiller. They sail away arguing cheerfully about north.'],
  proof:['Take a rubbing of the list','The wet paper takes every name. The crew clambers onto a ledge as the boat rolls over. Anja watches her livelihood go under.'],
  both:'The hatch flies open. Anja plants the list upright in the stern and declares it the ugliest sail on the river.',
  miss:'Water pours over the hatch. Anja can keep it open for a breath, perhaps two.',
  lost:'The crew swims for a cold shelf of rock. The river takes the list, the boat and Anja’s good boots.',
  echo:['Anja ferries you under the stalls. From below, the market looks like a city of stars.','Nell finds a passenger’s name on a stall. The rent is still being collected.'],
 },
 press:{
  title:'The Salt Press',lead:'Find out who is still printing eviction notices.',
  scene:'A press stamps black Xs through a street plan. With every blow a printer loses a word. She points to her throat, then to the copper plate. Stopping the press will wash the plate blank.',
  witness:'Vela, typesetter',quote:'“My first word was apple. I kept it. In case I had to start again.”',
  help:{mira:'“The letters are backwards. So are the arrows on the crank.”',oren:'“I’ll keep saying her name. That way there’ll be someone here who knows it.”'},
  move:{guardian:'Force the platen up on its hinges',scout:'Slip a blank between the gears',adept:'Pull the spell out through the ink',cleric:'Give Vela the first word of a prayer'},
  people:['Still the press for Vela','“Apple,” says Vela. Then, with great satisfaction, a run of very fine swear words. The last plate washes clean.'],
  proof:['Lift the street plan from the press','The print comes away whole. Vela mouths the word apple without a sound. She takes your pencil and writes it large.'],
  both:'Vela leans on the freed plate, catches her breath and reads out every shop on the street. Nell knows which ones sold sweets.',
  miss:'The platen drops crooked. A black X flowers in the centre of your palm.',
  lost:'The paper turns to slurry. Vela traces an apple in the mess and walks away.',
  echo:['A handbill from Vela flutters against a stall. It lists every penalty for selling a neighbour’s home.','On the copper plan, the stalls stand exactly where the kitchens ought to be.'],
 },
 kiln:{
  title:'The Window Kiln',lead:'Step through the glass to reach Nell’s father.',
  scene:'A glassworker has caught the window in a pair of iron tongs. Nell’s father is visible beyond it, rigid with heat. Temper the pane and he can step away. Cool it too quickly and the maker’s mark will shatter.',
  witness:'Harl Vale',quote:'“Nell, you’ve had a haircut.” He presses his palm to the pane. “How long was I at the sink?”',
  help:{mira:'“The glass is thinner where his hand is. I can see the lines on his palm.”',oren:'“Pass me the wet cloth. You’ll want two hands for this.”'},
  move:{guardian:'Lift the iron frame out of the kiln',scout:'Score the pane around the mark',adept:'Pull the heat into a bead of light',cleric:'Draw the hearth ward in ash'},
  people:['Douse the pane for Harl','The mark breaks into green grit. Harl steps back into his kitchen, breathing freely. Nell holds the cool glass to her cheek.'],
  proof:['Save the mark of the council kiln','You catch the stamp in soft clay. On the far side Harl crawls clear of the heat, his palm blistered. Nell wraps her own hand in a rag.'],
  both:'The stamp slides off like a coin. Through the cool glass, Harl puts his hand over Nell’s. Their fingers line up perfectly.',
  miss:'A long white crack races from the maker’s mark to Harl’s hand.',
  lost:'The glass goes white. Nell waits until she can hear her father cough before she agrees to leave.',
  echo:['Nell taps on the blue door. From behind it Harl taps back, impatient as a kettle.','The council maker’s mark is pressed into every lock.'],
 },
 mint:{
  title:'The Ash Mint',lead:'Trace the rent money to the mint under the stalls.',
  scene:'The minters have chained their pay chits to a mould. Melt it and they can collect their wages. Keep it whole and the false rents cast into its rim can be read in court.',
  witness:'Bess, strike captain',quote:'“The council pays us in coins made from our own front door keys. I’d like my key back.”',
  help:{mira:'“The mould’s in sections. I can get a nail under that seam.”',oren:'“I know what a hungry picket costs. I’ll pass my hat.”'},
  move:{guardian:'Split the mould along the seam',scout:'Lift the rent stamps on a wax thread',adept:'Make the mould shed its skin',cleric:'Break the oath stamped into the chain'},
  people:['Melt the mould and pay the workers','The rent roll runs away in a stream of brass. Bess cuts the first loaf into as many pieces as there are hands.'],
  proof:['Carry off the rent mould intact','The mould is safe and the line at the pay window breaks up in silence. Bess takes off her cap and counts what is left inside.'],
  both:'Bess stamps the last coin on the edge of the mould. The workers carry their wages out in their aprons. You take the rim as evidence.',
  miss:'The mould slips. Hot brass starts to fill the grooves of the rent roll.',
  lost:'A pool of brass cools under the press. Bess sits on it, daring the paymaster to move her.',
  echo:['Bess and the minters have wedged open the prison gate with their lunch pails.','A prisoner points out a rent collector’s initials on the rim of the mould.'],
 },
 orchard:{
  title:'The Key Orchard',lead:'Pick the fruit that has a heartbeat.',
  scene:'Door keys hang like pears from an old tree. Under the bark a gardener struggles to breathe. The roots have grown round her ribs in the shape of a surveyor’s seal. Each breath makes the fruit swing.',
  witness:'Old Jory',quote:'“They planted a garden over us so they could put something green on the map.”',
  help:{mira:'“Tavin taught me this knot. It loosens if you follow the grain.”',oren:'“I’ll breathe with her. When she lets it out, you pull.”'},
  move:{guardian:'Pry the trunk apart along the scar',scout:'Unpick the roots like a knot',adept:'Teach the tree a season of winter',cleric:'Bless a cutting to bear the seal'},
  people:['Cut Jory out of the tree','Jory fills her lungs, then whistles a blackbird down to her wrist. The seal curls up like a dead spider.'],
  proof:['Trace the seal before it breaks','You copy the seal. Jory works a hand free and shows you how to water her until help arrives. The blackbird stays with her.'],
  both:'Jory steps out between the roots with a sapling under her arm. The surveyor’s seal is plain on every leaf.',
  miss:'Roots close over the seal. Through the leaves you can hear Jory counting her breaths.',
  lost:'The tree shuts like a fist. You mark it with Jory’s name for the next rescue crew.',
  echo:['Jory’s blackbird sings a counterpoint from the choir loft.','You see the surveyor’s seal again, drawn as a rest in the score.'],
 },
 switch:{
  title:'The Switch House',lead:'Divert the prison lift to the blue front door.',
  scene:'A man in a watch uniform holds a switch with both hands. A cage of evacuees hangs above the abyss. Each turn of the crank feeds a strip of orders through a pair of grinding teeth.',
  witness:'Lieutenant Ren',quote:'“I locked the doors. I thought they meant to let everyone out again.”',
  help:{mira:'“The cable hums when the lift swings back. That’s your moment.”',oren:'“I wore that badge. He’ll hand me the switch if I use his rank.”'},
  move:{guardian:'Take the weight of the counterchain',scout:'Run the chain off its wheel',adept:'Swap the weight of paper and iron',cleric:'Release Ren from his watch oath'},
  people:['Wind the cage to safety','The last order vanishes between the teeth. An evacuee holds the gate for Ren. After a long moment he goes through.'],
  proof:['Pull the orders clear','You retrieve the orders with Ren’s signature intact. He locks the brake. The evacuees face another night in the dark.'],
  both:'When the cage opens, Ren hands the orders to the first woman out. She reads him his own signature and offers him a seat.',
  miss:'The brake jumps a notch. Ren cries out as the wheel skins his palms.',
  lost:'The emergency catch slams home. A scrap of paper turns slowly as it falls into the dark.',
  echo:['The evacuees keep a seat for Ren at the back of the hall.','An order signed by Ren calls the choir a holding cell.'],
 },
 balcony:{
  title:'The Listening Gallery',lead:'Ask the child in the yellow coat what she remembers.',
  scene:'The girl is a memory caught in a brass cylinder. Every time she reaches the end of her song, the singers below forget their own names. Nell goes to sit beside her younger self.',
  witness:'Little Nell',quote:'“They said play it till your father gets home. Has he had his tea?”',
  help:{mira:'“She changes the last word each time. Somebody here is learning.”',oren:'“I’ll take the singers outside. They can wait in the stairwell with me.”'},
  move:{guardian:'Hold the drum still against the spring',scout:'Slip the needle into an empty groove',adept:'Separate the melody from the spell',cleric:'Lead the singers into a gentle rest'},
  people:['Lift the needle for the singers','The cylinder unwinds into a bright ribbon. Below, the singers introduce themselves to each other. Nell and the child share a long, soundless laugh.'],
  proof:['Keep the last verse on the cylinder','You take the cylinder. The singers borrow names from the seating plan. Nell holds the child’s empty coat on her lap.'],
  both:'The cylinder clicks to a stop. The singers know their names and the child has added a verse of her own. Nell puts it in her pocket.',
  miss:'The note climbs until even the rail under your hands begins to sing.',
  lost:'The cylinder splits. The song cuts off before the last word, and the singers file out with blank expressions.',
  echo:['A singer has left a note on the desk. It gives her name in full, with a flourish.','The child’s last verse gives the rhythm for winding the bell.'],
 },
 crypt:{
  title:'The Choir of Dust',lead:'Descend to the mouths singing under the floor.',
  scene:'The founders have left their confessions in jars. A cleaner rubs at a label until her knuckles bleed. Above her, the ceiling opens its stone lips. Her voice has been paying for their silence.',
  witness:'Sael, the cleaner',quote:'“They took my singing first. I could spare it. Last night I couldn’t say goodnight to my dog.”',
  help:{mira:'“The loudest jar is empty. The quiet one is shaking.”',oren:'“Sael, squeeze my hand when it starts. You needn’t make a sound.”'},
  move:{guardian:'Wedge the great jaws open',scout:'Trade the jars between breaths',adept:'Turn the echo back on its makers',cleric:'Hear the confession in Sael’s place'},
  people:['Break the jars and return Sael’s voice','The jars burst like ripe fruit. Sael tests her voice with a sharp whistle. Somewhere up the stairs, claws scramble on stone.'],
  proof:['Bottle the founders’ confession','You cork the confession. Sael writes the name of her dog on your sleeve and asks you to call for him.'],
  both:'The founders’ voices dwindle to a rattle in one small jar. Sael calls for her dog. He arrives before she gets to the second syllable.',
  miss:'A cold draft lifts the lids. Sael claps both hands over her mouth.',
  lost:'The confessions blow away in a cloud of dust. Sael leads you to the stairs by the hand.',
  echo:['A very muddy dog keeps Nell company at the writing desk.','The founders whisper a postal address from inside the jar.'],
 },
 hearth:{
  title:'The Kitchen at Dusk',lead:'Turn the brass key in Nell’s kitchen door.',
  scene:'Every house in the Row opens into the same small kitchen. The neighbours have been waiting here through an evening that never ends. Harl shows you the wall. The council wrote its first bargain in the plaster. The quickest exit runs straight through it.',
  witness:'Harl Vale',quote:'“I put your plate in the oven, Nell. I thought you’d just gone down the street.”',
  help:{mira:'“The mortar is new. I think the old door is still in there.”',oren:'“I’ll get the slowest to the front. Someone who knows the stairs can take the back.”'},
  move:{guardian:'Carry the wall out in one piece',scout:'Find the hinges beneath the plaster',adept:'Fold the kitchen round the door',cleric:'Invite the evening to end'},
  people:['Break through and let the neighbours out','The wall comes down in a cloud of lime. People step over it into a morning they can hardly look at. Harl brings the plate.'],
  proof:['Cut the bargain out of the wall','The entire bargain lies in your hands. The neighbours wait by the kitchen fire for another way out. Nell leaves her coat with Harl.'],
  both:'The old doorway swings wide with the bargain on its back. The neighbours pass through, touching each line as they go. Nell takes her plate out of the oven.',
  miss:'Plaster starts to flake away. Someone in the crowd shouts that the ceiling is coming down.',
  lost:'Harl gets everyone back behind the blue door. It closes on another evening. You smell burnt bread.',
  echo:['The neighbours set out an extra plate for you.','The words from the wall show exactly who sold the street.'],
 },
 foundry:{
  title:'The Seventh Mould',lead:'Follow the sound of hammering to the bell maker.',
  scene:'The first bell maker works an enormous treadle. Each stroke keeps a street in the space between two notes. In the bronze at her feet sits a perfect cast of the hand that signed the order.',
  witness:'Ione, bell maker',quote:'“I hid them here when the council came to collect a keeper. I thought I could hold the note until someone came back.”',
  help:{mira:'“She’s been keeping time with her left foot. Match that one.”',oren:'“I’ll take a turn. Tell her she can sit. I don’t think she knows she can.”'},
  move:{guardian:'Lever the treadle onto the plinth',scout:'Jam the escapement on the offbeat',adept:'Bind the held note to the cast',cleric:'Lead the bell maker out of her vigil'},
  people:['Melt the cast to hold the treadle','Ione steps down. She walks a little crookedly, smiling at the sound of her own shoes. The handprint runs away like honey.'],
  proof:['Take the cast as a witness','The cast is warm in your pack. Ione leans back into the treadle. “Hurry,” she says. You hear it at every turn of the wheel.'],
  both:'The treadle catches. Ione walks off the platform carrying the cast by its bronze thumb. She stops to listen to a silence she has never heard.',
  miss:'The mould rolls under the treadle. Ione pitches forward and catches at your sleeve.',
  lost:'The bronze hand crumples. Ione leans her whole weight on the treadle to give you time to reach the heart.',
  echo:['Ione is tapping a dance tune with her good foot.','The handprint matches the impression on the council seal.'],
 },
};
