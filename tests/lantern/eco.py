"""Matched, GPU-synchronized Eco sweep. Diagnostic draw costs, not gameplay FPS."""
import os, statistics, json
from playwright.sync_api import sync_playwright
from playcheck import launch
with sync_playwright() as p:
    browser=launch(p)
    for width,height in [(800,500),(390,844)]:
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<height,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
        page.add_init_script("""localStorage.setItem('lantern.options',JSON.stringify({quality:'low',sound:false,reduced:true}))
        window.requestAnimationFrame=()=>0""")
        def inject(route):
            r=route.fetch()
            hook="const cs=view.cameraState"
            route.fulfill(response=r,body=r.text().replace(hook,hook+"""
            window.measure=([world,output,strength,angle])=>{
              Object.assign(game.book.antialiasing,{world,output,strength})
              view.quality('low')
              const gl=canvas.getContext('webgl2'),buf=new Uint8Array(4)
              function draw(yaw){
                cs.angle=yaw;view.draw(api.read(),'play',0,[],undefined,yaw)
                gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)
              }
              draw(angle-.1)
              let start=performance.now()
              draw(angle)
              return performance.now()-start
            }"""))
        page.route('**/src/lantern/host.js*',inject)
        page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'),timeout=90000)
        page.wait_for_function("window.measure && !document.querySelector('#start').disabled",polling=200,timeout=90000)
        page.locator('#start').evaluate('b=>b.click()')
        profiles=[(.69,.80,0),(.69,.80,.48),(.75,.80,.48),(.69,.90,.48),(.75,.90,.48),(.69,.85,.48)]
        results=[[] for _ in profiles]
        for j,a in enumerate([0,.5,-.92,2.1,3.4]):
            for i in (range(6) if j%2==0 else reversed(range(6))):
                results[i].append(page.evaluate("a=>measure(a)",[*profiles[i],a]))
                assert not errors, errors
                if j==0 and os.getenv('ISLAND_REVIEW'):
                    page.screenshot(path=f"{os.environ['ISLAND_REVIEW']}/{width}-{i}.png",timeout=90000)
        print(json.dumps(dict(width=width,profiles=profiles,median=[statistics.median(r) for r in results],ms=results)))
        page.close()
    browser.close()
