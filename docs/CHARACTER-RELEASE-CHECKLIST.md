# Echoes Below: character release checklist

The production cast is the game export in `public/assets/cast-v1`. Gear, scenery, portraits and gallery pages resolve through the same release index. New candidates still use [Character Preview](CHARACTER-PREVIEW.md) with an explicit slot list, an isolated save and a local staging directory. A normal build needs only approved runtime files.

| Area | Required before switching the production slot |
| --- | --- |
| Exact version | Match slot, source reference, original export, editable scene and compact GLB by hash. Never substitute a different character or animation to mark a slot complete. |
| Source and rights | Verify rights to the input, generation and any embedded components for distribution in this game. The owner approved only the game exports pinned by `scripts/verify-game-media.mjs` on 2026-12-12. All other imports still require CC0 or the specific Quaternius exception. A studio preview grants no further rights. |
| Rig and gear | Pass the mechanical audit, then inspect feet, weight deformation, grip, stow/draw, projectile release and hit/death transitions. An exported clip or a model viewer alone is not gameplay acceptance. |
| Scene and identity | Use the actual authored encounter or dialogue, preserving its actor/role, opponent, branch and saved outcome. Check portraits, fallback, reduced motion, transitions and reload in the game. If the actor is narration-only, report that rather than inserting an unrelated actor. |
| Release build | Add a manifest for each admitted file. Run backend tests, all three type checks and the asset-gated build. Review production bundle contents, and record real-browser campaign smoke and per-chapter performance before requesting a merge/deploy. |

Check Rogue grip and release, Fighter shield readability and hit/death, the Core Colossus motion and the Bone Archer release on the release build when replacing those rigs. The repository review, merge and deployment are separate steps.
