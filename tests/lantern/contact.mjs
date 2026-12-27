import {strict as assert} from 'node:assert'
import * as T from '../../src/lantern/vendor/view.js'
import {assemble} from '../../src/lantern/geometry.js'
import {sculpt} from '../../src/lantern/models.js'
import {makeActing} from '../../src/lantern/acting.js'
const vec=(...a)=>new T.Vector3(...a)
const scene=new T.Scene()
const assets={}
const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
function place(type,x,y,z,v=0,scale=1,angle=0,parent=scene){
 const g=(assets[type]??=[])[v]??=assemble(sculpt({family:type,variant:v,seed:73}).geometry)
 const m=new T.Mesh(g,mat)
 m.name=type;m.position.set(x,y,z);m.rotation.y=angle;m.scale.setScalar(scale)
 parent.add(m);return m
}
const farmer=new T.Group(),body=place('farmer',0,0,0,0,1,0,farmer)
const limbs=[-1,1].map(s=>[place('leg',s*.146,.421,0,0,1,0,farmer),place('arm',s*.329,.891,0,0,1,0,farmer)])
farmer.position.y=.04;scene.add(farmer)
const cabin=vec(-6,.74,-3.85)
const float=place('float',0,.21,2.7)
const fields=[[place('bed',0,0,1.365,3),place('crop',0,.121,1.365)]]
place('bed',-9,0,-8,2)
const animate=makeActing({place,scene,farmer,body,limbs,vec,assets,cabin})
const hands=farmer.children.filter(m=>m.name==='forearm')
const threads=scene.children.filter(m=>m.name==='thread')
const table=scene.children.find(m=>m.name==='table')
let seenWater=false,seenRing=false,seenTable=false
const target=vec(),actual=vec()
const holds={can:[[-.178,.185,-.063],[.178,.185,-.063]],rod:[[0,0,-.117],[0,0,.072]],hoe:[[0,0,-.137],[0,0,.067]],pouch:[[-.143,.05,0],[.143,.05,0]]}
let checks=0,maxReach=0,dist=0
for(const kind of ['water','till','plant','cast','catch','idle','harvest']){
 const near={kind:'plot',x:0,y:0,z:1.22,id:0}
 const s={x:0,z:0,time:14,meals:4,lit:false,cast:0,beds:[{crop:0,stage:3,wait:14}]}
 let events=[{type:kind}]
 let contacts=0
 for(let index=0;index<(kind==='cast'?210:69);index++){
  if(kind==='cast')s.cast=.001+index/60
  const t=index/60
  body.position.y=.013*Math.sin(t*2.35);farmer.rotation.y=0;fields[0][1].rotation.z=0;fields[0][0].geometry=assets.bed[3]
  animate({s,near,events,t,dt:1/60,reduced:false,walking:false,menu:false,ending:false,swing:0,float,fields})
  events=[]
  scene.updateMatrixWorld(true)
  if(kind==='water'){
    seenWater ||= scene.children.some(m=>m.name==='drop'&&m.visible)
    seenRing ||= scene.children.some(m=>m.name==='ripple'&&m.visible)
  }
  seenTable ||= table.visible
  for(const mesh of farmer.children)if(mesh.visible&&holds[mesh.name]){
   for(const [i,grip] of holds[mesh.name].entries()){
    target.set(...grip).applyMatrix4(mesh.matrixWorld)
    actual.set(0,-.255,0).applyMatrix4(hands[i].matrixWorld)
    dist=Math.max(dist,target.distanceTo(actual))
    maxReach=Math.max(maxReach,limbs[i][1].scale.y)
    contacts++
   }
  }
  if(kind==='cast'){
   target.set(0,.307,0).applyMatrix4(float.matrixWorld)
   actual.set(0,.5,0).applyMatrix4(threads.at(-1).matrixWorld)
   dist=Math.max(dist,target.distanceTo(actual))
   contacts++
  }
 }
 checks+=contacts
 console.log(kind,contacts,'contact checks')
}
assert(checks>=980&&dist<1e-6)
assert(seenWater&&seenRing&&seenTable)
assert(maxReach<1.4)
console.log(checks,'hand and line checks. Max endpoint error',dist,'max upper arm scale',maxReach)
