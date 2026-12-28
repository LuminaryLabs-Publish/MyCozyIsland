import {instanceWindow} from './visibility.js'
import {ground} from './world.js'

// Static canopies cast from a stable population even when the camera turns.
// Small ground details never participate in the sun map. They can be clipped
// or coarsened independently without losing a shadow during a turn.
export function plantIsland({map,book,scene,batch,place,geometryFor,touch}){
  const {sites,rocks}=map.landscape
  const {trees,beds}=map.grove
  const [near,mid,far]=book.performance.rings
  const foliage=[],stands=[]
  function group(type,points,shade=false){
    for(const row of batch(scene,type,points,shade)){
      const {m}=row,fine=m.geometry,coarse=geometryFor(fine,true)
      if(shade)stands.push({m,fine,coarse,cull:instanceWindow(row)})
      else foliage.push({type,m,fine,coarse,cull:instanceWindow(row)})
    }
  }
  group('banyan',trees.filter(o=>o.kind==='banyan'),true)
  group('fan',trees.filter(o=>o.kind==='palm'),true)
  for(const [type,rows] of Object.entries(beds))group(type,rows)
  group('boulder',rocks)
  let rotor
  for(const o of sites){
    place(o.kind,o.x,o.y,o.z,0,1,o.angle)
    if(o.kind==='mill'){
      rotor=place('sails',o.x,o.y+4.71,o.z+2.13)
      rotor.layers.set(0)
      rotor.castShadow=false
    }
  }
  const wings=Array.from({length:8},(_,i)=>{
    const m=place('butterfly',0,0,0,i,1.2)
    m.castShadow=false
    return m
  })
  function animate(t,s,reduced,eyeDistance){
    rotor.rotation.z=reduced?.51:t*.29+.51
    for(let i=0;i<wings.length;i++){
      const m=wings[i],{x,z}=beds.blossom[(i*41+3)%beds.blossom.length]
      m.visible=eyeDistance<mid&&(s.x-x)**2+(s.z-z)**2<near**2
      if(!m.visible)continue
      const a=i*2.65+(reduced?0:t*(.71+.09*i))
      m.position.set(x+Math.cos(a)*1.12,ground(x,z)+1.05+.295*Math.sin(a*3),z+Math.sin(a)*.67)
      m.rotation.y=-a
    }
  }
  function clip(visible,eye,compact,distance,sunPass){
    const scale=touch?book.performance.touchDensity:1
    // Restore the complete stand on a sun capture. Every intervening
    // camera-only draw reuses that texture and can omit off-camera trees.
    for(const {m,fine,coarse,cull} of stands){
      m.geometry=distance>mid||compact?coarse:fine
      cull(sunPass?()=>true:visible)
    }
    const inside=(range)=>(x,y,z,r)=>(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<(range+r)**2&&visible(x,y,z,r)
    const tuft=inside(compact?near:mid),flowers=inside(compact?mid:far)
    for(const {m,fine,coarse,cull,type} of foliage){
      const large=type==='boulder'||type==='shrub'
      m.geometry=distance>near||compact?coarse:fine
      const density=large?1:scale*(compact?.65:1)
      cull(large?visible:type==='grass'?tuft:flowers,density)
    }
  }
  return {animate,clip}
}
