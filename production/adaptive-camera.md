# Camera performance and adaptive leaning

**The 60 FPS desktop and 30 FPS phone targets remain open.** Chromium used CPU rendering in the sandbox. Both profiles missed their targets. No physical desktop GPU or phone was available for acceptance.

The [prior build](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/2ab0b255b42ced2cfb31f4927fa34bec4bc6bd51) already used opaque scenery and a damped lean. [Renderer 83bc147](https://github.com/LuminaryLabs-Publish/MyCozyIsland/commit/83bc147ada23bf896e35e8fbe15790ce2a097991) preserves the paper shader, crayon strokes, resolution budgets, zoom sensitivity, gameplay and frame counter.

## Live frame pacing

[Live test](../tests/lantern/profile.py) in Chromium 158 using SwiftShader, Auto quality, sound off and normal motion. The final test ran for twelve seconds per action after warmup, with no other local tests running. Desktop used 1280 × 720 at DPR 1. The phone viewport used 390 × 844 at DPR 2 on the same machine. FPS counts intervals between live draw submissions. The p95 column reports slow frame intervals. Mean JS submission time excludes completion of queued rendering.

| Profile | Action | FPS | p95 ms | Mean JS ms | Intervals |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop | Rotate | 11.54 | 164.0 | 2.74 | 138 |
| Desktop | Zoom | 9.44 | 228.5 | 3.77 | 112 |
| Desktop | Rotate island | 15.80 | 112.4 | 1.98 | 189 |
| Desktop | Walk, rotate and zoom | 6.92 | 296.7 | 2.70 | 83 |
| Phone viewport | Rotate | 18.00 | 97.6 | 2.85 | 214 |
| Phone viewport | Zoom | 12.78 | 210.0 | 2.79 | 153 |
| Phone viewport | Rotate island | 9.79 | 186.6 | 2.71 | 114 |
| Phone viewport | Walk, rotate and zoom | 8.10 | 376.5 | 3.23 | 97 |

Earlier six-second timings varied with CPU load on this software renderer. The first overlapped local Node checks and caught only five desktop intervals per action. Desktop recorded 0.67, 0.64, 0.65 and 0.48 FPS in table order. The phone viewport returned 1.72, 2.73, 1.71 and 1.01 FPS. Repeating the same build without other local checks gave 0.88, 1.00, 1.01 and 3.41 FPS on desktop and 7.55, 5.96, 5.76 and 3.97 FPS in portrait. These measurements cannot predict performance on a physical GPU.

## Matched rendering work

[Paired test](../tests/lantern/camera_cost.py) alternated build order at 24 headings per action and viewport. It checked identical world buffers, output dimensions and camera distances. Each pose forced a fresh world render. Geometry and calls are per-frame means. The last column is the median of each frame's combined world and paper times with blocking pixel reads. The reads isolate drawing cost and change browser scheduling.

| Profile | Action | Triangles before → after | Fewer | Calls before → after | Median draw ms before → after |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop | Rotate | 43,525 → 41,217 | 5.3% | 72.9 → 72.5 | 80.40 → 81.45 |
| Desktop | Zoom | 46,554 → 44,776 | 3.8% | 82.5 → 81.0 | 82.40 → 81.25 |
| Desktop | Rotate island | 39,081 → 36,134 | 7.5% | 80.0 → 80.0 | 53.15 → 52.45 |
| Phone viewport | Rotate | 23,931 → 21,522 | 10.1% | 51.3 → 50.5 | 54.10 → 51.85 |
| Phone viewport | Zoom | 30,781 → 28,362 | 7.9% | 67.2 → 66.7 | 73.85 → 59.05 |
| Phone viewport | Rotate island | 39,081 → 36,134 | 7.5% | 80.0 → 80.0 | 58.25 → 55.45 |

Both rounds submitted fewer triangles on all six routes. During the higher-load round before the first live test, median draw time for island rotation rose from 220.55 to 222.05 ms on desktop and 471.05 to 532.85 ms in portrait. In the isolated repeat, median world time decreased on each route. Desktop rotation took 1.05 ms longer once the paper pass was included. The other five combined medians fell. Portrait zoom showed the largest drop, from 73.85 ms to 59.05 ms. Host load strongly affects timings. Geometry savings alone cannot establish a frame rate improvement.

## Five review passes

1. **Rotation.** Clip plots and the pier by their actual bounds. Keep complete shadow casters for sun captures. Test upright crowns against every detail level and keep the wider margin throughout a lean and recovery.
2. **Zoom reversals.** The intermediate terrain uses 14,033 faces before clipping. It shares the original positions, normals, colours and stroke coordinates. The camera enters that level at 41 m and leaves at 38 m. The map switches at 90 m and 84 m. The [shore test](../tests/lantern/shore.mjs) covers direction reversals, 949 boundary edges, 26,815 dry samples and 128 views.
3. **Island.** Exclude only closed faces that point away from every possible eye within the tested overhead cone. Allow for wind. Keep two-sided leaves and every root. Restore all faces for shadows, shallower views and active tilts. The [stand test](../tests/lantern/stands.mjs) checks 2,947 excluded faces.
4. **Damping.** The [Nexus settings](../src/lantern/factories/Occlusion.nexus) give the spring a 0.20 s response parameter, 0.10 s hold and 0.30 s release parameter. The spring parameters control response speed. The final settling time varies with the initial displacement and velocity. Split the frame when the hold expires. Continue easing the camera as follow mode ends. Reduced Motion remains immediate. [Spring tests](../tests/lantern/atlas.mjs) match at 30, 60 and 120 Hz.
5. **Depth and controls.** [High and Eco checks](../tests/lantern/sightline.py) covered 25 poses each. Upright leaves obscured the farmer on both fresh and cached frames. After the palm leaned, 2,211 of 2,211 reference pixels were visible in High and 1,344 of 1,347 in Eco at the lighthouse. Keyboard, pointer, touch, stick release, map return and cached depth checks passed.

## Visual comparison

Matched the same three camera angles (−0.92, 0 and 2 radians) at five zooms per viewport against the prior build for 30 browser image pairs. Both builds used the same fixed clock, Auto quality and Reduced Motion to keep the poses aligned. The mean measures absolute RGB change on a 0–255 scale. The last column shows the largest fraction of pixels in a single pair that changed by more than 20 in any channel.

| Zoom | Mean channel change | Largest changed area |
| --- | ---: | ---: |
| 0.42× | 0.000 | 0.000% |
| 1× | 0.004 | 0.000% |
| 2.6× | 0.008 | 0.000% |
| 4× | 1.065 | 2.867% |
| 7× | 0.003 | 0.000% |

The largest differences were at 4× while the intermediate terrain was in view. A side-by-side review showed the same landmarks and strokes. [World-space registration](../tests/lantern/registration.py) passed on walls and ground through zoom and rotation. All 15 Node programs passed. [GitHub validation](https://github.com/LuminaryLabs-Publish/MyCozyIsland/actions/runs/52461665368) passed for the renderer commit. The release review still needs sustained GPU frame times, physical touch rotation and a thermal check. The [earlier report](camera-pass.md) describes a historical render path. Its stencil and cadence findings predate the current sightline solver.

## Repeat the checks

Serve this checkout on port 8044 and the baseline on 8045. With Node and Python Playwright available, run the following from the game root.

~~~sh
npm test
export ISLAND_URL=http://127.0.0.1:8044/
export ISLAND_BASE_URL=http://127.0.0.1:8045/
python3 tests/lantern/camera_cost.py
SCENES="orbit zoom chart tour" SECONDS_PER_SCENE=12 python3 tests/lantern/profile.py
~~~

For hardware acceptance run the profiler on a GPU desktop with ISLAND_NATIVE=1, DEVICES=desktop, RUNS=3, SUSTAIN_SECONDS=180 and the same four actions. On a physical phone repeat the actions using touch and the optional timing panel. Record the device, browser, frame intervals and quality before and after warmup. The frame budgets are 16.67 ms and 33.33 ms.
