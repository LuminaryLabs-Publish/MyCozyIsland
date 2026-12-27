# My Cozy Island · The lantern supper

## 01 · Release scope

Ship the browser game from main with its own assets, playable routes and regression tests. Keep the existing GitHub Pages layout. The previous edition is recoverable at 610490df56aad151aa3a67520092424b7ad02f59. Revert the game files as a unit if a blocking regression is found.

## 02 · Goal and audit

A short, gentle farming adventure for mouse, keyboard and touch. Give a returning sailor a reason to come home. Arrive at a golden island, tend a garden, fish, cook a welcoming meal, relight the tower and watch the boat return. Continue with new recipes and garden goals, or start over by choice. The pleasure comes from deciding what to grow while a different resource replenishes. No starvation, purchases or irreversible mistakes.

At baseline the entrance preloads a second document, runtime and authoring reference different NexusEngine commits, and runtime code relies on remote modules. The authored 2,950-record scene lives under data/, which the Pages copy step omits. The 12 beds and four plants have distinct identity, with cultivated palms regrowing and wild palms independent. Source shows no complete arrival-to-ending arc. Historical audit records also flag asymmetric resolution recovery. Keep the farm, entry vista, tropical colour, foraging, camera control and persistence. Replace the runtime graph, authored shapes, routes and tests as one coherent product. Give the new campaign a separate save key and leave old saves untouched.

## 03 · Acceptance

* Walk from the title into the same real-time scene. Read the nearest action. Plant, water, gather and harvest through installed Nexus services. Observe the cause of any refused action.
* One complete run from fresh state through the last goal and back to play. Verify a failed cast, missing ingredients, repeat input, recovery, reload, new game and postgame.
* Demonstrate scale, grounding, silhouettes, shadows, materials, animated feedback and readable controls in actual desktop and portrait views. Check loading, pausing, reduced motion, sound, storage refusal and frame cost. Do not infer target-device performance, user enjoyment or AAA approval from automated checks.
* Pin NexusEngine **branch 0.0.7** at ca2a2584b3d173b245a11101ecf7abd0c8fd968b (upstream package still says 0.0.5). Build typed .nexus compositions with Sequence. The kit owns executable operations and systems. The factory binds inputs to operations and publishes inspectable output. A browser provider realizes those outputs. A JSON file without execution does not count.
* Run the actual static layout, offline except its own origin. Verify main by remote SHA and tree, preserve both workflow hashes, and inspect existing validation and Pages runs separately.

## 04 · Sequential plan and upgrade inventory

| Gate | Exact work | Evidence and failure response |
| --- | --- | --- |
| 1. Sources | Pin NexusEngine and the rendering provider. | Verify source by Git ID and bundle the runtime for offline loading. |
| 2. Rules | Compose realtime, Sequence, input, spatial queries, actor movement, collision, agriculture, foraging, inventory, recipes, fishing, objectives and persistence. | Check a plot transition before scaling. Reproduce typed output. Reject unsupported or duplicate actions without consuming goods. |
| 3. World | Author shoreline, coastal hills, garden, paths, cottage, pier, tower, boat, animal life, character, props, vegetation, fruit and effects through factory operations. | Review actual approach distances. Resolve clipping, inaccessible targets and visual ambiguity at their source. |
| 4. Look | Model sculpted silhouettes, pitched roofs, painted trim, timber, glass, cloth, straw and leaf detail. Layer light, contact shading, sky haze, water depth, foam, specular paths, particles, wind, shadows and colour treatment. | Inspect the moving game and close views. Balance geometric detail, batched meshes, shadow budget and render scale. |
| 5. Experience | Single-shell title, playable camera move, actionable prompts, contextual inventory, recipe progress, pause, hints, soundscape, music, end scene and replay. | Check portrait, landscape and keyboard. Keep the core route playable when sound or storage fails. |
| 6. Delivery | Local runtime, fonts, media and licensing, repeatable build, package smoke and regression tests. | Recreate Pages copy rules without editing them. Fix missing files locally. Push bounded increments and compare remote state before and after each. |
| 7. Reviews | Five successive gap → plan → change → retest cycles, then three release reviews. | Preserve concrete findings, corrections and unresolved evidence in the release notes. Fail visible claims when proof is missing. |

## 05 · Workflow and domain decisions

Keep gameplay state in the engine. Connect rendering, audio, input, persistence and browser lifecycle through installed product services. Use the engine's actual surface where it contributes. Map the full domain inventory and mark irrelevant or unverified areas explicitly. Network play, remote inference and XR would change the product and have no defined acceptance target here. Do not install dormant modules to inflate coverage.

Review every proposed change against the playable journey and current source pin. Use deterministic rule fixtures alongside a real browser journey. If a provider fails, retain diagnostics, repair its boundary and replay the affected route. If main moves, reconcile before publishing. Never force-push. Keep unfinished quality gates visible even when deployment succeeds.
