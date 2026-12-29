import assert from 'node:assert/strict'
import {frameBudget,displayClock,frameHistory,travelPose,orbitPoint} from '../../src/lantern/cadence.js'
import {nearest} from '../../src/lantern/game.js'

for(const touch of [false,true]){
  const budget=frameBudget(touch),target=touch?30:60
  assert.equal(budget.target,target)
  for(const panel of [30,60,75,90,120,144,165,240]){
    let draws=0,ticks=0,last=0,acc=0
    const clock=displayClock(target),auto=frameBudget(touch),start=auto.scale
    for(let i=0;i<=panel*10;i++){
      const at=i*1000/panel
      if(!clock.due(at))continue
      draws++
      if(i)auto.sample((at-last)/1000,{})
      acc+=(at-last)/1000;last=at
      while(acc>=1/60){acc-=1/60;ticks++}
    }
    assert(Math.abs(draws-1-Math.min(panel,target)*10)<=1,[panel,target,draws])
    if(panel>=target)assert(auto.scale>=start,[panel,target,auto.scale])
    assert(Math.abs(ticks-600)<=1,[panel,target,ticks])
    clock.reset();assert(clock.due(15));assert(!clock.due(16))
    assert(clock.due(2034));assert(!clock.due(2035))
  }
  const run=(sec,rate)=>{for(let i=0;i<sec*rate;i++)budget.sample(1/rate,{})}
  const initial=budget.scale,canvasRatio=budget.size(1280,720,1).ratio
  run(2,target)
  assert.equal(budget.scale,initial)
  run(5,target*.8)
  assert(budget.compact&&budget.scale<initial)
  assert.equal(budget.size(1280,720,1).ratio,canvasRatio)
  run(4,target)
  assert(budget.compact)
  run(32,target)
  assert.equal(budget.scale,1)
  for(const q of ['high','low']){
    budget.reset(q)
    const fixed=budget.scale
    run(15,9);run(30,target)
    assert.equal(budget.scale,fixed)
    assert.equal(budget.compact,q==='low')
    for(const [w,h] of [[320,568],[390,844],[1920,1080],[3840,2160]]){
      const {ratio,worldWidth,worldHeight}=budget.size(w,h,3)
      assert(ratio>0&&worldWidth>0&&worldHeight>0)
      assert(worldWidth*worldHeight<=2050000)
      assert(worldWidth<=Math.ceil(ratio*w)&&worldHeight<=Math.ceil(ratio*h))
    }
  }
}
const s={x:0,z:0,shell:[0]}
const plot={kind:'plot',x:1,z:0},palm={kind:'palm',x:-1,z:0},shell={kind:'shell',x:.5,z:0,id:0}
const sites={plots:[plot],palms:[palm],stations:[shell]}
assert.equal(nearest(s,sites),shell)
s.shell[0]=3
assert.equal(nearest(s,sites),plot)
s.shell[0]=0;plot.x=1.63;palm.x=-1.63;shell.x=1.45
assert.equal(nearest(s,sites),null)
console.log('Display deadlines across eight refresh rates, 60 Hz ticks, overload, recovery, fixed detail, pixel budgets and action radii passed')

const history=frameHistory()
assert.equal(history.report(),null)
for(let i=0;i<=610;i++)history.record(100+i*20)
history.pause()
history.record(100000)
assert.deepEqual(history.report(),{count:600,fps:50,p95:20})
for(let i=1;i<=31;i++)history.record(100000+i*50)
assert.equal(history.report().p95,50)
history.clear()
assert.equal(history.report(),null)
console.log('Opt-in timing history wraps, excludes pauses and resets on quality changes')

const a=Object.freeze({x:2,z:3,steps:2}),b=Object.freeze({x:2.06,z:3.045,steps:2.075})
const scratch={}
assert.equal(travelPose(scratch,null,b,.2),b)
assert.equal(travelPose(scratch,a,a,.4),a)
for(const f of [0,.25,.5,.9,1]){
  const frame=travelPose(scratch,a,b,f)
  assert.equal(frame,scratch)
  assert(Math.abs(Math.hypot(frame.x-a.x,frame.z-a.z)-(frame.steps-a.steps))<1e-12)
  assert(Math.abs(frame.steps-2-.075*f)<1e-12)
}
const eye={x:4.6,y:4,z:11.4},radius=Math.hypot(2.6,8.4)
for(let i=0;i<1440;i++){
  orbitPoint(eye,2,3,Math.cos(Math.PI/180),Math.sin(Math.PI/180))
  assert(Math.abs(Math.hypot(eye.x-2,eye.z-3)-radius)<1e-10)
}
assert(Math.abs(eye.x-4.6)<1e-10&&Math.abs(eye.z-11.4)<1e-10&&eye.y===4)
console.log('Interpolated stride, immutable snapshots and four complete orbits passed')

for(const touch of [false,true]){
  const b=frameBudget(touch),start=b.scale
  for(let i=0;i<8;i++)b.sample(2/b.target,{motion:3})
  assert(b.scale<start)
  const loaded=b.scale
  for(let i=0;i<24*b.target;i++)b.sample(1/b.target,{retained:true})
  assert.equal(b.scale,loaded)
  for(let i=0;i<10*b.target;i++)b.sample(1/b.target,{motion:2})
  assert(b.scale>loaded)
}
history.record(0)
history.record(20,1);history.record(60,2);history.record(70,3)
assert.equal(history.report(1).fps,50)
assert.equal(history.report(2).fps,25)
assert.equal(history.report(3).fps,100)
for(let i=1;i<=600;i++)history.record(70+i*25,1)
assert.equal(history.report(3),null)
assert.equal(history.report(1).count,600)
console.log('Motion overload, stationary retention, recovery and grouped frame times passed')

const {pickIsland,floor}=await import('../../src/lantern/world.js')
const set={plots:[],stations:[],palms:[]}
for(const [x,z] of [[1.5,2],[13.2,1.5],[-10.1,2],[8.3,-5.4]]){
  for(const angle of [0,.9,-.9]){
    const origin={x:x+Math.sin(angle)*8,y:6,z:z+Math.cos(angle)*8}
    const dy=floor(x,z)-origin.y,len=Math.hypot(dy,8)
    const hit=pickIsland(set,origin,{x:(x-origin.x)/len,y:dy/len,z:(z-origin.z)/len},{})
    assert(hit&&Math.hypot(hit.x-x,hit.z-z)<.002,'height-aware pick '+[x,z,angle])
  }
}
assert.equal(pickIsland(set,{x:30,y:6,z:8},{x:0,y:-1,z:0},{}),null)
assert.equal(pickIsland(set,{x:0,y:3,z:0},{x:0,y:1,z:0},{}),null)
console.log('Shore, ground, pier, sea and sky tap tests passed')

history.clear()
history.record(0)
for(let i=1;i<=7;i++)history.record(i*16,i)
assert.equal(history.report(1).count,2)
assert.equal(history.report(2).count,2)
assert.equal(history.report(3).count,2)
assert.equal(history.report(4).count,4)
assert.equal(history.report('tour').count,1)
assert.equal(history.report('island'),null)
history.pause()
history.record(3000,2,true)
history.record(3040,2,true)
history.record(3060,6,true)
history.record(3080,3,true)
history.record(3110,7,true)
assert.deepEqual(history.report('island'),{count:1,fps:25,p95:40})
assert.equal(history.report('tour').count,2)
assert.equal(history.report(2).count,4)
for(let i=1;i<=600;i++)history.record(3110+i*20,2,false)
assert.equal(history.report('island'),null)
assert.equal(history.report('tour'),null)
console.log('Zoom measurement includes simultaneous input, preserves walk and orbit histories')

const {readFileSync}=await import('node:fs')
const spec=JSON.parse(readFileSync(new URL('../../src/lantern/factories/Performance.nexus',import.meta.url),'utf8')).steps[0].bind.settings.value
for(const touch of [false,true]){
  const b=frameBudget(touch,spec.targets,spec.pressure)
  const args=touch?[390,844,2]:[1280,720,1]
  const begin=b.size(...args)
  let changes=0
  for(let i=0;i<48;i++)if(b.sample(5/b.target,{motion:4}))changes++
  assert.equal(changes,1)
  const min=b.size(...args),profile=spec.pressure[touch?'touch':'desktop']
  assert.equal(begin.ratio,min.ratio)
  assert(min.worldWidth*min.worldHeight<=profile.pixels)
  assert(min.worldWidth>=230&&min.worldHeight>=295)
  assert.equal(b.scale,profile.floor)
  for(let i=0;i<40*b.target;i++)b.sample(1/b.target,{motion:7})
  assert.equal(b.scale,1)
}
console.log('Severe zoom overload uses one resize, stable canvas and full recovery')

// Delayed GPU timings must never force a wait or cross a camera route.
{
  const {measurePasses}=await import('./gpu.mjs')
  let ready=false,disjoint=false,draws=0,live=0
  const gl={
    getExtension:()=>null,getParameter:()=>disjoint,
    createQuery(){live++;return {}},deleteQuery(){live--},
    beginQuery(){},endQuery(){},QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
    getQueryParameter(q,k){if(k===1)return ready;assert(ready);return 1500000}
  }
  const renderer={getContext:()=>gl,render(){draws++}},scene={},cam={}
  assert.equal(measurePasses(renderer,scene,cam).end().supported,false)
  gl.getExtension=()=>({TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2})
  const timers=measurePasses(renderer,scene,cam)
  timers.begin()
  renderer.render({name:'island-actor-shadow'},cam)
  renderer.render(scene,cam)
  renderer.render({},{})
  ready=true
  const ok=timers.end()
  for(const key of ['actor','world','paper'])assert.deepEqual(ok[key],[1.5])
  assert.equal(live,0)
  timers.begin()
  ready=false
  for(let i=0;i<40;i++)renderer.render(scene,cam)
  assert.equal(live,24)
  disjoint=true
  const stale=timers.end()
  assert.equal(stale.discarded,24)
  assert.equal(stale.skipped,16)
  assert.equal(live,0)
  assert.equal(draws,43)
  console.log('Delayed, unsupported and disjoint WebGL measurements passed')
}
