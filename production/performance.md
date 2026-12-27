# Performance of the paper edition

[Play with local frame statistics](https://luminarylabs-publish.github.io/MyCozyIsland/?performance=1)

Automatic aims for 60 presentations per second on desktop and 30 on touch devices. Both use the same 60 Hz Nexus simulation. The renderer measures missed deadlines and recovers detail gradually. The targets remain unverified on physical hardware.

## What changes as the budget tightens

The renderer retains the ink contour, crayon, shadow, paper and water passes at every quality setting. High uses full forms and up to four multisamples. Automatic varies the resolution of the 3D scene independently of the paper and text. Eco keeps compact forms at a fixed resolution scale. Fine vegetation and small details use fewer polygons. The control layout, inventory, fishing and save data do not depend on the detail setting.

On the slowest Automatic setting, the island stores the colour and depth of the background once the camera settles. Distant wind updates up to five times per second during reuse. Camera changes, actions, changes in light and moving actors are handled separately. The sea, farmer, tools, crop animation and sparkles still draw at the presentation rate. A moving camera always renders the complete visible scene.

The mesh payload across 62 full detail models fell from 9,838,656 to 5,149,776 bytes. This counts vertex attributes and indices, not the total GPU memory. The compact equivalents fell from 7,572,672 to 3,797,928 bytes.

## Measurements

The table compares the previous paper release 6ab6cdd with the performance pass. The measurements use one foreground Linux WebKit page with software rendering. Each play sample runs for about 16 seconds after warm-up, first facing the garden, then turning with Q. Desktop uses 1280 × 720 at a device pixel ratio of 1. Touch uses 390 × 844 at a ratio of 2. Settings were Automatic, motion on and sound off.

| View | Mean fps | 95th percentile interval | Triangles per frame | Draw calls per frame |
| --- | ---: | ---: | ---: | ---: |
| Desktop · garden | 5.28 → 17.10 | 293 → 131 ms | 138,899 → 31,768 | 101.7 → 44.0 |
| Desktop · orbit | 5.36 → 7.12 | 320 → 240 ms | 119,404 → 68,659 | 76.5 → 70.5 |
| Mobile · garden | 3.96 → 14.30 | 414 → 142 ms | 118,633 → 29,128 | 70.6 → 32.4 |
| Mobile · orbit | 2.84 → 6.45 | 506 → 252 ms | 105,817 → 56,763 | 59.7 → 52.8 |

These are intervals between application draws, including stalls. The profiler does not force a readback or supply animation timestamps. It counts the extra geometry and calls on a shadow or background refresh. Shared CPU load varied across runs. An earlier baseline measured 13.15 fps on desktop and 10.40 at phone size in the garden. Use the geometry counts as the more repeatable comparison. These software measurements missed the 16.7 ms and 33.3 ms budgets.

## Repeat the checks

1. Start the game on the intended device with the link above. Leave Automatic enabled. Walk around the beds, orbit the camera, water a plant, fish and visit the lit tower. Repeat after ten minutes of continuous play.
2. Open Settings and expand Frame rate. The local reading covers up to 600 recent gameplay intervals, excludes time in the journal or settings and resets after changing detail or resizing. It stays on the device. With the standard URL the meter is disabled.
3. For each device, record its model, browser, quality, resolution, mean fps and 95th percentile interval. Check the control labels, fishing line, leaf silhouettes, moving water, grain and shadows at each setting. Inspect actual presentation with the browser profiler before signing off hardware.
4. For regression testing, run `npm test`, start `npm run serve`, then set `ISLAND_URL` to the served root with a trailing slash. With Python Playwright installed, run `python tests/lantern/profile.py`. Set `ISLAND_BROWSER=webkit` for WebKit and `SECONDS_PER_SCENE` for longer runs. Run `retained.py` and `timing.py` from that test directory separately. Pixel readbacks belong only to correctness tests.

[Visual review and other gameplay tests](paper.md)
