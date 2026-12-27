# Walking and camera rotation

[Play with frame statistics](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1) and open Settings → Frame rate after moving. Walking, turning, and simultaneous movement have separate readings. Each shows the mean rate, 95th percentile interval and sample count. The meter keeps up to 600 recent gameplay intervals locally. Pauses do not add time. A resize or a change of detail starts fresh.

**Hardware targets remain open.** Desktop has 16.67 ms per draw at 60 fps. Touch has 33.33 ms at 30 fps. The sandbox exposed no hardware graphics device. The Linux WebKit results below include software rendering and competing host load. They measure the gap between application draws. Actual display presentation and phone thermal behavior need device measurements.

## Five changes

1. The walker follows the same checked grid segments at bends. Straight segments no longer stop at every 32 cm grid point. The renderer interpolates position and stride between Nexus steps. Gameplay and contact checks continue to use the current 60 Hz simulation.
2. The camera rotates the eye and aim about the same pivot before smoothing travel. Mouse and touch drags stay attached to their original pointer. Returning a drag to its start no longer sends a walk command.
3. Automatic and Eco keep the farmer and tools in a separate 128 × 128 depth map aligned to the sunlight. An idle turn reuses that depth. The 1024 × 1024 island map still responds to world changes. High keeps its original shadow filter.
4. Only visible terrain clusters and decorative instances enter the camera pass. Offscreen shadow casters remain available to the light. Buildings and foliage keep their sight openings. Ground contacts share a draw. The sky uses the same chalk and sun shading on a far plane.
5. Automatic responds to sustained movement overload after eight draws. A fast stationary background cannot promote a costly scene. Uneven presentation intervals on 75 Hz panels no longer force a downgrade when the average meets the target.

## Measurements

One foreground tab, sound off, motion on, Automatic, about ten seconds per condition following warmup. The desktop viewport is 1280 × 720 at 1×. The phone viewport is 390 × 844 at 2× with touch emulation. The benchmark logs wall time, distance, yaw, geometry, calls and shadow updates without taking pictures. No measured movement frame reused the standing background.

### Runtime 9bfc0a5

| View | Input | Mean fps | p95 interval | Triangles per draw | Calls per draw | Island shadow refresh |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | Walk | 5.81 | 250 ms | 75,103 | 78 | 10% |
| Desktop | Turn | 6.44 | 309 ms | 61,717 | 66 | 9% |
| Desktop | Both | 5.30 | 255 ms | 73,692 | 75 | 11% |
| Phone size | Walk | 6.55 | 234 ms | 51,411 | 57 | 9% |
| Phone size | Turn | 5.43 | 253 ms | 44,299 | 49 | 11% |
| Phone size | Both | 6.24 | 297 ms | 53,785 | 57 | 10% |

The rotation-first repeat starts in the garden. On the phone viewport the original drew 6.80 fps with a 221 ms p95 interval. This release drew 5.43 fps with a 253 ms p95 interval. Submitted triangles averaged 57,081 and 44,299 respectively.

### First comparison

These paired runs used the same input order of walk, turn, then both. The figures compare 8b03eae with rendering checkpoint 4818ea9. The phone turn alone slowed down despite a lighter draw. This prompted the idle shadow change and repeat above. Timings vary with shared load, and elapsed movement can leave the farmer at slightly different viewpoints. The final run used a different scene order to isolate the starting camera.

| View | Input | Mean fps before → after | p95 ms before → after | Triangles before → after | Calls before → after |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop | Walk | 3.21 → 9.30 | 420 → 173 | 137,501 → 89,764 | 129 → 87 |
| Desktop | Turn | 4.91 → 7.13 | 318 → 240 | 69,649 → 61,462 | 70 → 64 |
| Desktop | Both | 4.03 → 8.14 | 349 → 250 | 115,240 → 62,805 | 101 → 66 |
| Phone size | Walk | 4.85 → 8.56 | 668 → 223 | 112,569 → 57,855 | 96 → 62 |
| Phone size | Turn | 9.26 → 7.97 | 278 → 344 | 55,630 → 41,737 | 52 → 47 |
| Phone size | Both | 4.44 → 8.99 | 685 → 229 | 109,165 → 47,942 | 89 → 53 |

### Matched angles

A separate check alternated which build drew first at 80 identical phone-size angles, nine degrees apart. Each draw ended with a one-pixel read to force graphics completion. This includes the cost of synchronization, so the timings below are separate from the real-time samples. The view used the compact scene at 331 × 718 with motion reduction enabled.

| Metric | 8b03eae | 9bfc0a5 |
| --- | ---: | ---: |
| Mean submitted triangles | 54,106 | 39,509 |
| Median synchronized draw | 132 ms | 136 ms |
| 95th percentile | 225 ms | 200 ms |

The median difference within an angle pair was zero. Fewer triangles and a shorter long-frame tail did not produce a consistent rotation speedup on the software renderer. A separate experiment caching the paper texture slowed the initial touch run and required another full-resolution texture. Computing a separate lower-resolution outline mask also failed to improve the median on the matched turn test. Neither experiment shipped.

## Visual and input checks

A separate controlled test compared 14 matched WebKit captures from 8b03eae and 4818ea9 at 960 × 600 and 390 × 844. The garden, Eco, walking, three directions and restored High views scored 0.9933 to 0.9996 on the structural similarity scale. The last timing change affects the frequency of idle shadow updates. The live canvas test checks that rotation invalidates the background while leaving stationary depth intact. The paper texture, crayon marks, contact shadows and ink edges remain enabled across every tier.

The automated checks cover 96 terrain views, instance restoration, 980 hand and line contacts, all 33 destinations, every dish, the lantern ending, save and reload, and nine viewport sizes in the menu and game. Browser input checks include simultaneous walking and turning, two touch contacts with independent release, mouse drags, gamepad, zoom, pause, and resuming.

## Reproduction

Run `npm test`, then `npm run serve`. From a second terminal with Playwright and WebKit installed, run the following against the local site.

```sh
export ISLAND_URL=http://127.0.0.1:8080/
export ISLAND_BROWSER=webkit
export SECONDS_PER_SCENE=10
DEVICES="mobile desktop" SCENES="orbit walk combined" python tests/lantern/profile.py
python tests/lantern/retained.py
python tests/lantern/timing.py
python tests/lantern/movement.py
ISLAND_BROWSER=chromium python tests/lantern/movement.py
```

The [measurement samples](motion-samples.json) include draw intervals, distances, angles, buffer sizes and shadow refresh counts. For hardware acceptance, run the game in a foreground browser on a real desktop and phone. Record the browser, device, resolution and quality setting with each movement reading. Check the browser presentation trace for dropped frames and repeat after sustained play.
