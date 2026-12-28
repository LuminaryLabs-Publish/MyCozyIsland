# How much does the moving island cost?

[Play the island](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Game revision](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/b3c197ae26771da127e0bf247ffe0888d42cb0eb) · [Baseline](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/111cc7e8e2356d60c86be5dfe74b20aec3265d7d) · [Measured samples](world-cost-samples.json) · [Previous test](motion-island.md)

**The sandbox missed 60 FPS desktop and 30 FPS mobile. Physical hardware remains unverified.** The sandbox rendered on the CPU through Mesa Lavapipe in Chromium 143. The mobile run emulated a touch display. Two live-input runs per revision used the same test browser and Automatic settings on each viewport. The host was shared, with substantial timing variation between runs.

## World drawing at matched poses

The [paired test](../tests/lantern/camera_cost.py) alternates which build draws first at each of 24 angles. Each pair must have the same projected camera distance and offscreen dimensions. The zoom sweep travels from the closest view through the chart and back as the camera rotates. A one-pixel readback after each pass makes the browser finish the work. Times below are medians for the 3D world, including this wait. They exclude the final full-screen paper pass. Triangle counts include all draws submitted for a frame.

| View | Route | Before triangles | After triangles | Before ms | After ms | Faster poses |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | Walking-distance orbit | 62,692 | 53,052 | 116.05 | 107.95 | 14/24 |
| Desktop | Zoom sweep | 69,635 | 54,247 | 103.55 | 87.20 | 18/24 |
| Desktop | Orbit at map height | 80,121 | 49,261 | 162.45 | 118.80 | 18/24 |
| Phone size | Walking-distance orbit | 36,723 | 29,510 | 79.65 | 64.40 | 13/24 |
| Phone size | Zoom sweep | 50,600 | 36,431 | 95.05 | 96.55 | 14/24 |
| Phone size | Orbit at map height | 80,121 | 49,261 | 149.00 | 118.95 | 19/24 |

World draw times fell in five of six comparisons. Desktop medians fell 7.0% for the walking orbit, 15.8% for zoom and 26.9% for the map. In the touch viewport the orbit and map fell 19.1% and 20.2%. Zoom went from 95.05 to 96.55 ms, a 1.6% increase despite 14 faster individual poses. This is a single set of measurements on a heavily loaded shared host. A comparison that close is inconclusive.

## Continuous input

The [input profiler](../tests/lantern/profile.py) uses browser time with no readbacks, captures or clock substitutions. It measures the intervals between submitted frames after warming the game. The run requests eight seconds per action. Actual intervals, motion ranges and sample counts are in the JSON. The profiles used a 1280 × 720 desktop viewport at pixel ratio 1 and a 390 × 844 touch viewport at pixel ratio 2. Both resolutions used the same budgets as the baseline. No measured movement frame used the stationary image cache.

| View | Input | Old 1 FPS | New 1 FPS | Old 2 FPS | New 2 FPS | New 2 p95 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | Walking-distance orbit | 20.58 | 9.05 | 13.78 | 15.73 | 161.3 |
| Desktop | Zoom sweep | 15.68 | 9.41 | 8.23 | 17.86 | 117.3 |
| Desktop | Walk, rotate and zoom | 12.16 | 5.97 | 8.82 | 15.40 | 135.0 |
| Phone size | Walking-distance orbit | 25.87 | 16.75 | 26.81 | 24.50 | 67.6 |
| Phone size | Zoom sweep | 18.63 | 15.04 | 18.81 | 22.98 | 110.5 |
| Phone size | Walk, rotate and zoom | 17.41 | 14.89 | 15.49 | 9.05 | 307.6 |

Columns follow measurement order. Old 1 was taken at the start of work. New 1, Old 2 and New 2 ran consecutively after the controlled comparisons. The host load changed substantially during those runs, so both samples are shown for each build. Real-time differences across these separate sessions cannot establish the speedup a player will get on their own GPU.

The most persistent problem was combined input on the phone viewport. The new build was slower on this task in both comparisons. In the second test the p95 interval reached 307.6 ms. Isolating this case on a physical phone is the next priority.

An interval of 16.7 ms is one frame at 60 FPS, and 33.3 ms is one frame at 30 FPS. The p95 column shows the slow end of the distribution. The hardware gate remains open until a physical GPU and phone sustain the target through both input and camera transitions.

## Keeping the illustrated look

- The chart mesh preserves the 949 shoreline edges and reduces compact terrain from 24,085 to 14,907 triangles. The sea skips 38.56% of the area within the survey square where the entire block lies beneath solid ground. Water still covers the pond, harbor, sand and horizon.
- All tree positions remain. The compact landscape uses 20,650 triangles at map height, down from 31,800. Five new distant Nexus meshes retain the cottage roof, lighthouse bands, windmill spindle, sails, hull and shell coloring. Separate entry and exit distances prevent small camera movements from switching models back and forth.
- Walking-distance geometry spends fewer triangles on fine hat stitching, palm ribs and soil. The close farmer, contact points, tools and UI remain. The pressure shader uses a cheaper color conversion. High retains the original transfer and original map terrain. Grain, depth contours, brush pigment, moving water and shadows are still present.
- The visual review compared 12 identical poses at 960 × 540 and 390 × 844 with a controlled clock and reduced motion. Across 24 JPEG pairs the median mean absolute channel change was 1.54 on a 0–255 scale, with a maximum of 3.53. Geometry and silhouette differences are expected at reduced detail. These comparisons check one set of poses and cannot rule out every transition artifact.

## Reproduce

Serve the baseline on localhost port 8045 and the candidate on port 8044. With Playwright installed, run from the candidate root. The default browser uses SwiftShader. The measurements above additionally used the sandbox's Vulkan software driver. For a real GPU, set `ISLAND_NATIVE=1` on a machine with a display. The input profiler rejects known software renderers in native mode.

```sh
npm test
ISLAND_BASE_URL=http://127.0.0.1:8045/ python3 tests/lantern/camera_cost.py
SCENES="orbit zoom tour" SECONDS_PER_SCENE=8 python3 tests/lantern/profile.py
ISLAND_URL=http://127.0.0.1:8045/ SCENES="orbit zoom tour" SECONDS_PER_SCENE=8 python3 tests/lantern/profile.py
```

On a phone, use the [opt-in timing screen](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1). Walk from the garden past the cottage, turn through the palms and pinch out to the whole island and back. Repeat after two minutes of play. Open Settings and check the per-action frame times, selected detail and actual scene dimensions.
