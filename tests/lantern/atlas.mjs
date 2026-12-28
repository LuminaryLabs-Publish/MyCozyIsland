import assert from 'node:assert/strict'
import {docs} from './survey.mjs'
import {createGame,load,key,persist,fresh} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {direction,names,studio} from '../../src/lantern/studio.js'
import {composeLens,paperHinge,binder} from '../../src/lantern/lens.js'
import {Vector3,PerspectiveCamera} from '../../src/lantern/vendor/view.js'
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
 for(let j=0;j<24;j++){
   lens({...pose,aspect,a:j*Math.PI/12})
   camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
   for(const [x,z] of [[-50,-6],[50,21],[6,-50],[6,50],...map.terrain.regions.map(p=>[p.x,p.z])]){
     const p=new Vector3(x,ground(x,z),z).project(camera)
     assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1&&p.z<1&&p.z>0,JSON.stringify({aspect,j,x,z,p}))
   }
   views++
 }
}
cs.intro=true;cs.zoom=1
let before=Infinity
for(let i=0;i<270;i++){
 const {z}=lens({...pose,aspect:1.7})
 assert(z<=before&&z>=1)
 before=z
}
assert.equal(cs.intro,false);assert.equal(before,1)
const cabin=map.anchors.cottage,bind=binder(config,cabin)
const front=new Vector3(-6,1,-.85)
assert.equal(bind({x:-6,z:5,y:5},front,.1,true,true),1)
assert.equal(bind({x:0,z:2,y:6},{x:0,z:0,y:1},.1,true,true),0)
const tilt=paperHinge({x:0,z:4,y:0},8,config.occlusion),skew=new Vector3(0,1,0)
for(let i=0;i<90;i++){
 tilt({x:Math.sin(i/9),y:4,z:10},{x:0,y:0,z:0},.016,true,false,skew)
 assert(Math.abs(skew.length()-1)<.00001)
}
assert(skew.y<.5)
tilt({x:2,y:4,z:-6},{x:0,y:0,z:0},.1,true,true,skew)
assert.equal(skew.y,1)
console.log(views,'map orbits, opening descent, cottage and rigid tower recovery passed')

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
