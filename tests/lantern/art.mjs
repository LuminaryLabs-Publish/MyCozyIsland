import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {library} from '../../src/lantern/geometry.js'
const read=n=>readFileSync(new URL('../../src/lantern/factories/'+n+'.nexus',import.meta.url),'utf8')
const {engine}=await createGame(read('Atoll'),{models:atelier})
const {assets,detail,mesh}=await library(engine,read('Model'))
let models=0
for(const [type,variants] of Object.entries(assets)){
 for(const g of variants){
   models++
   const {position,normal,color,stroke}=g.attributes
   assert.equal(stroke.count,position.count,type)
   assert.equal(stroke.itemSize,3,type)
   assert(position.count>0&&color.count===normal.count&&normal.count===position.count,type)
   for(const attr of [position,normal,color,stroke])assert(attr.array.every(Number.isFinite),type)
   const {min,max}=g.boundingBox
   assert(max.y>min.y&&max.x>min.x&&max.z>min.z,type)
 }
}
console.log(models,'factory outputs inspected across',Object.keys(assets).length,'families')

assert.equal(models,86)
assert.equal(Object.keys(assets).length,47)
for(const name of ['can','hoe','pouch','rod','forearm','float','oil','pot','table','ripe','drop','thread','ripple']){
  assert(assets[name].length)
}
const nodes=Object.keys(assets).map(name=>mesh(name))
const scene={traverse:visit=>nodes.forEach(visit)}
const baseline=nodes.map(m=>m.geometry)
detail(scene,true)
for(const [i,m] of nodes.entries()){
  assert(m.geometry.attributes.stroke.array.every(Number.isFinite))
  assert(m.geometry.attributes.position.count<=baseline[i].attributes.position.count)
  assert.equal(m.geometry.userData.asset.id,baseline[i].userData.asset.id)
}
assert.notEqual(nodes.find(m=>m.geometry.name==='palm-0-eco'),undefined)
detail(scene,false)
for(const [i,m] of nodes.entries())assert.equal(m.geometry,baseline[i])
console.log('All drawing attributes finite and original factory geometry restored after Eco')

function bytes(g) {
  const positions=g.getAttribute('position'),index=g.index
  assert(index && index.count%3===0,g.name)
  for (const i of index.array) assert(i<positions.count,g.name)
  return index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
}
const all=Object.entries(assets).flatMap(([name,list])=>list.map((g,i)=>mesh(name,i)))
const totals=()=>all.reduce((n,node)=>n+bytes(node.geometry),0)
const complete={traverse:f=>all.forEach(f)}
const fullBytes=totals()
detail(complete,true)
const ecoBytes=totals()
assert(fullBytes<5600000 && ecoBytes<4400000 && ecoBytes<fullBytes)
detail(complete,false)
assert.equal(totals(),fullBytes)
console.log('Mesh attributes and indices in bytes', {fullBytes,ecoBytes})

// Independent clip-space check of both terrain topologies at the two zoom
// stops. Keep all faces that have a projected vertex inside the viewport.
const T=await import('../../src/lantern/vendor/view.js')
const {visibleSphere,terrainWindow,instanceWindow}=await import('../../src/lantern/visibility.js')
const {shore}=await import('../../src/lantern/coast.js')
const coast=new T.Scene(),water=shore(coast,{terrain:{seed:19}},{wax:{value:null}})
const land=coast.children.find(m=>m.receiveShadow)
const v=new T.Vector3(),camera=new T.PerspectiveCamera(50,1,.12,240)
let views=0
for(const compact of [false,true]){
  water.detail(compact)
  const g=land.geometry,q=g.attributes.position,original=g.index.array.slice()
  const clip=terrainWindow(g),faces=new Set(),stable=g.index.version
  const key=(a,i)=>(a[i]*65536+a[i+1])*65536+a[i+2]
  const seen=new Uint8Array(q.count)
  for(const aspect of [390/844,16/9])for(const radius of [6,17])for(let i=0;i<12;i++){
    camera.aspect=aspect;camera.updateProjectionMatrix()
    const angle=i*Math.PI/6
    camera.position.set(3+radius*Math.sin(angle),radius*.54,2+radius*Math.cos(angle))
    camera.lookAt(3,1,2);camera.updateMatrixWorld()
    clip(visibleSphere(camera))
    const n=g.groups.reduce((sum,r)=>sum+r.count,0)
    assert(n>0&&n<=original.length)
    faces.clear()
    let end=0
    for(const run of g.groups){
      assert(run.start>=end&&run.count%3===0&&run.start%3===0)
      end=run.start+run.count
      assert(end<=original.length)
      for(let j=run.start;j<end;j+=3)faces.add(key(g.index.array,j))
    }
    assert.equal(faces.size,n/3)
    for(let j=0;j<q.count;j++){
      v.fromBufferAttribute(q,j).project(camera)
      seen[j]=Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1
    }
    for(let j=0;j<original.length;j+=3){
      if(seen[original[j]]||seen[original[j+1]]||seen[original[j+2]])
        assert(faces.has(key(original,j)),'visible triangle dropped')
    }
    const version=g.index.version
    clip(visibleSphere(camera));assert.equal(g.index.version,version)
    views++
  }
  clip(()=>true)
  assert.equal(g.groups.length,1)
  assert.equal(g.groups[0].count,original.length)
  assert.equal(g.index.version,stable)
}
const clump=new T.InstancedMesh(assets.grass[0],mesh('grass').material,12)
for(let i=0;i<12;i++)clump.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,2))
const original=clump.instanceMatrix.array.slice()
const cull=instanceWindow({m:clump,total:12})
cull(x=>x>5);assert.equal(clump.count,6)
assert.equal(clump.instanceMatrix.array[12],6)
cull(()=>false);assert(!clump.visible)
cull(()=>true,.34);assert.equal(clump.count,5)
cull(()=>true);assert.equal(clump.count,12)
assert.deepEqual(clump.instanceMatrix.array,original)
console.log(views,'terrain views, stable buffers and reversible instance clipping passed')
// Removing one offscreen entry must not upload the unaffected prefix.
cull(x=>x!==9)
assert.deepEqual(clump.instanceMatrix.updateRanges,[{start:9*16,count:2*16}])
cull(()=>true)
assert.deepEqual(clump.instanceMatrix.array,original)
