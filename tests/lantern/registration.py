"""Check the real WebGL paint pass using blank surfaces with no baked texture."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    url = os.getenv('ISLAND_URL', 'http://127.0.0.1:8044/').rstrip('/') + '/registration-probe'
    page.route(url, lambda route: route.fulfill(content_type='text/html', body='<link rel="icon" href="data:,">'))
    page.goto(url)
    samples = page.evaluate("""async () => {
      const T = await import('./src/lantern/vendor/view.js')
      const {maxHinges}=await import('./src/lantern/sightline.js')
      const {printingPress,drawingMaterial,paperStock} = await import('./src/lantern/paper.js')
      const spec = await (await fetch('./src/lantern/factories/Illustration.nexus')).json()
      const w=320, h=224, shift=46, depth=5
      const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,w/h,.14,820)
      const renderer=new T.WebGLRenderer({antialias:false})
      renderer.setSize(w,h)
      const gl=renderer.getContext(), press=printingPress(renderer,camera,spec.steps[0].bind.settings.value)
      const eco=await (await fetch('./src/lantern/factories/Antialiasing.nexus')).json()
      press.resize(w,h,w,h,0,eco.steps[0].bind.settings.value)
      const sheet=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshBasicMaterial({color:0xacacac}))
      scene.add(sheet)
      // A front-facing plane at constant depth translates exactly this far
      // in metres for a shift of 46 output pixels along either image axis.
      const delta=2*shift*depth/(h*camera.projectionMatrix.elements[5])
      function frame(ground,offset=0,reverse=false,d=depth){
        sheet.rotation.x=ground?-Math.PI/2:0
        if(ground){
          camera.position.set(offset,d,0)
          camera.up.set(0,0,reverse?1:-1)
          camera.lookAt(offset,0,0)
        }else{
          camera.position.set(0,offset,d)
          camera.up.set(0,1,0)
          camera.lookAt(0,offset,0)
        }
        camera.updateMatrixWorld()
        press.draw(scene)
        const bytes=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        const error=gl.getError()
        if(error!==gl.NO_ERROR||gl.isContextLost())throw Error('WebGL error '+error)
        return bytes
      }
      function compare(a,b,match){
        let world=0,screen=0,n=0
        for(let y=8;y<h-shift-8;y++)for(let x=8;x<w-shift-8;x++){
          const sample=match(x,y)
          if(sample===null)continue
          const i=4*(y*w+x),j=4*sample
          world+=Math.abs(a[j]-b[i])
          screen+=Math.abs(a[i]-b[i])
          n++
        }
        return {world:world/n,screen:screen/n}
      }
      const ground=frame(true), wall=frame(false)
      const cases={
        ground:compare(ground,frame(true,delta),(x,y)=>y*w+x+shift),
        wall:compare(wall,frame(false,delta),(x,y)=>(y+shift)*w+x),
        yaw:compare(ground,frame(true,0,true),(x,y)=>(h-1-y)*w+w-1-x),
        // An odd magnification maps pixel centres exactly. Compare only
        // the central area visible at both camera heights.
        zoom:compare(frame(true,0,false,depth/3),ground,(x,y)=>{
          const u=3*x+1-w, v=3*y+1-h
          return u>=0&&u<w&&v>=0&&v<h?v*w+u:null
        })
      }
      // Move one tilted leaf across the lens. Interpolated part IDs can
      // differ from 1 by a few ulps, leaving speckles across the foreground.
      const vec=(...v)=>({value:new T.Vector3(...v)})
      const material=drawingMaterial({
        wax:{value:paperStock()},bendCount:{value:0},arcs:{value:new Float32Array(maxHinges*3)},bends:{value:new Float32Array(maxHinges*4)},
        wash:vec(60,120,1),ranges:vec(2,10,40),finish:vec(1,1,0),
        clock:{value:0},dusk:{value:0}
      },'occluder')
      const leaf=new T.Mesh(new T.PlaneGeometry(5,4),material)
      const data=new T.Float32BufferAttribute([0,0,1, 1,0,1, 0,1,1, 1,1,1],3)
      leaf.geometry.setAttribute('stroke',data)
      leaf.geometry.setAttribute('color',data)
      leaf.rotation.y=.31
      scene.add(leaf)
      leaf.position.z=depth-.85
      const near=frame(false)
      leaf.position.z=depth-3
      const far=frame(false)
      if(!near.some((v,i)=>v!==wall[i]))throw Error('Near leaf disappeared')
      if(!far.some((v,i)=>v!==wall[i]))throw Error('Distant leaf disappeared')
      return cases
    }""")
    browser.close()
    assert not errors, errors
    for pose, result in samples.items():
        # A flat fill fails the screen difference guard. Screen-locked grain
        # fails the world difference guard even if its contrast is high.
        assert result['screen'] > 1 and result['world'] < result['screen'] * .2, samples
        print(pose, 'mean difference at world / screen points', round(result['world'], 3), round(result['screen'], 3))
