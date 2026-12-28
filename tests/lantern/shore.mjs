// Every interior edge must cancel with exactly one reverse edge, even when
// neighbouring patches use different detail. The remainder is the coastline.
import assert from 'node:assert/strict'
import * as T from '../../src/lantern/vendor/view.js'
import {shore} from '../../src/lantern/coast.js'
const scene=new T.Scene()
const coast=shore(scene,{terrain:{seed:1967}},{wax:{value:null}})
const ground=scene.children.filter(m=>m.receiveShadow)
const versions=new Map()
const inspect=(compact,eye)=>{
  coast.detail(compact)
  coast.cull(()=>true,eye)
  const edges=new Set()
  const add=(a,b)=>{
    const key=a*65536+b,reverse=b*65536+a
    assert(!edges.has(key))
    if(!edges.delete(reverse))edges.add(key)
  }
  let faces=0
  for(const m of ground){
    const {groups,index,attributes:{position:p}}=m.geometry
    if(!versions.has(index))versions.set(index,index.version)
    assert.equal(index.version,versions.get(index))
    if(!m.visible)continue
    const t=index.array
    for(const {start,count} of groups)for(let i=start;i<start+count;i+=3){
      const a=t[i],b=t[i+1],c=t[i+2]
      add(a,b);add(b,c);add(c,a)
      const up=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getZ(c)-p.getZ(a))*(p.getX(b)-p.getX(a))
      assert(up>0)
      faces++
    }
  }
  return {edges,faces}
}
const full=inspect(false),eco=inspect(true),far=inspect(true,{x:0,y:140,z:48})
assert(far.faces<eco.faces*.65&&eco.faces<full.faces)
assert.deepEqual(eco.edges,full.edges)
assert.deepEqual(far.edges,full.edges)
for(const compact of [true,false])for(let i=0;i<8;i++){
  const angle=i*Math.PI*.25
  const current=inspect(compact,{x:24*Math.sin(angle),y:5+i,z:24*Math.cos(angle)})
  assert.deepEqual(current.edges,full.edges)
  assert(current.faces>far.faces)
  assert(current.faces<(compact?eco.faces:full.faces))
}
assert.deepEqual(inspect(false),full)
console.log('Terrain faces full, Eco and chart',full.faces,eco.faces,far.faces,'boundary edges preserved',full.edges.size)

// Check the actual range selector against an independent projection. The
// projection is conservative at frustum edges, just as for the full mesh.
const camera=new T.PerspectiveCamera(50,1,.14,820)
const {visibleSphere}=await import('../../src/lantern/visibility.js')
const clip=new T.Vector3(),pos=ground[0].geometry.attributes.position
const seen=new Uint8Array(pos.count),kept=new Set()
let views=0
for(const compact of [false,true])for(const aspect of [390/844,16/9]){
  coast.detail(compact)
  camera.aspect=aspect;camera.updateProjectionMatrix()
  for(const h of [5,22,146])for(let i=0;i<4;i++){
    const angle=i*1.57+.5
    camera.position.set(2+(h+6)*Math.sin(angle),h,(h+6)*Math.cos(angle))
    camera.lookAt(0,1.5,0);camera.updateMatrixWorld()
    for(let j=0;j<pos.count;j++){
      clip.fromBufferAttribute(pos,j).project(camera)
      seen[j]=Math.max(Math.abs(clip.x),Math.abs(clip.y),Math.abs(clip.z))<=1
    }
    kept.clear()
    for(const all of [false,true]){
      coast.cull(all?()=>true:visibleSphere(camera),camera.position)
      for(const m of ground)if(m.visible){
        const {index,groups}=m.geometry,t=index.array
        for(const {start,count} of groups)for(let j=start;j<start+count;j+=3){
          const a=t[j],b=t[j+1],c=t[j+2],id=(a*65536+b)*65536+c
          if(!all)kept.add(id)
          else if(seen[a]||seen[b]||seen[c])assert(kept.has(id))
        }
      }
    }
    views++
  }
}
console.log(views,'mixed terrain frusta preserved every in-frame vertex')
