// Check the staged geometry independently of browser throughput. Every
// planting has one matrix across tiers, including during shadow refreshes.
import assert from 'node:assert/strict'
import {docs} from './survey.mjs'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {library} from '../../src/lantern/geometry.js'
import {direction,studio} from '../../src/lantern/studio.js'
import {composeLens} from '../../src/lantern/lens.js'
import {plantIsland} from '../../src/lantern/landscape.js'
import {visibleSphere} from '../../src/lantern/visibility.js'
import * as T from '../../src/lantern/vendor/view.js'

const game=await createGame(docs.Atoll,{models:[...atelier,...direction],docs})
const {map,engine}=game,book=await studio(engine,docs)
const {batch,mesh,geometryFor,assets}=await library(engine,docs.Model)
const scene=new T.Scene(),place=(type,x,y,z)=>{
  const m=mesh(type)
  m.position.set(x,y,z)
  scene.add(m)
  return m
}
const {clip}=plantIsland({map,book,scene,batch,place,geometryFor,touch:false})
const instances=scene.children.filter(m=>m.isInstancedMesh)
const stands=instances.filter(m=>m.castShadow)
assert(stands.length>0)
for(const family of ['fan','banyan','palm','coconuts','boulder','blossom','shrub']){
  for(const fine of assets[family]){
    const far=geometryFor(fine,'far')
    assert(far.index.count<geometryFor(fine,true).index.count,family)
    assert.equal(far.userData.asset.id,fine.userData.asset.id)
    for(const a of Object.values(far.attributes))assert(a.array.every(Number.isFinite))
    const {normal,stroke}=far.attributes
    for(let i=0;i<normal.count;i++){
      assert(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<.0001,family)
      assert.equal(stroke.getZ(i),fine.attributes.stroke.getZ(0))
    }
  }
}

const lens=composeLens(book,100),cs={intro:false,zoom:1,reduced:true}
const eye=new T.Vector3(),target=new T.Vector3(),s=game.api.read()
const camera=new T.PerspectiveCamera(book.camera.fov,1.78,.14,820)
const id=(x,z)=>[Math.fround(x),Math.fround(z)].join(',')
const trees=map.grove.trees.map(t=>id(t.x,t.z)).sort()
function treePositions(){
  const positions=[]
  for(const m of stands){
    const data=m.instanceMatrix.array
    for(let i=0;i<m.count;i++)positions.push(id(data[i*16+12],data[i*16+14]))
  }
  return positions.sort()
}
for(const compact of [true,false])for(const zoom of [.42,1,2.6,7]){
  cs.zoom=zoom
  let triangles=0,vertices=0,calls=0
  for(let i=0;i<24;i++){
    lens({cs,aspect:camera.aspect,menu:false,delta:1/60,s,y:.9,a:i*Math.PI/12,eye,target,t:0})
    camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
    const visible=visibleSphere(camera),distance=eye.distanceTo(target)
    clip(visible,eye,compact,distance,true)
    assert.deepEqual(treePositions(),trees)
    clip(visible,eye,compact,distance,false)
    for(const m of instances)if(m.visible){
      calls++
      triangles+=m.geometry.index.count*m.count/3
      vertices+=m.geometry.attributes.position.count*m.count
    }
    const versions=instances.map(m=>m.instanceMatrix.version)
    clip(visible,eye,compact,distance,false)
    assert.deepEqual(instances.map(m=>m.instanceMatrix.version),versions)
    const shown=treePositions()
    assert.equal(new Set(shown).size,shown.length)
    if(zoom===7)assert.deepEqual(shown,trees)
  }
  const mean=n=>Math.round(n/24)
  const stats={compact,zoom,triangles:mean(triangles),vertices:mean(vertices),calls:mean(calls)}
  console.log('Mean landscape instances over 24 headings',JSON.stringify(stats))
  assert(stats.triangles>0&&stats.triangles<40000&&stats.vertices<76000)
}

for(const name of ['bed','stall','farmer','pier','leg','arm','forearm','gull','step','sails','sign']){
  for(const g of assets[name]){
    const stamp=geometryFor(g,'far'),coarse=geometryFor(g,true)
    assert(stamp!==g&&stamp.index.count<coarse.index.count,name)
    assert.equal(stamp.userData.asset.id,g.userData.asset.id)
    assert(stamp.attributes.stroke.array.every(Number.isFinite))
    for(const dim of ['x','y','z']){
      const delta=box=>box.max[dim]-box.min[dim]
      assert(delta(stamp.boundingBox)>delta(g.boundingBox)*.45,[name,dim])
    }
  }
}
console.log('Chart props, birds, beds and actor parts retain dimensions and model identity')

// Distant clumps stay three-dimensional. No missing surfaces or detached
// instances after a return to full detail.
for(const family of ['banyan','palm','fan','boulder','shrub']){
  for(const fine of assets[family]){
    const far=geometryFor(fine,'far'),tiny=geometryFor(fine,'miniature')
    assert.equal(tiny.userData.asset,fine.userData.asset)
    assert(tiny.index.count<far.index.count&&tiny.index.count>0)
    assert(tiny.index.array.every(i=>i<tiny.attributes.position.count))
    for(const attr of Object.values(tiny.attributes))assert(attr.array.every(Number.isFinite))
    for(const dim of ['x','y','z']){
      const delta=box=>box.max[dim]-box.min[dim]
      const ratio=delta(tiny.boundingBox)/delta(far.boundingBox)
      assert(ratio>.68&&ratio<1.28,[family,dim,ratio])
    }
  }
}
const highEye=new T.Vector3(0,138,48)
function groveFaces(compact){
  clip(()=>true,highEye,compact,146,false)
  assert.deepEqual(treePositions(),trees)
  return instances.reduce((n,m)=>n+(m.visible?m.count*m.geometry.index.count/3:0),0)
}
const before=groveFaces(false),low=groveFaces(true)
assert(low<before*.7&&groveFaces(false)===before)
console.log('Map plantings preserved across detail switches',before,low)

// The camera can omit undersides only on the steep chart lens.
// Shadows, a departing tilt and shallow views must see the complete shells.
const chartDraw=(eye,shadow,settled)=>{
  clip(()=>true,eye,true,146,shadow,settled)
  return instances.filter(m=>m.visible&&m.geometry.name.endsWith('-overhead'))
}
const complete=chartDraw(highEye,true,true)
assert.equal(complete.length,0)
assert.equal(chartDraw(highEye,false,false).length,0)
const returning=stands.filter(m=>m.visible&&m.count)
assert(returning.length&&returning.every(m=>!m.material.defines?.CANOPY),
  'changing to an upright shader during a return drops the last bend')
assert.equal(chartDraw(new T.Vector3(0,60,128),false,true).length,0)
const above=chartDraw(highEye,false,true)
assert(above.length)
assert(returning.every(m=>m.material.defines?.CANOPY===1),'restore the upright shader after release')
let removed=0
for(const m of above){
  const g=m.geometry,base=g.name.split('-'),source=geometryFor(assets[base[0]][Number(base[1])],'miniature')
  assert.equal(g.attributes.position,source.attributes.position)
  assert.equal(g.attributes.stroke,source.attributes.stroke)
  const kept=g.index.array,full=source.index.array
  let j=0
  for(let i=0;i<full.length;i+=3){
    if(full[i]===kept[j]&&full[i+1]===kept[j+1]&&full[i+2]===kept[j+2]){
      j+=3
      continue
    }
    assert(source.userData.hulls.some(([a,b])=>a<=i&&i<b),'an open surface was culled')
    const tri=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(source.attributes.position,full[i+k]))
    const normal=tri[1].sub(tri[0]).cross(tri[2].sub(tri[0]))
    assert(normal.y<-.92*Math.hypot(normal.x,normal.z))
    removed+=m.count
  }
  assert.equal(j,kept.length)
}
assert(removed>2000)
assert.equal(chartDraw(highEye,true,true).length,0)
assert.deepEqual(treePositions(),trees)
console.log('Chart removes',removed,'downward faces and restores complete casters')

// Fixed map props share calls only while all of their live poses match.
const {chartLandmarks}=await import('../../src/lantern/chart.js')
const yard=new T.Scene()
const sites=['stall','sign','sign','mill','umbrella','sails'].map((type,i)=>{
  const m=mesh(type)
  m.position.set(3*i,2,-i)
  m.rotation.y=.7*i
  yard.add(m)
  return m
})
const groupChart=chartLandmarks(yard,assets,geometryFor)
const batches=yard.children.filter(m=>m.name==='Map landmarks')
assert.equal(batches.length,1)
for(const m of sites)m.geometry=geometryFor(m.geometry,'far')
const stamp=batches[0]
const expected=sites.slice(0,-1).reduce((n,m)=>n+m.geometry.index.count,0)
assert.equal(stamp.geometry.index.count,expected)
groupChart(true)
assert(stamp.visible&&sites.at(-1).visible)
assert(sites.slice(0,-1).every(m=>!m.visible))
groupChart(false)
assert(!stamp.visible&&sites.every(m=>m.visible))
sites[2].position.z+=1
groupChart(true)
assert(!stamp.visible&&sites.every(m=>m.visible))
sites[2].position.z-=1
sites[0].visible=false
groupChart(true)
groupChart(false)
assert(!stamp.visible&&!sites[0].visible&&sites[1].visible)
console.log('Map landmarks preserved face count, motion, transform and visibility fallbacks')

// Reuse one frustum across yaw reversals, zoom and portrait transitions.
// Compare it to a fresh instance at every pose, including the water bound.
{
  const lens=new T.PerspectiveCamera(40,1,.14,820)
  const clip=visibleSphere(lens)
  for(const aspect of [16/9,390/844,1]){
    lens.aspect=aspect
    lens.updateProjectionMatrix()
    for(let i=0;i<120;i++){
      const a=(i<60?i:120-i)*Math.PI/30,r=5+i
      lens.position.set(Math.sin(a)*r,.85*r,Math.cos(a)*r)
      lens.lookAt(0,1,0)
      lens.updateMatrixWorld()
      assert.equal(clip.update(),clip)
      const fresh=visibleSphere(lens)
      assert.equal(clip.aboveWater(82),fresh.aboveWater(82))
      for(let z=-50;z<=50;z+=5){
        const x=50*Math.cos(z)
        assert.equal(clip(x,4,z,6),fresh(x,4,z,6))
        const box={x,y:4,z,hx:3,hy:4,hz:2}
        assert.equal(clip.box(box),fresh.box(box))
      }
    }
  }
  console.log('Reused camera planes matched fresh visibility through 360 poses')
}

// Draw batches must leave the solver's individual trees and harvest flags
// intact, even if a quality switch happens mid-orbit or a palm is moved.
{
  const {plantDraws}=await import('../../src/lantern/plant-draw.js')
  const garden=new T.Scene()
  const plants=[]
  for(const type of ['palm','coconuts'])for(let i=0;i<3;i++){
    const m=mesh(type)
    m.position.set(2*i,1,0)
    m.scale.setScalar(1+i*.1)
    m.rotation.y=.67*i
    m.layers.set(1)
    garden.add(m)
    plants.push(m)
  }
  const batch=plantDraws(garden,plants,plants[0].material)
  const [trees,fruit]=garden.children.filter(m=>m.isInstancedMesh)
  const ink={bendCount:{value:0},bends:{value:new Float32Array([4,0,.13,.27])}}
  const clip=()=>true
  clip.boxAt=()=>1
  plants[4].visible=false
  batch.begin(clip,ink)
  assert(trees.visible&&trees.count===3&&fruit.count===2)
  assert.equal(trees.layers.mask,2)
  assert(plants.every(m=>!m.visible))
  const pose=new T.Matrix4()
  fruit.getMatrixAt(1,pose)
  assert.deepEqual(pose.elements,plants[5].matrix.elements.map(Math.fround))
  const version=trees.instanceMatrix.version
  batch.end()
  assert(!fruit.visible&&!trees.visible&&!plants[4].visible&&plants[5].visible)
  batch.begin(clip,ink)
  assert.equal(trees.instanceMatrix.version,version,'uploaded unchanged trees')
  batch.end()
  ink.bendCount.value=1
  batch.begin(clip,ink)
  assert.equal(trees.count,2)
  assert.equal(fruit.count,1)
  assert(plants[2].visible&&plants[5].visible,'moving tree and fruit need the root shader')
  batch.end()
  ink.bendCount.value=0
  plants[0].geometry=geometryFor(plants[0].geometry,'far')
  plants[4].visible=true
  plants[5].position.x+=.2
  batch.begin(clip,ink)
  assert(trees.geometry===plants[0].geometry&&trees.count===1)
  assert(plants[1].visible&&plants[2].visible&&plants[5].visible)
  assert.equal(fruit.count,2)
  batch.end()
  assert(plants.every(m=>m.visible))
  clip.boxAt=()=>-1
  batch.begin(clip,ink)
  assert(!trees.visible&&!fruit.visible&&plants[5].visible)
  batch.end()
  assert(plants.every(m=>m.visible))
  console.log('Garden batches preserve harvested fruit, changing detail, live transforms and clipping')
}
for(const flower of assets.flowers){
  const far=geometryFor(flower,'far'),near=geometryFor(flower,true)
  assert(far.index.count<near.index.count*.5)
  assert.deepEqual(far.userData.root,flower.userData.root)
  assert(far.attributes.stroke.array.every(Number.isFinite))
  assert(far.attributes.normal.array.every(Number.isFinite))
  assert.equal(far.boundingBox.min.y,near.boundingBox.min.y)
  assert(Math.abs(far.boundingBox.max.y-near.boundingBox.max.y)<.02)
}
