"""Alternate two builds through identical camera poses. This is a cost test.
Use profile.py separately for real draw intervals without injected waits.
SCENES="orbit zoom chart walk tour" also measures walking and combined input.
"""
import json
import os
import statistics
from playwright.sync_api import sync_playwright
from playcheck import launch

base = os.environ["ISLAND_BASE_URL"]
candidate = os.getenv("ISLAND_URL", "http://127.0.0.1:8044/")
init = """
let raf=[], elapsed=0
window.requestAnimationFrame=f=>raf.push(f)
window.advance=(n,dt)=>{
  for(let i=0;i<n;i++){
    elapsed+=dt
    raf.splice(0).forEach(f=>f(elapsed))
  }
}
localStorage.setItem("lantern.options",JSON.stringify({reduced:true,sound:false,quality:"auto"}))
"""
hook = """
  const gl=renderer.getContext(),sample=new Uint8Array(4)
  const original=renderer.render.bind(renderer)
  let world=0,paper=0,actor=0
  renderer.render=(s,c)=>{
    const t=performance.now()
    original(s,c)
    // Flush completed work before measuring. Hold the paper pass apart
    // from geometry and compare at identical buffers and motion settings.
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
    if(s===scene&&c===camera)world=performance.now()-t
    else if(s!==scene&&s.name!=="island-actor-shadow")paper=performance.now()-t
    else actor+=performance.now()-t
  }
  window.takePose=([angle,zoom,tour=false])=>{
    world=paper=actor=0
    Object.assign(cameraState,{angle,zoom,reduced:!tour,intro:false})
    const previous=renderStats.frames
    advance(1,70)
    if(!world||!paper||renderStats.frames!==previous+1||renderStats.retained)
      throw Error("Expected one fresh world draw")
    const row=[world,renderStats.triangles,renderStats.worldWidth,renderStats.worldHeight,
      renderStats.distance,renderStats.width,renderStats.height,paper,renderStats.calls]
    if(tour){
      const {x,z,steps}=game.api.read()
      row.push(actor,x,z,steps)
    }
    return row
  }
"""
def instrument(route):
    result=route.fetch()
    source=result.text()
    key="const press=printingPress(renderer,camera,illustration)"
    assert source.count(key)==1
    route.fulfill(response=result,body=source.replace(key,key+hook))

def compare(browser, device):
    import math
    phone=device=='mobile'
    size={'width':390,'height':844} if phone else {'width':1280,'height':720}
    pages=[]
    errors=[]
    for root in (base,candidate):
        page=browser.new_page(viewport=size,is_mobile=phone,has_touch=phone,device_scale_factor=2 if phone else 1)
        pages.append(page)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:400]) if e.type=='error' else None)
        page.add_init_script(init)
        page.route('**/src/lantern/view.js*',instrument)
        page.goto(root,timeout=90000)
        page.locator('#start:enabled').wait_for(timeout=90000)
        page.evaluate("document.querySelector('#start').click();advance(24,150)")
        for z in (1,7,2.6,.42):
            page.evaluate('takePose([-0.25,'+str(z)+'])')
    scenes=os.getenv('SCENES','orbit zoom chart').split()
    for name in scenes:
        assert name in ('walk','orbit','zoom','chart','tour')
        tour=name=='tour'
        moving=tour or name=='walk'
        n=86 if tour else 24
        if moving:
            key='w' if tour else 'd'
            for page in pages:
                page.evaluate('takePose([0,1])')
                page.keyboard.down(key)
        rows=[[],[]]
        for i in range(n):
            phase=math.tau*i/n
            zoom=1 if name=='orbit' else 7 if name=='chart' else .42*(7/.42)**(.5-.5*math.cos(phase))
            angle=phase
            if name=='walk':
                angle=0
                zoom=1
            if tour:
                # Normal camera damping and moving actor shadows, with
                # the same yaw rate and zoom sweep as the live profiler.
                angle=1.9*i*.07
                zoom=min(7,max(.42,.42*(7/.42)**(.5-.55*math.cos(phase))))
            for k in (i%2,1-i%2):
                row=pages[k].evaluate('v=>takePose(v)',[angle,zoom,moving])
                rows[k].append(row)
            assert rows[0][-1][2:7]==rows[1][-1][2:7],(name,i,rows[0][-1],rows[1][-1])
            if moving:
                assert rows[0][-1][10:]==rows[1][-1][10:],(i,rows[0][-1],rows[1][-1])
            assert not errors,errors
        if moving:
            for page,frames in zip(pages,rows):
                page.keyboard.up(key)
                assert frames[-1][12]-frames[0][12]>(10 if tour else 1)
                assert any(r[9]>0 for r in frames)
                if tour:
                    assert max(r[4] for r in frames)-min(r[4] for r in frames)>45
        def stats(data):
            return dict(combinedMedianMs=round(statistics.median(r[0]+r[7]+(r[9] if moving else 0) for r in data),2),
                        worldMedianMs=round(statistics.median(r[0] for r in data),2),
                        paperMedianMs=round(statistics.median(r[7] for r in data),2),
                        meanCalls=round(statistics.mean(r[8] for r in data),2),
                        meanTriangles=round(statistics.mean(r[1] for r in data)),samples=data)
        print(json.dumps(dict(device=device,scene=name,n=n,before=stats(rows[0]),after=stats(rows[1]),
                              faster=sum(a[0]<b[0] for b,a in zip(*rows)))),flush=True)
    for page in pages:
        page.close()

if __name__=="__main__":
    with sync_playwright() as playwright:
        browser=launch(playwright)
        for device in os.getenv('DEVICES','desktop mobile').split():
            assert device in ('desktop','mobile')
            compare(browser,device)
        browser.close()
