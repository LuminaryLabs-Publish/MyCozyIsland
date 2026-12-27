"""Real DOM and saved game round trip. Control animation time, never inventory."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

url = os.getenv("ISLAND_URL", "http://127.0.0.1:8044/")
with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={"width": 640, "height": 440}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.on("console", lambda m: errors.append(m.text[:400]) if m.type == "error" else None)
    page.add_init_script("""
      const callbacks = []
      let time = 0
      window.requestAnimationFrame = f => callbacks.push(f)
      window.frame = (n,dt) => {
        while (n-->0) {
          time += dt
          callbacks.splice(0).forEach(f => f(time))
        }
      }
      window.padPressed = false
      Object.defineProperty(navigator, 'getGamepads', {value:()=>[
        {axes:[0,0],buttons:Array.from({length:16},()=>({pressed:window.padPressed}))}
      ]})
    """)
    def load():
        page.goto(url)
        page.wait_for_function("document.querySelector('#start:enabled')", polling=100, timeout=60000)
        assert not errors, errors
    def frames(n=1, dt=250):
        page.evaluate("a=>frame(...a)", [n,dt])
        assert not errors, errors
    def click(q):
        page.locator(q).evaluate("b=>b.click()")
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('myCozyIsland.lantern.1'))")
    def key(k):
        page.keyboard.press(k)
        frames()
    load()
    click("#start")
    frames()
    page.evaluate("padPressed=true")
    frames(2)
    page.evaluate("padPressed=false")
    frames()
    assert saved()["beds"][9]["stage"] == 1, "a held controller button should till only once"
    key("1")
    key("e")
    assert page.locator("#goal").text_content() == "Water the taro"
    key("e")
    key("4")
    assert page.locator(".seed[aria-pressed=true]").text_content().endswith("Coconut")
    assert "Taro" in page.locator("#action").text_content()
    page.keyboard.down("q")
    frames(14,236.2)
    page.keyboard.up("q")
    key("j")
    before = saved()
    assert before["seed"] == 3 and before["beds"][9]["crop"] == 0
    assert page.locator(".ingredient").count() == 6
    assert not page.locator(".ingredient").last.locator(".mark svg").count()
    assert page.locator(".ticket").count() == 6
    click("#beds")
    assert page.locator(".tile").count() == 12
    assert page.locator('.tile[aria-current="location"].stage3').get_attribute("id") == "bed9"
    assert page.locator(".tile").evaluate_all("xs=>xs.every(x=>x.offsetWidth>=48 && x.offsetHeight>=48)")
    click("#clear")
    assert page.evaluate("document.activeElement.id") == "keepPlant"
    click("#keepPlant")
    frames(5)
    assert saved() == before
    click("#done")
    load()
    assert "Continue" in page.locator("#start").text_content()
    click("#start")
    assert saved()["beds"][9] == before["beds"][9]
    assert saved()["seed"] == 3
    frames(58)
    assert "Harvest Taro" in page.locator("#action.ripe").text_content()
    key("e")
    assert saved()["bag"][0] == 2 and saved()["beds"][9]["stage"] == 0
    key("Escape")
    click("#reset")
    assert page.evaluate("document.activeElement.id") == "keep"
    click("#keep")
    assert saved()["bag"][0] == 2
    print("Held gamepad input, packet selection, orbit, paused journal, timer reload, harvest and safe focus passed")
    browser.close()
