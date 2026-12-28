"""Isolate graphics stages in an ephemeral test page. This is not an FPS test."""
import math,os,json,statistics
from playwright.sync_api import sync_playwright
from playcheck import launch

with sync_playwright() as p:
    browser=launch(p)
    page=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,device_scale_factor=2)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.add_init_script("""let frames=[],tm=0
      window.requestAnimationFrame=f=>frames.push(f)
      window.pump=(n,ms)=>{while(n--){tm+=ms;frames.splice(0).forEach(f=>f(tm))}}
      localStorage.setItem('lantern.options',JSON.stringify({quality:'auto',sound:false,reduced:true}))""")
    def intercept(route):
        r=route.fetch()
        body=r.text()
        hook='const cs=view.cameraState'
        assert hook in body
        route.fulfill(response=r,body=body.replace(hook,hook+';window.viewTest=view;window.islandAPI=api'))
    def stages(route):
        r=route.fetch()
        body=r.text()
        target='const press=printingPress(renderer,camera,illustration)'
        assert target in body
        route.fulfill(response=r,body=body.replace(target,target+"""
  const gl=renderer.getContext(),read=new Uint8Array(4)
  const drawPass=renderer.render.bind(renderer)
  const updateBuffer=gl.bufferSubData.bind(gl)
  let bytes=0
  gl.bufferSubData=(...args)=>{
    const a=args[2];bytes+=(args[4]||a.length)*a.BYTES_PER_ELEMENT
    return updateBuffer(...args)
  }
  let times={}
  renderer.render=(s,c)=>{
    const label=s===scene?(c===camera?'world':'actor'):'paper'
    const start=performance.now()
    drawPass(s,c)
    gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,read)
    times[label]=(times[label]||0)+performance.now()-start
  }
  window.probe=n=>{
    bytes=0;times={}
    window.viewTest.cameraState.angle=n*Math.PI/12
    const start=performance.now()
    window.pump(1,40)
    const elapsed=performance.now()-start
    const stats=window.viewTest.renderStats
    return {...times,rest:elapsed-Object.values(times).reduce((a,b)=>a+b,0),bytes,
      triangles:stats.triangles,draws:stats.calls,shadow:stats.shadow,width:stats.worldWidth}
  }
  window.forceDepth=()=>renderer.shadowMap.needsUpdate=true
  window.waterOn=state=>{for(const obj of scene.children)if(obj.renderOrder===10)obj.visible=state}
  // Compile these variants only on the intercepted diagnostic page.
  let stock,leaves
  window.isolate=mode=>{
    const sea=scene.children.find(o=>o.renderOrder===10).material
    stock??=sea.fragmentShader
    const variant=mode==='no foam'?stock.replace('foam+glint','glint'):
      mode==='no reflections'?stock.replace('float refl=pow','float refl=0.*pow'):stock
    if(mode==='no foam'||mode==='no reflections'){
      if(stock===variant)throw Error('Sea shader did not match '+mode)
    }
    if(sea.fragmentShader!==variant){sea.fragmentShader=variant;sea.needsUpdate=true}
    if(!leaves){
      leaves=new Set()
      scene.traverse(o=>{if(o.material?.defines?.LANDMARK)leaves.add(o.material)})
      if(!leaves.size)throw Error('Missing landmark material')
    }
    for(const m of leaves){
      if(mode==='no landmark lean')delete m.defines.LANDMARK
      else m.defines.LANDMARK=1
      m.needsUpdate=true
    }
    // Compile and finish before counting any frames.
    probe(23)
  }
  window.timerAvailable=!!gl.getExtension('EXT_disjoint_timer_query_webgl2')
"""))
    page.route('**/src/lantern/host.js*',intercept)
    page.route('**/src/lantern/view.js*',stages)
    page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'),timeout=90000)
    page.wait_for_function("window.viewTest && document.querySelector('#start:enabled')",polling=150,timeout=90000)
    page.evaluate("document.querySelector('#start').click();pump(30,150)")
    isolate=os.getenv('ISLAND_ISOLATE')=='1'
    cases=['turn','sea hidden','force shadow','walk and turn']
    if isolate:
        cases=['turn','no reflections','no foam','no landmark lean','restored']
    for mode in cases:
        if isolate:
            page.evaluate('mode=>isolate(mode)',mode)
        if mode=='walk and turn':page.keyboard.down('w')
        samples=page.evaluate("""mode=>{
            waterOn(mode!=='sea hidden')
            let a=[]
            for(let n=0;n<24;n++){
              if(mode==='force shadow')forceDepth()
              a.push(probe(n))
            }
            return a
        }""",mode)
        assert not errors,errors
        avg={key:round(statistics.mean(s.get(key,0) for s in samples),2) for key in ('rest','world','paper','actor','bytes','triangles','draws','shadow','width')}
        print(json.dumps({'case':mode,'timerQuery':page.evaluate('timerAvailable'),**avg}),flush=True)
    browser.close()
