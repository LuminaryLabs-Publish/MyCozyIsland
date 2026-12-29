"""Measure real draw intervals in a single foreground browser. No forced clock, readback or screenshots."""
import os, json, statistics, math
from pathlib import Path
from playwright.sync_api import sync_playwright
from playcheck import launch

root = os.getenv("ISLAND_URL","http://127.0.0.1:8044/")
duration = float(os.getenv('SECONDS_PER_SCENE','16'))
timers = os.getenv('ISLAND_GPU')=='1'
runs = int(os.getenv('RUNS','1'))
hold = float(os.getenv('SUSTAIN_SECONDS','0'))
assert duration>0 and runs>=1 and hold>=0
quality = os.getenv('ISLAND_QUALITY','auto')
assert quality in ('auto','low','high')
sizes = {'desktop': (1280,720,1), 'fullhd': (1920,1080,1), 'mobile': (390,844,2)}
with sync_playwright() as p:
    browser = launch(p)
    for name in os.getenv('DEVICES','desktop mobile').split():
        w,h,dpr = sizes[name]
        page = browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,
                        is_mobile=name=='mobile', has_touch=name=='mobile')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console', lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
        page.add_init_script("localStorage.setItem('lantern.options', JSON.stringify({quality:'"+quality+"',reduced:false,sound:" + ('true' if os.getenv('ISLAND_AUDIO')=='1' else 'false') + "}))")
        def observe(route):
            response=route.fetch()
            original=response.text()
            hook="  const cs=view.cameraState"
            assert original.count(hook)==1
            # Measure simulation, input, HUD, audio and scheduling separately
            # from the actual scene submission. Never stall the GPU here.
            entry='function loop(ms){'
            assert original.count(entry)==1
            original=original.replace(entry,entry+'window.frameStart=performance.now();')
            route.fulfill(response=response,body=original.replace(hook,hook+"""
  const submit=view.draw
  window.sampleLog=[]
  window.routeTime=0;window.drive="";window.began=0
  // Browser event to first matching submitted pose. Excludes device and scanout latency.
  window.responses=[]
  const waiting=new Map()
  addEventListener('keydown',e=>{
    if(!e.repeat&&['q','w','d'].includes(e.key))
      waiting.set(e.key,{ms:performance.now(),yaw:cs.angle,steps:api.read().steps})
  },true)
  addEventListener('keyup',e=>waiting.delete(e.key),true)
  view.draw=(...args)=>{
    const at=performance.now()
    // Issue wheel events through the normal input handler. Traverse close-up,
    // the map and back on a real six-second cycle, independent of draw rate.
    if(window.drive==='zoom'||window.drive==='tour'){
      const phase=(at-window.began)*Math.PI/3000
      const scale=.42*Math.pow(7/.42,.5-.55*Math.cos(phase))
      const distance=z=>Math.log(z/2.6)*(z>2.6?2:1)
      canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:(distance(scale)-distance(cs.zoom))/.0026,cancelable:true}))
    }
    const submitting=performance.now()
    submit(...args)
    const elapsed=performance.now()-submitting
    const state=api.read()
    for(const [key,event] of waiting){
      if(key==='q'?cs.angle!==event.yaw:args[0].steps!==event.steps){
        window.responses.push({key,ms:Math.round((performance.now()-event.ms)*10)/10})
        waiting.delete(key)
      }
    }
    if(!window.warming)window.sampleLog.push({...view.renderStats,at,submitMs:elapsed,beforeDraw:at-(window.frameStart??at),mode:args[1],clock:state.time,distance:state.steps,yaw:cs.angle,eye:view.renderStats.distance,zoom:cs.zoom})
    if(window.drive==='walk'){
      const left=(state.time-window.routeTime)%2.4>=1.2
      held.delete(left?'KeyD':'KeyA');held.delete(left?'d':'a');held.add(left?'KeyA':'KeyD');held.add(left?'a':'d')
    }
  }"""))
        page.route('**/src/lantern/host.js*',observe)
        if timers:
            def instrument(route):
                response=route.fetch()
                script=Path(__file__).with_name("gpu.mjs").read_text().replace("export function","function")
                key="const press=printingPress(renderer,camera,illustration)"
                assert response.text().count(key)==1
                route.fulfill(response=response,body=response.text().replace(key,key+"\n"+script+
                    "\nwindow.gpuProbe=measurePasses(renderer,scene,camera)\n"))
            page.route('**/src/lantern/view.js*',instrument)
        page.goto(root,timeout=60000)
        page.wait_for_function("!document.querySelector('#start').disabled",polling=100,timeout=90000)
        page.locator('#start').evaluate("b=>b.click()")
        page.wait_for_function("window.sampleLog?.filter(s=>s.mode==='play').length>=5",polling=500,timeout=90000)
        renderer=page.evaluate("""()=>{
           const gl=document.querySelector('canvas').getContext('webgl2')
           const info=gl.getExtension('WEBGL_debug_renderer_info')
           return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
        }""")
        page.wait_for_timeout(8500 if quality=='auto' else 1800)
        if os.getenv('ISLAND_NATIVE')=='1':
            assert not any(k in renderer.lower() for k in ('swiftshader','llvmpipe','software','softpipe')),renderer
        scenes=os.getenv('SCENES','walk orbit combined zoom chart').split()
        for run in range(runs*(2 if hold else 1)):
          if hold and run==runs:
            page.evaluate("window.warming=true;sampleLog.length=0")
            page.keyboard.down('q')
            page.keyboard.down('w')
            page.wait_for_timeout(hold*1000)
            page.keyboard.up('w')
            page.keyboard.up('q')
            page.evaluate("window.warming=false")
          for scenario in scenes:
            assert scenario in ['garden','walk','orbit','combined','zoom','tour','chart']
            page.evaluate("s=>{window.routeTime=sampleLog.at(-1)?.clock||0;window.drive=s;window.began=performance.now();window.responses=[]}",scenario)
            if scenario=='chart':
                page.keyboard.press('0')
                page.keyboard.press('m')
                page.wait_for_function("sampleLog.at(-1)?.zoom===7 && sampleLog.at(-1).eye>100",polling=200)
                page.wait_for_timeout(1200)
            if scenario in ('orbit','combined','tour','chart'):page.keyboard.down('q')
            if scenario in ('combined','tour'):page.keyboard.down('w')
            if scenario=='walk':page.keyboard.down('d')
            page.wait_for_timeout(650)
            page.evaluate('sampleLog.length=0;window.gpuProbe?.begin()')
            page.wait_for_timeout(duration*1000)
            page.wait_for_function("sampleLog.length>=6",polling=400,timeout=60000)
            # A slow machine can skip both zoom endpoints in one cycle.
            # Extend only until the actual route is covered. Preserve every
            # interval, including the original stall, in the reported times.
            if scenario in ('zoom','tour'):
                page.wait_for_function("""() => {
                    const log=window.sampleLog
                    if(!log.some(r=>r.zoom<.8)||!log.some(r=>r.zoom>6.3))return false
                    let near=Infinity,far=0
                    for(const r of log){near=Math.min(near,r.eye);far=Math.max(far,r.eye)}
                    return far-near>45
                }""",polling=250,timeout=60000)
            samples,gpu=page.evaluate("[sampleLog.slice(),window.gpuProbe?.end()??null]")
            if gpu and gpu['supported']:
                for key in ('actor','world','paper'):
                    values=gpu[key]
                    gpu[key]=dict(n=len(values),medianMs=round(statistics.median(values),3) if values else None)
            page.evaluate("window.drive=''")
            for k in 'adwq':page.keyboard.up(k)
            travelled=samples[-1]['distance']-samples[0]['distance']
            turn=abs(samples[-1]['yaw']-samples[0]['yaw'])
            if scenario in ('walk','combined','tour'):assert travelled>1,travelled
            if scenario in ('orbit','combined','tour','chart'):assert turn>.5,turn
            eyes=[s['eye'] for s in samples]
            scales=[s['zoom'] for s in samples]
            if scenario=='chart':
                assert min(scales)==7 and min(eyes)>100
                page.keyboard.press('0')
            if scenario in ('zoom','tour'):
                assert min(scales)<.8 and max(scales)>6.3 and max(eyes)-min(eyes)>45,(min(scales),max(scales),min(eyes),max(eyes))
                page.keyboard.press('0')
            times=[b['at']-a['at'] for a,b in zip(samples,samples[1:])]
            assert not errors and all(x['mode']=='play' for x in samples),errors
            # The preceding draw can stall for most of the interval. Keep
            # the remaining time separate, without assigning it to the GPU.
            slow=times.index(max(times))
            start,following=samples[slow:slow+2]
            gap=dict(submission=round(start['submitMs'],2),nextPreDraw=round(following['beforeDraw'],2),
                zoom=[round(s['zoom'],3) for s in (start,following)],actor=start['actorShadow'],
                staticShadow=start['shadow'],calls=start['calls'],triangles=start['triangles'])
            ordered=sorted(times)
            p95=ordered[math.ceil(len(times)*.95)-1]
            p99=ordered[math.ceil(len(times)*.99)-1]
            response=page.evaluate("responses.slice()")
            target=samples[-1]['target']
            over=sum(ms>1500/target for ms in times)
            avg=lambda k:round(statistics.mean(float(s[k]) for s in samples),2)
            end=samples[-1]
            print(json.dumps(dict(device=name,browser=browser.browser_type.name,version=browser.version,
                run=run%runs+1,afterSustain=run>=runs,viewport=[w,h,dpr],renderer=renderer,quality=quality,scene=scenario,
                eyeRange=[round(min(eyes),2),round(max(eyes),2)],zoomRange=[round(min(scales),3),round(max(scales),3)],n=len(times),seconds=round(sum(times)/1000,2),fps=round(1000/statistics.mean(times),2),
                median=round(statistics.median(times),2),p95=round(p95,2),p99=round(p99,2),over1_5Periods=over,firstSubmit=response,submitMs=avg('submitMs'),
                metres=round(travelled,2),yaw=round(turn,2),shadowPct=round(100*avg('shadow')),triangles=avg('triangles'),calls=avg('calls'),last=[end['width'],end['height'],end['detail']],
                target=target,gpu=gpu,worstInterval=gap,overBudget=sum(ms>1000/target for ms in times),
                beforeDrawMs=avg('beforeDraw'),actorShadowPct=round(100*avg('actorShadow')),
                maxMs=round(max(times),2),overTwoPeriods=sum(ms>2000/target for ms in times),
                worldResizes=sum((a['worldWidth'],a['worldHeight'])!=(b['worldWidth'],b['worldHeight']) for a,b in zip(samples,samples[1:])),
                retained=round(sum(bool(r.get('retained')) for r in samples)/len(samples),3),world=[end.get('worldWidth'),end.get('worldHeight')],textures=end['textures'],geometries=end['geometries'])),flush=True)
        page.close()
    browser.close()
