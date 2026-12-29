# Root bending

My Cozy Island · Monarch 0.0.9 · 2026-12-29

## Shape and motion

[Model.nexus](../src/lantern/factories/Model.nexus) sets three values for each family. The first two are the fixed height and the flexible span in local metres. The third selects whether cross sections turn with the stem. Broad clumps keep their sections level so that outer leaves stay above the ground.

The harvest palm holds its first 55 mm still. Over the following 1.05 m, each ring turns progressively farther. The integral of smoothstep gives its displacement. The fronds and coconuts then travel together. The mill carries its turning sails and the lighthouse carries its lamp, beam and halo.

The sightline solver checks upright geometry for an obstruction and tests candidates against the curved triangles. Only the portion below a rigid crown needs a correction in the crown's frame. A separate triangle index keeps the original draw order. For a blocked building, a verified clear pitch can skip a new directional search.

One direct, time-based blend moves the displayed bend toward the current target, including a return to zero. The speed and frame limits stay in [Occlusion.nexus](../src/lantern/factories/Occlusion.nexus). The camera can briefly lose sight of the farmer as objects pass. No cutout, transparency or through-wall redraw is used. Collision, navigation and the baked ground shadows stay at the original planting.

## Reproduction

Run `npm test` for the factory, travel, geometry, timing and save checks. Run `node tests/lantern/bend-cost.mjs` separately for solver time in milliseconds. This run sampled 240 changing poses per fixture after 20 warmup frames. The [current comparison](motion-cost.md) uses four measured repeats after one warmup route.

For browser checks, serve the checkout on localhost and set `ISLAND_URL` to that origin. Use Python Playwright with Chromium or WebKit under `tests/lantern`.

| Check | Coverage |
| --- | --- |
| `roots.mjs` via `atlas.mjs` | One palm first, then 15 families, 35 variants and 98 distinct detail meshes |
| `root-render.py` | Chromium WebGL2 transform feedback on 116,323 vertices across 112 meshes including fruit and rotor. Maximum CPU to shader position error below 0.000001 m |
| `sightline.py` | 25 rendered poses per mode. Minimum visible farmer coverage 89.4% High and 95.1% Eco |
| `glide.mjs` via `atlas.mjs` | All families at 60 and 30 Hz. Palm motion, reversals, late frames and settling at 120 Hz too |
| `movement.py`, `flight.py`, `retained.py`, `registration.py` | Keyboard, touch, turns, zoom, island return, cached depth, quality changes and world-space paper |
| `budget.mjs` | Mesh attributes and indices total 5,562,420 bytes High and 3,345,564 bytes Eco |

## Frame checks

Controlled WebKit replays with `glide.py` completed 318 desktop updates at 60 Hz and 159 touch updates at 30 Hz. Both returned upright after a crossing, direction reversal and island round trip. The largest single steps were 1.70° and 2.56° including a forced 310 ms delay.

In a separate CPU test, the 95th percentile for one solver update was 1.11 ms for a palm, 0.89 ms for a lighthouse, 1.30 ms for a cottage and 0.34 ms for a mill. These measurements exclude rendering.

The sandbox missed both live frame targets. There was no GPU device. WebKit 26.5 used software rendering with automatic quality. The table uses foreground runs without another test browser active. Each scene ran for about eight seconds using `profile.py`. Desktop used 1280 × 720 at 1×. The touch viewport used 390 × 844 at 2×.

| Path | Desktop FPS | p95 ms | Touch FPS | p95 ms |
| --- | ---: | ---: | ---: | ---: |
| Combined | 6.39 | 436 | 2.73 | 645 |
| Walk | 6.05 | 316 | 2.01 | 1391 |
| Orbit | 4.04 | 724 | 2.60 | 1186 |
| Zoom | 4.81 | 653 | 3.31 | 753 |
| Island | 10.36 | 185 | 5.82 | 383 |

The previous build reached 7.15 and 3.58 FPS on the combined path in this sandbox. The new samples were slower. Single short runs on a shared CPU cannot isolate the cost of the change. Recheck on graphics hardware before claiming 60 FPS desktop or 30 FPS mobile.
