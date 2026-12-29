"""Drive a slow frame sequence, check both the real canvas pixels and invalidation.
Separate from profile.py because framebuffer readback distorts timing.
"""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

with sync_playwright() as p:
    browser=launch(p)
    page=browser.new_page(viewport={'width':720,'height':480},reduced_motion='reduce')
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.add_init_script("""
      let time=0,frames=[]
      window.requestAnimationFrame=f=>frames.push(f)
      window.pump=(n,ms)=>{
        while(n--){
          time+=ms
          frames.splice(0).forEach(f=>f(time))
        }
        const gl=document.querySelector('canvas').getContext('webgl2')
        const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
        let colors=new Set(),hash=0
        for(let i=0;i<data.length;i+=116){
          const col=(data[i]<<16)+(data[i+1]<<8)+data[i+2]
          colors.add(col)
          hash=Math.imul(31,hash)+col|0
        }
        return {...window.inspected.renderStats,colors:colors.size,hash}
      }
    """)
    def inspect(route):
        response=route.fetch()
        hook="const cs=view.cameraState"
        assert hook in response.text()
        route.fulfill(response=response,body=response.text().replace(hook,hook+';window.inspected=view'))
    page.route('**/src/lantern/host.js*',inspect)
    page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'))
    page.wait_for_function("!document.querySelector('#start').disabled",polling=100,timeout=60000)
    page.locator('#start').evaluate('b=>b.click()')
    def frames(n=1,ms=40):
        stat=page.evaluate('v=>pump(...v)',[n,ms])
        assert not errors and stat['colors']>1500, (stat,errors)
        return stat
    first=frames()
    lean=frames(28,150)
    assert lean['detail']=='compact'
    assert first['width']==lean['width'] and first['worldWidth']>lean['worldWidth']
    retained=frames(3)
    assert retained['retained'],retained
    page.evaluate("for(let i=0;i<40;i++)dispatchEvent(new Event('resize'))")
    duplicate=frames()
    assert duplicate['resizes']==retained['resizes'] and duplicate['retained'],duplicate
    page.evaluate("inspected.cameraState.angle=.32")
    yaw=frames()
    assert not yaw['actorShadow'] and not yaw['shadow'] and not yaw['retained'],yaw
    assert yaw['hash']!=retained['hash']
    page.keyboard.press('e')
    action=frames()
    assert not action['retained'] and action['shadow'] and action['hash']!=retained['hash']
    page.evaluate("inspected.cameraState.angle=1.9")
    turn=frames()
    assert not turn['retained'] and turn['hash']!=action['hash']
    page.keyboard.down('w')
    page.keyboard.down('q')
    moving=frames(2)
    page.keyboard.up('w')
    page.keyboard.up('q')
    assert moving['actorShadow'] and not moving['shadow'] and not moving['retained'],moving
    assert moving['hash']!=turn['hash']
    page.keyboard.press('m')
    # Reduced motion snaps on the first draw. The next draw is at rest.
    chart=frames()
    assert chart['motion']&4 and not chart['retained'] and not chart['shadow'],chart
    assert chart['distance']>moving['distance'] and chart['hash']!=moving['hash']
    page.keyboard.press('m')
    home=frames()
    assert home['motion']&4 and home['distance']<chart['distance'] and not home['retained'],home
    for i in range(2):
        page.evaluate("inspected.quality('high')")
        high=frames()
        assert high['detail']=='full' and not high['retained']
        assert not high['actorShadow'] and high['shadow']
        assert high['textures']<=retained['textures']
        page.evaluate("inspected.quality('low')")
        low=frames()
        assert low['actorShadow'] and low['shadow']
        assert low['detail']=='compact' and not low['retained']
    assert not errors, errors
    print('Live canvas colours, retained depth, action, orbit, chart zoom and repeated High/Eco swaps passed')
    browser.close()
