# Release reviews · My Cozy Island

The baseline browser route uses the static Pages layout, a controlled animation clock and ordinary game inputs. It covers fresh arrival, three plant types, pause, a wild harvest, early and successful fishing, three shells, cooking, the lighthouse, free play, reload and both restart decisions. The separate movement fixture walks to all 33 interaction sites. The first failing checks concerned a bed selected from the wrong side and a shell approached too close to a palm. Tighter approach thresholds and a more precise final step resolved both.

## Pass 1 · Recovery and gardening

Filling every bed with perennial palms can block the first meal. Make the journal show all 12 beds and their states, link each one to walking, and offer a separate, confirmed clearing action for the current bed. Guard stale actions and leave inventory intact. Verify a completely full orchard and replant an annual crop.

The full-orchard regression now clears only the chosen bed and replants taro. Checks reject a wrong bed and a stale revision.

## Pass 2 · Arrival lighting and decoration

The boat changed position but the lantern had no beam and the reward flags had no support. Give the beacon a sweep and a halo, add a string for the pennants, fit the pier lamps and frame the homecoming around the approaching boat. Inspect the lit view. Prevent already-earned decorations from being offered again.

Night-view inspection also exposed stepped sails. Replaced the boat blocks with joined curved hull sections, stitched sail surfaces and rigging. Confirmed 48 geometry outputs across 22 families and rendered the fully decorated arrival in Chromium.

## Pass 3 · Input and engine ownership

The journal could interrupt a cast while the fishing rule locked the walker. Clear focus and pointer state on switching modes, let the player cancel a cast, and return focus to the island. Use Nexus input bindings for keyboard and controller, make the camera and lights consume engine descriptors, and route obstruction tests through the engine physics query. Check the navigation fixture and a touch-only route.

The touch test passed with localStorage deliberately unavailable, including management of a coconut palm, portrait-to-landscape change, cancel and rebinding a walk after casting. The movement test passed with engine collision queries. A physical controller has not been tested.

## Pass 4 · Model cost and quality recovery

The title submitted more than 300,000 triangles, including high-resolution tiny petals. Eco only changed render scale. Reduce invisible tessellation, keep denser flora in the high profile, thin background cover in Eco, and restore every setting on recovery. Check actual frame counts and the drawing buffer after a resize.

Nexus Authoring now evaluates reusable box, petal, oval and spar forms at build time. The runtime consumes fidelity, effect and compute buffer descriptors. At 1152 × 720, one Chromium title frame submitted 239,260 triangles at High, 217,180 at Eco and 239,260 after restoring High. The drawing buffer moved from 1152 × 720 to 806 × 503, then 672 × 420 at a resized 960 × 600 viewport and back to 1152 × 720. This verifies render-state recovery. Frame rates on player hardware still need measurement.

## Pass 5 · Last recipe, session recovery and release scope

The last three recipes needed a visible reward for finishing the set. Two tabs could also publish different saves on top of each other. Recognize the fourth supper, preserve the garden afterward, reject writes from an older tab and exercise each order. Check that the published game includes its runtime files.

A walking test produced all four recipes without injecting food and verified the festival result. The stale-tab test rejected the older save. The static test checks local paths and JavaScript syntax for the published game.

## Release rechecks

The first clean play check verified the three entry URLs, real-time pointer travel, keyboard tilling and a saved return. The second repeated the gameplay checks and checked title and HUD bounds at nine viewport sizes between 320 × 568 and 1920 × 1080. The Play button briefly moved off screen on rotating into narrow landscape. Limiting its transition to the colour effect fixed that issue. All 18 layout cases passed immediately after resizing.

For the final deployment check, compare the 23 playable resources with the staged static directory, repeat the campaign and optional dishes, rerun the orientation test and confirm the checked revision on Pages. Run browser.py, touch.py and layout.py from tests/lantern using the instructions in the README.

## What still needs human or hardware review

This is a short stylized game with one island, one ending and repeatable recipes. The browser tests use Chromium and software WebGL. They do not measure physical phone thermals or establish frame rates on actual player hardware. Check Safari, Firefox, a physical gamepad and touch devices. Listen to the mix through speakers and headphones. Observe new players discovering the journal, aiming at beds, timing the catch and following the boat. Review silhouette, animation and close-range material quality against the intended commercial art target before promising AAA fidelity.
