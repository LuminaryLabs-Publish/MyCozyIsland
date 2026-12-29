"""Render the actual title flight, zoom continuum, reaction and touch handoff.
The test controls presentation time. It does not report frame rates.
"""
import os, math
from pathlib import Path
from playwright.sync_api import sync_playwright
from playcheck import launch

base = os.getenv('ISLAND_URL','http://127.0.0.1:8044/')
output = os.getenv('ISLAND_REVIEW')
if output:
    Path(output).mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser=launch(p)
    for touch in [False,True]:
        viewport={'width':390,'height':844} if touch else {'width':800,'height':500}
        page=browser.new_page(viewport=viewport,has_touch=touch,is_mobile=touch)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)[:500]))
        page.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' or 'GL_INVALID' in m.text else None)
        page.add_init_script("""
          let pending=[],t=0
          window.requestAnimationFrame=f=>pending.push(f)
          window.step=n=>{
            for(let i=0;i<n;i++){
              t+=210
              pending.splice(0).forEach(f=>f(t))
            }
            return window.sample()
          }
        """)
        def observe(route):
            response=route.fetch()
            k="const cs=view.cameraState"
            assert k in response.text()
            route.fulfill(response=response,body=response.text().replace(k,k+"""
              window.sample=()=>({d:view.renderStats.distance,lean:view.renderStats.houseLean,
                zoom:cs.zoom,steps:api.read().steps,mask:api.read().sketches,
                intro:cs.intro,pin:cs.pin,x:api.read().x,z:api.read().z})
            """))
        page.route('**/src/lantern/host.js*',observe)
        page.goto(base,timeout=90000)
        page.wait_for_function("!!window.sample && !document.querySelector('#start').disabled",polling=250,timeout=90000)
        def click(selector):
            page.locator(selector).evaluate('b=>b.click()')
        def advance(n=1):
            v=page.evaluate('n=>step(n)',n)
            assert not errors,errors
            assert math.isfinite(v['d']) and v['d']>1,v
            return v
        def capture(label):
            if output:
                page.screenshot(path=str(Path(output)/(('phone-' if touch else 'desk-')+label+'.jpg')),quality=90,timeout=90000)
        capture('title')
        click('#start')
        assert page.locator('#land').is_visible() and page.locator('#action').is_hidden()
        if not touch:
            poses=[]
            for i in range(23):
                v=advance()
                poses.append(v['d'])
                if i in [0,5,10,14,16,19,22]:capture('flight-'+str(i))
            assert max(poses)>120 and 9<poses[-1]<12 and not v['intro'],poses
            assert v['steps']==0
            print('Descent samples',list(map(round,poses)),flush=True)
        else:
            session=page.context.new_cdp_session(page)
            def contacts(action,*pairs):
                session.send('Input.dispatchTouchEvent',{'type':action,'touchPoints':[{'id':i,'x':x,'y':y} for i,x,y in pairs]})
            a=(1,90,300)
            contacts('touchStart',a)
            contacts('touchStart',a,(2,190,300))
            page.evaluate("for(let i=0;i<40;i++)dispatchEvent(new Event('resize'))")
            contacts('touchMove',a,(2,290,300))
            contacts('touchEnd',a)
            contacts('touchEnd')
            v=advance(2)
            assert not v['intro'] and abs(v['zoom']-.5)<.001 and v['steps']==0,v
        assert page.locator('#land').is_hidden() and page.locator('#action').is_visible()
        click('#atlas')
        v=advance(6)
        assert v['zoom']==7 and v['pin'] and page.locator('#here svg').is_visible(),v
        assert 0<v['pin']['x']<viewport['width'] and 0<v['pin']['y']<viewport['height']
        capture('overview')
        page.keyboard.press('m')
        v=advance(5)
        assert v['zoom']==(.5 if touch else 1) and v['pin'] is None and v['steps']==0
        page.keyboard.press('0')
        advance(2)
        click('#journal');click('#walks')
        assert page.locator('.ticket').count()==9
        capture('journal')
        click('#visit0')
        v=advance(15)
        assert v['mask']&1 and 0<=v['lean']<=.035,v
        capture('cottage')
        click('#journal');click('#walks')
        assert page.locator('#visit0').get_attribute('class').endswith('collected')
        capture('visited')
        assert not errors,errors
        print(viewport,'chart, return, cottage and sketch passed',flush=True)
        page.close()
    browser.close()
