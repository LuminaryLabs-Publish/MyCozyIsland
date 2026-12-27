# My Cozy Island · Paper edition in motion

[Play the island](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Previous measurements](motion.md) · [Source before this pass](https://github.com/LuminaryLabs-Publish/MyCozyIsland/tree/2cdb6ec568331c6a7130ce2530f0272d0aaad461)

**The 60 fps desktop and 30 fps phone targets remain open.** These results cover the Nexus 0.0.7 game and the default Automatic setting. The Linux sandbox had no hardware graphics device. The browser's renderer label alone cannot identify physical hardware. Its software-rendered draws missed both budgets. A phone-shaped window tests layout and rendering costs. It cannot qualify a phone's GPU, input latency, battery or thermal behaviour.

## Eight phases

| Phase | Change | How to check it |
| --- | --- | --- |
| 1. Measure | Separate route setup, search, simulation, storage, buffer updates, depth, scene and paper. Record p95, p99 and long intervals by activity. | Compare the same seed and angles. Keep diagnostic readbacks out of the real-time run. |
| 2. Navigation | Cache the Atoll's walkable links and reuse an indexed A* queue. Check each approach against the actual shoreline, trunk and pier. Intersect taps with the height field. | A replacement tap or manual input cancels a pending route. On title frames with at least 3 ms of headroom, prepare up to 32 nodes. Starting play discards unfinished work. The normal advance has a 64-node cap and a soft 0.8 ms deadline checked every four expansions. |
| 3. Motion | Preserve the 60 Hz simulation, interpolate travel and retain the pivot while turning. Damp height separately, sample right-stick input and anchor feet during a stride. | Zoom in and out, reverse direction, orbit on the move, lift the turning finger and keep walking. |
| 4. Drawing | Keep the terrain index buffer resident. Draw contiguous visible rows and reuse bed instances grouped by appearance. | Check visible coverage, transferred bytes, draw count, shadow validity and restoration after changing detail. |
| 5. Light and water | Keep the farmer's separate shadow, invalidate scenery shadows on change, simplify distant highlights under pressure and suppress glare around the float. Automatic has a lower emergency world resolution. | Preserve the output canvas, paper grain, ink, hand marks and full-resolution HUD. Automatic can soften distant objects. High and Eco remain selectable. |
| 6. Art and UI | Refine factory leaves, ribs, soil lips, pier grain, lighthouse details and highlights. Mark the nearest bed, wet and ripe states. Highlight harvest and reel actions. | Check the 4 × 3 map, seed packets, current bed, live ingredients and focus. The duplicate fishing notice is now announced without obscuring the water. |
| 7. Continuity | Initialise the selected profile once, upload the common paper stock and warm the garden on the title draw. Reuse effect storage and audio channels. Update prompts only when their state changes. Skip duplicate save writes. | Preserve version 1 saves, backup recovery, stale-tab protection, session-only fallback, restart confirmation and all supper rewards. |
| 8. Release | Run from a clean staged archive. Compare the Pages package with tracked source. Keep test instrumentation outside ordinary play. | Check the existing validation and deployment jobs, compare published resources and play the public game. No workflow edits. |

## Five reviews

1. **Arrival.** Open the title, start, pause, resume and swap detail. Check the menu and HUD at nine sizes from 320 × 568 through 1920 × 1080, including landscape. The first layout test omitted the minimum size check. The corrected test verifies the main controls at 48 CSS pixels or larger.
2. **Garden.** Till, plant, water, change packets and wait. Confirm taro remains taro when coconut is selected, timers pause, and two taro are credited once. Both profiles passed checks for 62 factory variants across 35 families. The suite also covered 96 terrain views, 980 hand and line contacts, 103 planted foot samples and 66 tool strikes.
3. **Travel and fishing.** Exercise 1,122 origin and destination combinations including all 33 sites. Revisit the tight cottage and palm gap. Check both zoom limits, pointer capture, controller release, cancel and retry a pier journey, miss, catch and reload. A separate Chromium replay verified two independent touch contacts. The full Chromium run stalled after single-pointer checks. WebKit covered the complete keyboard and touch-layout suite.
4. **Homecoming.** Gather coconuts, fish and shells. Cook, relight the tower, watch the return, resume, reload and restart. Engine tests cover all four dishes. Browser checks cover the first supper through free play. Recheck reset cancellation, backup saves, competing tabs, overlapping feedback effects and 100 audio cycles. Speaker quality was not graded.
5. **Endurance and recovery.** Two accelerated sessions each advanced 82,800 real Nexus ticks over 23 simulated minutes. The 60 and 30 Hz schedules issued 82,800 and 41,400 virtual presentations. Both saved and reopened exactly. These checks validate game time and state. They do not measure sustained rendering.


## Frame intervals

[Recorded samples](upgrade-samples.json) include three viewport sizes, automatic detail, software WebKit and approximately ten seconds per condition after startup. The browser harness times successive application draws. It uses no screenshots, forced clock or readback during these measurements. In this run the rendering code was a0729ed. The follow-up only prepares the navigation cache on the title screen. All active-play camera, drawing and quality paths stayed the same.

| CSS viewport | Activity | Mean fps | p95 ms | p99 ms | Over 1½ periods | World pixels |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 at 2× | Turn | 3.04 | 572 | 586 | 30 / 30 | 278 × 602 |
| 390 × 844 at 2× | Walk | 2.66 | 685 | 687 | 26 / 26 | 278 × 602 |
| 390 × 844 at 2× | Both | 2.81 | 589 | 604 | 27 / 27 | 278 × 602 |
| 1280 × 720 at 1× | Turn | 3.42 | 565 | 587 | 33 / 33 | 640 × 360 |
| 1280 × 720 at 1× | Walk | 4.24 | 362 | 401 | 42 / 42 | 640 × 360 |
| 1280 × 720 at 1× | Both | 4.11 | 363 | 441 | 40 / 40 | 640 × 360 |
| 1920 × 1080 at 1× | Turn | 2.77 | 670 | 766 | 27 / 27 | 856 × 481 |
| 1920 × 1080 at 1× | Walk | 2.43 | 900 | 1384 | 25 / 25 | 856 × 481 |
| 1920 × 1080 at 1× | Both | 2.76 | 725 | 891 | 27 / 27 | 856 × 481 |

All conditions missed the frame budgets. The [previous separate run](motion.md) reported 5.30 fps desktop and 6.24 fps phone size for combined motion. Host load, render resolution and the resulting camera samples varied. Single keydown-to-submission times in the data cannot establish physical input-to-display latency.

## Matched turn and costs

Two copies of the island alternated draw order in one 390 × 844 browser at 40 matching angles. The same clock and seed drove both, with a blocking pixel read after each draw. The old world buffer was 331 pixels wide. The new emergency tier used 278. This compares real Automatic choices, including lower scene resolution. The paper and controls retain their output sizes.

| Synchronized camera draw | Before | Candidate |
| --- | ---: | ---: |
| Median | 113.0 ms | 99.0 ms |
| p95 | 207.0 ms | 195.0 ms |
| Mean | 128.1 ms | 108.5 ms |
| Mean triangles | 38,975 | 37,171 |

The candidate finished sooner at 27 of 40 angles. Separately, the 24-angle stage probe measured **32,385 → 1,397 bytes per turn draw** in buffer updates (95.7% less). Calls averaged 43.8 → 41.5. Full mesh storage fell from 5,149,776 to 4,322,316 bytes. Eco fell from 3,797,928 to 3,154,716.

Hardware timer queries were unavailable. The probe below waits for each graphics stage and includes driver and readback time. The actor column is the separate depth tile. The world column includes scenery shadows when refreshed. All test switches are local to the isolated test page.

| Probe | World ms | Actor ms | Paper ms | Remaining ms |
| --- | ---: | ---: | ---: | ---: |
| Turn | 104.62 | 0.00 | 35.50 | 1.42 |
| Sea hidden | 84.12 | 0.00 | 33.83 | 1.12 |
| Force shadow | 175.25 | 16.29 | 39.62 | 7.75 |
| Walk and turn | 127.38 | 11.75 | 25.25 | 2.08 |
| Turn | 98.50 | 0.00 | 24.88 | 1.75 |
| No reflections | 72.04 | 0.00 | 22.04 | 0.96 |
| No foam | 58.38 | 0.00 | 18.04 | 1.62 |
| No aperture | 74.17 | 0.00 | 18.38 | 0.88 |
| Restored | 66.58 | 0.00 | 19.08 | 1.12 |

The second group compares water reflections, foam and foreground openings with the complete shader before and after the switches. Differences smaller than run-to-run variation are inconclusive. Production keeps all three effects.

## Navigation, simulation and storage

Isolated Node elapsed time in milliseconds. The first pass visits the 33 sites once. Reuse repeats those requests five times. The title case uses a fresh navigator after the initial run. Timings include scheduling and JavaScript compilation. Saving uses an in-memory storage adapter and excludes browser disk latency.

| Operation | Samples | Median | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial slice | 49 | 0.5806 | 3.1616 | 3.7422 | 3.7422 |
| Initial total cpu | 33 | 0.5894 | 4.1684 | 4.8934 | 4.8934 |
| Reused slice | 181 | 0.0312 | 0.0850 | 4.4345 | 7.2847 |
| Reused total cpu | 165 | 0.0316 | 0.1281 | 4.4402 | 7.3107 |
| Title slice | 48 | 0.0957 | 0.6403 | 0.9476 | 0.9476 |
| After title slice | 37 | 0.0281 | 0.1518 | 1.8953 | 1.8953 |
| After title total cpu | 33 | 0.0291 | 0.3960 | 1.9214 | 1.9214 |
| Moving tick | 3600 | 0.0062 | 0.0176 | 0.1226 | 2.4741 |
| Save | 300 | 0.0168 | 0.0632 | 0.2839 | 4.2326 |
| Unchanged save | 300 | 0.0064 | 0.0239 | 0.0762 | 15.9890 |

A search may span several draws. The node cap is fixed and the wall-time deadline is soft. Immediate Play skips any remaining preparation, so cold hitches remain possible.

## Reproduction and release decision

Start a local server with `npm run serve`. Use a second terminal and a Playwright installation. The following commands exercise the source without editing the game or player saves.

```sh
npm test
node tests/lantern/cpu.mjs
export ISLAND_URL=http://127.0.0.1:8080/
python tests/lantern/checkpoint.py
python tests/lantern/movement.py
python tests/lantern/costs.py
ISLAND_ISOLATE=1 python tests/lantern/costs.py
ISLAND_BROWSER=webkit DEVICES='mobile desktop fullhd' SCENES='orbit walk combined' SECONDS_PER_SCENE=10 python tests/lantern/profile.py
```

For an accelerated desktop, use installed Chrome in a visible window with hardware acceleration, check the actual graphics device and run the sustained profile. The default headless Chromium path explicitly uses SwiftShader.

```sh
ISLAND_NATIVE=1 DEVICES=fullhd RUNS=3 SECONDS_PER_SCENE=60 SUSTAIN_SECONDS=1200 python tests/lantern/profile.py
```

Keep the hardware gate open until those runs and equivalent physical midrange Android and iPhone tests pass. Record model, GPU, browser version, refresh rate, frame intervals, temperature and input-to-visible response. Test walking, turning and both together before and after 20 minutes. On a 60 Hz display the desktop goals are 60 fps, p95 ≤18 ms, p99 ≤33.33 ms and p95 response ≤50 ms. Phone goals are 30 fps, p95 ≤36 ms, p99 ≤66.67 ms and p95 response ≤100 ms. Use platform presentation traces for acceptance. A browser device preset cannot substitute for these runs.

If a release breaks play, restore the game files from the linked baseline and retain the current workflow files and version 1 save keys.
