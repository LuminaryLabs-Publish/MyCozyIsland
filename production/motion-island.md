# Movement on the 100 m paper island

[Play](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Tested code](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/ba2f0215c8eb1c52730fca2e80fdef13adbc1f63) · [Original island](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/34b2c4fe6098c43974bb7890c9474d3d5b121d27) · [Measurements](motion-island-samples.json)

**The 60 FPS desktop and 30 FPS mobile targets remain open.** Both renderers ran on the CPU. These measurements show what the sandbox could draw. Physical GPU performance, sustained phone temperatures and touch-to-display latency remain unverified.

Both renderers sped up in the phone-sized view with all three controls active. SwiftShader went from 9.05 to 9.78 FPS. Mesa went from 3.75 to 6.02 FPS. The desktop result was mixed. With all three controls, SwiftShader went from 5.92 to 3.60 FPS while Mesa went from 2.33 to 5.69 FPS. SwiftShader recorded a 2.90-second interval during walking and rotation, and a 2.43-second interval during desktop zoom. The desktop zoom run contained only nine measured intervals.

## Active play

Chromium 143 ran the same five routes at 1280 × 720 with pixel ratio 1 and at 390 × 844 with touch emulation and pixel ratio 2. Each route had an eight-second measurement window after input started. Exact elapsed time and interval counts vary under load. Both revisions ran on SwiftShader and Mesa Lavapipe. SwiftShader ran the original first. Mesa ran the new version first. The final column compares mean triangles submitted per draw interval on SwiftShader.

| View | Input | SwiftShader FPS before | After | After p95 ms | Mesa FPS before | After | After p95 ms | Fewer triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | Walk | 3.48 | 4.50 | 443.8 | 5.35 | 13.14 | 134.6 | 42% |
| Desktop | Rotate | 6.28 | 3.32 | 550.3 | 7.50 | 10.82 | 180.0 | 43% |
| Desktop | Walk + rotate | 6.77 | 3.31 | 659.3 | 6.67 | 5.81 | 353.7 | 34% |
| Desktop | Zoom | 6.01 | 1.32 | 2432.2 | 2.58 | 3.96 | 584.0 | 44% |
| Desktop | All three | 5.92 | 3.60 | 1234.6 | 2.33 | 5.69 | 371.8 | 51% |
| Phone size | Walk | 10.87 | 8.38 | 488.2 | 9.04 | 11.35 | 170.8 | 40% |
| Phone size | Rotate | 11.58 | 8.47 | 260.5 | 8.95 | 12.87 | 170.7 | 32% |
| Phone size | Walk + rotate | 9.95 | 11.12 | 301.2 | 7.70 | 9.38 | 200.8 | 44% |
| Phone size | Zoom | 9.79 | 8.82 | 435.8 | 5.48 | 8.91 | 368.4 | 47% |
| Phone size | All three | 9.05 | 9.78 | 398.9 | 3.75 | 6.02 | 396.8 | 40% |

Of ten matched viewport and input combinations, 3 ran faster on SwiftShader and 9 on Mesa. The desktop viewport kept its 1126 × 633 output and changed the 3D buffer from 640 × 360 to 537 × 302. The phone viewport kept its 468 × 1013 output and changed the 3D buffer from 278 × 602 to 237 × 512.

Across both viewports, p95 improved in four SwiftShader cases and all ten Mesa cases. The 95th percentile shows the slow end of each run. The budgets are 16.7 ms on desktop and 33.3 ms on mobile. Treat individual differences as directional. Each row comes from a single run on a shared host, and the exact poses sampled depend on when the browser draws. The action checks require travel, rotation or both zoom extremes as applicable. None of these runs reused a stationary frame.

## Which part of a frame costs time?

A separate [rendering diagnostic](../tests/lantern/costs.py) turns through the same 24 headings in the phone viewport on Mesa, at 15° intervals. It uses a controlled clock and reads a pixel after each stage. These means include synchronization overhead and must be kept separate from the live FPS figures. The world stage includes terrain, plants, water, buildings and characters.

| Action | Build | Triangles | World ms | Paper ms | Actor shadow ms | Other ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Turn | Before | 52,918 | 97.10 | 21.13 | 0.00 | 1.10 |
| Turn | After | 35,099 | 100.96 | 28.82 | 0.00 | 1.88 |
| Walk and turn | Before | 63,052 | 104.15 | 36.82 | 19.86 | 1.32 |
| Walk and turn | After | 39,651 | 48.87 | 17.95 | 7.94 | 4.41 |

The 3D world was the largest cost in both actions. Fewer triangles brought down world and paper times while walking and turning. With rotation alone, both times increased. The difference between the two paths warrants a GPU capture on physical hardware before any more reductions in visual detail.

## What changed

- **Terrain and growth.** The Nexus 0.0.7 factories supply full models and simplified distant forms. Terrain patches share perimeter vertices. Near and far plants use stable instance slots with separate entry and exit distances to prevent repeated switching. Only changed matrix ranges upload. A sun refresh still includes the offscreen tree population.
- **Walking and turning.** The compact shadow pass draws a simplified farmer into the small shadow texture. The visible farmer keeps the close model. Rotating alone leaves a stationary sun map intact. Distant canopies skip the player cutaway calculation where it cannot affect the view. The underlying simulation stays at 60 Hz.
- **Zoom.** The rotation centre follows the camera continuously from the farmer to the island centre. The chart switches to simpler beds, market, pier and actor geometry. Zoom takes part in the automatic detail decision, including the settling time after releasing the controls.
- **Paper.** The renderer stamps the fixed fibre and glint pattern into one output-sized texture when the view changes size. It redraws depth outlines, pigment, water, shadows and moving silhouettes on active frames. This trades an extra RGBA texture for less work per pixel. During development, eight matched camera captures isolating the paper change showed a mean absolute channel difference below 1 on a 0–255 scale. This check covered that change alone.
- **Automatic quality.** Severe pressure can trigger a single large reduction in the offscreen 3D resolution after eight slow draws. Recovery is gradual. Distant detail can look softer. The output canvas stays fixed through automatic changes, and the paper controls and text retain their original sizing. The High setting remains available.

## Checks and reproduction

The Node suite exercises factory outputs, simulation, travel, collision, saving, camera and rendering budgets. Terrain checks cover 949 boundary edges and 48 mixed-detail camera views. The browser checks cover the opening descent, touch handoff, wheel and map controls, rotation, dual pointers, cabin cutaway, journal, campaign ending, reloading and quality changes. Visual review used the game running in the static site layout. Controlled animation frames and readback are confined to correctness checks.

With Node, Python, Playwright and its Chromium installed, start from the repository root.

```sh
npm test
python3 -m http.server 8044 --bind 127.0.0.1
```

Run the profiler separately with the server running. The script observes draw times in a temporary browser page, holds movement keys and sends wheel events through the game controls. Use the current profiler against both revisions for a comparison.

```sh
SCENES="walk orbit combined zoom tour" SECONDS_PER_SCENE=8 python3 tests/lantern/profile.py
```

The default test uses SwiftShader. The second run used Mesa Lavapipe through Chromium's ANGLE Vulkan backend in the sandbox. The game has no driver overrides. For a hardware desktop check, run the following on a GPU-equipped host with a display. The native check rejects known software renderers.

```sh
ISLAND_NATIVE=1 DEVICES="desktop fullhd" RUNS=3 SUSTAIN_SECONDS=120 \
  SCENES="walk orbit combined zoom tour" python3 tests/lantern/profile.py
```

For a physical phone, open the [optional device check](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1), walk with the stick, drag with the other hand and pinch between the crops and the island. Repeat after two minutes, then inspect **Settings → Frame rate** after each route. Record model, browser, screen size, detail mode, mean FPS and p95. A touch viewport on a desktop computer cannot establish phone performance. The normal play URL leaves measurement off.
