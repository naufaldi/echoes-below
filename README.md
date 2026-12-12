# Echoes Below

A desktop-browser 3D RPG about three travellers, a bell buried beneath Briarwatch and an address that has vanished from every map.

## Play on Windows

Install Node.js 24 or newer with npm. Double-click **[Play Echoes Below.cmd](Play%20Echoes%20Below.cmd)**. The first launch installs the project dependencies when needed. The game opens in your browser. Keep the command window open while playing and press Ctrl+C to stop the local server. You can also run `npm ci` once, then `npm run play` on Windows, macOS or Linux. Use `npm run play -- --no-open` to print the URL without opening a browser.

The launcher uses the first available loopback port starting at 5187. Your adventures stay on this computer in `data/echoes.sqlite`. **Continue** opens your latest adventure. **All adventures** appears when you have more than one. Changing browser or port can reset reading preferences, tutorials and the collection of endings. Opening a finished adventure records its ending in the current browser again.

[Public game](https://echoes-below.naufaldi.chatgpt.site) is a separate release with separate saves. A change in this checkout does not update the live game.

## Your first descent

Choose **The Seventh Chime** to follow Nell Vale. The **Classic** campaign and previous saves keep their original route. Both campaigns cover six chapters and 46 main rooms. Choose Fighter, Rogue, Wizard or Cleric, a race, a palette and a background. Use **Party & rules** to change Mira and Oren. **Meet the cast** lets you turn and inspect the actual 3D models. Echo Rules and Free story mode are the quickest way in. Curated tactics adds a grid, companion control and spell slots. Both rulesets use a subset of tabletop features.

- Read the scene, then select a choice. The game asks before a check, a cost or a decision that closes a path. Inspect a check to see who will roll, the modifier, the target and the chance of success. Skipping the animation keeps the result.
- At each of six crossings with Nell, take one of two roads or pass. A rescue lights a lantern. Testimony helps with a later check. Risk a roll to try for both. Mira can give advantage and Oren can protect a rescue on a miss. Three lanterns or three testimonies open additional choices at the last bell.
- Look for people you can speak with before deciding a room. Some will offer a lesson for a later obstacle. Others can bring you closer to a companion. Check for Nell’s post after the decision and before leaving.
- Press **M** to trace your route and **J** to review earlier conversations, promises and letters. Number keys pick visible choices. Use **Escape** to dismiss a panel or finish reading a passage. The controls in Settings include text speed, sound and reduced motion.
- The Seventh Chime adds five endings to the four original outcomes. Earlier choices affect which endings are possible. The chapter pages and final letters remember what your party did.

AI is optional. Open Settings to connect a personal OpenAI key for the current page. It goes directly to OpenAI and clears on reload; the game server never receives it. Dialogue and game progress are stored on the hosted service under a private browser cookie. Clearing cookies loses access because account recovery is not implemented. Sponsored mode is available in code but disabled until a protected owner secret is configured.

## Local development

Use Node.js 24+ with npm. For the production bundle run `npm run build`, then `npm start` and open http://127.0.0.1:4317. `START.command` starts the local production game from Finder. Keep local settings private.

`npm run dev` starts the Vite client and proxies API requests to the local backend. `npm run dev:server` watches the backend. Use `npm test`, `npm run typecheck:client`, `npm run typecheck:server`, and `npm run typecheck:hosted` for verification. Browser interaction must be checked separately; automated traversal does not measure human campaign duration.

The production build emits `dist/client`, `dist/server/index.js`, and Sites metadata. Hosted runtime uses D1 and owner-scoped saves; generated migrations are in `drizzle/`. Reuse `.openai/hosting.json` and the existing Site registration. Do not initialize another Site or commit personal artifacts/secrets.

## Design and credits

[PRD](docs/PRD.md), [RFC](docs/RFC.md), [goal prompt](docs/GOAL_PROMPT.md), [asset audit](docs/ASSETS.md).

The bundled 3D models use the existing Quaternius and environment kits. Most shipped models are CC0. The adapted Bestiary Imp uses the Quaternius Asset License. Source and licence manifests live alongside the assets. The [illustration manifest](public/assets/illustrations/manifest.json) lists the chapter paintings, locations and floor art used in this edition.

### Local studio preview

`npm run play` can use an optional, private pack of Tripo Studio game exports, including the team's existing cast and props, the Briarwatch belfry, Nell and Oren. Blender was used to prepare animation, posing and equipment. On Windows the launcher checks `%LOCALAPPDATA%/EchoesBelow/SeventhChime-v1/play/` against the adjacent `play-manifest.json`. Missing or invalid entries fall back to the bundled models. The pack is separate from this repository. The local cast is active at `/?studio=local`. Open `/` on the same server for the bundled models.

The preview route serves only on loopback during development. The public production build contains the bundled models and new illustrations. See [character preview](docs/CHARACTER-PREVIEW.md) for manual selections using `ECHOES_CHARACTER_PREVIEW_DIR`. Candidate models still need the project’s release checks and licence approval before public distribution.

### Audio

Every shipped audio file is listed with its source, author, licence, retrieval date, changes and sha256 in [`public/assets/audio/manifest.json`](public/assets/audio/manifest.json). The build fails if a file is unlisted, its bytes change, or its licence is not CC0-1.0 or CC-BY-4.0. All files were transcoded to AAC (M4A).

- Sound effects: [Kenney](https://kenney.nl) — Casino Audio, Impact Sounds, RPG Audio and Interface Sounds (CC0).
- Dungeon ambience: “Loopable Dungeon Ambience” by JaggedStone, [OpenGameArt](https://opengameart.org/content/loopable-dungeon-ambience) (CC0).
- Combat music: “Determined Pursuit (epic orchestra loop)” by Emma_MA, [OpenGameArt](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop) (CC0).
- Exploration music: “In Darkness” by Of Far Different Nature, [OpenGameArt](https://opengameart.org/content/in-darkness), licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/); transcoded from MP3 to AAC.

The owner approved both music tracks by ear on 27 October 2026.

## Elf Rogue animation preview

[Elf Rogue V6c handoff and step-by-step game tutorial](docs/ELF-ROGUE-V6C-HANDOFF.md). Development-only; production model remains unchanged.
