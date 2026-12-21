# Echoes Below — Story bible

Status: director's reference, 19 December 2026. Drafted for NAU-462 from `main` at `bbf90b17`. Owner: Naufaldi.
Parents: [ROADMAP](ROADMAP.md) (pillars and copy guide), [PRD](PRD.md) (presentation and Track B), [CHARACTERS](CHARACTERS.md) (cast and portraits).

This document says what the story of Echoes Below **is**, what the player actually **sees**, and where the two disagree. Read it before you write a room, a line, an ending or a chapter page. It changes no game file. Each repair below is a recommendation that needs its own issue.

**Labels used throughout**

| Label | Meaning |
|---|---|
| **Canon** | Shipped text or logic on `main`, with a file reference. |
| **Seen** | Whether a normal player is guaranteed to read it, may miss it, or never sees it (log only, Curated only, one route only). |
| **Proposed** | This document's recommendation. It is not canon until it ships. |
| **Open** | A contradiction or missing decision. The owner picks. No single option is canon yet. |

Player choices are never canon. Where the game branches, both branches are described and neither is "the true story".

---

## 1. The story

*A plain-English synopsis, through the ending. Branches are in brackets.*

The caravans to Briarwatch have stopped coming. Three travellers find a smashed supply cart on the hillside above an old relay: you, Mira, a scout who is looking for her brother Tavin, and Oren, a retired soldier who promises to "bring back everyone we can". Far below the hill a bell rings once, though no wind reaches it. [In **The Seventh Chime**, a postwoman in a yellow coat, Nell Vale, first hands you a letter in your own handwriting: *Find Larkspur Row before the last bell.* Nell lives on Larkspur Row. Nobody, including her, can find it.]

Inside the relay you cross a trapped counterweight hall and reach a goblin cookfire. Scrit, the cook, is guarding a pot of thin soup. The goblins are not raiders. The road started humming, the drivers stopped coming, and their commander, Vark, took supplies on credit nobody gave. A courier saw the sacks, assumed a raid was coming, and was locked up before the accusation could reach town. Vark himself stands under the bell with one gauntlet on a trembling seal. He is holding something shut that no one has properly explained to him. [You can share food with Scrit, talk past the guards or fight them. You can free the courier or leave them. Vark can be talked down if you bring the courier's testimony and proof of what the seal does. Otherwise you fight him.] At the end of Chapter I you keep the seal yourself, or leave it with Scrit if you fed him. Left with Scrit, it stays seated at the relay: its note follows the party down, its weight does not. A deeper door opens.

From there the party goes down through five more places. Each is run by an institution that solved an emergency by making someone stand in a gap and then forgot the arrangement was meant to end:

- **The Drowned Archive** turns people into records. A librarian has been reduced to an instrument, an archivist trades in memories, and a wall of masks repeats the voices of the missing. Mira hears Tavin's voice and learns that the voice is a copy. The Bell Index reveals the first real secret: the seal is one of **six tuning stones**. Together they can hold the dark without a living keeper. Vark was never meant to stand there alone.
- **The Ash Market** runs on that dark. Its furnace burns with a tuning stone that draws strength from prisoners far below. Its council taxes refugees, poisons the well and writes plays that cast you as the villains. You decide whether to choose justice by exposure or by compromise.
- **The Rootbound Prison** keeps people by offering what they miss. Tavin is alive there. He went in on purpose to find the source and now will not leave without the others. Mira's search ends. Her fear does not, but her world is larger.
- **The Hollow Choir** has sung a false song for generations to keep the machine fed. The missing measure of the score turns out to be a rest. Oren finds his old company's sealed memorial. The company knew the keeper system was failing and hid its dead. He re-chooses his oath on his own terms.
- **The Last Descent** reveals the original lie. The founders built a *temporary* refuge during a war, and permanent keeper duty was invented later. Keeper Neris has held the core for longer than she can count. The last band of Vark's goblins is still waiting for an order to go home that never came. At the Heart Below you either close the six-stone circuit and free every keeper, or seal the core under a shared, voluntary watch. No one is bound to remain either way.

The relay becomes a road again. [Endings depend on the whole run. A run that avoided fights and befriended Scrit ends at **The Open Relay**, where his cookfire burns at the top of the stairs. Mercy without Scrit ends at **The Long Way Home**. A run of force ends at **The Broken Chain** or **The Iron Watch**, depending on the final choice.]

[In **The Seventh Chime** a second story runs alongside. At the start of every chapter there is time for one detour with Nell. Each detour shows what was done to Larkspur Row. A bell is cracking along a line of house numbers. Mail from the Row was returned unopened by council order. An eviction press stamps out the street plan. The Row's furniture and kitchen windows are sold in the market. A garden of roots grows over its front doors. A choir rehearses its last evening and a young Nell is still trapped in the song. You save the people there or keep the proof, or risk a roll for both. Nell's father, Harl, is still doing the washing up behind a window that someone is selling. At the bottom of the stairs the brass key opens a desk holding the letter Nell gave you, still blank. If you visited at least one place, you write the plea yourself and send it back through the rain. That is the letter you were handed in Chapter I. At first light Nell asks where to send everything: hold a vote, light a road home, try the council in public, let the Row find a new home, or open the seventh door once the circuit is closed. You can also leave the chime silent and let the relay decide. If you passed all six crossings instead, the letter stays blank and the brass key goes cold. Nell never asks for a vow.]

---

## 2. The director's throughline

**Theme (Canon, `shared/campaign.ts:46`):** *"A temporary necessity can become a permanent excuse when nobody writes down its ending."* Oren says it at the Founders' Descent. Every chapter illustrates it, and every ending is the party writing that ending down.

**Central question for the player:** *Who is being made to stand in the gap, and does it have to be anyone?* In Chapter I the answer looks like "Vark, or us, or Scrit". By the end the answer is "no one".

**Pillar fit (ROADMAP §1):** the light novel carries the people in each gap. The D&D checks decide whether you reach them cleanly. The dungeon puts one gap on each floor.

**Recommended spine (Proposed).** Keep these promises in every chapter and both campaigns:

1. **One gap per chapter, and a person in it.** Vark (I), Ilyra and the witnesses (II), the furnace prisoners (III), Tavin and the healer (IV), Aras (V), Neris (VI). The Chime adds a Row resident in each detour.
2. **Every chapter hands over a real object or truth that the next one needs.** The ledger points to the Archive. The ferry token points to the market. The glassblower's lamp and the rootlift lead into the prison. Tavin's map and the choir lead down. Five stones answer at the last door: all from the pack, or four from the pack and the fifth from Briarwatch when Scrit kept the seal. Section 6 lists these hand-offs and the places they break.
3. **Companions want something personal, not only the main objective.** Mira wants Tavin found without losing her own judgement. Oren wants a promise that stays honest when it cannot be kept in full. The hero, in the Chime, has a past tied to the missing street (§4.1).
4. **Mercy is never naïve and force is never evil.** Both reach complete endings (`server/playstyle.ts:151–156`). Writing for the force route should still show people choosing a better ending, not punish the player.

**Emotional stakes, by layer**

| Layer | What the player could lose | Where it pays off |
|---|---|---|
| Mira | Tavin, and the right to her own fear | IV Tavin's Survey Camp, IV A Place Without Locks, VI Engine of Hunger, Mira's epilogue |
| Oren | His promise becoming a lie | Ch I opening line, "A promise Oren can keep", V Pilgrim's Stair, VI First Morning ("We brought back everyone we could") |
| Scrit and the goblins | Being blamed, and never sent home | I Cookfire, III Ember Theatre fork, VI Abandoned Watch fork, Open Relay |
| Nell (Chime) | Her home and her father | III The price of a window, V A girl in the audience, VI Kitchen at Dusk, the vow endings |
| The hero (Chime) | Their own complicity: the chalk door, the census line, the key | The Chime origin line at the first crossing, the Post letter at the Pigeon Loft, the hero epilogue |

---

## 3. World

### 3.1 History (oldest first)

| When | What happened | Status |
|---|---|---|
| A war, long ago | Founders build a machine under Briarwatch as a **temporary refuge**. Its circuit of six tuning stones holds back a hungry force. | Canon, `shared/campaign.ts:46` (Founders' Descent clue) |
| Construction | "Whoever built it stopped one inch short." The circuit was never closed, so a living keeper must stand in the gap. | Canon, Chime only, `server/chime-guests.ts:84` (Neris lesson). **Proposed:** make this the main cause in both campaigns. |
| After the war | Permanent keeper duty is invented. The founders' names are chiselled into numbers, and their command "no one remains" is lost. | Canon, `shared/campaign.ts:46,51` |
| Generations | Institutions grow around the gap: the Archive's contracts, the market council's furnace, the prison's "shelter", the choir's song and Oren's company's silence. | Canon, chapter templates |
| Some years ago | Larkspur Row disappears. A councillor trades "one street for another year of safety". The bell maker Ione hides the Row inside a held note when "the council came to collect a keeper". Maps and the census are scraped blank. | Canon, Chime only: `server/playstyle.ts:142` (Brass Verdict), `server/chime-story.ts:174` (Ione), `:7` (tax map) |
| Eleven years ago | Nell starts trying to deliver Pip, a paper wren carrying the hero's handwriting. | Canon, Chime, `server/chime-guests.ts:17` |
| Recently | The old relay keeper vanishes. Vark takes the night watch on the seal. The road "hums", drivers refuse the ridge, Vark takes supplies on credit and locks up a courier who mistook them for raid stores. Tavin goes into the Rootbound Prison deliberately. | Canon: `server/scrit-inquiry.ts`, `server/courier-inquiry.ts`, `server/vark-parley.ts` (Curated), `shared/campaign.ts:10` |
| This week | Nell notices that her own street is missing from her round. The maps lost it long before she did. How long the Row has been gone stays uncertain: from Harl's side of the window it is one evening. | Canon, Chime only: `client/CastBook.tsx:36` (NAU-518) |
| Now | The bell rings with no wind. The party arrives. | Canon, `server/game.ts:67` |

### 3.2 Rules of the world (keep these fixed)

1. **The hungry force never speaks for itself and is never seen whole.** It offers. It shows each person a world where their hardest choice was unnecessary (`shared/campaign.ts:48`). It copies voices (II Witness Vault, IV Nursery). It feeds on remembered moments (IV Sap Reservoir). The prison's motto, "The prison offers what you miss. Never agree to stay" (`:23`), is its signature. **Limit:** no monologue, no face, no name.
2. **The tuning stones replace sacrifice. They do not create power.** Six stones close the circuit. Each one found so far has been misused as a power source (the furnace) or as a reason for someone to stay (the reservoir, the choir). Count and sequence: seal (I) → Sel's stone (II, Keeper of Debts) → furnace stone (III, surrendered at the Council of Three) → reservoir (IV) → choir stone (V, Choir of Stone) → the sixth stone (VI). **Where the seal stays (Canon, NAU-470, NAU-525):** Secure means the party carries it. Entrust leaves it seated at Briarwatch as the circuit's first stone. Its note reaches the party and the circuit; its weight stays behind. Scrit can leave his watch without breaking the circuit, so he is never a living lock. On Entrust, four stones travel in the pack, five answer at the last door, and the core completes the circuit.
3. **Silence and rest are mechanisms, not metaphors.** The release needs a rest (V Resonance Library). Shared silence loosens the root locks (IV Garden of Locks). Choir silence is a precaution, not a law (V Silent Refectory). Nothing breaks when people laugh.
4. **A copy is not a person.** Masks, clay figures, a voice on a cylinder and the visions are copies. The game never lets a copy substitute for a rescue.
5. **Bargains are written down and can be read.** Contracts, ledgers, guest books, orders and the bargain in Nell's kitchen wall all carry their own loophole. Insight finds it. This is how mercy wins without luck.
6. **Rolls are never rerolled, and the story keeps every failure** (ROADMAP D5). A failed check changes what you carry, not whether the story continues.
7. **Magic is small and tactile.** Class moves in the Chime are concrete: freeze wax, bless a mailbag, call house blessings in reverse. No teleportation, no resurrection, no prophecy. Pip is a folded letter, not an oracle.
8. **Time is slippery only around the Row (Chime).** Harl has been at the sink for years. Pip's wing is dated tomorrow. The hero's letter travels back. Outside the Row, time is ordinary.

### 3.3 Places and their institutions

| Ch. | Place | Institution and its gap | What the place wants from you |
|---|---|---|---|
| I | Briarwatch relay | Vark's watch on the seal | Hold the seal or hand it on |
| II | Drowned Archive | Sel's contracts and the masks: records over people | Choose people or proof |
| III | Ash Market | The Council of Three and the furnace | Choose justice by exposure or by compromise |
| IV | Rootbound Prison | Warden Ys, "just one more night" | Leave, and make leaving possible |
| V | Hollow Choir | Conductor Aras and the false song | Stop together |
| VI | Last Descent | The machine and Keeper Neris | Write the ending down |
| Chime | Larkspur Row | Briarwatch council and the keeper levy | Bring the Row home, in some form |

---

## 4. Characters

### 4.1 Motive, knowledge and arc

*"Knows" means what the character could truthfully say when the party first meets them.*

| Character | Wants | Knows | Doesn't know | Arc beats (room) | Payoff |
|---|---|---|---|---|---|
| **Hero** | Set by the player. Chime: their past (see right) | Classic: only the caravan premise. Chime: their origin line | Who wrote the letter (Chime) | Chime origins, `server/chime-story.ts:15–19`: **delver** chalked a door, **envoy** signed a census with a blank line, **survivor** woke with a door key. The Pigeon Loft can address the letter "home". | Chime epilogue by background and class (`server/chime-endings.ts`). Classic: a First Morning detail by background and destination (§8). |
| **Mira** | Find Tavin without being told her fear makes her useless | Tavin travelled with the caravans | That Tavin went in willingly; that his voice was copied | I cart line (names Tavin as her brother) → "The distance Mira keeps" → II Ink Garden (he was employed, not held) → II Witness Vault (the voice is not him) → III Rootlift (his warning) → IV Survey Camp (found) → IV A Place Without Locks ("It did not. But it is larger now") → VI Engine of Hunger ("I prefer mine") | Mira's epilogue (Chime). The roots-4 fork if Mira leads the trust ledger. |
| **Oren** | Keep a promise that can be kept honestly | Soldiering, oaths, triage | That his company hid its dead | I "We bring back everyone we can" (log only) → "A promise Oren can keep" → III Bone Auction (a friend's shield) → V Pilgrim's Stair (re-chooses his oath) → "When the watch is over" → VI First Morning | "We brought back everyone we could" (`shared/campaign.ts:53`), Iron Watch rota, Oren's epilogue |
| **Scrit** | Feed his people, stop being blamed | The seal holds a hungry force. Vark imprisoned the courier. | The six-stone answer | I Cookfire. Fed, he gives the key and the truth. Fought, he flees. | Ledger state: guardian, friend, scattered or stranger (`server/playstyle.ts:90`). As guardian he keeps the seal seated at the relay; the ending page lets him end the watch once the circuit holds it. Forks at III Ember Theatre and VI Abandoned Watch. Open Relay ending. |
| **Vark** | Keep the seal seated, avoid panic in Briarwatch | How to support the brace. That locking the courier up was his own order. | That he never had to stand alone | I Bell Chamber: negotiation (DC 16, or 13 in Curated with evidence) or combat. In Curated parley he offers to "answer for the gate I locked". | He survives. The party gives the Watch his last sighting. In every ending he answers for the gate in Briarwatch. Only a successful transfer after the evidence challenge secures his promise. |
| **The courier** | Freedom, and to be believed | Saw a brace handover and mistook stores for raid supplies | What lies below the seal | I Prison Alcove. Freed by key, pick or force, the courier testifies but chooses not to enter the bell chamber. | The party takes their word to Vark. If left behind bars, their fate is unknown. See O-6. |
| **Tavin** | Free the prisoners, not only himself | The release channel. The prison's lure. | That Mira is coming | Volunteered into the prison (II Witness Vault). Left a token (III), a survey mark and warning (III Rootlift). Found in IV. On the evacuation plan he rides up with the first group, leaves his map with Mira and comes back down in the cage for the last captives. On either plan he rides up with the last captives from A Place Without Locks and waits at the top of the lift (NAU-494). | Map in Mira's coat. His evacuation. Chime epilogue: Mira's own promise on her plan; on Oren's plan, the schedule he and Oren drew up. |
| **Nell Vale** (Chime) | Find her street and her father | She lives on Larkspur Row. Pip is dated tomorrow. | Who wrote the letter. What the council did. | Each crossing (`server/chime-story.ts:6–12`): her father at the window (III), herself as a child (V), her own kitchen (VI) | Vow endings and her epilogue letter |
| **Harl Vale** (Chime) | Get Nell home for tea | Very little. He has been at the sink for years. | How long | III Window Kiln, VI Kitchen at Dusk | Night Post, Street of Lamps, Seventh Door |
| **Pip** (Chime) | Be delivered | — | — | Ch I camp guest: a bond (Mira) or a lesson (a hall seam) | Pip epilogue (`server/chime-endings.ts:35`) |
| **Keeper Neris** | Rest, and the sky | Every replacement who never came. "a little street up there" (Chime). | The release sequence (hidden by the machine) | VI Last Living Keeper. Chime: Five minutes off, and she signs the statement at the Night Post. | Freed in every final choice (`shared/campaign.ts:52`) |
| **Ione** (Chime) | Hold the note until someone comes back | That she hid the Row from the keeper levy | — | VI Seventh Mould | Freed or left treading. If left treading (cast taken or lost), the last bell says what the Heart choice settled and that her note, which is not part of the circuit, still holds the Row (NAU-505). **Proposed:** the one person who explains the Row's disappearance in full. |

**Supporting cast, one line each (Canon):** the ferryman (II; a mercy-stance ally); Ilyra, the bronze librarian (II; testifies at III Council if her name is restored); Archivist Sel (II); the apprentice (II, then a witness at Sel); the field medic (II, then heals at IV); the glassblower (III; Tavin's lamp); Council Marshal Rusk (III, Chime); Warden Ys (IV); the healer (IV); Conductor Aras (V); the novices (V; mercy-stance allies); the bridge guard (IV); Kes, Corin, Anja, Vela, Bess, Old Jory, Lieutenant Ren, Little Nell and Sael (Chime witnesses, `server/chime-story.ts`); and ten side-quest givers, Elian to Iven (`server/side-adventures.ts:13–57`).

### 4.2 Voice rules

- **Narrator:** second person, present tense, only what the party perceives (ROADMAP §6).
- **Mira:** dry, observant, notices mechanisms. She jokes when frightened. She never asks the hero to decide *for* her.
- **Oren:** patient and procedural. He turns slogans into questions ("who pays for it"). He never lectures the player for choosing force.
- **Scrit:** practical and hungry. He admits wrongdoing ("Hunger explains the theft. It does not turn it into a gift").
- **Vark:** clipped and dutiful. He takes responsibility and never says "the ward made me".
- **Nell:** brisk, funny, a postal professional. Grief leaks out sideways.
- **Chime witnesses:** one concrete, domestic detail each (lunch, a dog, the word *apple*).

---

## 5. Two campaigns and two rulesets

| | Classic | The Seventh Chime (default) |
|---|---|---|
| Premise line (creation) | "The caravans have vanished. Follow their tracks into the ruined fortress of Briarwatch." | "A letter in your handwriting asks you to find a street the town has forgotten." (`client/CreationScreen.tsx:19`) |
| Main route | 46 rooms: Chapter I (6 scenes) plus 40 expedition rooms | Same 46, parked at each chapter's first room while a crossing is open |
| Extra layers | Companion stories, side adventures, cross-room consequences, 5 ledger forks | All of Classic, plus 6 crossings (one per chapter), 9 guest conversations, 3 post stops (II Witness Vault, IV Survey Camp, VI Last Living Keeper) and the vow |
| Endings reachable | 4 (Open Relay, Long Way Home, Broken Chain, Iron Watch) | 5 vow endings, plus the same 4 when the chime is left silent |
| Epilogue letters | None | Hero, Mira, Oren, Nell, optional Pip, "The last letter" |

**Rulesets.** Echo Rules and Curated tactics share the story. Curated adds the deeper Chapter I conversations (Scrit and courier inquiries, the Vark parley) and grid combat. It offers fights only where a Curated encounter exists, so the ledger counts mercy only where a fight was on offer (`server/playstyle.ts:78`). Free story mode and AI dialogue are optional extras. The AI must stay inside this bible: no new canon and no private clues (`shared/ai-context.ts`).

**How the Chime connects to the main plot (Canon):**
- the council bargain (Brass Verdict text);
- Ione hiding the Row from a keeper levy;
- Neris remembering "a little street up there";
- the hearth's "council wrote its first bargain in the plaster";
- the Seventh Door requiring the closed circuit (`server/chime.ts:76`).

These are true but scattered, and most sit on one road of a two-road fork. The last bell now gathers them (NAU-502, `server/chime-story.ts` `RECKONING`): the vow page lists what the party saw (the scraped tax map and sold contents every vow route crossed, one line per place visited, Neris only after an answer) and, apart from that, what it points to: a street made to disappear while a keeper had to stand in the gap below, which "looks like a trade": "one street for another year of safety". It names the council only when a visited place did. It is the party's reading, not proof: it adds no testimony, and only the Brass Verdict confirms the trade. A-5's "each new keeper for a street" sentence is not adopted.

**The letter loop (Canon, Chime):** the hero's own handwriting (approach) → Pip dated tomorrow → the blank letter at the Return Post (VI). After any visit, even a lost attempt, "You write the plea and lay the key on the letter. One chime." (`server/chime-story.ts`, `PLEA`) → back to Chapter I. After six passes the plea goes unanswered. The handwriting stays unexplained. **Proposed naming:** six crossings plus that one chime make **the seventh chime**. Nothing in the game says this yet.

---

## 6. Chapter by chapter: cause → choice → consequence → next

The **Hand-off** column is the line or object that should carry the player into the next chapter. **Gap** marks a link that is missing or not seen.

### Chapter I — The Bell Beneath Briarwatch (6 scenes, `server/game.ts:62–126`)

| Scene | Cause (why we are here) | Choices | Consequences | Next objective |
|---|---|---|---|---|
| Broken Approach | Classic: missing caravans, Mira's brother. Chime: the letter, then "Keep to the main road" (**Gap**, NAU-460 #1). | Read tracks (Insight). Camp rest. Pip (Chime). Enter. | On success the prints suggest guards marched one prisoner into the relay, unlocking guard persuasion. The prints do not identify the prisoner. Echo rest uses a ration per person, which can remove the Scrit route. | "Find a way into the abandoned relay." |
| Counterweight Hall | The only way in | Inspect, disarm, ledge, study the chain, cross quickly or cautiously | Plate found or sprung. Maintenance diagram for Vark. Mira trust (trap, warning). | Smell of onions → cookfire |
| Goblin Cookfire | Guards block the prison | Offer a ration, persuade, distract, fight, talk to Scrit | Fed: key, seal purpose, Oren trust. Fought: key, Scrit flees. Failure raises the alarm (one extra enemy at Vark). | "Get past the guards. How you treat Scrit matters." |
| Prison Alcove | Through the locked gate the courier explains why deliveries stopped: the drivers refused to cross the humming ridge and Vark took supplies for the watch. | Unlock, pick, force (alarm), read the ledger | Everyone hears the account on arrival, even without the tracks or Scrit. Rescue plus seal knowledge make negotiation possible (`server/game.ts:337`). The ledger points to the Archive. | "Free the courier and learn what the bell guards." |
| Bell Chamber | Vark holds the seal | Fight, negotiate (DC 16, or 13 in Curated with evidence), maintenance entrance | Vark helps transfer the weight or a standing party member takes it by force. After a fight the recap shows Vark breathing on one knee. | "Resolve the standoff and secure the resonance seal." |
| After the Last Echo | The seal is free | Secure it, or entrust it to Scrit (needs fed) | Interim endings "The Keepers of the Bell" and "A Promise Shared" (`server/game.ts:1006`). Scrit becomes guardian or friend. Entrusted, the seal stays seated at the relay (NAU-470). | Deeper door to the Drowned Archive |

**Chime crossing I** (`server/chime-story.ts:7`): Rain Belfry (Kes, bell numbers) or Dead Letter Office (Corin, council "Return all mail unopened"), or pass. Guest: Nell and Pip at camp.

### Chapter II — The Drowned Archive (`shared/campaign.ts:6–13`)

**Cause:** the deeper door opens and the ledger points here. **Mystery advanced:** who is missing, and what the seal really is.

| Room | Dilemma | Option 0 / 1 (trust) | Carries forward |
|---|---|---|---|
| Sluice Stair (**fork: stance**) | Ferryman's boat or the records | Mira / Oren | Ferryman's potions at the Ferry of Names (option 0). Option 1: he has no boat at the Ferry of Names or in The Long Way Home (NAU-488). Secure: the seal makes the boat list. Entrust: the current tips it and the chain hums back toward the bell far above; the Chime objective is "Get three people across the black water." (NAU-525) |
| Ink Garden | The apprentice's light or the living pages | Mira / Oren | Apprentice testifies at Sel (option 0). Clue: Tavin was employed, not held. |
| Bell Index | Restore Ilyra or take the drawer | Mira / — | **Key reveal: six tuning stones.** Ilyra's records reach the Council (III). |
| Flooded Infirmary | The medic or the medicine | Oren / — | The medic heals the party at the Thorn Infirmary (IV) |
| Witness Vault (post stop) | Release the copies or keep the testimony | Mira / Oren | Mira's "A voice is not a person". Released: only the names and the party's memory remain. Kept: sealed testimony, always called copies. Either can precede either ferry choice (NAU-491). |
| Glass Causeway | Trust Mira or rope everyone | Mira / Oren | Mira reads the anchors at the Fracture Gallery (VI) |
| Keeper of Debts | Challenge the contract or pay with false history | Mira / — | **Second stone**, handed over on either option; a standing companion says so after the outcome (NAU-487) |
| Ferry of Names | Names home or testimony to the market | Mira / Oren | Ferry token with a split sun leads to the market. Scrit's people help only if allied (`server/playstyle.ts:120`). The recovered stone hums in answer to the seal; on Entrust a standing companion says the answer comes from Briarwatch (NAU-525). Neither choice moves the seal. The labels and a page after the outcome follow the vault: names alone, or names with the sealed testimony; home to the families, or carried to the council (NAU-491). |

**Hand-off:** "Beyond the landing, warm air smells of coal and bread." **Chime crossing II:** Midnight Barge or Salt Press, both about the erased street map.

### Chapter III — The Ash Market (`:16–23`)

**Cause:** the token and a direction to Tavin. **Mystery advanced:** who profits from the gap.

| Room | Dilemma | Option 0 / 1 | Carries forward |
|---|---|---|---|
| Cinder Gate | Sponsor the refugees or expose the tally | Oren / Mira | Arrival: the furnace is cold to look at, with no flame in its mouth, yet it keeps the market warm and no one feeds it (NAU-493). Refugee engineer helps at the Furnace (option 0) |
| Glassblower's Stall | Repair the lanterns or get the map now | Mira / — | Arrival: the ferry clue's split sun is painted over her stall; without it she picks Mira out by her brother's face. Both options hand over Tavin's lamp, token in its base, with his map to the Rootlift (mended on option 0, still cracked on option 1, where the refugee lamps stay broken) (NAU-490). |
| Bone Auction | Free the soldier or buy the record | Oren / — | Oren's "The name behind the shield" |
| Well Under the Forge | Close the council pipe or build a filter | Mira / Oren | Guild supplies at the Garden of Locks (option 1). Either way the furnace keeps working and its engineer follows its draw down (Furnace Heart). |
| Ember Theatre (**fork: Scrit**) | Public truth or the secret route | Mira / Oren | Scrit's cousin, or the party cast as villains. On arrival, in either troupe, a page says what the true testimony can be: the carried copies, the carried names, or (sent home) the party reading the names as living witnesses (NAU-491). |
| Furnace Heart | Coal, or shut it down until the prisoners are free | — / Mira | Arrival: the furnace's own young engineer lifts a floor grate and shows the party where its draw goes down, toward the prisoners. Pipe shut: the furnace runs hot and never slackens. Filter: she shows it from the filter's outflow (NAU-493). Coal keeps a smaller flame; shutdown lets the furnace cool. The **third stone** is freed from powering the market |
| Council of Three | Public accounting or restitution | Oren / Mira | Both options hand over the **third stone**; a companion says so after the outcome (NAU-487). Ilyra's records help, as her own aid. A carried packet gets a destination: accounting makes it the inquiry's first exhibit, restitution sends it up to Briarwatch with a payment to each named family (NAU-491). |
| Rootlift | Letters into the prison or left with a courier | Mira / Oren | Tavin's warning: "Never agree to stay." The letters are answered on leaving the prison (IV A Place Without Locks, NAU-492). |

**Hand-off:** "A freight lift descends through roots wider than houses." **Chime crossing III:** Window Kiln (Harl) or Ash Mint (Bess).

### Chapter IV — The Rootbound Prison (`:26–33`)

**Cause:** Tavin's survey mark. **Mystery advanced:** how the force holds people. It offers what they miss.

| Room | Dilemma | Option 0 / 1 | Carries forward |
|---|---|---|---|
| Garden of Locks | Shared silence or cut the irrigation | Mira / — | Silent prisoners divert a guard at the Hanging Bridge |
| Nursery of Echoes | Quiet the copies or keep one | Mira / Oren | — |
| Thorn Infirmary | Shared evacuation or the healer leaves first | Oren / Mira | Medic's visit lands here (from II) |
| Tavin's Survey Camp (**fork: companion**; post stop) | Open the channel together or guide the evacuation | Mira / Oren | Mira's epilogue (her promise when she led, Oren's schedule when he did). Post junction door. Option 1: a narrator page has Tavin ride up with the first group, the map go to Mira and a promise to bring the cage back down (NAU-494). |
| Sap Reservoir | Valves in sequence or shatter | Mira / — | **Fourth stone**, taken whether the amber drains or breaks; a companion says so (NAU-487). Memories kept or lost. |
| Warden's Table | Refuse in public or offer Ys a place | Oren / Mira | — |
| Hanging Bridge | Relieve the guard or break the seal | Mira / Oren | — |
| A Place Without Locks | Reunion meal or captives up first | Mira / Oren | Mira's "After finding him". After either departure a narrator page answers the Rootlift letters (NAU-492). Carried: captives claim the envelopes with their names, those for prisoners who went up earlier (the healer's patients, Tavin's column or Dara's early passengers) follow them, and the ones that find no one go back unopened. Left above: the party sends up a list of every captive's name for the courier, and unclaimed letters go back to their writers. The courier stays unnamed and the Chime post plays no part. After option 1 at the survey camp, the room opens with the cage bringing Tavin back down and the map already in Mira's coat. After either departure and the letters page, Tavin rides up with the last captives and will wait at the top of the lift marked on Mira's map (NAU-494). |

**Hand-off:** "From deeper stone comes a choir with one voice missing." **Chime crossing IV:** Key Orchard (Jory, the surveyor's seal) or Switch House (Ren). If Mira guides you at the Orchard, she recognises a common measuring-line knot Tavin taught her. Only keeping the Orchard testimony brings the seal back as a rest in the Choir score. Rescuing Jory brings the blackbird.

### Chapter V — The Hollow Choir (`:36–43`)

**Cause:** the remaining stones lie with the choir. **Mystery advanced:** how to release a keeper. The answer is a rest, and six sockets.

| Room | Dilemma | Option 0 / 1 | Carries forward |
|---|---|---|---|
| Hall of Breaths | Help the novice or expose the trial | Mira / Mira | None from this choice. The mercy-stance fork at the Choir of Stone brings the novices. |
| Resonance Library | Teach the rest or keep the score | Mira / Oren | Singers hold the rest for Aras (option 0) |
| Silent Refectory | The child's joke or ask the elders | Mira / Oren | The room page says the elders teach that speech feeds the machine; the narrator never states it as fact. After either outcome, whatever the slate's reading, a narrator page shows the stones in the pack lying still: the silence is the elders' caution, and, once the party has learned it at the Resonance Library, the missing rest belongs to the song (NAU-495, NAU-496). |
| Choir of Stone (**fork: stance**) | Demonstrate the circuit or challenge the conductor | Mira / Oren | **Fifth stone**, taken on either option in both stances; a companion says so (NAU-487). Six sockets: no sacrifice needed. |
| Pilgrim's Stair | Name the dead or carry the record | Oren / Oren | Oren's "When the watch is over" |
| Unfinished Duet | Separate or cooperate | Mira / — | Final descent key |
| Last Conductor | Perform the rest or force the cage | Mira / — | Aras freed by rest or force. The clue says the fifth stone has already left its circle, so only the song holds him (NAU-487). |
| Door Beneath the Song | Evacuation route or prepare the circuit | Oren / — | Choir guides divert a guard at the Fracture Gallery (option 0) |

**Hand-off:** "Five stones answer from your pack and the final key fits" when the party carries the seal, and "Four stones answer from your pack. The fifth note comes from Briarwatch. The final key fits." when Scrit kept it (NAU-470, NAU-525). The same pair is used on the Chapter VI title page. **Chime crossing V:** Listening Gallery (Little Nell) or Choir of Dust (Sael).

### Chapter VI — The Last Descent (`:46–53`)

**Cause:** the sixth stone and the core. **Mystery solved:** the refuge was temporary, and the release command is "no one remains".

| Room | Dilemma | Option 0 / 1 | Carries forward |
|---|---|---|---|
| Founders' Descent | Recover the names or map the exits | Mira / Oren | Theme line |
| Abandoned Watch (**fork: Scrit**) | Safe passage or hold the route | Mira / Oren | Vark's last goblins go home |
| Engine of Hunger | Name the contradictions or cover the glass | Mira / — | The force's method revealed |
| Last Living Keeper (post stop) | Explain the sequence or secure her escape | Mira / Oren | Neris freed |
| Fracture Gallery | Maintenance anchors or hold the bridge | Mira / Oren | Calls back the Counterweight Hall |
| Sixth Stone | Speak the release command or dismantle the guardian | Mira / — | **Sixth stone** |
| Heart Below | Close the circuit or a shared watch | Mira / Oren | Decides Broken Chain or Iron Watch, and the Seventh Door. Secure: all six stones surround the hollow. Entrust: five stand here and the sixth answers from Briarwatch, its note lighting the last plinth (NAU-525). Either way the circuit bears the weight. Only option 0 closes it: in the Chime, with three lanterns and three testimonies, both options say so before the choice, a missed check says the watch leaves the Row’s doorway shut and a won fight can still close the circuit, and a page after the watch says the doorway stays shut (NAU-506). |
| First Morning | Return or stay below | — / Oren | The vow (Chime) |

**Chime crossing VI:** Kitchen at Dusk (Harl, the bargain in the wall) or Seventh Mould (Ione). Then the Return Post and the letter.

---

## 7. Optional paths, failure, and what is shared

- **Optional (all Canon):**
  - the evidence check in each room (Insight; a failure shows only the first sentence, `server/game.ts:505`). Seven rooms hide a fact behind it: Keeper of Debts, Ember Theatre, Rootlift, Resonance Library, Pilgrim's Stair, Last Living Keeper and Sixth Stone. Until the party has read that fact or seen another lead to it, the choice is an intent drawn from what the party can see and the companion line leaves the fact out. When the action itself uncovers it, a narrator page after the recorded outcome says what was found. Reading first still gives the precise choice, the companion's own line and advantage (NAU-496, `server/room-leads.ts`);
  - "Hear your companions";
  - supplies and caches;
  - 6 companion stories (`shared/companion-stories.ts`, trust thresholds 1, 4 and 8);
  - 10 side adventures (two per chapter in II–VI);
  - 10 cross-room consequences (`server/campaign-consequences.ts`);
  - Chime crossings, guests and post.
- **Failure:**
  - a failed room check removes option 0 unless the defenders were defeated;
  - option 1 is always available, so the story never dead-ends;
  - a party wipe sets `defeat` and offers a checkpoint (`server/game.ts:1011`);
  - a Chime miss leaves a setback choice: the hero can still save one of the two with a ration, or with Oren's help for the rescue;
  - a wrong post door can be corrected.
- **Writing rule (Proposed):** failure text must say what changed and what is still possible. It must never imply that the party gave up on a person the player chose to save. Use the Chime "setback" pattern everywhere.
- **What every player sees:**
  - each room description and its two-option dilemma;
  - chapter title pages (`shared/chapter-pages.ts`) and recaps;
  - the Heart Below choice;
  - the ending page.
- **What players may miss:**
  - clues behind evidence checks, companion voices and companion stories;
  - one of each pair of Chime sites;
  - Curated-only Chapter I conversations;
  - log-only lines (Mira and Oren's opening).
- **Rule (Proposed):** a reveal that an ending depends on must reach the player by a route they cannot skip (§9).

---

## 8. Endings

| Ending | Campaign | Condition (`server/playstyle.ts:151–156`, `server/chime.ts:72–80`) | What it pays off |
|---|---|---|---|
| The Keepers of the Bell / A Promise Shared | Both, Chapter I only | Secure the seal / entrust it to Scrit | The first adventure closes. The run continues. |
| **The Open Relay** | Both | Mercy ≥ force, and Scrit guardian or friend | Shared food at the cookfire becomes a road |
| **The Long Way Home** | Both | Mercy ≥ force, and Scrit stranger or scattered | Gentle, with "one conversation still unfinished" |
| **The Broken Chain** | Both | Force > mercy, and Heart Below option 0 | Force that ends in release |
| **The Iron Watch** | Both | Force > mercy, and Heart Below option 1 | Safety by vigilance, with an end date |
| **The Night Post** | Chime | Ballot sent at the observatory | The Row votes. A street in two places at once. |
| **The Street of Lamps** | Chime | 3 or more lanterns | Rescue over proof. The council keeps its secrets. |
| **The Brass Verdict** | Chime | 3 or more testimonies | Proof over privacy. The bell will not stop ringing. |
| **The Wandering House** | Chime | Always offered | The Row resigns from Briarwatch |
| **The Seventh Door** | Chime | 3 or more lanterns, 3 or more testimonies, and the circuit closed | Everything: the people, the proof and the core |

**Seen:**
- the ending title and text;
- the Heart Below outcome, appended on endings that do not already settle it: both mercy endings and the four non-door vows (NAU-507). The Broken Chain, The Iron Watch and The Seventh Door already say it;
- the First Morning outcome. In Classic only, the Delver notices a chalk arrow, the Envoy hears how people speak and the Survivor picks out a faulty latch. The detail changes with the decision to return to Briarwatch or stay below, never with mercy or force;
- Vark's account in Briarwatch. He owns the order to lock the gate on the courier. No rescue or pardon is implied;
- after "Leave the chime silent" only, one paragraph on Larkspur Row, appended last: the chime stays silent and no one decides for the Row, Nell's list of the people the party saw go free (or that nobody was), everyone else still looking for a way out, and uncounted ballots when the night post sent them (NAU-508). The ledger still picks the title. Classic and six-pass runs never reach it;
- the recap;
- epilogue letters (Chime only).

**Payoff gaps:**
- (a) Resolved (NAU-507): mercy and non-door vow endings now carry the Heart Below outcome as its own paragraph before the First Morning, independent of the recap and Oren's letter.
- (b) Resolved (NAU-526): Vark answers in all nine endings, whether or not he made a promise.
- (c) Resolved (NAU-585): Classic acknowledges the hero’s background without giving them a letter or settling their past.
- (d) Resolved (NAU-508): "Leave the chime silent" ends the main page with the Row's own paragraph, which separates the people seen going free from those still looking, without calling the silence a success or a failure. Nell's letter keeps the door-to-door search.

---

## 9. Reveal dependencies

Using the Three Clue Rule (§12): every conclusion the plot needs should have at least three routes, and at least one of them the player cannot skip.

| Conclusion the player needs | Needed by | Routes today | Unskippable? | Status |
|---|---|---|---|---|
| The seal holds something back; Vark is not a summoner | I negotiation, I motive to fight | Prison description (always), courier testimony (on rescue), Scrit (fed), Curated inquiries | Yes, prison description | OK. The motive to *confront* him is weak (NAU-460 #3). |
| Six stones replace a keeper | II Keeper of Debts, V Choir of Stone, VI Last Living Keeper, VI Heart Below | II Bell Index description (always) and clue (check), Mira's voice (optional), V Choir of Stone description in both stances (always) and clue (check), VI Last Living Keeper clue (check), VI Heart Below description | Yes, II Bell Index and V Choir of Stone descriptions | OK (NAU-486, A-6). The clues keep the fuller account. |
| The machine was a temporary war-time refuge | VI Heart Below | VI Founders' Descent description (always) and clue (check, adds that permanent duty came later), VI Heart Below description | Yes, VI Founders' Descent description | OK (NAU-486) |
| The force offers what you miss | IV Warden, VI Engine of Hunger | III Rootlift warning (clue), IV Warden description, VI Engine description | Yes, VI description | OK |
| Tavin is alive and went in willingly | Mira's arc | II Ink Garden clue, II Witness Vault clue, III Rootlift clue, IV description | Yes, IV description | OK, but II–III hints are check-gated, so IV can come as a surprise. Acceptable. |
| Why Larkspur Row vanished | Chime vows | Belfry/Post (I), Press (II), Kiln/Mint (III), Orchard (IV), Crypt (V), Hearth/Foundry (VI). The Brass Verdict text says it outright. | Yes for every vow: the last bell shows what was seen and the inferred trade (NAU-502). Still skippable on six passes, which never reach a vow (O-4). | OK (NAU-502). The full account stays with Ione, the wall and the Brass Verdict. |
| Who wrote the letter? | The Chime loop | Handwriting (always), Pip's date (camp guest), Return Post (VI) | The hero writes it after any visit. Six passes leave the question open. | OK (O-4, NAU-539) |
| Vark's goblins never got an order to go home | VI Abandoned Watch | VI description | Yes | OK |

---

## 10. Contradictions and alignment priorities

**P0 fixes continuity a player can notice. P1 strengthens the throughline. P2 is polish.** Each needs its own issue and keeps chapter file ownership (client/rooms/README.md).

### P0

| ID | Problem | Evidence | Recommendation (Proposed) |
|---|---|---|---|
| **A-1 (NAU-460 #1)** | In the Chime, Nell's street mystery turns into the caravan trail with no link. The opening companion promises are log only. | ECHO-6 report. `server/game.ts:67,138–139`, `server/chime.ts:179–183` | At first camp entry, add one Chime clue tying the letter to the cart, for example the Row's address on the cart's tailboard (ECHO-6 wording, not canon). Show Mira and Oren's opening lines as a story page in both campaigns. Use a short return line after a detour, not a third establishing description. |
| **A-2 (resolved, NAU-468)** | After a combat win, the party takes the brace's weight | `server/game.ts` (`sealHandoff`) | A standing party member takes the weight, whoever fell last. The Chapter I recap shows Vark alive. |
| **O-3 (resolved)** | In Scrit-guardian runs the party does not carry the seal, but later rooms said it did | `server/playstyle.ts:90` (guardian = seal not carried). `shared/campaign.ts:6` "the seal makes his boat list" (also both fork variants). `:43` "Five stones answer from your pack" now shows only when the save holds the seal; otherwise the door and the Chapter VI title read "Five stones answer one another" (NAU-487 interim wording, replaced by NAU-525). | **Decided (NAU-470), Canon since NAU-525:** the seal stays seated at Briarwatch on Entrust. Its note reaches the party, its weight stays behind, and Scrit can leave his watch without breaking the circuit. The Sluice (both ferrymen), Ferry of Names, last door, Chapter VI title, Heart Below and the ending page's Scrit line say so; Secure keeps the carried-seal text and its recordings (`server/playstyle.ts` `AT_RELAY`, `server/stone-handoffs.ts` `ferryAnswer`). |
| **A-3 (NAU-460 #4)** | Callbacks out of order: Mira's story cites a route warning that was not heard, and the gate testimony appears before the crash | `shared/companion-stories.ts:4`, `server/game.ts:981–985` | Give Mira a neutral opening unless the warning flag is set. Log the crash and alarm before the testimony. |

### P1

| ID | Problem | Recommendation (Proposed) |
|---|---|---|
| **A-4 (NAU-460 #3)** | Echo players have little reason to confront Vark | Move one sentence of the courier's account (Vark locked the gate to stop an accusation) into the shared prison scene. Let Vark tell the party to turn back before initiative. Make the ledger answer its own question ("where the supplies went") before pointing to the Archive. |
| **O-2 (resolved, NAU-483 / NAU-526)** | Vark lives on every route. | At either Watch the party knows the seal held and Vark was alive when they left. He helped, refused terms and fought, or fought without a refusal (including the maintenance flank). The runner brought news of food, not of Vark. Only the ending establishes that he reached Briarwatch. An offer followed by a fight is not a promise. |
| **A-5** | The Chime and the main plot have one cause in code but not on screen | **Proposed canon** (one sentence, reused at the Seventh Mould, the Kitchen at Dusk and the vow): *the council paid for each new keeper with a street. When they came for the Row's keeper, Ione hid the whole street in a held note, and the council erased it rather than admit the bargain.* Keep it out of Classic text. |
| **O-5 resolved (NAU-484, NAU-527)** | The cart and the missing deliveries | The tracks suggest one prisoner. The courier accounts for the supplies before any rescue. The drivers' later whereabouts are unknown. Neither detention nor a link to the refugees at Cinder Gate is established. |
| **A-6** | The six-stone truth is skippable until the very end (§9) | Add "six" to the Chapter V title page or the Choir of Stone description. Keep the full logic behind the clue. |
| **O-4** | What happens if the party passes every crossing? | **Resolved (NAU-503, NAU-539).** After the sixth pass, before the Founders’ stairs: “The letter stays blank. The brass key goes cold in your hand.” The ledger decides the ending without a vow. Choosing to leave the chime silent is different: the hero has already sent the plea. |

### P2

| ID | Problem | Recommendation (Proposed) |
|---|---|---|
| **A-7 (NAU-460 #5)** | Key pages can be clicked past (first warning, first handoff) | Add a read-or-skip step for those two pages only. Use an explicit action kind instead of matching words such as "guards" (`server/game.ts:130`). |
| **O-6 (resolved, NAU-485 / NAU-583)** | The unnamed witness at the relay | After any questions, the freed courier stops at the threshold and asks the party to tell Vark they spoke. Otherwise the party walks away from a locked gate. Neither route establishes what happens to the witness afterward or whether they are the courier at the Rootlift. Vark answers for his own order in either case. |
| **O-7** | Does the surveyor's seal at the Key Orchard implicate Tavin? | **Resolved (NAU-504, NAU-584).** Tavin taught Mira a knot surveyors use. He has no personal connection to the erasure of Larkspur Row. The seal does not identify who bound Jory. Tavin volunteered to trace the resonance, and the reunion at Survey Camp stands on its own in both campaigns. |
| **O-8** | What does the Classic hero notice? | **Resolved (NAU-509, NAU-585).** One observation after the First Morning, before Vark’s account. It stands alone without the cast book or the Row. |
| **A-8** | Mercy endings ignore the Heart Below choice | **Done (NAU-507):** the ending page repeats the run's own Heart Below outcome (its recorded line) between the ending and the First Morning on both mercy endings and the four non-door vows (§8). |

---

## 11. Scene continuity checklist

Use this before merging any room, line, page or ending.

1. **Why are we here?** The first page names the cause from the previous scene: an object, a person or a line. If the player arrived from a detour, use a short return line, not a repeated establishing description.
2. **What do we know?** Only facts the party has actually read may be referred to. Check the flag (`trust:`, `:choice:`, `evidence:`, `fed`, `rescued`), not just a trust number.
3. **Who is standing here?** Downed or absent companions don't speak. Fled characters (Scrit when `guardsDefeated`) don't help. Use the ledger when a line depends on Scrit, the stance or the companion.
4. **What are we carrying?** The seal (only on Secure; on Entrust it answers from the relay, §3.2 rule 2), stones, key, map, letters. Never describe an item the save does not hold.
5. **Both branches.** Read the scene for each value of each fork that applies: stance, Scrit, companion, Classic and Chime, Echo and Curated. Don't make a single choice canon.
6. **Order.** Consequence first, then reaction, then reward: crash, then alarm, then testimony.
7. **Shown, not logged.** Every line the next scene depends on appears on a story page, not only in the backlog.
8. **Reveal routes.** Any conclusion that a later choice or ending needs has three routes, and at least one cannot be skipped (§9).
9. **Voice.** Narrator rules and character voices follow §4.2. No system wording (ROADMAP §6). Odds come from public numbers only.
10. **Hand-off.** The scene ends with the next objective in story terms, matching §6.
11. **Ending reach.** If the change alters a ledger input, re-run the audit profiles (`scripts/audit-campaign-progression.ts`) so both stances still reach different endings.
12. **Label it.** In the PR, say whether the change is Canon (already in the game), an implementation of a Proposed item here (cite its ID), or a decision on an Open item (link the owner's answer).

---

## 12. Research: what applies

First-hand, public sources by working designers. Each one changes a rule above.

| Source | Point taken | Where it applies |
|---|---|---|
| Sam Kabo Ashwell, [Standard Patterns in Choice-Based Games](https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games/) (2015) | Branch-and-bottleneck structures "rely on heavy use of state-tracking" to keep past choices from being erased. Playthroughs start alike and diverge as effects accumulate. | Echoes Below is a branch and bottleneck: 46 fixed rooms, with forks, ledger and endings as state. Hence §6's "carries forward" column and checklist item 5. |
| Emily Short, [Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/) (2016) and [Storylets: You Want Them](https://emshort.blog/2019/11/29/storylets-you-want-them/) (2019) | A storylet is content, plus prerequisites, plus effects on the world state. Qualities unlock content. | Guests, post stops, companion stories and cross-room consequences are storylets. Every one must state its prerequisite flag, which is checklist item 2. |
| Failbetter Games, [Echo Bazaar Narrative Structures, part three](https://www.failbettergames.com/news/echo-bazaar-narrative-structures-part-three) (2010) | "While we control the actual chunks of the story, the paths between them belong to the player alone." The story is told "through the edit". | The edit is the transition. NAU-460's problems are cuts between chunks (A-1, A-2), not missing chunks. |
| inkle (Jon Ingold and Joseph Humfrey), [Postmortem: 80 Days](https://www.gamedeveloper.com/business/postmortem-inkle-s-i-80-days-i-) (2015) | Making city content optional "broke the story logic" of many pieces, which had to be rewritten to make sense in any arrival state. | Detours, guests and optional checks can be met in many orders. Write each entry and return line for every arrival state (checklist items 1 and 5). |
| Justin Alexander, [The Three Clue Rule](https://thealexandrian.net/wordpress/1118/roleplaying-games/three-clue-rule) (2008) | For any conclusion the players need, include at least three clues, because each clue can be missed, failed or misread. | §9 reveal table and A-6. Here a failed check is a real risk, because rolls are never repeated. |
| Chris Avellone, [Video Game Writing vs. Writing](https://forums.obsidian.net/blogs/entry/125-video-game-writing-vs-writing/) (Obsidian blog) | Reactivity means telling the story out of sequence, and several stories at once. Mechanics such as stealth and combat choices should "speak for themselves". | Both stances reach full endings, and force is never written as failure (§2, promise 4). |

The PRD's research notes (§8: Disco Elysium, BG3, Pillars, the VN conventions and D&D boxed text) still govern presentation. This bible covers story structure only.

---

## 13. Coverage check

Inventory compared against `main` at `bbf90b17`:

- **Rooms:** 6 Chapter I scenes (`server/game.ts:62–126`) plus 40 expedition rooms (`shared/campaign.ts`, 5 chapters × 8) = **46**. Matches ROADMAP §5 and the README.
- **Chapter pages:** 6 (`shared/chapter-pages.ts`).
- **Endings:** 2 interim, plus **9** final (`shared/endings.ts:2`: 4 ledger and 5 vow).
- **Forks:** 5 (`server/playstyle.ts:97–118`: archive-1, market-5, roots-4, choir-4, depth-2).
- **Chime:**
  - 6 crossings × 2 sites = 12 sites (`server/chime-story.ts`);
  - 9 guest conversations (`server/chime-guests.ts`);
  - 3 post stops (`server/chime-post.ts`);
  - 6 vow options.
- **Other optional content:** 6 companion stories, 10 side adventures, 10 cross-room consequences.

Method: room, ending and quotation references in this file were checked by script against the source on `bbf90b17`. Chapter I and the Chime routes also draw on the ECHO-6 replay (NAU-460). No new playthrough was recorded for this document. The ordering claims for Chapters II–VI come from the source, not from play.
