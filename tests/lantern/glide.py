"""Read the real WebGL hinge during a camera reversal and island round trip.

Uses controlled 60 Hz desktop and 30 Hz touch clocks. Pair with movement.py for real input,
sightline.py for rendered depth, and profile.py for live frame intervals.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from playcheck import launch

hook = """
  const tree=map.palms[3], state={...game.api.read(),angle:-.45}
  const gl=renderer.getContext(), texel=new Uint8Array(4)
  const [palm,nuts]=trees[3]
  window.glideFrame=([x,yaw,zoom,dt,reset])=>{
    const next=tree.x+x
    if(!reset)state.steps+=Math.abs(next-state.x)
    state.x=next
    state.z=tree.z-1.35
    Object.assign(cameraState,{angle:yaw,zoom,reduced:reset,intro:false})
    draw(state,'play',dt,[],null,yaw)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,texel)
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL error while drawing the moving palm')
    if(!palm.position.equals(nuts.position)||palm.position.x!==tree.x||palm.position.z!==tree.z)
      throw Error('Coconuts or trunk changed roots')
    let bx=0,bz=0,matches=0
    for(let i=0;i<ink.bendCount.value*4;i+=4){
      const u=ink.bends.value
      if(Math.hypot(u[i]-tree.x,u[i+1]-tree.z)<.001){
        matches++;bx=u[i+2];bz=u[i+3]
      }
    }
    if(matches>1)throw Error('Duplicate hinges at one root')
    if(matches&&(!palm.visible||!nuts.visible||palm.material.transparent||nuts.material.transparent))
      throw Error('Palm or coconuts hidden during the turn')
    return [bx,bz,Math.sqrt(1-bx*bx-bz*bz),renderStats.distance,renderStats.motion]
  }
"""

def replay(page,device):
    import math
    hz=30 if device=="mobile" else 60
    stride=hz//30
    def frame(x,yaw,zoom,dt=1/hz,reset=False):
        return page.evaluate('a=>glideFrame(a)',[x,yaw,zoom,dt,reset])
    last=frame(0,2.14,.42,reset=True)
    assert last[2]==1
    peaks={}
    active=0
    far=0
    greatest=0
    mixed=False
    shots=os.getenv('ISLAND_REVIEW')
    for step_index in range(159*stride):
        i=step_index/stride
        # Approach, cross, reverse over a late draw, ascend, return and release.
        if i<24:
            mode='arrival'
            x,yaw,zoom=0,0,.42
        elif i<56:
            mode='crossing'
            t=(i-24)/32
            x=.96*math.sin(2*math.pi*t)
            yaw=-.76*math.sin(2*math.pi*t)
            zoom=.42+.83*math.sin(math.pi*t)**2
        elif i<91:
            mode='island'
            x,yaw,zoom=0,.025*(i-56),7 if i<70 else .42
        else:
            mode='release'
            x,yaw,zoom=0,2.14,.42
        row=frame(x,yaw,zoom,.31 if i==39 else 1/hz)
        if i==91:
            assert last[2]<row[2]<1,'first clear draw must ease back immediately'
        dot=sum(a*b for a,b in zip(last[:3],row[:3]))
        step=math.degrees(math.acos(min(1,max(-1,dot))))
        assert math.isfinite(step) and all(math.isfinite(v) for v in row)
        assert step<=(2.9 if i==39 else 86/hz),(device,i,step)
        peaks[mode]=max(peaks.get(mode,0),step)
        active+=row[2]<.99999
        mixed|=row[4]==7
        far=max(far,row[3])
        greatest=max(greatest,math.degrees(math.acos(row[2])))
        if shots and i in (2,18,36,66,89,154):
            page.screenshot(path=str(Path(shots)/f'{device}-{int(i)}.png'))
        last=row
    print(json.dumps(dict(device=device,simulatedHz=hz,peakStepDeg=peaks,tiltedFrames=active,
                          maxTiltDeg=greatest,furthest=far,mixed=mixed,last=last[:3])),flush=True)
    assert mixed and active>=30 and far>100 and greatest>12
    assert last[:3]==[0,0,1],last
    assert max(peaks.values())<=2.9,peaks

with sync_playwright() as playwright:
    browser=launch(playwright)
    for device in os.getenv('DEVICES','desktop mobile').split():
        touch=device=='mobile'
        page=browser.new_page(viewport={'width':340 if touch else 540,'height':560 if touch else 360},
                              has_touch=touch,is_mobile=touch)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
        page.add_init_script("""window.requestAnimationFrame=()=>0
            localStorage.setItem('lantern.options',JSON.stringify({quality:'low',sound:false,reduced:false}))""")
        def instrument(route):
            response=route.fetch()
            key='  return {draw,hit,project,'
            assert response.text().count(key)==1
            route.fulfill(response=response,body=response.text().replace(key,hook+key))
        page.route('**/src/lantern/view.js*',instrument)
        page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'))
        page.wait_for_function("!!window.glideFrame",polling=200,timeout=90000)
        page.wait_for_function("!document.querySelector('#start').disabled",polling=200,timeout=90000)
        page.locator('#start').evaluate("b=>b.click()")
        replay(page,device)
        assert not errors,errors
        page.close()
    browser.close()
