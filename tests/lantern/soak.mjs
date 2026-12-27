// Accelerated engine test. Virtual presentation times never measure a GPU.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createGame,valid,key} from '../../src/lantern/game.js'
import {displayClock,frameBudget,travelPose,orbitPoint} from '../../src/lantern/cadence.js'

const source=readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8')
for(const touch of [false,true]){
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const {api,map,engine}=await createGame(source,{storage})
  const budget=frameBudget(touch),clock=displayClock(budget.target)
  const start=api.read(),eye={x:start.x,z:start.z+5},pose={}
  const seconds=20*60+3*60,angle=1.9/60,c=Math.cos(angle),d=Math.sin(angle)
  let draws=0,last=0
  for(let i=0;i<seconds*60;i++){
    const a=i*angle,previous=api.read()
    if(i<3)api.command('act')
    api.move(.48*Math.sin(a),.48*Math.cos(a))
    engine.tick(1/60)
    const s=api.read()
    api.drain()
    if(i%360===359||i===seconds*60-1){
      assert(valid(s,map))
      assert(api.save()&&api.save())
      assert.deepEqual(JSON.parse(data.get(key)),s)
      assert(data.size<=2)
    }
    orbitPoint(eye,start.x,start.z,c,d)
    const t=i*1000/60
    if(!clock.due(t))continue
    budget.sample((t-last)/1000,{motion:3,retained:false})
    last=t;draws++
    const p=travelPose(pose,previous,s,.5)
    assert(Number.isFinite(p.x+p.z)&&p.steps>=previous.steps&&p.steps<=s.steps)
  }
  assert(Math.abs(Math.hypot(eye.x-start.x,eye.z-start.z)-5)<1e-8)
  assert.equal(draws,seconds*budget.target)
  assert.equal(api.read().beds[9].stage,4)
  assert(api.read().steps>2400)
  const restored=await createGame(source,{storage})
  assert.deepEqual(restored.api.read(),api.read())
  console.log('Virtual seconds',seconds,'Nexus ticks',seconds*60,'scheduled draws',draws,'reload matched')
}
