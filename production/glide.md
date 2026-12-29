# Adaptive leaning through a crossing

December 29, 2026 · Baseline `c15ff71` · Nexus (Monarch) 0.0.9 branch at `c4820cd`

The camera still checks the actual triangles between the lens and 21 points on the farmer. A working direction stays in use while it faces the camera and clears those points. Scenery can briefly pass in front of the farmer as the view changes. Roots stay planted and the foreground remains opaque.

[Occlusion.nexus](../src/lantern/factories/Occlusion.nexus) sets the speed of the target. It takes 0.36 seconds for the target to travel from upright to the maximum lean. The visible mesh follows with a damped spring that carries velocity through a reversal. After clearance, a 0.10 second hold leads into a softer return. A late draw advances at most 1/30 second of motion, so sustained low frame rates stretch the transition. Reduced Motion keeps the immediate pose.

A distant canopy keeps its bending shader until the last tilt settles. If 16 roots already occupy the shader, the next starts upright when a slot opens. The same motion also controls the extra camera pitch for walls.

## Measured motion

The [WebKit replay](../tests/lantern/glide.py) drew the same palm and attached coconuts at 159 controlled steps per layout, including a 310 ms delay while crossing the sightline. Numbers are the largest changes in the up vector between consecutive draws in degrees. The replay reads the hinge sent to WebGL and checks draw errors, opaque materials, paired roots and final rest.

| Part of route | Desktop before | Desktop after | Portrait before | Portrait after |
|---|---:|---:|---:|---:|
| Approach | 4.74° | 3.31° | 3.76° | 2.89° |
| Crossing and reversal | 8.70° | 2.84° | 7.37° | 2.87° |
| Island round trip | 4.98° | 2.70° | 4.11° | 3.06° |
| Final release | 1.87° | 2.75° | 2.68° | 2.69° |

The release segment starts with a different pose and velocity after the island trip. Its peak step increased. Both new traces reached exactly upright and stayed within 3.32° per draw over the full route.

The [factory regression](../tests/lantern/glide.mjs) runs inside `npm test`. At a controlled 30 Hz, peak step during walking fell from 4.50° to 3.23°, orbit from 4.57° to 2.12°, zoom from 4.74° to 3.16° and combined motion from 5.69° to 2.65°. It also covers 60 and 120 Hz, a stationary view, all 15 eligible mesh families and the first waiting palm.

## Browser checks

Chromium passed 25 High and 25 Eco poses with at least 91.6% and 91.1% of the isolated farmer visible respectively after clearance. These are settled poses. A passing crown can cover more of the farmer during motion. Keyboard, pointer, two simultaneous touches, opening flight, map return, cached depth and repeated quality switches passed.

A separate live WebKit 26.5 tour used the software renderer with automatic quality. Both layouts covered zoom 0.42 through 7 while walking and turning. The 1280 × 720 run covered 18.05 m at 6.04 FPS and the 390 × 844 touch layout covered 25.69 m at 8.01 FPS. Neither establishes hardware performance at 60 or 30 FPS.

To replay, run `npm test`, serve the repository root on port 8044 and use Python with Playwright and its browsers installed.

```sh
ISLAND_BROWSER=webkit python tests/lantern/glide.py
python tests/lantern/sightline.py
python tests/lantern/movement.py
python tests/lantern/flight.py
python tests/lantern/retained.py
ISLAND_BROWSER=webkit SCENES=tour SECONDS_PER_SCENE=6 python tests/lantern/profile.py
```
