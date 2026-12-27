# My Cozy Island on paper

[Play the island](https://luminarylabs-publish.github.io/MyCozyIsland/)

A paper packet opens the garden. An illustrated journal shows what the cook still needs. Follow a stamp to the pier, bring home the catch and light the way for the last boat.

![Watering taro in the playable garden](art/My-Cozy-Island-Garden.jpg)

## What the camera sees

The live island is built by Atoll.nexus. Model.nexus runs the sculpt and inspection operations for 35 families, yielding 62 variants. A local drawing coordinate frame in each part preserves the stroke through assembly, camera turns and leaf motion. The WebGL provider combines a filtered pigment texture, a shadow wash, a depth contour and a fine stationary paper grain. The sea has its own moving strokes, shoreline dashes and a wake that settles as the boat docks.

The journal's illustrated stamps come from the concept artwork. Its paper layers, text, inventory amounts, recipe marks, destinations and action targets respond to game state. Only ingredients the current task requires get completion checks.

![Open journal with recipe and six destinations](art/My-Cozy-Island-Journal.jpg)

## Five review passes

| Pass | Observation and change | Check |
| --- | --- | --- |
| Drawing | Surface coordinates were discarded in the old merge. Attach drawing coordinates before batching, filter the grain with distance and resolve contours from depth. | Inspect variants at four angles, orbit the bed and verify every stroke attribute. |
| Contact | The farmer hid the watering arc. Offset the start within the same plot, align both hands to each grip and pin the feet on raised beds. | Check the pour, ripples, wet soil and tool poses. Test 980 grip and line contacts. |
| Paper controls | Short landscape screens could cover the selected bed. A turn with the journal open cleared the scenery. | Move the action tab beside the packets, repaint the paused backdrop, and test nine sizes on the title and in play. |
| Journey | An offset path could graze a palm. The float could fall behind a packet. | Check the swept step bounds, frame the cast separately and test the journey, 33 sites, missed bites, four dishes, save recovery and restart. |
| Device cost | Eco originally kept much of the full mesh cost. | Reuse simpler forms for background objects. The 1152 × 720 title view submitted 272,226 triangles on High and 186,790 on Eco, returning to 272,226 on High. |

## Reproduction

Run `npm test` with Node 22 or newer. For a browser run, serve the root with `npm run serve`. Set `ISLAND_URL` to the served root with the trailing slash. Use Python Playwright with its matching browser, optionally setting `CHROMIUM` to a local executable. For the alternative browser set `ISLAND_BROWSER=webkit` and optionally `WEBKIT`.

1. Run `python tests/lantern/browser.py` for the story, first recipe stamp and both restart choices.
2. Run `python tests/lantern/touch.py` for touch travel, rotation, unavailable storage and cancellation.
3. Run `python tests/lantern/layout.py` for title and field bounds.
4. Run `python tests/lantern/paper.py` for held controller input, packet selection, camera orbit, journal pause, save timer, harvest and safe dialog focus.

Repeat on a clean checkout, the staged static site and the published revision. Compare the public payload with the staged files. Keep the existing save key and back up progress before manual destructive testing.

Browser automation uses a controlled animation clock and emulates touch and controller inputs. Linux WebKit and Chromium software rendering can verify logic, drawing and layout. Benchmark real phones and desktops separately. Physical controller response, Safari, Firefox, sustained frame rates, listening and first-time player comprehension need independent review.

## Model sheet

One frame from the model review. Objects are individually scaled for inspection. Arms, grips, pole sections and line segments join in the live scene.

![All factory variants at a common review angle](art/Factory-review.jpg)
