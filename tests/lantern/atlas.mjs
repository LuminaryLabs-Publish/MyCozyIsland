import assert from 'node:assert/strict'
import {docs} from './survey.mjs'
import {createGame,load,key,persist,fresh} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {direction,names,studio} from '../../src/lantern/studio.js'
import {composeLens,paperHinge,sightPlane} from '../../src/lantern/lens.js'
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
// The cottage stays upright behind the player and leans as a single
// piece even when the line of sight passes exactly through its centre.
const sight=new Vector3(),slope=new Vector3(),origin=new Vector3(),skew=new Vector3(0,1,0)
const cottage=paperHinge({x:0,y:0,z:3.5},config.architecture.height,{...config.occlusion,...config.architecture})
sightPlane({x:0,y:7,z:9},origin,sight,slope)
cottage(sight,slope,origin,.016,true,false,skew)
assert(skew.z>0&&skew.z<config.architecture.landmark)
cottage(sight,slope,origin,.016,true,true,skew)
assert(Math.abs(skew.z-config.architecture.landmark)<1e-6)
sightPlane({x:0,y:7,z:-9},origin,sight,slope)
cottage(sight,slope,origin,.016,true,true,skew)
assert.deepEqual(skew,new Vector3(0,1,0))
const tilt=paperHinge({x:0,z:4,y:0},8,config.occlusion)
function lean(x,z,snap=true){
 sightPlane({x,y:9,z},origin,sight,slope)
 tilt(sight,slope,origin,.016,true,snap,skew)
 assert(Math.abs(skew.length()-1)<1e-6&&skew.y>=Math.cos(config.occlusion.landmarkDegrees*Math.PI/180)-1e-6)
 return skew.clone()
}
for(let i=0;i<90;i++)lean(Math.sin(i/9),10,false)
assert(skew.y<.99999)
assert(lean(0,10).z>0)
const left=lean(-1,10),right=lean(1,10)
assert(left.x>0&&right.x<0&&Math.abs(left.x+right.x)<1e-6)
assert(lean(-.001,10).distanceTo(lean(.001,10))<.001)
assert.deepEqual(lean(2,-6),new Vector3(0,1,0))
assert.deepEqual(lean(0,1),new Vector3(0,1,0))
for(let i=0;i<720;i++){
 const a=i*Math.PI/360
 lean(10*Math.sin(a),10*Math.cos(a))
}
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
