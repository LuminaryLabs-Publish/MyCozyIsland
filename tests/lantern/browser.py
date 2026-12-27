"""Run with Playwright and CHROMIUM set, from a served Pages-layout directory."""
import os, json, time, sys
from playwright.sync_api import sync_playwright
from playcheck import launch
url=os.getenv('ISLAND_URL','http://127.0.0.1:8044/')
with sync_playwright() as p:
    browser=launch(p)
    page=browser.new_page(viewport={'width':720,'height':480},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    # Only control the animation clock. Exercise the actual DOM, renderer, save and engine.
    page.add_init_script("""let frames=[],tm=0;
      window.requestAnimationFrame=f=>frames.push(f);
      window.pump=n=>{for(let i=0;i<n;i++){tm+=250;const list=frames;frames=[];for(const f of list)f(tm)}}""")
    def load():
        page.goto(url);page.wait_for_function("!document.querySelector('#start').disabled",polling=100,timeout=25000)
        assert not errors,errors
    def click(id):page.evaluate("id=>document.getElementById(id).click()",id)
    def frame(n=1):
        page.evaluate("n=>window.pump(n)",n)
        assert not errors,errors
    def action(name):
        label=page.locator('#action').text_content()
        assert name in label,(name,label,state(),page.locator('#toast').text_content())
        page.keyboard.press('e');frame()
    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('myCozyIsland.lantern.1'))")
    def walk(i,name):
        page.keyboard.press('j');click('way'+str(i));frame(4)
        for _ in range(28):
            if name in page.locator('#action').text_content():break
            frame()
        else:raise AssertionError((state(),i,name,page.locator('#action').text_content(),page.locator('#toast').text_content()))
        frame(2)
    def key(k,n):
        page.keyboard.down(k);frame(n);page.keyboard.up(k)
    load();click('start');frame()
    assert not page.locator('#hud').is_hidden()
    for i in range(3):
        if i:key('d',2)
        page.keyboard.press(str(i+1))
        action('Till');action('Plant');action('Water')
    assert [x['crop'] for x in state()['beds'][9:]]==[0,1,2]
    page.keyboard.press('Escape');t=state()['time'];frame(3);assert state()['time']==t
    click('back');print('Arrival, keyboard, three crops and pause passed',flush=True)
    if '--smoke' in sys.argv:sys.exit()
    walk(1,'Gather');action('Gather')
    walk(2,'Cast');action('Cast');action('Wait');assert state()['bag'][4]==0
    action('Cast');frame(7);action('Reel');assert state()['bag'][4]==1
    print('Wild palm and fishing passed',flush=True)
    for i in range(3):walk(4,'Pick up');action('Pick up')
    assert state()['bag'][5]==3
    walk(0,'Harvest')
    frame(84)
    for i in range(3):
        if i:key('d',2)
        action('Harvest')
    print('Shells and harvest passed',flush=True)
    walk(3,'Cook');action('Cook');assert state()['meals']==1
    walk(5,'Light');action('Light');frame(2)
    assert state()['lit'] and page.locator('#heading').text_content()=='Welcome home'
    click('stay');frame()
    page.keyboard.press('j')
    assert page.locator('.impression').count()==1
    assert page.locator('.impression').first.get_attribute('aria-label')=='Lantern supper served'
    page.keyboard.press('j')
    load();assert 'Continue' in page.locator('#start').text_content()
    click('start');frame();assert state()['lit']
    click('settings');click('reset');click('keep');assert state()['lit']
    click('settings');click('reset');click('replace');frame();assert not state()['lit']
    print('Supper, tower, ending, free play, reload, restart cancellation and confirmation passed',flush=True)
    assert not errors,errors
