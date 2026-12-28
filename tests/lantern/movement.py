"""Control only animation time. Check movement and camera input separately from FPS."""
import math
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

URL = os.getenv("ISLAND_URL", "http://127.0.0.1:8044/")


def open_game(browser, touch=False):
    width, height = (390, 640) if touch else (640, 400)
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=touch, has_touch=touch)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:400]))
    page.on("console", lambda m: errors.append(m.text[:400]) if m.type == "error" else None)
    page.add_init_script("""
      let time = 0, callbacks = []
      window.requestAnimationFrame = f => callbacks.push(f)
      window.advance = n => {
        while (n-- > 0) {
          time += 100
          callbacks.splice(0).forEach(f => f(time))
        }
        return window.observeMotion()
      }
    """)

    def observe(route):
        response = route.fetch()
        hook = "const cs=view.cameraState"
        body = response.text()
        assert body.count(hook) == 1
        route.fulfill(response=response, body=body.replace(hook, hook + """
          window.observeMotion = () => {
            const {x,z,steps,time} = api.read()
            return {x,z,steps,time,angle:cs.angle,zoom:cs.zoom,plot:view.project(map.plots[0])}
          }
        """))

    page.route("**/src/lantern/host.js*", observe)
    page.goto(URL, timeout=60000)
    page.wait_for_function("window.observeMotion && document.querySelector('#start:enabled')",
                           polling=100, timeout=60000)
    page.locator("#start").evaluate("button=>button.click()")

    def advance(n=1):
        sample = page.evaluate("n=>advance(n)", n)
        assert not errors, errors
        assert all(math.isfinite(v) for v in sample["plot"]), sample
        return sample

    return page, advance


def stationary(a, b):
    assert all(a[k] == b[k] for k in ("x", "z", "steps")), (a, b)


def rotation(a, b):
    return math.remainder(b["angle"] - a["angle"], math.tau)


def desktop(browser):
    page, advance = open_game(browser)
    start = advance(2)
    page.keyboard.down("w")
    walk = advance(2)
    page.keyboard.up("w")
    assert .8 < start["z"] - walk["z"] < 1.0 and walk["x"] == start["x"], walk
    page.keyboard.down("q")
    orbit = advance(2)
    page.keyboard.up("q")
    stationary(walk, orbit)
    assert .3 < rotation(walk, orbit) < .46, orbit
    assert math.dist(walk["plot"], orbit["plot"]) > 3, (walk, orbit)
    page.keyboard.down("d")
    page.keyboard.down("r")
    both = advance(2)
    assert both["x"] > orbit["x"] + .7 and rotation(orbit, both) < -.3, both
    # Interrupt while both keys are held. Resuming must not replay them.
    page.keyboard.press("Escape")
    assert page.locator("#panel").is_visible()
    paused = advance(3)
    assert paused == both, (paused, both)
    page.locator("#back").evaluate("b=>b.click()")
    resumed = advance()
    page.keyboard.up("d")
    page.keyboard.up("r")
    stationary(paused, resumed)
    assert resumed["time"] > paused["time"] and resumed["angle"] == paused["angle"]

    page.mouse.move(360, 175)
    page.mouse.down()
    page.mouse.move(260, 175, steps=3)
    page.mouse.up()
    dragged = advance(2)
    stationary(resumed, dragged)
    assert .65 < rotation(resumed, dragged) < .95, (resumed, dragged)
    page.mouse.move(400, 175)
    released = advance()
    stationary(dragged, released)
    assert released["angle"] == dragged["angle"]
    # Returning to the origin of a drag must not turn it into a tap-to-walk.
    page.mouse.down()
    page.mouse.move(305, 175, steps=2)
    page.mouse.move(400, 175, steps=2)
    page.mouse.up()
    looped = advance(2)
    stationary(released, looped)
    assert math.isclose(looped["angle"], released["angle"])
    for delta, limit in ((-5000, .42), (5000, 7)):
        page.locator("#island").dispatch_event("wheel", {"deltaY": delta})
        zoomed = advance()
        stationary(released, zoomed)
        assert math.isclose(zoomed["zoom"], limit), zoomed
    # A pending route must yield on the very next manual sample.
    page.keyboard.press("j")
    page.locator("#way2").evaluate("b=>b.click()")
    page.keyboard.down("a")
    takeover = advance(2)
    page.keyboard.up("a")
    assert takeover["steps"] > released["steps"] + .5
    stationary(takeover, advance(5))
    page.evaluate("""() => {
      window.rightStick = -.75
      Object.defineProperty(navigator,"getGamepads",{configurable:true,
        value:()=>[{mapping:"standard",axes:[0,0,rightStick,0],buttons:[]}]})
    }""")
    turn = advance(2)
    stationary(takeover, turn)
    assert .24 < rotation(takeover,turn) < .34
    page.evaluate("rightStick=0")
    assert advance(2)["angle"] == turn["angle"]
    print("Pending path cancellation and right stick release passed")
    print("Keyboard travel, orbit, combined motion, pause, pointer drag and zoom bounds passed")
    page.close()


def joystick(browser):
    page, advance = open_game(browser, touch=True)
    page.keyboard.press("Enter")
    start = advance(2)
    pad = page.locator("#pad").bounding_box()
    assert pad, "Touch layout must show the movement pad"
    x, y = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2
    # A real pointer sequence on the touch layout exercises capture outside
    # the pad. Playwright's touchscreen.tap cannot hold a drag.
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + pad["width"], y, steps=3)
    moving = advance(2)
    page.mouse.up()
    page.mouse.move(x, y - 20)
    released = advance(2)
    assert .8 < moving["x"] - start["x"] < 1.0, (start, moving)
    assert abs(moving["z"] - start["z"]) < .04
    stationary(moving, released)
    assert page.locator("#pad i").evaluate("knob=>knob.style.transform") == ""
    print("Touch layout joystick travel, capture and release passed")
    if browser.browser_type.name == "chromium":
        # Two real, independent touch contacts on the mobile viewport. Lift
        # the pan finger first and verify the pad remains captured.
        session = page.context.new_cdp_session(page)
        def send(action, *points):
            session.send("Input.dispatchTouchEvent", {
                "type": action,
                "touchPoints": [{"id": i, "x": px, "y": py} for i, px, py in points]
            })
        first, second = (1,x,y), (2,280,240)
        run, pan = (1,x,y-35), (2,205,240)
        send("touchStart", first)
        send("touchStart", first, second)
        send("touchMove", run, pan)
        together = advance(2)
        assert together["steps"] > released["steps"]+.7, together
        assert .5 < rotation(released, together) < .7, together
        send("touchEnd", pan)
        alone = advance(2)
        assert alone["steps"] > together["steps"]+.7, alone
        assert alone["angle"] == together["angle"]
        send("touchEnd")
        stopped = advance(2)
        stationary(alone, stopped)
        assert page.locator("#pad i").evaluate("knob=>knob.style.transform") == ""
        print("Two simultaneous touch pointers, independent release and stop passed")
    page.close()


with sync_playwright() as playwright:
    browser = launch(playwright)
    desktop(browser)
    joystick(browser)
    browser.close()
