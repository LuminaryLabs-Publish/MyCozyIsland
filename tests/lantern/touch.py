"""Check primary touch input, menu recovery, resizing and blocked storage in Chromium."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:250]))
    page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.add_init_script("""let frames=[],tm=0;
      window.requestAnimationFrame=f=>frames.push(f);
      window.pump=n=>{for(let i=0;i<n;i++){tm+=250;const list=frames;frames=[];for(const f of list)f(tm)}}
      Object.defineProperty(window,'localStorage',{get(){throw new Error('storage unavailable')}})""")
    page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'))
    page.wait_for_function("!document.querySelector('#start').disabled",polling=100,timeout=25000)
    def tap(selector):
        x,y=page.locator(selector).evaluate('''b=>{b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}''')
        page.touchscreen.tap(x,y)
        page.evaluate('pump(1)')
        assert not errors,errors
    tap('#start')
    assert 'Storage unavailable' in page.locator('#toast').text_content()
    tap('#action');tap('.seed:nth-child(4)');tap('#action');tap('#action')
    assert 'Coconut' in page.locator('#action').text_content()
    tap('#journal');tap('#beds');tap('#clear');tap('#keepPlant');tap('#clear');tap('#uproot')
    assert 'Till' in page.locator('#action').text_content()
    tap('#settings');tap('#motion');tap('#back')
    page.set_viewport_size({'width':844,'height':390})
    page.evaluate('pump(2)')
    for selector in ['#pad','#action','#seeds','#settings','#journal']:
        assert page.locator(selector).evaluate('b=>{let r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}'),selector
    tap('#journal');tap('#way2');page.evaluate('pump(21)')
    assert 'Cast' in page.locator('#action').text_content()
    tap('#action');tap('#journal');tap('#way0');page.evaluate('pump(22)')
    assert 'Till' in page.locator('#action').text_content()
    assert not errors,errors
    print('Touch, storage refusal, palm removal, cancellation, orientation change and cast interruption passed.')
