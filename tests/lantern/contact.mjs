import {strict as assert} from 'node:assert'
import * as T from '../../src/lantern/vendor/view.js'
import {assemble} from '../../src/lantern/geometry.js'
import {sculpt} from '../../src/lantern/models.js'
import {makeActing} from '../../src/lantern/acting.js'
import {floor} from '../../src/lantern/world.js'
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

// Inspect the actual rendered vertices after parent transforms. A curve
// exercises yaw changes during a stance as well as the move to a new step.
function bottom(mesh){
 const p=mesh.geometry.attributes.position
 let k=0
 for(let i=1;i<p.count;i++)if(p.getY(i)<p.getY(k))k=i
 return vec().fromBufferAttribute(p,k)
}
const sole=bottom(limbs[0][0]),hoe=farmer.children.find(m=>m.name==='hoe'),edge=bottom(hoe)
const walker={steps:0,x:0,z:0,time:12,meals:0,lit:false,cast:0,beds:[{stage:1,crop:-1}]}
function pose(yaw,walking,dt,near=null,events=[],reduced=false){
 farmer.position.set(walker.x,floor(walker.x,walker.z)+.04,walker.z)
 farmer.rotation.y=yaw
 body.position.y=0
 animate({s:walker,near,events,t:walker.time,dt,reduced,walking,menu:false,ending:false,
   swing:walking?Math.sin(walker.steps*4.4):0,float,fields})
 scene.updateMatrixWorld(true)
}
let planted=0,travelError=0,strikes=0
for(const rate of [30,60])for(const pier of [false,true]){
 const dt=1/rate,previous=[null,null]
 for(let frame=0;frame<rate;frame++){
   const d=frame*dt*(pier?3.1:4.5),a=pier?Math.PI/2:d/2.4
   walker.steps=d
   walker.x=pier?12.4+d:2.4*(1-Math.cos(a))
   walker.z=pier?1.5:2.4*Math.sin(a)
   pose(a,true,dt)
   for(let i=0;i<2;i++){
     const v=sole.clone().applyMatrix4(limbs[i][0].matrixWorld)
     const height=v.y-floor(v.x,v.z)
     assert(height>=-1e-6&&height<.09,'boot above ground during stride')
     if(Math.abs(height)<1e-7){
       if(previous[i]){
         travelError=Math.max(travelError,v.distanceTo(previous[i]))
         planted++
       }
       previous[i]=v
     }else previous[i]=null
   }
 }
 pose(0,false,dt)
 for(const [leg] of limbs){
   actual.copy(sole).applyMatrix4(leg.matrixWorld)
   assert(Math.abs(actual.y-floor(actual.x,actual.z))<1e-6,'both feet down after release')
 }
}
assert(planted>60&&travelError<1e-6)
const plot={kind:'plot',x:0,y:floor(0,0),z:0,id:0}
for(let step=0;step<=32;step++)for(const reduced of [false,true]){
 const radius=step*.05
 const yaw=radius*2.2
 walker.x=-Math.sin(yaw)*radius;walker.z=-Math.cos(yaw)*radius
 for(let frame=0;frame<28;frame++){
   pose(yaw,false,1/60,plot,frame?[]:[{type:'till'}],reduced)
   for(const [,upper] of limbs)maxReach=Math.max(maxReach,upper.scale.y)
   if(frame===21){
     actual.copy(edge).applyMatrix4(hoe.matrixWorld)
     assert(hoe.visible&&Math.abs(actual.y-plot.y-.125)<1e-6,'blade reaches the soil')
     assert(Math.max(Math.abs(actual.x),Math.abs(actual.z))<.832,'blade stays inside the bed')
     strikes++
   }
 }
}
assert(maxReach<1.4)
console.log({planted,travelError,strikes,maxReach})
