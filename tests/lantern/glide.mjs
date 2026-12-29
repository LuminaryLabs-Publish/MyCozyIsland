import assert from 'node:assert/strict'
import {sightlines,maxHinges} from '../../src/lantern/sightline.js'
import {composeLens} from '../../src/lantern/lens.js'
import {Vector3} from '../../src/lantern/vendor/view.js'

function hingeUp(ink){
  if(!ink.bendCount.value)return new Vector3(0,1,0)
  const bends=ink.bends.value,x=bends[2],z=bends[3]
  return new Vector3(x,Math.sqrt(1-x*x-z*z),z)
}

// Sample the rigid up vector delivered to the shader. A spring can reach
// a good final pose and still jump or reverse sharply on the way there.
export function verifyGlide(config,mesh,ink){
  const peaks={}
  for(const hz of [30,60,120])for(const route of ['walk','orbit','zoom','mixed','hitch','steady']){
    const tree=mesh('palm'),nuts=mesh('coconuts')
    const solver=sightlines({children:[tree,nuts]},ink,config.occlusion,config.architecture)
    const actor=new Vector3(),eye=new Vector3(),target=new Vector3(),lens=composeLens(config,100)
    const up=new Vector3(0,1,0),last=up.clone(),velocity=new Vector3()
    let step=0,acceleration=0,peakLean=0
    for(let i=0;i<hz*6;i++){
      const t=i/hz,mixed=route==='mixed'
      let a=0
      if(route==='orbit')a=1.7*Math.cos(t*2)
      if(mixed)a=.8*Math.sin(t*3.9)
      if(route==='hitch'&&t>1.1&&t<2.1)a=2.4
      const x=route==='walk'?2.45*Math.cos(t*2):mixed?1.35*Math.sin(t*2.2):0
      const zoom=(route==='zoom'||mixed) ? .42+6.58*(.5-.5*Math.cos(2.52*t))**2:.42
      const dt=route==='hitch'&&i%hz===Math.floor(hz*.1) ? .26:1/hz
      actor.set(x,0,-1.35)
      lens({cs:{zoom},aspect:1.5,delta:dt,s:actor,y:0,a,eye,target,t})
      const enabled=eye.distanceTo(target)<100
      solver.adjust(eye,target,actor,dt,enabled,false,false)
      solver.update(eye,actor,dt,enabled,false,false)
      const u=hingeUp(ink)
      const v=u.clone().sub(last).multiplyScalar(hz)
      step=Math.max(step,last.angleTo(u)*180/Math.PI)
      acceleration=Math.max(acceleration,v.distanceTo(velocity)*hz)
      peakLean=Math.max(peakLean,up.angleTo(u)*180/Math.PI)
      if(t>2&&route==='steady')assert(last.equals(u),'settled canopy drifted')
      velocity.copy(v);last.copy(u)
    }
    const label=route+'@'+hz
    peaks[label]=+step.toFixed(3)
    assert(step<=(route==='hitch'?3.6:110/hz),label+' step '+step)
    if(route!=='hitch')assert(acceleration<24,label+' acceleration '+acceleration)
    assert(peakLean>10&&peakLean<=42.001,label+' tilt '+peakLean)
  }
  console.log('Largest hinge step in degrees',JSON.stringify(peaks))

  // Exercise each eligible factory on both sides of the player, including
  // a late frame during reversal and another on exit to the chart.
  const roots={palm:2.6,fan:2.2,banyan:2.6,shrub:.55,reeds:.38,blossom:.32,grass:.32,flowers:.32,
    stall:2,umbrella:1.5,sign:.83,crop:.32,cottage:3.55,lighthouse:4,mill:3.1}
  for(const [kind,z] of Object.entries(roots)){
    const m=mesh(kind)
    m.position.z=z
    if(kind==='grass')m.position.y=.18 // A raised bank puts the blades at boot height.
    const root=m.position.clone()
    const solver=sightlines({children:[m]},ink,config.occlusion,config.architecture)
    const actor=new Vector3(),eye=new Vector3(),aim=new Vector3(0,1,0),last=new Vector3(0,1,0)
    let tilted=false
    for(let i=0;i<210;i++){
      const enabled=i<111
      const a=enabled&&i>=32?3.7*Math.sin((i-32)*.077):0
      const dt=i===35||i===112 ? .23:1/30
      eye.set(9*Math.sin(a),6,9*Math.cos(a))
      solver.adjust(eye,aim,actor,dt,enabled,false,false)
      solver.update(eye,actor,dt,enabled,false,false)
      const up=hingeUp(ink)
      assert(last.angleTo(up)*180/Math.PI<=3.6,kind+' jumped at draw '+i)
      if(up.y<.9999)tilted=true
      last.copy(up)
    }
    assert(tilted&&m.position.equals(root)&&ink.bendCount.value===0,kind+' must lean and recover in place')
  }
  console.log('Tilt and recovery passed for',Object.keys(roots).length,'mesh families')

  // Force more blockers into the corridor than the shader can carry.
  // A waiting root should be at the start of its glide on its first draw.
  const crowd=Array.from({length:maxHinges+1},(_,i)=>{
    const m=mesh('palm')
    m.position.set((i-maxHinges/2)*.015,0,2.6)
    return m
  })
  const solver=sightlines({children:crowd},ink,config.occlusion,config.architecture)
  const actor=new Vector3(),aim=new Vector3(0,1,0),eye=new Vector3(0,6,9)
  function sample(refresh=false){
    solver.adjust(eye,aim,actor,1/30,true,false,refresh)
    solver.update(eye,actor,1/30,true,false,refresh)
    const count=ink.bendCount.value,data=ink.bends.value
    assert(count<=maxHinges)
    for(let j=0;j<4*count;j+=4)
      if(Math.abs(data[j]-crowd.at(-1).position.x)<.001)return Math.hypot(data[j+2],data[j+3])
    return 0
  }
  for(let i=0;i<45;i++)assert.equal(sample(),0)
  assert.equal(ink.bendCount.value,maxHinges)
  crowd[0].visible=false
  let entry=sample(true)
  for(let i=0;i<90&&!entry;i++)entry=sample()
  assert(entry>0&&entry<.01,'queued palm entered at '+entry)
  console.log('Queued palm starts upright after a hinge becomes available')
}
