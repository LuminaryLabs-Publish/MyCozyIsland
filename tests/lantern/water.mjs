import assert from 'node:assert/strict'
import * as T from '../../src/lantern/vendor/view.js'
import {shore} from '../../src/lantern/coast.js'

const scene=new T.Scene()
const coast=shore(scene,{terrain:{seed:1967}},{wax:{value:null}})
const seas=scene.children.filter(m=>m.renderOrder===10)
assert.equal(seas.length,1)
const surface=seas[0].geometry
const {index,attributes:{position:p}}=surface
const land=scene.children.filter(m=>m.receiveShadow)
const q=land[0].geometry.attributes.position
const stride=Math.sqrt(q.count)
const axis=Array.from(new Set(Array.from({length:p.count},(_,i)=>p.getX(i)))).sort((a,b)=>a-b)
const n=axis.length-1
assert.equal(axis[0],-1100)
assert.equal(axis[n],1100)
assert.equal(axis[1],q.getX(0))
assert.equal(axis[n-1],q.getX(stride-1))
assert.equal(p.count,axis.length**2)
assert(index.count/3<1200)
const vertices=new Set(),edges=new Set(),cover=new Uint8Array(n*n)
for(let i=0;i<p.count;i++){
  assert.equal(p.getY(i),0)
  assert(axis.includes(p.getZ(i)))
  vertices.add(p.getX(i)+','+p.getZ(i))
}
assert.equal(vertices.size,p.count)
// Each triangle spans one cell. Opposite edges share the same vertex
// indices, so the horizon and every interior row meet without T-junctions.
for(let i=0;i<index.count;i+=3){
  const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)]
  const [a,b,c]=ids,x=ids.map(k=>axis.indexOf(p.getX(k))),z=ids.map(k=>axis.indexOf(p.getZ(k)))
  const u=Math.min(...x),v=Math.min(...z)
  assert.equal(Math.max(...x)-u,1)
  assert.equal(Math.max(...z)-v,1)
  assert((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))>(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)))
  cover[v*n+u]++
  for(const [l,r] of [[a,b],[b,c],[c,a]]){
    const key=l*p.count+r
    assert(!edges.has(key))
    edges.add(key)
  }
}
for(const key of edges){
  const a=Math.floor(key/p.count),b=key%p.count
  if(edges.has(b*p.count+a))continue
  // Only an axis-aligned boundary of a wet block can remain unpaired.
  assert(p.getX(a)===p.getX(b)||p.getZ(a)===p.getZ(b))
}
const cells=Array.from({length:stride},(_,i)=>q.getX(i))
const cut=axis.map(x=>cells.indexOf(x))
let removed=0
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const faces=cover[y*n+x]
  if(!x||!y||x===n-1||y===n-1){assert.equal(faces,2);continue}
  assert(cut[x]>=0&&cut[y]>=0&&cut[x+1]>cut[x]&&cut[y+1]>cut[y])
  if(faces===2)continue
  assert.equal(faces,0)
  for(let j=cut[y];j<=cut[y+1];j++)for(let i=cut[x];i<=cut[x+1];i++){
    assert(q.getY(j*stride+i)>.32,'Missing sea under wet or low terrain')
  }
  removed+=(axis[x+1]-axis[x])*(axis[y+1]-axis[y])
}
// No coarse face can bring a submerged vertex across a cut.
const block=Array.from({length:stride-1},(_,i)=>cut.findIndex(v=>v>i)-1)
for(const [compact,eye] of [[false],[true],[true,{x:0,y:37,z:0}],[true,{x:0,y:180,z:40}]]){
  coast.detail(compact)
  coast.cull(()=>true,eye)
  for(const mesh of land)if(mesh.visible){
    const t=mesh.geometry.index.array
    for(let i=0;i<t.length;i+=3){
      const a=t[i],b=t[i+1],c=t[i+2]
      const x0=Math.min(a%stride,b%stride,c%stride),x1=Math.max(a%stride,b%stride,c%stride)
      const y0=Math.floor(Math.min(a,b,c)/stride),y1=Math.floor(Math.max(a,b,c)/stride)
      assert.equal(block[x0],block[x1-1])
      assert.equal(block[y0],block[y1-1])
    }
  }
  assert.equal(seas[0].geometry,surface)
  assert.equal(index.version,0)
  assert.equal(p.version,0)
}
const reduction=removed/(axis[n-1]-axis[1])**2
assert(reduction>.35)
console.log('Sea covers all wet cells and horizon strips. Buried area removed', (100*reduction).toFixed(2)+'%')
