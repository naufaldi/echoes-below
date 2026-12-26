# Code standards

How to keep Echoes Below simple, readable and safe to change. This page covers judgment: what to share, what to keep apart and how to name things. The current gates (lint, typechecks, tests and build) and how to run them are listed in [AGENTS.md](../AGENTS.md). Treat that list as the source of truth and check it before you open a PR.

Read this together with:

- [AGENTS.md](../AGENTS.md) for gates, asset rules and workflow.
- [client/rooms/README.md](../client/rooms/README.md) for chapter room ownership.
- [ROADMAP.md §6](ROADMAP.md#6-copy-guide-player-facing-wording) for player-facing wording.
- [GOLDEN_ROUTES.md](GOLDEN_ROUTES.md) when route hashes move.

## 1. Keep decisions apart from mechanics

A **decision** is a rule that picks an outcome or a timing: who acts, what a roll needs, when a shot lands. A **mechanic** is the code that carries it out: a React component, a `useFrame` loop, a fetch, a sound call. Put the decision in a small, plain function with typed inputs, and let the mechanic call it.

Why: a plain function can be tested in `tests/backend-*.test.ts` without a browser or WebGL. When several mechanics call the same function, they cannot drift apart.

Where decisions live in this repo:

- **Game outcomes** belong to the engine (`server/`, with shared rules in `shared/`). The client shows saved outcomes and never rolls or rerolls.
- **Rules both sides need** go in `shared/`. For example, `shared/odds.ts` computes the chance of success from public numbers only. Eight client files use it, so the panel, the confirm card and the guide always show the same figure.
- **Presentation timing** goes in a client module that has no React in it, such as `client/combat-cue.ts`.

### Real before/after: one combat timeline

Commit 1b4c63b5 ("Keep rapid turn advances behind one shared combat contact timeline") is the model to follow.

**Before:** three places ran their own clock for the same beat. `CombatCues` and its `Projectile` each added `delta` into their own `elapsed` ref, and `World.tsx` kept a third one to decide when a character reacts:

```tsx
// client/World.tsx (before)
const progress=useRef({key:'',elapsed:0});
useFrame((_,dt)=>{
  if(!beat||!waiting)return;
  const time=progress.current;
  if(time.key!==beat.key){time.key=beat.key;time.elapsed=0;}
  time.elapsed+=dt;
  if(time.elapsed>=beat.delay)setReady(beat.key);
});
```

In a throttled tab, a frame could cross both release and impact. Each clock then took the jump differently, so a character could fall before the shot arrived.

**After:** the decision moved into one pure function, `tickCue` in [client/combat-cue.ts](../client/combat-cue.ts). It advances one shared `elapsed` and returns `'launch'`, `'contact'`, `'both'`, `'settle'` or `'finish'`. Every mechanic reads that one value:

```tsx
// client/combat-cue.ts (after): the decision
export function tickCue(cue:RunningCue,dt:number,reduced:boolean,contactVisible:boolean){
 const previous=cue.elapsed;
 cue.elapsed=Math.max(0,previous)+dt;
 if(previous<cue.release&&cue.elapsed>=cue.release)return cue.elapsed>=cue.impact?'both':'launch';
 if(previous<cue.impact&&cue.elapsed>=cue.impact)return 'contact';
 …
}
// client/World.tsx (after): a mechanic
useFrame(()=>{if(waiting&&cue&&cue.elapsed>=beat.delay)setReady(beat.key);});
```

The result: the projectile, the sound and the reaction cannot disagree. The frame that crosses both thresholds is now one tested case in `tests/backend-combat-cue.test.ts`.

## 2. Share only what must agree

DRY means one source for each piece of *knowledge*, not that similar-looking lines are always wrong. Before you merge two copies, ask: **if one copy changes, must the other change too?**

- **Yes, they must agree:** share it now, even if it exists in only two places. Use `shared/` when client, server or hosted all need it.
- **No, they may differ:** keep the copies. A wrong abstraction costs more than a little repetition, because every new caller has to bend it with options and flags.
- **Not sure yet:** keep the copies and say so in the PR. Share on the third real caller or when a bug shows they must agree.

### Must agree: share it

- **Good:** the tactical companion prompt, schema and plan check live once in `shared/tactical-planning.ts`. `client/api.ts` (own key), `server/ai.ts` and `hosted/ai.ts` all import it.
- **Known drift to avoid copying:** the non-tactical companion prompt is still written twice, and the two copies differ. `client/api.ts` says "Oren heals downed allies first". `hosted/ai.ts` says "Oren heals downed or badly hurt allies first … Guard gives only self Defense". The own-key and hosted paths can therefore plan differently. Fixing this changes how companions behave, so choosing the canonical wording is a story decision, not a cleanup. Don't add a third copy.
- **Tools and tests count too.** The same combat autopilot ("heal under half HP, then missile, then weakest target") is repeated in `scripts/audit-campaign-attrition.ts`, `scripts/playstyle-profiles.ts`, `scripts/audit-combat-balance.ts` and `tests/backend-playback-turn.test.ts`. If you change that policy, change it in one place and import it.

### May differ: chapter rooms repeat on purpose

Chapter files are owned per chapter (see [client/rooms/README.md](../client/rooms/README.md)): edit only your chapter file, its mood module and your kit folder, and do not edit `kit.tsx`. A chapter that needs a variant of a shared helper writes its own. For example, `Tint` in `client/rooms/DrownedArchive.tsx` repeats most of `Instances` in `client/rooms/kit.tsx`, adding per-piece palette colours.

This repetition is correct. It keeps chapters independent, lets several people work at once and protects every other room from a change to one. Say in the PR that you added a local helper, as the rooms README asks. Move it into `kit.tsx` only as its own change, after the owners of every chapter that uses it agree.

## 3. Keep it simple

- **Change the least code that fixes the cause.** Don't refactor next to a fix unless the fix needs it.
- **Split a function only for a reason you can name:** a second caller, a decision you want to test on its own, or a gate in AGENTS.md that requires it. Fewer lines is not a reason. `client/App.tsx` and `server/game.ts` hold the largest functions; reduce them in small, separate PRs that keep behavior the same, not as a side effect of a feature.
- **Prefer data over branches** when a choice is a lookup, such as the scene-prefix tables (`loaders`, `ROOMS`) in `client/rooms/registry.ts` or the mood tables in `*.mood.ts`.
- **No speculative options.** Add a parameter when a caller needs it, not for a caller you imagine.

## 4. Name by intent and match the file

- **Name what a thing means in the game, not how it is built.** Good names in the code: `successChance`, `bandFor`, `roomGrid`, `walkableCells`, `clearOfPlay`, `tickCue`. Avoid `data`, `helper`, `handle2`, `tmp`.
- **Booleans read as facts:** `reduced`, `contactVisible`, `settled`.
- **Style is dense one-line TypeScript.** Match the surrounding file instead of reformatting it. Never run a formatter over code you didn't change. Only reformat lines your change touches, so the diff shows what you changed.
- **Comments say why, not what.** Use a one-line `/** … */` on an exported function when the rule is not obvious from its name, as in `shared/odds.ts` ("The band follows the rounded figure the player sees…").
- **Player-facing text** follows the copy guide. Code names never leak into it: no engine, saved, server or AI charge.

## 5. What is checked automatically and what needs review

**Automatic.** The gates in [AGENTS.md](../AGENTS.md) catch these. `npm run check` runs them all, and every pull request to `main` runs the same command:

- lint: the pinned Oxlint with `.oxlintrc.json` catches correctness bugs, unused variables and imports, `let` that should be `const`, broken React hook order, and `any` in product code (`client/`, `server/`, `shared/`, `hosted/`, `db/`);
- size ceilings: lint fails any function with complexity over 40, blocks nested deeper than 5 or callbacks nested deeper than 4;
- type errors (four strict tsconfigs: client, server, hosted, scripts);
- broken rules and behavior (`tests/backend-*.test.ts`);
- project rules written as tests, for example the copy guide (`backend-copy-guide`, `backend-client-copy`), honest odds (`backend-honest-odds`), asset provenance (`backend-asset-bundle`) and golden routes (`backend-golden-routes`);
- the asset gate inside the build.

Fix a lint finding rather than silencing it; AGENTS.md gives the one-line exception for a finding that is wrong. Only `oxlint-disable` comments count; `eslint-disable` comments are ignored. The 25 functions that were already over a ceiling each carry one `oxlint-disable-next-line` that names its size. That covers only that function, so new code in the same file is still checked, but lint cannot see an excepted function grow: review must catch it. The ceilings catch only the worst size, and lint does not judge DRY, so the review questions below still apply. Treat a check as a gate only when AGENTS.md lists it. Don't quote a command in a PR or doc unless it exists in `package.json`.

When a rule specific to this project must never break, write it as a test in `tests/`, as the copy-guide tests do. A note in a doc is not enough.

**Review judgment.** No tool decides these. Reviewers ask:

- [ ] Is each decision in a plain, tested function, or is it buried in a component or a `useFrame` loop?
- [ ] Do any two copies of a rule or prompt need to agree? If so, are they shared?
- [ ] Is any repetition intentional (chapter-local, or allowed to differ) and called out in the PR?
- [ ] Does the change add an option, layer or abstraction no caller needs yet?
- [ ] Does it add branches or nesting to a function with an `oxlint-disable-next-line` hotspot comment? Shrink it or split out the new part instead.
- [ ] Do names describe game intent, and does the diff touch only the lines it needs?
- [ ] If golden hashes moved, does the PR include the `scripts/golden-review.ts` report?

## Why these choices

- **Knowledge, not lines.** *The Pragmatic Programmer* defines DRY as "every piece of knowledge must have a single, unambiguous, authoritative representation". It is about rules that must agree, which is how the combat timeline and the tactical prompt are handled.
- **Duplication over the wrong abstraction.** Sandi Metz, "The Wrong Abstraction" (2016), and the "rule of three" both say to wait for real callers before sharing. The chapter rooms take this further on purpose.
- **No repo-wide formatter.** A December 2026 tooling audit measured every formatter tried (Prettier, Biome, Oxfmt) rewriting about 85% of lines in this codebase. Whitespace is already clean, so matching the file costs less than churning history.
- **Tradeoff.** Judgment rules are slower to apply than a linter and reviewers can disagree. Section 5 keeps the judgment calls to a short checklist and moves every rule that can be checked into a test or the lint config.
