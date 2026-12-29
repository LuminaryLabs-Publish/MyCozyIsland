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
