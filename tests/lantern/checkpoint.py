"""Play the same farm, orbit, pier and reload route on two screen shapes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from playcheck import launch

url = os.getenv('ISLAND_URL', 'http://127.0.0.1:8044/')
shots = os.getenv('ISLAND_REVIEW_DIR')


def exercise(browser, width, height):
    touch = width < height
    page = browser.new_page(viewport=dict(width=width, height=height),
                            is_mobile=touch, has_touch=touch, device_scale_factor=2 if touch else 1)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' else None)
    page.add_init_script("""
      let time=0,frames=[]
      window.requestAnimationFrame=f=>frames.push(f)
      window.step=n=>{while(n--){time+=200;frames.splice(0).forEach(f=>f(time))}}
    """)

    def shot(name):
        if shots:
            page.wait_for_timeout(400)
            page.screenshot(path=str(Path(shots)/f'{width}-{name}.png'),scale='css')

    def click(name):
        page.locator('#'+name).evaluate("b=>b.click()")

    def tick(n=1):
        page.evaluate("n=>step(n)", n)
        assert not errors, errors

    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('myCozyIsland.lantern.1'))")

    def load():
        page.goto(url, timeout=60000)
        page.wait_for_function("document.querySelector('#start:enabled')",polling=150,timeout=90000)
        click('start')
        tick(2)

    def label():
        return page.locator('#action').text_content()

    def act(word):
        assert word in label(), (word,label())
        click('action')
        tick()

    def wait_for(word):
        for _ in range(50):
            if word in label():
                return
            tick()
        raise AssertionError((word,label(),saved()))

    load()
    act('Till')
    act('Plant')
    act('Water')
    tick(2)
    shot('pour')
    page.keyboard.down('w')
    for key,frames,zoom in [('q',17,-5000),('r',4,5000),('q',4,0)]:
        if zoom:
            page.locator('#island').dispatch_event('wheel',{'deltaY':zoom})
        page.keyboard.down(key)
        tick(frames)
        page.keyboard.up(key)
        shot(key+str(frames))
    page.keyboard.up('w')
    click('journal')
    click('way2')
    page.keyboard.down('a')
    tick(2)
    page.keyboard.up('a')
    click('settings')
    before=saved()
    click('back')
    tick(4)
    click('journal')
    assert saved()['steps']==before['steps'] and before['steps']>5
    click('way2')
    wait_for('Cast')
    tick(2)
    act('Cast')
    act('Wait')
    assert saved()['bag'][4]==0
    act('Cast')
    wait_for('Reel')
    assert page.locator('#action.ripe').count()==1
    assert page.locator('#toast.announce-only[role="status"]').text_content()=='Reel in now!'
    shot('bite')
    act('Reel')
    assert saved()['bag'][4]==1
    click('journal')
    click('way0')
    wait_for('Harvest Taro')
    page.keyboard.press('4')
    tick()
    click('journal')
    click('beds')
    assert page.locator('.tile.stage4[aria-current="location"]').get_attribute('id')=='bed9'
    shot('map')
    click('done')
    click('settings')
    state=saved()
    assert state['seed']==3 and state['beds'][9]['crop']==0
    load()
    act('Harvest Taro')
    assert saved()['bag'][0]==2 and saved()['bag'][4]==1
    assert saved()['beds'][9]['stage']==0
    print(width,'orbit, reversal, cancelled trip, miss, catch, journal, reload and exact payout passed')
    page.close()


with sync_playwright() as playwright:
    browser=launch(playwright)
    for w,h in [(960,600),(390,844)]:
        exercise(browser,w,h)
    browser.close()
