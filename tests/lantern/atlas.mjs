import './segments.mjs'
import {checkPalm,checkRoots} from './roots.mjs'
import assert from 'node:assert/strict'
import {verifyGlide} from './glide.mjs'
import {docs} from './survey.mjs'
import {createGame,load,key,persist,fresh} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {direction,names,studio} from '../../src/lantern/studio.js'
import {sightlines,dampTilt} from '../../src/lantern/sightline.js'
import {library} from '../../src/lantern/geometry.js'
import {composeLens} from '../../src/lantern/lens.js'
import {Vector3,PerspectiveCamera,BoxGeometry,mergeGeometries} from '../../src/lantern/vendor/view.js'
import {walkable,ground} from '../../src/lantern/world.js'
const {engine,map}=await createGame(docs.Atoll,{models:[...atelier,...direction],docs})
const config=await studio(engine,docs)
const seed=1967
let proofs=0
async function replay(n,bind){
  const r=await engine.n.sequence.run(docs[n],bind,{record:true})
  const check=(await engine.n.sequence.reproduce(r.receipt)).outputs
  for(const k in check)assert.deepEqual(r.outputs[k],check[k])
  proofs++
  return check
}
const {island:farm}=await replay('Atoll',{seed})
const {landscape}=await replay('Landscape',{seed})
const {grove}=await replay('Botanical',{seed,clearings:landscape.sites})
assert.deepEqual((await replay('Island',{farm,landscape,grove})).island,map)
for(const n of names)assert.deepEqual((await replay(n,{})).profile,config[n.toLowerCase()])
for(const family of ['cottage','banyan','butterfly','mill','sails','umbrella','shrub','reeds','lily','blossom','sign','stall','fan'])
  await replay('Model',{family,variant:0,seed:73})
console.log('Reproduced all',Object.keys(docs).length,'Nexus sequences across',proofs,'receipts')
const s=fresh(map),cs={zoom:7,intro:false,reduced:false}
const eye=new Vector3(),target=new Vector3(),lens=composeLens(config,100)
const pose={cs,menu:false,delta:1/60,s,y:ground(s.x,s.z),a:0,eye,target,t:0}
let views=0
for(const aspect of [320/844,390/844,1,16/9,844/390]){
 const {fov,near,far}=config.camera.lens
 const camera=new PerspectiveCamera(fov,aspect,near,far)
 for(let j=0;j<120;j++){
   lens({...pose,aspect,a:j*Math.PI/60})
   camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
   for(const [x,z] of [[-50,-6],[50,21],[6,-50],[6,50],...map.terrain.regions.map(p=>[p.x,p.z])]){
     const p=new Vector3(x,ground(x,z),z).project(camera)
     assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1&&p.z<1&&p.z>0,JSON.stringify({aspect,j,x,z,p}))
   }
   views++
 }
}
let tested=0
for(const aspect of [390/844,16/9]){
 const camera=new PerspectiveCamera(config.camera.fov,aspect,.14,820)
 for(let j=0;j<24;j++){
   const a=j*Math.PI/12
   let lastPitch=0, lastDistance=0
   for(let i=0;i<=60;i++){
     const stop=Math.min(2,Math.floor(i/20)),lo=config.camera.stops[stop]
     cs.zoom=lo+(config.camera.stops[stop+1]-lo)*(i/20-stop)
     lens({...pose,aspect,a})
     const d=eye.distanceTo(target),pitch=Math.asin((eye.y-target.y)/d)*180/Math.PI
     assert(pitch>=lastPitch-1e-6&&pitch<75&&d>lastDistance)
     if(i%20===0)assert(Math.abs(pitch-[25,39,52,69][i/20])<.001)
     camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
     const chest=new Vector3(s.x,pose.y+1,s.z).project(camera)
     const feet=new Vector3(s.x,pose.y,s.z).project(camera)
     assert(Math.abs(chest.x)<.68&&Math.abs(chest.y)<.55&&feet.y>-.69)
     lastPitch=pitch;lastDistance=d;tested++
   }
 }
}
console.log(tested,'oblique poses, monotone zoom and farmer framing passed')
cs.intro=true;cs.zoom=1
let before=Infinity
for(let i=0;i<270;i++){
 const {z}=lens({...pose,aspect:1.7})
 assert(z<=before&&z>=1)
 before=z
}
assert.equal(cs.intro,false);assert.equal(before,1)
// Use real factory triangles rather than testing an assumed obstacle radius.
const {mesh,ink,geometryFor,assets}=await library(engine,docs.Model)
checkPalm(config,mesh,ink,geometryFor)
checkRoots(assets,geometryFor)
const actor=new Vector3(),aim=new Vector3(0,1,0)
function fixture(kind,z){
  const m=mesh(kind)
  m.position.z=z
  const solver=sightlines({children:[m]},ink,config.occlusion,config.architecture)
  function frame(x,y,z,dt=1/60,reduced=false,enabled=true){
    const camera=new Vector3(x,y,z)
    const focus=solver.adjust(camera,aim,actor,dt,enabled,reduced,false)
    solver.update(camera,actor,dt,enabled,reduced,false)
    const bend=ink.bendCount.value?Math.hypot(...ink.bends.value.slice(2,4)):0
    assert(Number.isFinite(bend))
    assert(Math.abs(camera.distanceTo(focus)-Math.hypot(x,y-1,z))<1e-6)
    assert(Math.abs(aim.y-1)<1e-6)
    return bend
  }
  return {m,frame,solver}
}
const cabin=fixture('cottage',3.55)
assert.equal(cabin.frame(0,7,-9),0)
const initial=cabin.frame(0,7,9)
assert(initial>0&&initial<=config.occlusion.maxSpeed/60+1e-6)
const full=cabin.frame(0,7,9,.016,true)
assert(full>initial&&full<=config.architecture.landmark+.00001)
assert(ink.house.value.z>0&&Math.abs(ink.house.value.length()-1)<1e-6)
assert(cabin.solver.pitch.x>0)
assert.equal(cabin.frame(0,7,-9,.016,true),0)
assert.equal(cabin.solver.pitch.x,0)
const tower=fixture('lighthouse',4)
const previousUp=new Vector3(0,1,0)
for(let i=0;i<720;i++){
  const a=i*Math.PI/360,dt=1/60
  const k=tower.frame(10*Math.sin(a),9,10*Math.cos(a),dt)
  assert(k<=config.occlusion.landmark+.0001)
  assert(Math.abs(ink.tower.value.length()-1)<1e-6)
  assert(previousUp.distanceTo(ink.tower.value)<.04)
  previousUp.copy(ink.tower.value)
}
assert.equal(tower.frame(0,9,1,.016,true),0)
assert.equal(tower.frame(0,9,-10,.016,true),0)
const palm=fixture('palm',2.6)
assert.equal(palm.frame(0,6,-9),0)
let bend=palm.frame(0,6,9)
assert(bend>0&&bend<.025)
for(let i=0;i<45;i++){
  const next=palm.frame(0,6,9)
  assert(next>=bend-1e-6&&next-bend<.08)
  bend=next
}
assert(bend>.05&&bend<=config.occlusion.lean+.0001)
assert.equal(palm.solver.pitch.x,0)
// Crossing the centre line must not flip a settled object in one frame.
// The visible tilt is still approaching the target. Compare
// against an unperturbed replay so ordinary settling is not mistaken
// for a side change, then repeat the check at rest.
const reference=fixture('palm',2.6)
reference.frame(0,6,-9)
for(let i=0;i<46;i++)reference.frame(0,6,9)
for(const dx of [-.001,.001,-.001,.001]){
  reference.frame(0,6,9)
  const target=ink.bends.value.slice(2,4)
  palm.frame(dx,6,9)
  assert(Math.hypot(ink.bends.value[2]-target[0],ink.bends.value[3]-target[1])<.001)
}
for(let i=0;i<40;i++)bend=palm.frame(0,6,9)
const prior=ink.bends.value.slice(2,4)
for(const dx of [-.001,.001,-.001,.001]){
  palm.frame(dx,6,9)
  assert(Math.hypot(ink.bends.value[2]-prior[0],ink.bends.value[3]-prior[1])<.001)
}
const firstReturn=palm.frame(0,6,-9)
assert(firstReturn<bend&&firstReturn>0&&bend-firstReturn<=config.occlusion.maxSpeed/60+.00001)
for(let i=0;i<120;i++)bend=palm.frame(0,6,-9)
assert.equal(bend,0)
assert.equal(palm.frame(0,6,9,.1,true,false),0)
assert.deepEqual(palm.m.position,new Vector3(0,0,2.6))
// A hollow view through two parts of a single model has bounds on the
// sightline but contains no blocking triangle. Neither part should move.
const gap=fixture('palm',2.6)
gap.m.geometry=mergeGeometries([-2,2].map(x=>new BoxGeometry(.32,5,.25).translate(x,2.5,0)))
gap.m.geometry.computeBoundingBox()
assert.equal(gap.frame(0,6,9),0)
// Small differences decay exponentially on both axes. Reversing or
// stopping must take effect immediately, without a hidden previous goal.
const motion=config.occlusion
for(const hz of [30,60,120]){
  const row={x:.04,z:-.03,tx:-.08,tz:.06}
  for(let i=0;i<hz/5;i++)dampTilt(row,1/hz,motion,false)
  const remaining=Math.exp(-motion.damping*.2)
  assert(Math.abs(row.x-(-.08+.12*remaining))<1e-9)
  assert(Math.abs(row.z-(.06-.09*remaining))<1e-9)
  const {x,z}=row
  row.tx=.48;row.tz=-.30
  assert(!dampTilt(row,0,motion,false)&&x===row.x&&z===row.z)
  assert(dampTilt(row,1/hz,motion,false)&&row.x>x&&row.z<z)
  assert(Math.abs((row.x-x)*(row.tz-z)-(row.z-z)*(row.tx-x))<1e-9)
  row.tx=row.x;row.tz=row.z
  assert(!dampTilt(row,1/hz,motion,false))
  row.tx=row.tz=0
  assert(dampTilt(row,0,motion,true)&&row.x===0&&row.z===0)
}
console.log(views,'map orbits, opening descent, mesh gaps, depth limits, damped recovery and 720 tower angles passed')

const legacy=fresh(map)
delete legacy.sketches
Object.assign(legacy,{x:12.2,z:0,lit:true,meals:2,bag:[1,2,3,4,5,6]})
legacy.beds[9]={stage:3,crop:1,wait:9.5}
assert(!walkable(map,legacy.x,legacy.z))
const old=JSON.stringify(legacy),data=new Map([[key,old]])
const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
const saved=load(storage,map)
assert.equal(saved.status,'saved')
assert.deepEqual(saved.s,{...legacy,...map.spawn,sketches:0})
assert.equal(data.get(key),old)
assert(persist(storage,saved.s,map))
assert.equal(data.get(key+'.backup'),old)
for(const invalid of [{x:70},{x:12.2,bag:[]},{x:12.2,sketches:0},{sketches:512}]){
 assert.equal(load({getItem:()=>JSON.stringify({...legacy,...invalid})},map).status,'invalid')
}
console.log('Legacy beach relocation, crop and inventory preservation, backup and corrupt save rejection passed')

// Replay a palm obstruction, then remove it for the first 100 ms and beyond.
// Sample the same wall-clock instants on a phone and two desktop rates.
function palmTurn(hz){
  const p=fixture('palm',2.6)
  const values=[]
  const step=1/hz
  for(const [z,seconds] of [[9,.2],[9,.4],[-9,.1],[-9,.3],[-9,1.5]]){
    let value
    for(let i=0;i<Math.round(seconds*hz);i++)value=p.frame(0,6,z,step)
    values.push(value)
  }
  const [opening,open,release,closing,rest]=values
  assert(opening>0&&opening<open&&release<open&&closing<release&&closing>0&&rest===0,JSON.stringify(values))
  return values
}
const at30=palmTurn(30)
for(const hz of [60,120]){
  for(const [i,k] of palmTurn(hz).entries())assert(Math.abs(k-at30[i])<1e-5,[hz,i,k,at30[i]])
}
// Releasing on the journey to the island view must not snap the camera.
const wall=fixture('cottage',3.55)
wall.frame(0,7,9,1/60,true)
const raised=wall.solver.pitch.x
const outward=()=>wall.frame(0,130,55,1/60,false,false)
outward()
assert(wall.solver.pitch.x>0&&wall.solver.pitch.x<raised)
for(let i=0;i<120;i++)outward()
assert.equal(ink.bendCount.value,0)
assert.equal(wall.solver.pitch.x,0)
assert(wall.frame(0,7,9)>0)
console.log('30/60/120 Hz direct damping and recovery match. Island pitch releases smoothly and restores on return.')

// A canopy can straddle the line behind a sample, or a parallel probe
// can lie exactly on its edge. An infinite ray is not a visibility test.
const segment=fixture('palm',0)
segment.m.geometry=new BoxGeometry(3,5,.15).translate(0,2,-1.4)
segment.m.geometry.computeBoundingBox()
assert.equal(segment.frame(0,6,9,.016,true),0)
const parallel=fixture('palm',0)
parallel.m.geometry=new BoxGeometry(1.6,4,.15).translate(.8,2,1.4)
parallel.m.geometry.computeBoundingBox()
assert(parallel.frame(0,6,9,.016,true)>0)
const reversal=fixture('palm',2.6)
for(let i=0;i<36;i++)reversal.frame(0,6,9)
const beforeHitch=ink.bends.value.slice(2,4)
reversal.frame(-8,6,0,.35)
assert(Math.hypot(ink.bends.value[2]-beforeHitch[0],ink.bends.value[3]-beforeHitch[1])<.08)
for(let i=0;i<140;i++)reversal.frame(-8,6,0)
assert.equal(ink.bendCount.value,0)
console.log('Finite camera segments, parallel probes and a dropped-frame return passed')

verifyGlide(config,mesh,ink)
