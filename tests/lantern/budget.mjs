import assert from 'node:assert/strict'
import {frameBudget,displayClock,frameHistory} from '../../src/lantern/cadence.js'
import {nearest} from '../../src/lantern/game.js'

for(const touch of [false,true]){
  const budget=frameBudget(touch),target=touch?30:60
  assert.equal(budget.target,target)
  for(const panel of [30,60,75,90,120,144,165,240]){
    let draws=0,ticks=0,last=0,acc=0
    const clock=displayClock(target)
    for(let i=0;i<=panel*10;i++){
      const at=i*1000/panel
      if(!clock.due(at))continue
      draws++
      acc+=(at-last)/1000;last=at
      while(acc>=1/60){acc-=1/60;ticks++}
    }
    assert(Math.abs(draws-1-Math.min(panel,target)*10)<=1,[panel,target,draws])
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
