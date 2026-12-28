// Every interior edge must cancel with exactly one reverse edge, even when
// neighbouring patches use different detail. The remainder is the coastline.
import assert from 'node:assert/strict'
import * as T from '../../src/lantern/vendor/view.js'
import {shore} from '../../src/lantern/coast.js'
import {pathDistance} from '../../src/lantern/terrain.js'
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
const full=inspect(false),eco=inspect(true),far=inspect(true,{x:0,y:37,z:0})
const chart=inspect(true,{x:0,y:140,z:48})
assert(far.faces<eco.faces*.65&&eco.faces<full.faces)
assert.equal(far.faces,24085)
assert(chart.faces<15000&&chart.faces<far.faces*.63)
assert.deepEqual(eco.edges,full.edges)
assert.deepEqual(far.edges,full.edges)
assert.deepEqual(chart.edges,full.edges)
assert.deepEqual(inspect(false,{x:0,y:140,z:48}),far)
assert(ground[1].visible&&!ground[2].visible)
for(const eye of [{x:54,y:8,z:1},{x:-22,y:67,z:14},{x:0,y:76,z:8}]){
  assert.deepEqual(inspect(false,eye).edges,full.edges)
  assert(!ground[2].visible)
  assert.deepEqual(inspect(true,eye).edges,full.edges)
  assert(ground[1].visible&&ground[2].visible)
}
for(const compact of [true,false])for(let i=0;i<8;i++){
  const angle=i*Math.PI*.25
  const current=inspect(compact,{x:24*Math.sin(angle),y:5+i,z:24*Math.cos(angle)})
  assert.deepEqual(current.edges,full.edges)
  assert(current.faces>far.faces)
  assert(current.faces<(compact?eco.faces:full.faces))
}
assert.deepEqual(inspect(false),full)
console.log('Terrain faces full, Eco, far and chart',full.faces,eco.faces,far.faces,chart.faces,'boundary edges preserved',full.edges.size)

// Compare the chart to the original grid at every dry survey sample.
// Interpolation in world space also covers patches crossing the two pitches.
const grid=ground[0].geometry,map=ground[2].geometry
for(const key of ['position','normal','color','stroke'])assert.equal(map.attributes[key],grid.attributes[key])
const {position:q,color}=grid.attributes,stride=Math.sqrt(q.count)
const heights=new Set(),samples=map.index.array
let maxError=0,totalError=0,trailError=0,trailCount=0
for(let i=0;i<samples.length;i+=3){
  const a=samples[i],b=samples[i+1],c=samples[i+2]
  const x0=q.getX(a),z0=q.getZ(a),bx=q.getX(b)-x0,bz=q.getZ(b)-z0,cx=q.getX(c)-x0,cz=q.getZ(c)-z0
  const det=bx*cz-cx*bz
  const start=Math.min(a%stride,b%stride,c%stride),end=Math.max(a%stride,b%stride,c%stride)
  for(let y=Math.floor(Math.min(a,b,c)/stride);y<=Math.floor(Math.max(a,b,c)/stride);y++)for(let x=start;x<=end;x++){
    const k=y*stride+x
    if(heights.has(k)||q.getY(k)<0)continue
    const dx=q.getX(k)-x0,dz=q.getZ(k)-z0
    const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det,w=1-u-v
    if(Math.min(u,v,w)<-1e-6)continue
    heights.add(k)
    const error=Math.abs(q.getY(k)-(w*q.getY(a)+u*q.getY(b)+v*q.getY(c)))
    totalError+=error
    maxError=Math.max(maxError,error)
    if(pathDistance(q.getX(k),q.getZ(k))>1.45)continue
    for(let j=0;j<3;j++){
      const rgb=color.array
      const painted=w*rgb[a*3+j]+u*rgb[b*3+j]+v*rgb[c*3+j]
      trailError+=Math.abs(painted-rgb[k*3+j])
      trailCount++
    }
  }
}
for(let i=0;i<q.count;i++)if(q.getY(i)>=0)assert(heights.has(i))
assert(maxError<.19&&totalError/heights.size<.02)
assert(trailCount>10000&&trailError/trailCount<.05)
console.log('Chart survey samples',heights.size,'maximum height error',maxError,'mean trail colour error',trailError/trailCount)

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
  for(const h of [5,22,54,146])for(let i=0;i<4;i++){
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
