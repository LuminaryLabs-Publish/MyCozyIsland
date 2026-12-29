# Movement, rotation and zoom

My Cozy Island · Monarch 0.0.9 · 2026-12-29

In 364 matched poses, average draw submissions fell 10.3% from 73.40 to 65.87. Submitted triangles fell 2.5% from 37,021 to 36,079. The camera solver was faster in 3,072 of 3,840 paired updates. The 99th percentile of camera update time increased in three of four scenes.

**Software rendering missed both targets, 60 FPS desktop and 30 FPS mobile.** Desktop walking and combined movement were faster in both runs. Desktop rotation, zoom and island view varied. Four touch paths slowed in both full runs. Touch rotation and combined movement were slower in every comparison, including the third run with the build order reversed.

## What changed

- The terrain stores nearby tiles in Hilbert order. The lens can skip areas outside the frame while drawing consecutive tiles together. All original edges, heights and vertex colours remain available. A prototype that rewrote terrain indices failed the stability check and was removed.
- Matching upright palms and fruit share draws. The first bend immediately puts that tree and its fruit back on their own root shader. The rest can stay grouped. A shadow capture uses the original casters.
- [Performance.nexus](../src/lantern/factories/Performance.nexus) sets a 2.2 pixel threshold for petals on the smallest automatic tiers. Distant clusters keep the three joined stems, leaf fans, five petals per head and gold centres. Near stems spend their extra rings on the flexible section. A partial foliage change uploads the affected range.
- The direct damping rule, world and output resolution settings, Eco anti-aliasing and paper pass stay in place. An experimental shader using explicit texture gradients took longer in the orbit trial and was dropped.

## Matched paths

[Starting revision](https://github.com/LuminaryLabs-Publish/MyCozyIsland/commit/ce8da22e7028112f52777017c6d4b415b6676cdc). Within each profile, the two builds used the same saved start, camera, world size and output size at every sample. The builds took turns drawing first. Walking paths also matched position and step count. Each single path covered 24 poses and each combined path covered 86. The last two columns give the median total time for the world, moving actor shadow when enabled, and paper pass, with synchronous pixel reads to finish each stage. These measurements exclude most simulation and input work.

| View | Path | Calls before | Calls after | Faces before | Faces after | Before ms | After ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | Orbit | 72.54 | 68.00 | 43,544 | 41,726 | 61.5 | 67.5 |
| Desktop | Zoom | 79.67 | 70.54 | 47,025 | 45,372 | 56.5 | 55.5 |
| Desktop | Island | 74.00 | 58.00 | 36,397 | 36,397 | 38 | 38.5 |
| Desktop | Walk | 91.08 | 80.92 | 51,173 | 48,854 | 59 | 59.5 |
| Desktop | Combined | 82.22 | 74.97 | 45,865 | 44,678 | 59 | 63 |
| Touch | Orbit | 50.46 | 49.17 | 22,419 | 21,544 | 48.5 | 53 |
| Touch | Zoom | 64.88 | 57.71 | 29,266 | 28,552 | 41.5 | 41.5 |
| Touch | Island | 74.00 | 58.00 | 36,397 | 36,397 | 58 | 57 |
| Touch | Walk | 58.46 | 57.42 | 23,337 | 22,247 | 40.5 | 41.5 |
| Touch | Combined | 70.74 | 64.35 | 30,022 | 29,584 | 43 | 42 |

## Live intervals

WebKit 26.5 ran on a shared sandbox CPU with software rendering. Desktop was 1280 × 720 at 1× and the emulated touch viewport was 390 × 844 at 2×. Automatic quality ran with sound off. The baseline ran first in the two comparisons covering both profiles. Each scene ran for about eight seconds. The elapsed intervals between game draw starts include stalls. There was no forced clock, screenshot or pixel readback during these runs. We repeated the comparison with the viewport order reversed. The live paths respond to elapsed time, so the number of frames, positions and distance travelled can vary.

### Desktop first

| View | Path | Before FPS | After FPS | Before p95 ms | After p95 ms | Intervals before | Intervals after |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | Combined | 5.47 | 9.66 | 360 | 229 | 44 | 78 |
| Desktop | Walk | 7.53 | 10.02 | 250 | 242 | 60 | 81 |
| Desktop | Orbit | 10.84 | 8.37 | 180 | 204 | 86 | 66 |
| Desktop | Zoom | 15.52 | 9.30 | 97 | 205 | 125 | 74 |
| Desktop | Island | 18.66 | 10.83 | 84 | 162 | 149 | 86 |
| Touch | Combined | 11.24 | 3.40 | 161 | 756 | 90 | 26 |
| Touch | Walk | 17.36 | 3.18 | 101 | 717 | 139 | 25 |
| Touch | Orbit | 17.91 | 6.36 | 85 | 259 | 143 | 50 |
| Touch | Zoom | 12.96 | 7.72 | 156 | 230 | 105 | 62 |
| Touch | Island | 25.08 | 5.75 | 66 | 365 | 201 | 46 |

### Touch first

| View | Path | Before FPS | After FPS | Before p95 ms | After p95 ms | Intervals before | Intervals after |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Touch | Combined | 5.39 | 4.02 | 336 | 583 | 43 | 32 |
| Touch | Walk | 7.61 | 5.46 | 261 | 509 | 60 | 43 |
| Touch | Orbit | 9.58 | 4.60 | 184 | 614 | 77 | 36 |
| Touch | Zoom | 6.50 | 7.83 | 396 | 221 | 52 | 64 |
| Touch | Island | 5.51 | 4.86 | 297 | 384 | 44 | 38 |
| Desktop | Combined | 6.76 | 7.87 | 360 | 209 | 54 | 63 |
| Desktop | Walk | 8.41 | 13.04 | 204 | 124 | 67 | 104 |
| Desktop | Orbit | 9.10 | 11.96 | 150 | 184 | 72 | 98 |
| Desktop | Zoom | 5.20 | 12.76 | 501 | 144 | 42 | 102 |
| Desktop | Island | 8.12 | 9.54 | 390 | 231 | 67 | 76 |

Across the five paths, using total intervals divided by elapsed seconds, desktop FPS went from 11.60 to 9.64 in the first run and 7.51 to 11.03 in the second. Touch FPS went from 16.90 to 5.30 and 6.92 to 5.37, respectively.

### Touch only, candidate first

When tested first, the candidate ran faster on three of five touch paths. Pooled touch FPS went from 12.16 to 13.89. The touch profile was slower in all three comparisons for combined movement and rotation. The table lists the original build first.

| View | Path | Before FPS | After FPS | Before p95 ms | After p95 ms | Intervals before | Intervals after |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Touch | Combined | 12.92 | 12.31 | 135 | 150 | 104 | 98 |
| Touch | Walk | 15.06 | 16.92 | 124 | 115 | 120 | 135 |
| Touch | Orbit | 15.83 | 14.99 | 96 | 147 | 126 | 120 |
| Touch | Zoom | 10.68 | 13.15 | 167 | 135 | 85 | 104 |
| Touch | Island | 6.30 | 12.05 | 342 | 165 | 50 | 96 |

Host load varied substantially. The intermediate build with rendering changes alone reached 14.71 desktop and 12.48 touch FPS on the combined path. These software measurements establish the reduction in drawing work and the cost of the isolated camera checks. They do not establish a consistent gain in live FPS.

## Camera obstruction checks

The camera now tests the finite eye-to-subject segment directly. Signed triangle tests avoid normalising each probe and constructing a hit point. They accept either face of a thin leaf and exclude a hit exactly at the player. The same damping and bounded reversal still apply.

The paired renderer measurements above preceded this CPU-only refinement, which runs outside the measured drawing stages. Both live candidate runs include it. The CPU check held the scene constant and swapped only the solver. Across four fixtures it alternated which solver went first and compared the output of every step. The table uses milliseconds.

| Obstacle | Median before | Median after | p99 before | p99 after | Faster updates per 960 frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Palm | 0.0145 | 0.0123 | 2.2870 | 2.3344 | 783 |
| Lighthouse | 0.0165 | 0.0148 | 1.4458 | 1.7477 | 769 |
| Cottage | 0.0891 | 0.0813 | 1.5216 | 0.8814 | 711 |
| Mill | 0.0368 | 0.0322 | 1.3081 | 1.3830 | 809 |

## Visual and functional checks

Across 30 matched screenshots at five zoom settings and three headings per profile, the largest mean absolute RGB difference was 0.0104 on a 0–255 scale. At most 0.0487% of pixels changed by more than eight levels in any channel.

The palm returned upright in both controlled replays. These tests simulated display rates independently of live rendering speed. The desktop replay ran at 60 Hz and the touch replay at 30 Hz. High and Eco retained at least 89.4% and 95.1% of visible player coverage in 25 poses each. The vertex check covered 117,249 positions across 116 meshes, including fruit and sails.

The tests check harvest state, changes of detail, roots during rotation, the camera endpoint, 8,192 random segment comparisons, all 15 families, the rotating mill, depth replay, keyboard and touch input, zoom, island return and the world-space paper pattern.

## Reproduction

Use a checkout of the starting revision and the candidate on two different local origins. Set `ISLAND_BASE_URL` to the former and `ISLAND_URL` to the latter. Set `ISLAND_REFERENCE_CHECKOUT` to the trusted starting checkout. Use Node and Playwright. The image comparison also needs Pillow.

```sh
npm test
node tests/lantern/bend-cost.mjs
export ISLAND_BROWSER=webkit
SCENES="orbit zoom chart walk tour" python tests/lantern/camera_cost.py
SCENES="tour walk orbit zoom chart" SECONDS_PER_SCENE=8 python tests/lantern/profile.py
python tests/lantern/compare_art.py
python tests/lantern/glide.py
python tests/lantern/sightline.py
ISLAND_BROWSER=chromium python tests/lantern/root-render.py
```

Run the live profiler with the starting origin as `ISLAND_URL` for its baseline, then with the candidate. Use `DEVICES="desktop mobile"` for the first comparison and `DEVICES="mobile desktop"` for the second. The third comparison ran the candidate first with `DEVICES=mobile`. The sandbox set `LIBGL_ALWAYS_SOFTWARE=1` and `LP_NUM_THREADS=3` on four logical CPUs. Use an unforced browser with a real GPU to assess desktop and mobile release targets. The software runs here do not establish hardware performance.
