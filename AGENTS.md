# Echoes Below: context for coding agents

## What this is
- A desktop-browser 3D RPG that combines three things: **a light novel, a D&D table and a dungeon descent**.
- The pillar order is: the light novel leads, D&D decides, and the dungeon is the stage.
- Read [docs/ROADMAP.md](docs/ROADMAP.md) first. It covers the pillars, decisions, issues and the v1.0 finish line.
- Then read [docs/PRD.md](docs/PRD.md) (presentation contract) and [docs/CHARACTERS.md](docs/CHARACTERS.md) (character and portrait contract).
- Before writing story text, rooms, chapter pages or endings, read [docs/STORY_BIBLE.md](docs/STORY_BIBLE.md) (lore, throughline, canon vs proposals, continuity checklist).

## How it is built
- The client is React 19, React Three Fiber, three r180 and Vite 8. It uses one WebGL2 canvas.
- The local server is Fastify with SQLite. The hosted server is a Cloudflare Worker with D1.
- The engine (`server/`, with rules and state in `shared/`) decides every outcome. The client only presents saved outcomes and never rolls or rerolls dice.
- Code style is dense one-line TypeScript. Match the surrounding file.
- The gates, in order, are `npm run -s lint`, `npm run -s typecheck:server`, `typecheck:client`, `typecheck:hosted`, `typecheck:scripts`, `npm run build` (includes the asset gate) and then `npm test` (the capture test needs the build). `npm run -s check` runs exactly this list and stops at the first failure; on small it took 8 minutes (7.0 min CPU, 718 MB peak). The `Checks` workflow (`.github/workflows/checks.yml`) runs `npm run -s check` on every pull request to `main` and every push to `main`, and a newer push to a PR cancels its older run. A failing check is reported, not enforced: `main` has no branch rule that requires it.
- For repeat local typechecks, `npm run -s typecheck:incremental` (or `-- server client hosted`) reuses ignored state in `node_modules/.cache/typecheck/`. It reports the same errors as the clean checks and saves CPU only on repeats; the clean checks stay the gate. On small a no-change repeat of all three costs about 7.7 s CPU instead of 23 s, a leaf `shared/` edit about 11 s, and an edit to `shared/types.ts` about the same as clean. `npm ci` clears it.
- For a quicker full pass while iterating, `npm run -s test:shared` runs every test file in one process. On small it cost about 290 s CPU and peaked at 754 MB, against about 380–400 s CPU and 390–400 MB for `npm test`. It does not replace `npm test`, which stays the gate because each file gets a fresh process. A test that needs a module or package loaded after its own globals must import a fresh copy, as `backend-combat-audio` and `backend-scene-audit` do.
- `npm run -s lint` runs the pinned Oxlint with `.oxlintrc.json` over the project source, tests and scripts (generated assets and dependencies are skipped) and takes about 0.3 s on small. Fix a finding instead of silencing it. If a finding is wrong, add `// oxlint-disable-line <rule> -- <why>` to that one line; never turn a rule off for a file or folder without review. Every function is held to complexity 40, block depth 5 and 4 nested callbacks. The 25 existing hotspots each carry one `oxlint-disable-next-line` above their own line, so new code in those files is still checked; shrink a hotspot rather than grow it, and delete its line once it fits (a stale disable fails lint). Only `oxlint-disable` comments count; `eslint-disable` comments are ignored.

## Rules
- Player-facing story text follows the copy guide in ROADMAP §6. Never show system wording such as engine, presentation, saved or AI charge.
- Odds and hints shown to the player use public data only (modifier, DC). Private clues and outcomes stay on the server.
- When golden route hashes drift, review them with `scripts/golden-review.ts` as described in [docs/GOLDEN_ROUTES.md](docs/GOLDEN_ROUTES.md). Never accept new hashes without its report.
- Chapter rooms follow [client/rooms/README.md](client/rooms/README.md). Each chapter edits only its own file and its own kit folder.
- Assets:
  - Environment models, characters, creatures and props must be CC0 except for the two project approvals below. The Quaternius Asset License is allowed only under `assets/quaternius/` for the Bestiary creature.
  - The owner confirmed distribution rights for this game's specific Tripo and ElevenLabs runtime exports on 2026-12-12. Only the two manifests pinned in `scripts/verify-game-media.mjs` qualify, under `assets/cast-v1/` and `assets/voices-v1/`. This covers the game, including its 3D scenery, narration and effects. Keep studio sources, masters and other candidates private.
  - Music and SFX must be on the licence allow-list in `scripts/verify-asset-bundle.mjs`.
  - Every file needs a manifest entry with its sha256.
  - Downloads go into a fresh, empty temp directory first.
- Never print or commit `.env`.
- Never deploy without the owner's explicit "deploy". Reuse the existing Site in `.openai/hosting.json`; never create a new one.
- Stop only processes you started, by PID. Never `pkill` or `killall` by pattern, because other agents' servers may be running.
- Work happens on a branch with a PR. Merge only with the owner's approval.

## Gameplay screenshots
- `npm run build`, then `npm run capture`. It seeds saves locally with fixed dice (no AI, credentials or production), serves the built client on a free loopback port and writes PNGs plus `report.json` to `artifacts/capture/`.
- Options: `--scenes cookfire,orchard` (any scene-audit id), `--sizes 1280x800,390x844` (the default), `--reduced` for reduced motion (normal motion is the default), `--renderer swiftshader|llvmpipe`, `--browser` or `CHROME_PATH`. It uses an installed Chromium and never downloads one.
- A shot counts only when the asked scene's heading is up, the cast has settled and the canvas is not blank. Anything else is a FAIL line and a non-zero exit.
- On a small Linux machine with Mesa, pass `--renderer llvmpipe`. Measured on 6 shots: about 105 s instead of 280–320 s with SwiftShader, with matching images. `report.json` names the renderer that drew each shot.
- Run one capture at a time and no other browser or dev server beside it. Each shot gets a fresh browser, because a reused tab grew to about 2 GiB over 6 scenes. Ctrl-C stops only what the run started; rerun with `--scenes` for the rest.

## 3D asset production and storage
- Always use Tripo to generate new 3D assets for this project. Use Tripo Studio for visual inspection and production evidence; use the Tripo plugin/CLI when appropriate. Do not substitute another 3D generator without the owner's explicit instruction.
- Reference images may be generated separately, then supplied to Tripo. Blender may clean up, adjust UVs, attach equipment, prepare animations, and export the Tripo-generated asset.
- Keep each asset's reference images, original Tripo exports (FBX/GLB and textures), game export, and any Blender source file actually created together under a versioned `output/characters/`, `output/equipment/`, or other appropriate `output/` asset folder in this repository. Do not leave the only copy in Downloads, a tool cache, or Tripo Studio.
- Keep social-media images tied to the same asset version used for game work. Label direct Tripo Studio screenshots separately from local renders and concept images; do not present a concept image or altered render as the actual 3D result.
- Record the Tripo asset ID, generation settings, observed credit costs, geometry/texture checks, and SHA-256 manifest. Preserve original exports when making optimized game variants and record which source they derive from. Do not claim a `.blend` file exists unless one was saved.
- Production archives are not runtime approval. Add files to `public/assets/` only after the existing licence, manifest, budget, and integration checks pass. These rules do not grant permission to commit, push, publish, or deploy.
