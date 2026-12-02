# Echoes Below: character release checklist

The current branch unifies development review for playable classes, named NPCs and enemy roles. It does not replace the licensed public model set. Use [Character Preview](CHARACTER-PREVIEW.md) with an explicit slot list, an isolated save and a local staging directory. The staged files and their Blender sources are not dependencies of a normal build.

| Area | Required before switching the production slot |
| --- | --- |
| Exact version | Match slot, source reference, original export, editable scene and compact GLB by hash. Never substitute a different character or animation to mark a slot complete. |
| Source and rights | Verify the terms and account entitlement that covered the exact generation, input rights, and any embedded component rights. The current runtime model gate allows CC0 and the existing Quaternius exception only. Commercial-use rights alone are not a CC0 licence. Do not place a candidate in the public bundle or repository until distribution and the repository's licence policy are both resolved. |
| Rig and gear | Pass the mechanical audit, then inspect feet, weight deformation, grip, stow/draw, projectile release and hit/death transitions. An exported clip or a model viewer alone is not gameplay acceptance. |
| Scene and identity | Use the actual authored encounter or dialogue, preserving its actor/role, opponent, branch and saved outcome. Check portraits, fallback, reduced motion, transitions and reload in the game. If the actor is narration-only, report that rather than inserting an unrelated actor. |
| Release build | Add a manifest for each admitted file. Run backend tests, all three type checks and the asset-gated build. Review production bundle contents, and record real-browser campaign smoke and per-chapter performance before requesting a merge/deploy. |

Open art checks include Rogue string/release and grip, Fighter shield readability and live hit/death, the Core Colossus hammer and exact Bone Archer projectile. Private sample coverage does not clear these checks. The repository review, merge and deployment are separate steps.
