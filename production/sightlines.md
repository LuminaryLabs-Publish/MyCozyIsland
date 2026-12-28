# The view from the garden

[Play the island](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Earlier island views](atlas.md)

From the first garden bed, press **0** for the walking view. Drag until the palm is between you and the farmer, then zoom in. The fronds should part above the hat. Follow a mark on the ground or cottage wall as you turn.

| Walking view | Turning past a palm | Close view through the same palm |
| --- | --- | --- |
| ![Garden](art/sight-garden.jpg) | ![Fronds opening around the farmer](art/sight-palm.jpg) | ![Close view](art/sight-close.jpg) |

These are browser captures at 960 × 600 with High detail and reduced motion. The [camera factory](../src/lantern/factories/Camera.nexus) sets the lens angle independently of distance. Pitch is measured down from horizontal.

| View | Pitch | Desktop distance | Portrait distance |
| --- | ---: | ---: | ---: |
| Close | 25° | 4.21 m | 5.08 m |
| Walk | 39° | 11.03 m | 13.41 m |
| Explore | 52° | 30.11 m | 39.47 m |
| Island | 69° | Fits island | Fits island |

The camera can rise over slopes. The title, fishing and ending shots keep their own framing.

## What moves

1. The [final paint pass](../src/lantern/paper.js) uses the game camera and the depth buffer to reconstruct each surface point. Two angled texture projections cover horizontal and vertical surfaces. Fine and broad paper patterns repeat every 5.6 and 52 metres. Distance blends their contributions without moving their coordinates. Sky grain follows viewing direction. The interface retains its own paper.
2. The [sightline](../src/lantern/lens.js) runs from the farmer to the actual eye position. Projecting the upper part of an obstacle onto a plane perpendicular to this line gives a continuous outward direction. A rigid rotation leaves each base planted. The [factory](../src/lantern/factories/Occlusion.nexus) limits camera-driven tilt to 8° for trees, 4° for stalls, 9° for brush and 5° for the mill and lighthouse. Wind and authored trunk curves are independent.
3. When the camera passes through foliage, the cutaway widens toward the upper leaves. A range check on the interpolated part identifier prevents stray pixels at close range. Collision, picking, saves and movement rules are unchanged.

## Verification

Run `npm test` from the project root. In a second terminal, start `python -m http.server 8044` from the same root. Run `python tests/lantern/registration.py`, then the adjacent `flight.py`, `movement.py` and `retained.py` with Playwright and Chromium. Set `ISLAND_URL` if the server is on a different port.

The WebGL test moves the camera over a blank plane and compares corresponding red-channel bytes. Lower error at a world point means the pattern followed the surface. The separate screen comparison catches a flat fill or a fixed overlay.

| Test | Mean difference at same world point | At same screen pixel |
| --- | ---: | ---: |
| Ground slide | 0.000 | 9.729 |
| Wall slide | 0.000 | 9.634 |
| Half-turn | 0.000 | 9.698 |
| 3× zoom | 0.002 | 9.564 |

The original build failed all four comparisons. A separate tilted leaf check reproduced the close-up speckling before the cutaway correction. Afterward, the near leaf left zero changed bytes while a farther leaf remained visible.

The camera suite checked 2,928 poses, 120 map headings and 128,000 terrain sightlines. The browser checks covered the garden arrival, map return, cottage, gestures, movement and retained scene. Chromium used software WebGL. The phone viewport emulates size and input. [Physical device performance](world-cost.md) remains unverified.
