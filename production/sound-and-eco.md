# Sound, Eco edges and zoom

[Play the island](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Runtime revision](https://github.com/LuminaryLabs-Publish/MyCozyIsland/commit/d6e7e0828a97aaf6c0ab9db750828e554b6a627e)

The functional checks passed. **The sandbox missed the 60 FPS desktop and 30 FPS mobile targets.** There is no hardware GPU in the sandbox. A phone viewport checks layout and touch input. It cannot establish phone GPU performance, thermal stability or battery use.

## Five review passes

1. **Zoom.** Integrated wheel, Ctrl-wheel and two-finger input in logarithmic space. Tests check reversal, full traversal, splitting gestures into small increments and crossing 2.6. The 2.6–7 range needs twice the input in either direction. Button stops, map return, camera pitch and opening flight stay independent.
2. **Eco.** Compared six resolution and filtering combinations at five angles each in desktop and portrait layouts. The initial filter sampled six neighbours. The revised one uses four colour samples and the existing depth footprint to soften outline coverage. The selected 0.69 world and 0.80 output scales retain the existing pixel budget. The 0.75/0.90 combination increased desktop synchronized draw cost in both sweeps. Small samples and shared CPU load preclude a general performance ranking. The final wash remains in world coordinates. A blank-surface test measured mean absolute red-channel differences of 0.000 on ground, wall and half-turn and 0.002 during 3× zoom.
3. **Sound and settings.** Nine new instrumental tracks total 23 minutes. The planned woodland recording failed. The woodland uses the original 46-second Lantern Supper track. Two streaming players crossfade over five seconds with a 22-second minimum hold and a three-second area dwell. The ending can override the hold. The browser test checks nonzero output, playback, transition to the island score, mute, resume, five stored levels and reset. The music was decoded and checked for signal level. Subjective listening on physical speakers remains open.
4. **Environment.** Corrected the cottage kettle and wood assignments after the factory rejected the original pairing. Verified 12 regional and landmark bindings, six surface classes and 10 music files. Web Audio synthesizes variations from shared recipes. Counts of 36 footsteps, 40 ambient calls and 108 cue variations describe parameter combinations, not separately recorded samples. Sound uses the existing game clock with a 15-minute acoustic cycle and the lantern state. This does not change the lighting clock.
5. **Integration.** Checked the full lantern supper browser route through crops, wild palm, fishing, shells, cooking, tower, free play, reload, and restart. Repeated mobile input, denied storage, orientation changes, cancellation, movement, simultaneous touch, retained depth, quality switches, world registration and the mixer. The 15 Node suites include 20 Nexus sequences, 32 reproduced receipts, 2,928 framing poses and 128,000 terrain sightlines.

## Three audits

- **Creative continuity.** Inspected the garden, leaf edges, roof, paper controls and portrait mixer. Kept the underlying artwork, High and Auto settings, world-space paper, original theme, save key and map controls. The edge change is subtle.
- **Technical.** Measured Chromium 158 with SwiftShader, Eco selected, sound enabled, real animation time and no timing overlay. The measurement records submitted frames. The profiler adjusts wheel deltas to traverse the same world distances after the sensitivity change. A short run missed the far endpoint during simultaneous input. The longer run traversed both endpoints. The frame-rate gate is open.
- **Release.** Verified the published game tree against the sandbox, both workflow checksums and the existing GitHub validation job. The music files add roughly 19 MB to the repository. The browser requests streamed tracks as they are selected. Retest on physical hardware before claiming sustained performance.

## Reproduction

Run `npm test` and serve the root with `python -m http.server 8044`. In a second terminal with Python Playwright and Chromium, run the browser scripts under `tests/lantern` individually. Use `ISLAND_AUDIO=1 ISLAND_QUALITY=low SECONDS_PER_SCENE=8 SCENES="walk orbit combined zoom tour" python tests/lantern/profile.py` for the timing route. Use `ISLAND_NATIVE=1` in a graphical desktop session to reject software renderers. The independent `eco.py` sweep includes readback and must be kept separate from live FPS.

## Final Eco timing

[Measurements](sound-eco-samples.json) include the earlier muted baseline and both six-profile sweeps. They were taken under varying sandbox load.

| View | Motion | FPS | p95 interval |
| --- | --- | ---: | ---: |
| desktop | Walk | 3.73 | 1043.4 ms |
| desktop | Rotate | 4.76 | 369.4 ms |
| desktop | Walk and rotate | 2.46 | 881.8 ms |
| desktop | Zoom | 1.23 | 1541.5 ms |
| desktop | Walk, rotate and zoom | 2.00 | 1091.9 ms |
| mobile | Walk | 4.58 | 557.6 ms |
| mobile | Rotate | 4.20 | 530.3 ms |
| mobile | Walk and rotate | 3.07 | 596.3 ms |
| mobile | Zoom | 3.65 | 674.1 ms |
| mobile | Walk, rotate and zoom | 2.55 | 1032.9 ms |
