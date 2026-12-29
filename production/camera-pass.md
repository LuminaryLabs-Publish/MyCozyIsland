# Rotation, zoom and island view

[Renderer 0fb70ab](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/0fb70ab6620891f2b1c1818165c9406bab597db2) · [Baseline 24fbdf6](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/24fbdf6dfce9f074e3ccdb9dee2f953c15b3dc09) · [Samples](camera-pass-samples.json) · [Production spine](island-spine.jsonl)

**The 60 FPS desktop and 30 FPS mobile targets remain open.** Chromium 158 ran WebGL 2 on SwiftShader in the sandbox. The portrait viewport emulates a phone on the same CPU. Neither run establishes device performance.

## Remaining work

| Priority | Work | Status |
| --- | --- | --- |
| 1 | Sustain 60/30 through turns, zoom, island rotation and combined movement. Check long frames and phone heating. | Both software profiles missed. The initial combined desktop movement sample regressed. See the repeat runs below. |
| 2 | Recheck island world drawing on hardware. | Both software world medians rose at map height. Paper savings outweighed that cost in the combined measurement. |
| 3 | Record a dedicated woodland piece. | The [music factory](../src/lantern/factories/Music.nexus) uses the original Lantern Supper for the woods and grove. |
| 4 | Check Safari, Firefox, physical controller input and sound on speakers and headphones. | Chromium automation covered input and the mixer. Gamepad zoom and map shortcuts are optional additions. The current pad controls cover movement, turning and action. |

No missing step surfaced in the tested campaign. The repository had no open GitHub issues at review.

## Continuous camera input

[Live profiler](../tests/lantern/profile.py) with normal browser time, no readbacks, Auto quality and sound off. Each run requests six seconds per action after warmup. The desktop viewport is 1280 × 720 and the portrait viewport 390 × 844 at DPR 2. Each cell shows baseline → renderer revision. FPS measures submissions and p95 measures the slow end of the frame intervals. The monitor, canvas size, world pixel budgets and zoom response stayed unchanged.

| View | Input | FPS | p95 ms | Mean JS submit ms |
| --- | --- | ---: | ---: | ---: |
| Desktop | Orbit | 11.96 → 13.26 | 173.6 → 158.6 | 2.51 → 1.98 |
| Desktop | Zoom | 3.97 → 8.7 | 564.6 → 314.3 | 2.92 → 7.8 |
| Desktop | Island rotation | 8.89 → 14.64 | 224.1 → 135.2 | 2.24 → 2.13 |
| Desktop | Walk, turn, zoom | 7.49 → 5.05 | 423.9 → 437.4 | 2.12 → 4.32 |
| Phone size | Orbit | 7.59 → 18.02 | 289.1 → 108.8 | 2.37 → 1.79 |
| Phone size | Zoom | 5.49 → 16.98 | 395.4 → 124.2 | 3.53 → 2.96 |
| Phone size | Island rotation | 9.3 → 24.48 | 222.8 → 65.0 | 2.27 → 1.69 |
| Phone size | Walk, turn, zoom | 7.01 → 15.7 | 350.1 → 166.8 | 2.87 → 2.14 |

The runs are short and host scheduling varies. Treat these as diagnostic samples. Input uses Q for orbit, a close-to-map wheel cycle for zoom and M followed by Q for island rotation. Combined motion adds walking. Every moving sample drew fresh scenery.

### Combined desktop movement

Walking, turning and zooming together fell from 7.49 to 5.05 FPS in the initial sample. Four longer runs in baseline, candidate, candidate, baseline order measured 7.01 and 7.84 FPS on the baseline and 7.3 and 8.36 FPS on the candidate. The p95 frame intervals were 472.9 and 323.1 ms and 380 and 353.1 ms respectively.

A separate 86-step comparison matched camera distance, position, steps and buffers with normal camera damping. Median time including actor shadow, world, paper and test readbacks went from 108.25 to 99.1 ms. The candidate was faster at 52 of 86 steps. Combined movement remains a hardware check.

## Matched cameras

[Paired test](../tests/lantern/camera_cost.py) across 24 headings per path per viewport. Builds alternate order with equal camera distances and matching world and output buffers. A pixel readback after each pass forces completion. The last column is the median of paired pass sums per pose. Those timings include readback overhead and cannot establish FPS.

| View | Input | Mean triangles | Mean calls | World ms | Paper ms | Combined ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | Orbit | 47,319 → 43,525 | 74.17 → 72.92 | 58.0 → 53.45 | 23.9 → 24.15 | 84.05 → 77.65 |
| Desktop | Zoom | 51,628 → 46,554 | 83 → 82.46 | 57.9 → 53.55 | 23.7 → 24.2 | 81.15 → 76.75 |
| Desktop | Island rotation | 49,261 → 39,081 | 81 → 80 | 49.75 → 53.75 | 24.5 → 18.5 | 75.65 → 73.1 |
| Phone size | Orbit | 26,615 → 23,931 | 52.54 → 51.33 | 53.85 → 47.0 | 23.4 → 22.8 | 78.85 → 71.25 |
| Phone size | Zoom | 35,452 → 30,781 | 68.54 → 67.17 | 70.95 → 60.9 | 26.9 → 21.4 | 95.6 → 78.4 |
| Phone size | Island rotation | 49,261 → 39,081 | 81 → 80 | 69.05 → 72.55 | 24.8 → 17.85 | 95.65 → 91.1 |

Combined times improved at 96 of 144 poses. The island now draws 20.7% fewer triangles. Desktop and portrait orbit and zoom submitted fewer calls after short gaps between visible terrain ranges were joined. No range bridges a visible patch at another detail level.

## Five review passes

1. **Terrain.** Clustered walking faces by exact bounds and retained original shoreline and path samples. The first whole-island mesh exceeded the mean height tolerance. Tightening it brought mean error to 0.0162 m across 26,815 dry samples. All 949 open edges matched. The final compact island mesh uses 11,691 terrain faces.
2. **Models.** Derived distant foliage, signs, sails, gulls, path stones and moving limbs from the existing Nexus factories. Tested model identity, placement, bounds, shadow refresh and detail restoration. The farmer and tools retain their stencil mask.
3. **Paper and sightlines.** A uniform check skips two grain reads only after the entire visible island is beyond the blend. Wall, ground, half-turn and zoom registration passed. High and Eco retained 100% of the isolated farmer pixel count across 40 sampled poses. No alpha cutaway returned.
4. **Input and play.** Tested 2,928 camera poses, 120 map headings, 128,000 ground sightlines, map return, pinch, dual-touch travel and rotation, simulated right stick release, fishing, cooking, ending, free play, reload and restart. All nine sketches survived save tests.
5. **Frame cost.** A first culling pass increased command counts. Tested three index orders and several merge distances, kept row order and added an orbit budget test over 48 headings per viewport. Measured the final source again at unchanged resolution.

## Final audits

- **Visual.** Compared 30 matching browser frames spanning three headings, five zooms and two viewports. At most 0.402% of pixels changed by over 20 levels in any RGB channel in one image. World-space grain and camera-relative lean stayed enabled.
- **Functional.** All 15 Node test programs passed. Browser checks covered the campaign, 18 layout cases, real audio output, five volume controls, storage refusal, cast interruption, retained depth and repeated High/Eco changes.
- **Release.** GitHub [validation run 602](https://github.com/LuminaryLabs-Publish/MyCozyIsland/actions/runs/52448275942) passed on the renderer revision. The workflow directory has the same Git tree as the baseline.

## Repeat the measurement

Serve the baseline at port 8045 and the renderer at 8044. Run from the game root with Python Playwright installed and CHROMIUM pointing to the browser binary.

~~~sh
npm test
ISLAND_BASE_URL=http://127.0.0.1:8045/ python3 tests/lantern/camera_cost.py
SCENES="orbit zoom chart tour" SECONDS_PER_SCENE=6 python3 tests/lantern/profile.py
ISLAND_BASE_URL=http://127.0.0.1:8045/ DEVICES=desktop SCENES=tour python3 tests/lantern/camera_cost.py
DEVICES=desktop SCENES=tour SECONDS_PER_SCENE=12 python3 tests/lantern/profile.py
~~~

On a desktop GPU, use ISLAND_NATIVE=1 with DEVICES=desktop and longer sustained runs. Check a physical phone with the in-game [optional timing panel](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1). Record the device, browser, input, quality and p95 after warmup and after sustained movement.
