# My Cozy Island

Explore a 100 × 100 metre paper island and guide the last boat home. Raise three crops, gather a wild coconut and catch a reef fish. Make supper, collect three shells and light the tower. Keep gardening for more recipes and island decorations. Follow the illustrated walks to collect nine sketches in your journal.

[Play the paper edition](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Ten Monarch 0.0.9 passes](production/monarch-009.md) · [Camera performance and adaptive leaning](https://github.com/LuminaryLabs-Publish/MyCozyIsland/blob/main/production/adaptive-camera.md) · [Earlier world rendering measurements](https://github.com/LuminaryLabs-Publish/MyCozyIsland/blob/main/production/world-cost.md) · [100 m island motion results](https://github.com/LuminaryLabs-Publish/MyCozyIsland/blob/main/production/motion-island.md) · [Island camera, factory and audit notes](production/atlas.md) · [Earlier art and testing notes](production/paper.md) · [Performance and device checks](production/performance.md) · [Walking and camera measurements](production/motion.md) · [Paper edition upgrade and device results](production/upgrade.md)

![Approaching the cottage and harbour](production/art/atlas-desk-flight-10.jpg)

## Play

Serve the repository with `npm run serve` and open [the island](http://localhost:8080/). The static edition needs WebGL 2. The runtime, music, fonts and source factories ship with the game. The previous game and menu URLs lead to this edition.

| Control | Action |
| --- | --- |
| WASD, arrows, touch stick or tap ground | Walk |
| E, Space or gold action button | Till, plant, water, pick up, cook, cast or reel |
| 1–4 or illustrated packet | Select crop |
| J or journal button | Check ingredients or open Island walks to collect sketches |
| Q / R, right stick or pointer drag | Turn around the character |
| Pinch, scroll, + / − or zoom buttons | Move between close, walking, exploration and island views |
| M or folded map | See the whole island or return to your last close view |
| 0 | Reset to walking distance |
| Escape or settings | Pause, sound, detail, reduced motion or restart |

Tap the scene, choose **Skip flight** or press Enter to land immediately. Reduced motion starts directly at the garden. The red map pin follows your position. Tap a path to walk there or choose a destination in the sketchbook.

Watch the float and reel in during the hatched interval. Missed casts cost nothing. Water and seeds are unlimited. Planted coconut palms regrow independently of wild palms. Saves use this browser's local storage under myCozyIsland.lantern.1. The paper update preserves lantern supper saves, planted crops, timers and earned decorations.

The farmer can disappear briefly behind nearby leaves and walls. The roots stay planted as trunks and stems bend, and the crown can glide across the farmer as you turn. Each frame eases directly from the current bend toward the new angle. As soon as the view clears, scenery eases upright. If a building still blocks the view at its tilt limit, the camera rises along the same orbit. Reduced motion applies the clearance immediately.

## Source and verification

Run `npm test` with Node 22 or later. Tests use the same checked-in runtime as the browser. The game does not need an install or build to run.

* [Movement, rotation and zoom measurements](production/motion-cost.md)
* [Root bending and device measurements](production/roots.md), [WebGL vertex checks](tests/lantern/root-render.py) and [family profiles](src/lantern/factories/Model.nexus)
* [Earlier measurements and device limitations](production/monarch-009.md), [adaptive camera checks](production/adaptive-camera.md), [previous camera pass](production/camera-pass.md) and [production spine](production/island-spine.jsonl)
* [Adaptive leaning measurements](production/glide.md) and [crossing replay](tests/lantern/glide.py)
* [Sightline solver](src/lantern/sightline.js) and [motion settings](src/lantern/factories/Occlusion.nexus). The [browser check](tests/lantern/sightline.py) compares the farmer alone, behind upright leaves and after the palm moves. It also checks cached depth, tilt timing and recovery on High and Eco.
* [Earlier camera and surface tests](production/sightlines.md)
* [Product plan](production/plan.md) and [factories](src/lantern/factories)
* [Rules and engine services](src/lantern/game.js), [model operations](src/lantern/models.js), [browser presentation](src/lantern/view.js)
* [Nexus (Monarch) branch 0.0.9](https://github.com/LuminaryLabs-Dev/NexusEngine/tree/c4820cd95900292ed1a704b8fbbc41e8580e0e51) provides realtime, Sequence, ECS and service kits. Its package metadata identifies 0.0.8. The game loads the engine core and keeps the optional scene loader in local modules until requested. Three.js 0.185.0 is the WebGL provider. Runtime licenses and font notices are in [vendor](src/lantern/vendor).
* To regenerate the vendor files in a clean checkout, install esbuild 0.28.2, three 0.185.0, @fontsource-variable/fraunces 6.0.1 and @fontsource-variable/nunito 6.0.1 with npm using --no-save. Place a clean Git checkout of the pinned NexusEngine source (including src and kits) at node_modules/nexusengine, then run `npm run vendor`. No generated bundle is fetched during play.

The original island theme and nine new instrumental pieces were created for this game using Sound. The browser streams music as needed and synthesizes the ambience, footsteps and paper cues. Open **Island settings → Sound levels** to mix music, island sounds, actions, footsteps and menus independently. The original sound toggle still mutes everything.

Eco smooths edges before the final paper texture. Wheel, trackpad and two-finger zoom use half sensitivity beyond Explore. The map shortcut and fixed zoom buttons remain direct. Earlier technical notes under .agent describe the previous edition.

See the [review log](production/reviews.md). The browser tests in tests/lantern use Python Playwright, ISLAND_URL for the served directory and CHROMIUM for the browser executable. They control animation time and do not grant items or replace game rules.

[Play My Cozy Island](https://luminarylabs-publish.github.io/MyCozyIsland/)
