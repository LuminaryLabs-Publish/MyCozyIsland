# My Cozy Island · From the map to the cottage

[Play](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Tested game source](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/e6c3e0124c8425eed304f07d66796047d56ec48d) · [Nexus factories](../src/lantern/factories) · [Frame samples](atlas-samples.json)

Open **Journal → Island walks → Lantern Cottage**. As the farmer reaches the worktop, the roof lifts and the nearest paper wall opens. Orbit with Q or R, then press M twice to see where the cottage sits on the island and return to your previous view. The same trip works with the folded map, drag and pinch.

| Flying in | At the garden | At the worktop |
| --- | --- | --- |
| ![Approach](art/atlas-desk-flight-10.jpg) | ![Garden](art/atlas-desk-flight-22.jpg) | ![Folded roof and room](art/atlas-desk-cottage.jpg) |

## What changed

1. **Arrival.** A 4.2 second camera move connects the title, overview and garden. The player can interrupt it with input. Farm controls and the first instruction wait until landing. Reduced motion goes directly to the player.
2. **Zoom.** Wheel and pinch move continuously through close-up, walking, explore and island framing. Buttons give smaller intermediate steps. The same camera and terrain drive picking at every scale.
3. **Sightlines.** The roof hinges away and walls part around the worktop. Trees lean, shrubs and grass bend, and tall structures tip with their attachments. A small irregular cutout clears remaining leaves near the player. Colliders, navigation and sunlight keep their world positions.
4. **Illustration.** Distance controls the wash, graphite, broken crayon strokes, hatching and paper fibres. The surface holds the marks in place when direction reverses. Lower detail keeps the paper finish and interface.
5. **Island.** The survey spans 100 × 100 metres, including the irregular coast, inlet and pond. The garden links the cottage, woods, pond, cliffs, grove, pier, cove, meadow and orchard. Arriving at each destination adds one persistent sketch. These walks are optional during Lantern Supper.
6. **Nexus 0.0.7.** The existing Atoll and Model sequences work with Island, Landscape and Botanical to populate the scene. Camera, Cinematic, Architecture, Occlusion, Reveal, Illustration and Performance compile the settings used during play. The browser uses the checked-in Nexus runtime and Three.js WebGL provider.
7. **Drawing cost.** Reuse static shadows and restore the entire tree population for captures. Between captures, skip offscreen instances. Reduce distant geometry and thin grass on smaller devices. Draw the book and controls independently of the scene resolution.

## Five review passes

| Pass | What the review changed | Repeat check |
| --- | --- | --- |
| 1 · Cottage and composition | Built and tried the furnished cottage first. Reversed the roof hinge for rear approaches and opened the facing walls. | Front, both sides, rear and return to the original viewpoint. |
| 2 · Paper and colour | Anchored wax and pencil to the surfaces and packed linear colours into 16-bit attributes. | 86 outputs across 47 model families. Mesh buffers total 5,333,100 bytes at full detail and 3,379,380 in Eco. |
| 3 · Interaction | Moved the chart controls off the south beach, isolated pinch from taps and kept farm controls off the opening flight. | Two simultaneous contacts, touch release, map return, keyboard, controller, portrait and landscape. |
| 4 · Full island | Cleared paths around the new planting, adjusted steep ground and corrected obstructed views in the orchard and at the mill. | Nine direct journeys, 162 additional regional trips and 350 random routes. All nine sketches survived four reloads. |
| 5 · Production | Corrected the High detail shader path and repaired old beach saves displaced by the new inlet. | Staged the Pages layout, tested High at startup, switched High and Eco repeatedly, and checked both workflow files against the original hashes. |

## Three audits

**Visual · Passed on sampled views.** Chromium rendered the title, landing, open cottage, routes and map. The menu and play layouts passed at nine sizes from 320 × 568 through 1920 × 1080. The automated survey checked 120 map poses and 128,000 ground sightlines at 48 samples each. No sampled sightline intersected the terrain. Foliage and buildings were checked separately in rendered views.

| Phone map | Visited cottage |
| --- | --- |
| ![Touch map with location pin](art/atlas-phone-overview.jpg) | ![Sketchbook after reaching the cottage](art/atlas-phone-visited.jpg) |

**Gameplay · Passed.** The tests reproduced 24 Nexus receipts across 12 sequences, exercised 1,122 journeys among the original interaction sites and ran 320,045 simulation ticks in the regional test. The browser replay covered crops, a missed catch, a successful catch, supper, lighting the beacon, free play, reload and restart. The engine suite cooked all four dishes. Old saves keep their beds, timers and inventory. A stranded player returns to the garden path. Backup recovery and corrupt save rejection are covered.

**Performance · Targets missed on software rendering.** The sandbox had no hardware graphics device. Chromium 143 used ANGLE SwiftShader. The mobile run used a 390 × 844 touch viewport at DPR 2. Desktop used 1280 × 720 at DPR 1. Neither run qualifies physical devices. The table reports real frame intervals under Automatic detail, excluding forced-clock tests and screenshots. Both movement and rotation were required in the combined test.

| View | Activity | Target fps | Measured fps | p95 interval | Intervals |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop | Walk | 60 | 6.00 | 282.8 ms | 52 |
| Desktop | Orbit | 60 | 4.91 | 390.0 ms | 43 |
| Desktop | Walk and orbit | 60 | 5.58 | 329.6 ms | 50 |
| Phone viewport | Walk | 30 | 11.58 | 121.2 ms | 104 |
| Phone viewport | Orbit | 30 | 11.34 | 133.9 ms | 101 |
| Phone viewport | Walk and orbit | 30 | 8.80 | 683.7 ms | 79 |

The [samples](atlas-samples.json) also include the previous run, before the arrival controls changed. Segments requested nine seconds each. The measured interval count and elapsed time vary with the browser. Two additional 23-minute simulations saved and restored correctly. They used a controlled clock and cannot measure rendering speed.

## Reproduce the checks

Run `npm test`, then serve the repository root with `python3 -m http.server 8044`. In a second shell with Python Playwright and Chromium installed, run the following commands. Set `CHROMIUM` to the executable if it lives outside Playwright's default location.

```sh
for suite in flight browser movement touch layout retained paper checkpoint
do
    python3 tests/lantern/$suite.py || exit 1
done
SECONDS_PER_SCENE=9 python3 tests/lantern/profile.py
```

Set `ISLAND_REVIEW` to a directory when running `flight.py` to capture both sizes. Set `ISLAND_NATIVE=1` on a GPU-equipped desktop for a visible browser that rejects software adapters. For a phone, open [the optional timing view](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1) on the device and check walking, orbit and simultaneous input separately in Settings. Repeat under sustained load before signing off on the frame targets.
