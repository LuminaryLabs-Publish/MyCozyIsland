# My Cozy Island · Ten passes on Monarch 0.0.9

December 29, 2026 · [Starting build](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/6d2fb568b8f9a55609f3b6e0f3606f2158341cce) · [Tested game](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/f9a6202f6d6f726c9ea3f64ac7163f992a339c5b) · [Measurements](monarch-009-samples.json) · [Production spine](island-spine.jsonl)

**The 60 FPS desktop and 30 FPS phone goals remain open.** The sandbox had no graphics device or physical phone. Neither SwiftShader profile sustained its goal. Seven of the eight final live routes were slower than the starting run. The mixed desktop route was the exception. Camera and rendering work changed, but the paired timings do not establish a consistent whole-game speedup. The game kept its original resolution limits, camera response, audio, gameplay and paper finish.

The game uses the [0.0.9 branch revision of Nexus (Monarch)](https://github.com/LuminaryLabs-Dev/NexusEngine/tree/c4820cd95900292ed1a704b8fbbc41e8580e0e51). The package still declares 0.0.8. The build checks the branch revision and retains the optional scene runtime locally. Code loaded immediately fell from 2,117,628 to 659,882 bytes, a 68.8% reduction before compression. This is a startup change. It does not predict frame rate.

## Live frame delivery

Chromium 158.0.8127.0 used SwiftShader on a shared CPU. Desktop used 1280 × 720 at 1× and the touch viewport used 390 × 844 at 2×. Auto reduced the world to 537 × 302 and 237 × 512 respectively. The output canvases stayed at 1126 × 633 and 468 × 1013. Both builds used normal camera motion, no audio for the comparison and a nominal twelve seconds per route after warmup.

Each row measures elapsed time between consecutive draw starts, including the stalls. It excludes display scanout. Small samples make the tail estimates especially sensitive to a single interruption. The two-period column counts intervals longer than 33.33 ms on desktop or 66.67 ms in portrait.

| Profile | Route | Start FPS | Final FPS | Intervals | p95 ms | p99 ms | Worst ms | Over two periods |
|---|---|---|---|---|---|---|---|---|
| Desktop | Walk + turn + zoom | 1.43 | 1.69 | 19 | 3028.3 | 3028.3 | 3028.3 | 16 |
| Desktop | Rotation | 3.07 | 0.54 | 5 | 6453.3 | 6453.3 | 6453.3 | 5 |
| Desktop | Zoom | 2.38 | 0.97 | 11 | 3081.2 | 3081.2 | 3081.2 | 11 |
| Desktop | Island rotation | 6.71 | 1.24 | 12 | 1506.3 | 1506.3 | 1506.3 | 12 |
| Portrait | Walk + turn + zoom | 3.18 | 2.0 | 9 | 1643.8 | 1643.8 | 1643.8 | 8 |
| Portrait | Rotation | 5.29 | 1.64 | 18 | 2069.8 | 2069.8 | 2069.8 | 15 |
| Portrait | Zoom | 6.41 | 1.53 | 18 | 2447.5 | 2447.5 | 2447.5 | 16 |
| Portrait | Island rotation | 10.63 | 1.6 | 19 | 1212.1 | 1212.1 | 1212.1 | 19 |

The desktop orbit had a 6,453 ms gap. The preceding draw submitted in 2.6 ms and the next measured pre-draw work took 1 ms. Neither a resize nor an actor or sun shadow refresh coincided with that sample. The test cannot separate time in the browser, graphics queue and host scheduling. In a separate short diagnostic run SwiftShader advertised asynchronous queries but returned zero completed timings. Pending queries were discarded. No GPU timings were inferred from the gap.

A separate portrait diagnostic used four CPU cores. It returned 6 timings for each stage. The world took a median 202.689 ms, paper took 36.046 ms and the moving shadow took 1.11 ms. The bounded queue skipped 15 queries and ended with 15 still pending. These results measure the software driver with timing hooks enabled. They are excluded from all ordinary FPS tables.

### Independent WebKit replay

WebKit 26.5 ran in the same sandbox with software rendering enabled. These nominal six-second checks use a separate browser and are excluded from the Chromium comparison. The reported renderer string is “Apple GPU” inside Linux software rendering. It does not establish the presence of an Apple device. The raw data includes the observed duration between the first and last sample.

| Profile | Route | Start FPS | Final FPS | Intervals | p95 ms | Worst ms |
|---|---|---|---|---|---|---|
| Desktop | Walk + turn + zoom | 1.99 | 4.73 | 15 | 359 | 359 |
| Desktop | Rotation | 3.21 | 5.92 | 35 | 532 | 598 |
| Desktop | Zoom | 2.31 | 3.73 | 23 | 408 | 467 |
| Desktop | Island rotation | 3.55 | 7.53 | 45 | 228 | 348 |
| Portrait | Walk + turn + zoom | 6.76 | 3.73 | 22 | 578 | 919 |
| Portrait | Rotation | 7.68 | 8.53 | 51 | 342 | 715 |
| Portrait | Zoom | 5.97 | 4.12 | 25 | 659 | 840 |
| Portrait | Island rotation | 5.07 | 7.96 | 43 | 250 | 533 |

The starting build was replayed after the candidate with the same settings. The final build recorded higher FPS on 6 of eight WebKit routes. The shared host had variable load throughout. Absolute differences between separate short runs are not reliable estimates of changes on a physical GPU.

## Evidence from every pass

In each profile the route order is simultaneous walking, turning and zoom, then orbit, zoom and island rotation. The targets remained 60 and 30 FPS throughout. Each column is an individual route in FPS.

| Pass | Change | Desktop mixed | Turn | Zoom | Island | Portrait mixed | Turn | Zoom | Island |
|---|---|---|---|---|---|---|---|---|---|
| 0 | Starting build | 1.43 | 3.07 | 2.38 | 6.71 | 3.18 | 5.29 | 6.41 | 10.63 |
| 1 | Monarch runtime | 3.44 | 2.45 | 6.44 | 5.08 | 7.37 | 11.0 | 9.52 | 13.52 |
| 2 | Upright tree bounds | 1.59 | 1.5 | 1.27 | 2.01 | 3.32 | 6.08 | 5.42 | 9.48 |
| 3 | Zoom clearance | 1.66 | 3.76 | 4.29 | 7.92 | 5.94 | 5.44 | 2.84 | 4.03 |
| 4 | Fixed landmarks | 1.01 | 2.36 | 0.8 | 9.06 | 3.53 | 5.27 | 3.24 | 6.64 |
| 5 | World-space paper | 3.88 | 7.68 | 6.43 | 2.98 | 2.62 | 3.86 | 4.06 | 10.1 |
| 6 | Actor shadows | 4.01 | 4.9 | 5.13 | 7.27 | 9.38 | 10.84 | 10.79 | 13.04 |
| 7 | Damped sightlines | 4.02 | 3.55 | 6.27 | 5.94 | 4.93 | 7.83 | 6.19 | 13.5 |
| 8 | Resize handling | 2.29 | 4.47 | 2.65 | 4.48 | 3.6 | 8.33 | 8.0 | 12.47 |
| 9 | Input and audio | 1.98 | 3.62 | 5.67 | 3.3 | 5.01 | 7.44 | 10.12 | 11.93 |
| 10 | Camera planes | 1.69 | 0.54 | 0.97 | 1.24 | 2.0 | 1.64 | 1.53 | 1.6 |

Passes 1–2 and 4–9 used nominal six-second screening runs. Pass 3 reran for twelve seconds with four CPU cores after a short sweep missed its endpoint. Part of pass 4 overlapped the previous run. Pass 9 enabled audio and its first profile overlapped WebKit functional testing. The final timing runs were isolated from other project browser tests. CPU capacity varied across runs. Compare repeated poses and their visual checks before assigning a cost to any change. A fast individual pass is insufficient evidence for a device target.

## What changed

1. Pinned the engine checkout, verified the factory outputs and moved optional imports out of the initial download.
2. Tightened the screen bounds of upright trees. Leaning trees and shadow captures retain the full bounds.
3. Ended rising lens probes only when they cleared the highest terrain. Preserved the 2.6× zoom boundary, slower outer motion and map shortcut.
4. Combined fixed distant landmarks only when geometry, visibility, layers and transforms matched. Restored separate objects for leaning, shadows, editing and interactions. Water, wind, crops, sails and the pin remain live.
5. Moved linear world-space paper coordinates to the vertices of a single full-screen triangle. Kept depth reconstruction, two grain scales and Eco edge treatment before the paper.
6. Shared current pose matrices and geometry with an isolated farmer and tool shadow scene. The island still handles the static sun pass.
7. Reused camera-segment direction tests for upright triangles. Kept finite depth checks, anchored hinges, the 0.20 s response, 0.10 s hold, 0.30 s release and immediate Reduced Motion.
8. Coalesced viewport notifications and skipped buffer work when the size, pixel ratio, tier and quality matched.
9. Kept duplicate resize events from cancelling a pinch. Split combined movement and island rotation in the optional local Settings measurements. Normal play has no extra overlay.
10. Reused the six camera planes through motion and resize. Fresh calculations agreed across 360 camera states. Repeated the comparison against the starting build.

## Render costs at matched poses

Each route alternated two builds through 24 identical poses, with matching camera distance and buffers. A one-pixel readback separated world and paper work. This deliberately stalls rendering and must not be interpreted as FPS. The two cost columns are medians of world plus paper in milliseconds. The last column is the median percentage change calculated separately for each paired pose. Negative values mean the new pose took less time.

| Pass | Profile | Route | Mean draws | Start ms | Candidate ms | Paired change |
|---|---|---|---|---|---|---|
| 9 | Desktop | Rotation | 72.54 → 72.54 | 158.9 | 162.45 | -4.5% |
| 9 | Desktop | Zoom | 80.96 → 79.67 | 152.6 | 160.3 | +1.4% |
| 9 | Desktop | Island rotation | 80 → 74 | 113.8 | 114.4 | +19.1% |
| 9 | Portrait | Rotation | 50.46 → 50.46 | 102.8 | 92.65 | -3.6% |
| 9 | Portrait | Zoom | 66.67 → 64.88 | 93.95 | 84.4 | -12.5% |
| 9 | Portrait | Island rotation | 80 → 74 | 103.25 | 102.0 | -7.6% |
| 10 | Desktop | Rotation | 72.54 → 72.54 | 232.85 | 237.75 | +4.9% |
| 10 | Desktop | Zoom | 80.96 → 79.67 | 205.85 | 290.95 | +1.9% |
| 10 | Desktop | Island rotation | 80 → 74 | 86.5 | 87.45 | -0.6% |
| 10 | Portrait | Rotation | 50.46 → 50.46 | 183.15 | 178.5 | -8.2% |
| 10 | Portrait | Zoom | 66.67 → 64.88 | 159.75 | 162.55 | -2.1% |
| 10 | Portrait | Island rotation | 80 → 74 | 178.4 | 203.0 | -2.8% |

The map dropped from 80 to 74 calls without dropping landmarks. In the final desktop zoom replay the median total rose from 205.85 to 290.95 ms, while the median change within a matched pair was +1.9%. The large spread and slow frames rule out a desktop performance claim. Keep the conservative culling and input fixes. Prioritize a device trace of world shading, terrain coverage and paper costs before another change to detail.

## Three final audits

### Appearance and visibility

[Image comparison](../tests/lantern/compare_art.py) uses Auto, a controlled clock and Reduced Motion to hold fixed poses. It compares 0.42×, 1×, 2.6×, 4× and 7× from −0.92, 0 and 2 radians at both aspect ratios. Each pixel includes the game and its paper UI. Mean error averages absolute channel differences on a 0–255 scale. The last column takes the largest fraction of pixels in any one pair with more than eight levels of difference in at least one channel.

| Profile | Pairs | Mean error | Largest changed fraction |
|---|---|---|---|
| Desktop | 15 | 0.0005 | 0.0082% |
| Portrait | 15 | 0.01361 | 0.0340% |

Ground, wall, rotation and zoom registration passed. [Live occlusion](../tests/lantern/sightline.py) compared 25 High and 25 Eco poses, including cached depth. The minimum visible fraction of the reference farmer was 91.6% on High and 91.1% on Eco. On the High palm control, the farmer covered 2,211 visible test pixels after leaning versus 1,173 upright. The two modes gave identical 30 Hz hinge samples. No alpha hole, stencil or always-on-top farmer was used. Physical obstacles can still overlap the silhouette as the hinge eases.

### Gameplay and compatibility

- The final Node run passed all 15 programs, 20 Nexus sequences across 32 receipts, 86 outputs from 47 asset families, 128,000 terrain camera checks and 1,008 bounded zoom paths. All nine discoveries survived four reloads.
- Camera tests covered 120 headings at each of five aspect ratios, 720 lighthouse angles, 30/60/120 Hz damping, a dropped frame and a map transition during recovery. The scheduler ran 1,380 simulated seconds per profile with 82,800 simulation ticks and a matching reload. This is a simulated long session.
- Firefox 153 and WebKit 26.5 played the campaign through cooking, the beacon, free play and save restoration. Chromium verified desktop and touch input, two contacts, interrupted pinches, the optional Settings history, backing buffers and quality changes. WebKit exercised storage refusal and orientation changes. WebKit and Chromium checked actual audio playback, mute, the two-deck map transition, the five volume settings and reload.
- These are browser-engine checks in Linux. Physical phones, Safari, real controller hardware, thermal behaviour, battery consumption and a sustained physical playthrough are unverified.

### Performance and delivery

The runtime matches the tested game commit above. The workflow tree stayed at `bbedb044c24d7aacc7af9e0fd27ee59da356cb18`. No workflow changes or new display floor were used. The local Settings timing section remains optional via `?performance=1`. It records submitted draws only.

The next qualification step is a named GPU desktop and a physical phone. Record model, refresh rate, browser, native scale and thermal state. Run three 60-second trials per route after warmup, repeat after three minutes of play and run a ten-minute mixed session. Flag p95 above 18.33 ms on desktop or 36.67 ms on mobile and recurring gaps above two periods. Verify the actual player, camera, paper and sound in motion. A phone-sized desktop browser cannot close that check.

## Reproduction

Use Node 22 or newer, Python Playwright and Pillow for image comparisons. Serve the tested checkout at 8044 and the starting build at 8045. Omit `ISLAND_GPU` for ordinary frame timing. Blocking cost and image comparisons run separately from live measurements.

~~~sh
npm test
export ISLAND_URL=http://127.0.0.1:8044/
export ISLAND_BASE_URL=http://127.0.0.1:8045/
export SCENES="tour orbit zoom chart"
SECONDS_PER_SCENE=12 python3 tests/lantern/profile.py
ISLAND_GPU=1 SCENES=tour python3 tests/lantern/profile.py
python3 tests/lantern/camera_cost.py
python3 tests/lantern/compare_art.py
python3 tests/lantern/registration.py
python3 tests/lantern/retained.py
python3 tests/lantern/sightline.py
python3 tests/lantern/flight.py
python3 tests/lantern/movement.py
python3 tests/lantern/timing.py
python3 tests/lantern/browser.py
python3 tests/lantern/touch.py
python3 tests/lantern/mixer.py
python3 tests/lantern/eco.py
~~~

On an accelerated desktop, set `ISLAND_NATIVE=1 DEVICES=desktop RUNS=3 SECONDS_PER_SCENE=60 SUSTAIN_SECONDS=180` for the live profiler. Use a separate physical device capture for mobile. Keep browser timing, GPU samples, controlled playback and simulation evidence separate.
