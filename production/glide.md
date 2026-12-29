# Direct damping for adaptive leaning

December 29, 2026 · Baseline `cf82357` · Nexus (Monarch) 0.0.9 branch at `c4820cd`

The camera still checks the actual triangles between the lens and 21 points on the farmer. A working direction stays in use while it faces the camera and clears those points. Scenery can briefly pass in front of the farmer as the view changes. Roots stay planted and the foreground remains opaque.

[Occlusion.nexus](../src/lantern/factories/Occlusion.nexus) sets a damping rate of 4.5 per second. On each draw the [solver](../src/lantern/sightline.js) moves the displayed tilt directly toward the current target. Both components use the same fraction of the remaining difference. Changing direction takes effect on that draw. Clearing the view immediately sets the target to upright. There is no intermediate pose, stored velocity or release timer.

The normal blend is `1 − exp(−4.5 × deltaSeconds)`. To keep a large reversal smooth, the tilt vector can travel at most 1.1 units per second. If the speed falls below this limit during a frame, the remaining time uses exponential damping. A late frame advances at most 1/30 second, so sustained low frame rates can stretch a transition. Reduced Motion still applies the target immediately.

A distant canopy keeps its bending shader until the last tilt settles. If 16 roots already occupy the shader, the next starts upright when a slot opens. The same motion also controls the extra camera pitch for walls.

## Measured motion

The [WebKit replay](../tests/lantern/glide.py) drew the same palm and attached coconuts at 159 controlled steps per layout, including a 310 ms delay while crossing the sightline. Numbers are the largest changes in the up vector between consecutive draws in degrees. The replay reads the hinge sent to WebGL and checks draw errors, opaque materials, paired roots and final rest.

| Part of route | Desktop before | Desktop after | Portrait before | Portrait after |
|---|---:|---:|---:|---:|
| Approach | 3.31° | 2.29° | 2.89° | 2.18° |
| Crossing and reversal | 2.84° | 2.55° | 2.87° | 2.48° |
| Island round trip | 2.70° | 2.65° | 3.06° | 2.49° |
| Final release | 2.75° | 2.32° | 2.69° | 2.25° |

In both layouts, the palm began to straighten on the first clear draw and returned exactly upright. The replay checks for motion on that first draw and limits changes to 2.9° per step on this route.

The [factory regression](../tests/lantern/glide.mjs) runs inside `npm test`. At a controlled 30 Hz, the largest steps during walking, orbit, zoom and combined motion were 2.17°, 2.14°, 2.77° and 2.39°. A fixed palm trajectory matched at the sampled times at 30, 60 and 120 Hz. The tests cover all 15 eligible mesh families, a queued palm, a first-frame reversal, zero elapsed time, Reduced Motion and a late draw.

## Browser checks

Chromium passed 25 High and 25 Eco poses with at least 91.6% and 91.1% of the isolated farmer visible respectively after clearance. These are settled poses. A passing crown can cover more of the farmer during motion. Keyboard, pointer, two simultaneous touches, opening flight, map return, cached depth and repeated quality switches passed.

These controlled step sizes measure animation continuity. The [previous build](https://github.com/LuminaryLabs-Publish/MyCozyIsland/blob/cf823579ed19ff346664a97278ccb6e1e5f5494d/production/glide.md) includes software frame timings. Physical desktop and mobile frame rates remain unverified.

To replay, run `npm test`, serve the repository root on port 8044 and use Python with Playwright and its browsers installed.

```sh
ISLAND_BROWSER=webkit python tests/lantern/glide.py
python tests/lantern/sightline.py
python tests/lantern/movement.py
python tests/lantern/flight.py
python tests/lantern/retained.py
ISLAND_BROWSER=webkit SCENES=tour SECONDS_PER_SCENE=6 python tests/lantern/profile.py
```
