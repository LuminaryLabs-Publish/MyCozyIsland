"""Compare actual actor coverage against the same pose without scenery."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

hook = """
  window.pose=(place,angle,zoom,solo)=>{
    const s={...game.api.read()}
    const anchor={cottage:cabin,tower,mill:windmill}[place]
    if(anchor){s.x=anchor.x;s.z=anchor.z-(place==='cottage'?3.55:2.55)}
    Object.assign(cameraState,{angle,zoom,reduced:true,intro:false})
    draw(s,'play',.1,[],null,angle)
    const hidden=scene.children.filter(m=>m!==farmer&&m.visible)
    if(solo){
      for(const m of hidden)m.visible=false
      press.draw(scene)
      for(const m of hidden)m.visible=true
    }
    const gl=renderer.getContext(),pixels=new Uint8Array(canvas.width*canvas.height*4)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let count=0
    for(let i=0;i<pixels.length;i+=4)
      if(pixels[i]>145&&pixels[i+1]<110&&pixels[i+2]>145)count++
    return count
  }
  window.tag=()=>{
    const compile=figure.onBeforeCompile
    figure.onBeforeCompile=shader=>{
      compile(shader)
      shader.fragmentShader=shader.fragmentShader.replace(/}\\s*$/,'gl_FragColor=vec4(1.,0.,1.,1.);}')
    }
    figure.needsUpdate=true
  }
"""
with sync_playwright() as p:
    browser=launch(p)
    for quality in ['high','low']:
        page=browser.new_page(viewport={'width':560,'height':380})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
        page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('lantern.options',JSON.stringify({quality:'"+quality+"'}))")
        def observe(route):
            response=route.fetch()
            key='  return {draw,hit,project,'
            assert key in response.text()
            route.fulfill(response=response,body=response.text().replace(key,hook+key))
        page.route('**/src/lantern/view.js*',observe)
        page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'))
        page.wait_for_function("!!window.tag",polling=200,timeout=90000)
        page.evaluate('tag()')
        scores=[]
        for place,center in [('palm',-.92),('cottage',0),('tower',0),('mill',0)]:
            for yaw,zoom in [(0,.42),(-.25,1),(0,1),(.25,1),(0,2.6)]:
                args=[place,center+yaw,zoom]
                actual,solo=page.evaluate('a=>[pose(...a,false),pose(...a,true)]',args)
                assert not errors,errors
                assert solo>5 and actual>=solo*.88,(quality,args,actual,solo)
                scores.append(actual/solo)
        print(quality,len(scores),'poses, minimum visible fraction',round(min(scores),3))
        page.close()
    browser.close()
