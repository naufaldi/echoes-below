# Echoes Below

A desktop-browser 3D RPG about three travellers, a bell buried beneath Briarwatch and an address that has vanished from every map.

## Play on Windows

Install Node.js 24 or newer with npm. Double-click **[Play Echoes Below.cmd](Play%20Echoes%20Below.cmd)**. The first launch installs the project dependencies when needed. The game opens in your browser. Keep the command window open while playing and press Ctrl+C to stop the local server. You can also run `npm ci` once, then `npm run play` on Windows, macOS or Linux. Use `npm run play -- --no-open` to print the URL without opening a browser.

The launcher uses the first available loopback port starting at 5187. Your adventures stay on this computer in `data/echoes.sqlite`. **Continue** opens your latest adventure. **All adventures** appears when you have more than one. Changing browser or port can reset reading preferences, tutorials and the collection of endings. Opening a finished adventure records its ending in the current browser again.

[Public game](https://echoes-below.naufaldi.chatgpt.site) is a separate release with separate saves. A change in this checkout does not update the live game.

## Your first descent

Choose **The Seventh Chime** to follow Nell Vale. The **Classic** campaign and previous saves keep their original route. Both campaigns cover six chapters and 46 main rooms. Choose Fighter, Rogue, Wizard or Cleric, a race, a palette and a background. Use **Party & rules** to change Mira and Oren. In **Meet the cast**, drag a figure to turn it, inspect it up close and play its walk, attack, defense, dodge, hit and potion animations. In rooms, try **Closer look** and drag to orbit. A miss, a block and a hit play different reactions. Echo Rules and Free story mode are the quickest way in. Curated tactics adds a grid, companion control and spell slots. Both rulesets use a subset of tabletop features.

- Read the scene, then select a choice. The game asks before a check, a cost or a decision that closes a path. Inspect a check to see who will roll, the modifier, the target and the chance of success. Skipping the animation keeps the result.
- At each of six crossings with Nell, take one of two roads or pass. A rescue lights a lantern. Testimony helps with a later check. Risk a roll to try for both. Mira can give advantage and Oren can protect a rescue on a miss. Three lanterns or three testimonies open additional choices at the last bell.
- Look for people you can speak with before deciding a room. Some will offer a lesson for a later obstacle. Others can bring you closer to a companion. Check for Nell’s post after the decision and before leaving.
- Press **M** to trace your route and **J** to review earlier conversations, promises and letters. Number keys pick visible choices. Use **Escape** to dismiss a panel or finish reading a passage. The controls in Settings include text speed, sound and reduced motion.
- The Seventh Chime adds five endings to the four original outcomes. Earlier choices affect which endings are possible. The chapter pages and final letters remember what your party did.

AI is optional. Open Settings to connect a personal OpenAI key for the current page. It goes directly to OpenAI and clears on reload; the game server never receives it. Dialogue and game progress are stored on the hosted service under a private browser cookie. Clearing cookies loses access because account recovery is not implemented. Sponsored mode is available in code but disabled until a protected owner secret is configured.

## Local development

Use Node.js 24+ with npm. For the production bundle run `npm run build`, then `npm start` and open http://127.0.0.1:4317. `START.command` starts the local production game from Finder. Keep local settings private.

`npm run dev` starts the Vite client and proxies API requests to the local backend. `npm run dev:server` watches the backend. Run `npm run check` for verification; it runs every gate listed in [AGENTS.md](AGENTS.md), the same command pull requests run. Browser interaction must be checked separately; automated traversal does not measure human campaign duration. Before you contribute code, read the [code standards](docs/CODE_STANDARDS.md) and the gates in [AGENTS.md](AGENTS.md).

The production build emits `dist/client`, `dist/server/index.js`, and Sites metadata. Hosted runtime uses D1 and owner-scoped saves; generated migrations are in `drizzle/`. Reuse `.openai/hosting.json` and the existing Site registration. Do not initialize another Site or commit personal artifacts/secrets.

### Code-only checkout

This is optional. For work that does not touch the production archives (code, story, tests or the bundled `public/` assets), a new clone can skip `output/`. That folder holds about 1.4 GB of Tripo exports, Blender sources and evidence. No test, build or asset gate reads it.

```sh
git clone --depth 1 --branch main --filter=blob:none --no-checkout https://github.com/naufaldi/echoes-below.git echoes-below
cd echoes-below
git sparse-checkout set --no-cone '/*' '!/output/'
git checkout main
```

Measured at 0144c0a2 on a 1 vCPU, 4 GB Linux machine (two runs each), this downloaded 271 MB instead of 1,385 MB, used 599 MB of disk instead of 2,995 MB, and finished in 41–47 s instead of 2:41–2:44. Every other file is present, so `npm ci`, the tests, the typechecks and `npm run build` work as usual.

The archives stay tracked. Git reports them as skipped, not deleted, so `git status` stays clean and a commit cannot remove them.

- Restore one archive folder when an asset task needs it, for example `git sparse-checkout add '/output/characters/elf-rogue-v1/'` before `npm run rogue:prepare`. Only that folder is downloaded.
- Restore everything with `git sparse-checkout disable`. This downloads about the same as a full clone, so use a full clone for asset production work.
- The server must support partial clone (GitHub does). Checking out or diffing an archive downloads it on demand and needs network access. `--depth 1` carries no history; run `git fetch --unshallow` when you need it.
- Use this only for new clones. Do not convert an existing checkout. The private play and sound packs under `output/playtest-v1/` and `output/audio/` are not in Git and are unaffected.

## Design and credits

[PRD](docs/PRD.md), [story bible](docs/STORY_BIBLE.md), [RFC](docs/RFC.md), [goal prompt](docs/GOAL_PROMPT.md), [asset audit](docs/ASSETS.md).

The web game uses the [Echoes Below cast](public/assets/cast-v1/manifest.json) by default. The 59 animated characters include all 16 hero combinations, Mira, Oren, townspeople and enemies. Another 35 models supply the scenery. The team created the collection with Tripo 3D and finished the game models in Blender and Three.js. **Meet the cast** lets you turn a model, inspect poses and hear its story. In Chapter I, follow either detour and ask Nell about her satchel at camp to meet Pip, a folded paper wren made in Three.js.

The original model kits provide fallbacks if a download fails. Most use CC0. The adapted Bestiary Imp uses the Quaternius Asset License. See the [asset ledger](docs/ASSETS.md) and [illustration manifest](public/assets/illustrations/manifest.json) for provenance, budgets and licence scope.

### Local studio preview

`npm run play` supports a private art pack with Tripo Studio characters, scenery and props. The complete pack covers all 16 race and class combinations, companion variants and new scenes. Blender and Three.js handle rigging, fitted gear, animation and staging. The browser opens `/?studio=local` when the launcher finds local models. Open `/` on that server to compare the bundled cast. Both use the same saves.

The launcher looks in `output/playtest-v1/play/`, then `%LOCALAPPDATA%/EchoesBelow/SeventhChime-v1/play/` on Windows. Keep `play-manifest.json` one level above `play/`. A missing or invalid entry in that pack falls back to the bundled artwork. A fresh Git checkout runs with the bundled assets. The private files stay out of Git. Owners of the source pack can open `output/characters/cast-workshop-v1/blender/Echoes Below.blend` and press Space in the viewport to compare performances. The timeline has markers for each movement.

The preview route serves only on loopback during development. The production build uses the licensed model kits, in-game 3D sets and portraits rendered from the characters. See [character preview](docs/CHARACTER-PREVIEW.md) for manual selections using `ECHOES_CHARACTER_PREVIEW_DIR`. Candidate models still need the project’s release checks and licence approval before public distribution.

### Audio

Use **Settings → Sound → Read the story aloud** for recorded narration. **Pause**, **Resume** and **Replay** work on the current passage. **Go on** and new choices can interrupt a line. Story voices and optional live dialogue share the voice volume. The [ElevenLabs game collection](public/assets/voices-v1/manifest.json) plays on demand from the game’s own files. Listening uses no player key or generation credits. Unrecorded lines, including variable roll results, remain readable.

`npm run play` looks for `output/audio/seventh-chime-v1/play/pack.json` and its MP3 files. Keep that folder together. The launcher checks file sizes and SHA-256 hashes. A missing take leaves the text readable, and the bundled effects remain available without the pack. Original masters and the production index in `recordings.json` stay local. Only the approved game copies ship.

Every track in the original music and effects kit is listed with its source, author, licence, retrieval date, changes and sha256 in [`public/assets/audio/manifest.json`](public/assets/audio/manifest.json). The build fails if a file is unlisted, its bytes change, or its licence is not CC0-1.0 or CC-BY-4.0. All files were transcoded to AAC (M4A).

- Sound effects: [Kenney](https://kenney.nl) — Casino Audio, Impact Sounds, RPG Audio and Interface Sounds (CC0).
- Dungeon ambience: “Loopable Dungeon Ambience” by JaggedStone, [OpenGameArt](https://opengameart.org/content/loopable-dungeon-ambience) (CC0).
- Combat music: “Determined Pursuit (epic orchestra loop)” by Emma_MA, [OpenGameArt](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop) (CC0).
- Exploration music: “In Darkness” by Of Far Different Nature, [OpenGameArt](https://opengameart.org/content/in-darkness), licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/); transcoded from MP3 to AAC.

The owner approved both music tracks by ear on 27 October 2026.

## Elf Rogue animation preview

[Elf Rogue V6c handoff and step-by-step game tutorial](docs/ELF-ROGUE-V6C-HANDOFF.md). Development-only; production model remains unchanged.
