"""Compare actual actor coverage against the same pose without scenery."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

hook = """
  const gl=renderer.getContext()
  function pixels(){
    const rgba=new Uint8Array(canvas.width*canvas.height*4)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const mask=new Uint8Array(rgba.length/4)
    for(let i=0;i<rgba.length;i+=4)
      if(rgba[i]>145&&rgba[i+1]<110&&rgba[i+2]>145)mask[i/4]=1
    return mask
  }
  function coverage(frame,solo){
    let count=0
    for(let i=0;i<solo.length;i++)count+=frame[i]&solo[i]
    return count
  }
  window.pose=(place,angle,zoom,control=false)=>{
    const s={...game.api.read()}
    const anchor={cottage:cabin,tower,mill:windmill}[place]
    if(place==='harvest'){s.x=map.palms[3].x;s.z=map.palms[3].z-1.35}
    if(anchor){s.x=anchor.x;s.z=anchor.z-(place==='cottage'?3.55:2.55)}
    Object.assign(cameraState,{angle,zoom,reduced:true,intro:false})
    draw(s,'play',.1,[],null,angle)
    const frame=pixels()
    const hidden=scene.children.filter(m=>m!==farmer&&m.visible)
    for(const m of hidden)m.visible=false
    press.draw(scene)
    const solo=pixels()
    for(const m of hidden)m.visible=true
    const sample={count:coverage(solo,solo),visible:coverage(frame,solo)}
    if(control){
      // Place the exact same canopy back upright without allowing a
      // new solve. Real leaves must obscure the farmer in BOTH paths.
      const n=ink.bendCount.value
      ink.bendCount.value=0
      press.draw(scene)
      sample.upright=coverage(pixels(),solo)
      press.draw(scene,1,.01)
      sample.retained=press.draw(scene,1,.01)
      sample.cached=coverage(pixels(),solo)
      ink.bendCount.value=n
      sample.lift=clearView.pitch.x
      sample.stencil=!!figure.stencilWrite
    }
    return sample
  }
  window.turn=()=>{
    const tree=map.palms[3],s={...game.api.read(),x:tree.x,z:tree.z-1.35,angle:-.45}
    function frame(angle,frames,reduced=false){
      Object.assign(cameraState,{angle,zoom:.42,reduced,intro:false})
      for(let i=0;i<frames;i++)draw(s,'play',1/30,[],null,angle)
      const roots=ink.bends.value
      for(let j=0;j<ink.bendCount.value*4;j+=4)
        if(Math.hypot(roots[j]-tree.x,roots[j+1]-tree.z)<.001)
          return Math.hypot(roots[j+2],roots[j+3])
      return 0
    }
    const clear=2.14
    return [frame(clear,1,true),frame(0,1),frame(0,5),frame(0,12),frame(clear,1),frame(clear,8),frame(clear,29)]
  }
  window.tag=()=>{
    const compile=figure.onBeforeCompile
    figure.onBeforeCompile=shader=>{
      compile(shader)
      shader.fragmentShader=shader.fragmentShader.replace(/}\\s*$/,'gl_FragColor=vec4(1.,0.,1.,1.);}')
    }
    figure.needsUpdate=true
    return cameraState.quality
  }
"""
with sync_playwright() as p:
    browser=launch(p)
    for quality in ['high','low']:
        page=browser.new_page(viewport={'width':560,'height':380})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
        page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.setItem('lantern.options',JSON.stringify({sound:true,reduced:false,quality:'"+quality+"'}))")
        def observe(route):
            response=route.fetch()
            key='  return {draw,hit,project,'
            assert key in response.text()
            route.fulfill(response=response,body=response.text().replace(key,hook+key))
        page.route('**/src/lantern/view.js*',observe)
        page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'))
        page.wait_for_function("!!window.tag",polling=200,timeout=90000)
        assert page.evaluate('tag()')==quality
        scores=[]
        for place,center in [('harvest',0),('palm',-.92),('cottage',0),('tower',0),('mill',0)]:
            for yaw,zoom in [(0,.42),(-.25,1),(0,1),(.25,1),(0,2.6)]:
                args=[place,center+yaw,zoom]
                result=page.evaluate("a=>pose(...a)",args)
                assert not errors,errors
                solo=result['count']
                assert solo>5 and result['visible']>=solo*.88,(quality,args,result)
                scores.append(result['visible']/max(1,solo))
        control=page.evaluate("pose('harvest',0,1,true)")
        assert not errors,errors
        assert control['retained'] and not control['stencil'] and control['lift']==0,control
        assert control['upright']<.85*control['count'],control
        assert abs(control['upright']-control['cached'])<.02*control['count'],control
        assert control['visible']-control['upright']>.20*control['count'],control
        print('Upright palm control',quality,control)
        print(quality,len(scores),'poses, minimum visible fraction',round(min(scores),3))
        # The camera changes immediately. The palm must take time in both
        # directions, even with a clear line of sight on the way back.
        motion=page.evaluate("turn()")
        clear,first,opening,full,release,returning,rest=motion
        assert clear==0 and 0<first<.1*full and first<opening<full,motion
        # Release on the very first clear draw, at the same bounded speed.
        assert full>release>returning>rest and rest<.01,motion
        assert abs((full-release)-first)<.0001,motion
        assert not errors,errors
        print(quality,'turn and recovery at 30 Hz',[round(v,4) for v in motion])
        page.close()
    browser.close()
