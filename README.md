# My Cozy Island

A tiny farming adventure about bringing the last boat home. Raise three crops, gather a wild coconut and catch a reef fish. Make supper, collect three shells and light the tower. Keep gardening for more recipes and island decorations.

[Play the paper edition](https://luminarylabs-publish.github.io/MyCozyIsland/) · [Art and testing notes](production/paper.md) · [Performance and device checks](production/performance.md) · [Walking and camera measurements](production/motion.md) · [Paper edition upgrade and device results](production/upgrade.md)

![Watering a taro bed](production/art/My-Cozy-Island-Garden.jpg)

## Play

Serve the repository with `npm run serve` and open [the island](http://localhost:8080/). The static edition needs WebGL 2. The runtime, music, fonts and source factories ship with the game. The previous game and menu URLs lead to this edition.

| Control | Action |
| --- | --- |
| WASD, arrows, touch stick or tap ground | Walk |
| E, Space or gold action button | Till, plant, water, pick up, cook, cast or reel |
| 1–4 or illustrated packet | Select crop |
| J or journal button | Check ingredients and walk to a landmark |
| Q / R, right stick, pointer drag, mouse wheel | Turn or zoom |
| Escape or settings | Pause, sound, detail, reduced motion or restart |

Watch the float and reel in during the hatched interval. Missed casts cost nothing. Water and seeds are unlimited. Planted coconut palms regrow independently of wild palms. Saves use this browser's local storage under myCozyIsland.lantern.1. The paper update preserves lantern supper saves, planted crops, timers and earned decorations.

## Source and verification

Run `npm test` with Node 22 or later. Tests use the same checked-in runtime as the browser. The game does not need an install or build to run.

* [Product plan](production/plan.md) and [factories](src/lantern/factories)
* [Rules and engine services](src/lantern/game.js), [model operations](src/lantern/models.js), [browser presentation](src/lantern/view.js)
* [NexusEngine branch 0.0.7](https://github.com/LuminaryLabs-Dev/NexusEngine/tree/ca2a2584b3d173b245a11101ecf7abd0c8fd968b) provides realtime, Sequence, ECS and service kits. Its package metadata identifies 0.0.5. Three.js 0.185.0 is the WebGL provider. Runtime licenses and font notices are in [vendor](src/lantern/vendor).
* To regenerate the vendor files in a clean checkout, install esbuild 0.28.2, three 0.185.0, @fontsource-variable/fraunces 6.0.1 and @fontsource-variable/nunito 6.0.1 with npm using --no-save. Place a checkout of the pinned NexusEngine source at node_modules/nexusengine, then run `npm run vendor`. No generated bundle is fetched during play.

The island theme is an original instrumental created for this game using Sound. The browser synthesizes surf and action effects. Earlier technical notes under .agent describe the previous edition.

See the [review log](production/reviews.md). The browser tests in tests/lantern use Python Playwright, ISLAND_URL for the served directory and CHROMIUM for the browser executable. They control animation time and do not grant items or replace game rules.

[Play My Cozy Island](https://luminarylabs-publish.github.io/MyCozyIsland/)
