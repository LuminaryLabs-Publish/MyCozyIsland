import {InstancedMesh} from './vendor/view.js'
import {instanceWindow,splitWindow} from './visibility.js'
import {ground} from './world.js'

// Static canopies cast from a stable population even when the camera turns.
// Small ground details never participate in the sun map. They can be clipped
// or coarsened independently without losing a shadow during a turn.
export function plantIsland({map,book,scene,batch,place,geometryFor,touch}){
  const {sites,rocks}=map.landscape
  const {trees,beds}=map.grove
  const [near,mid,far]=book.performance.rings
  const canopyRing=Math.sqrt(near*mid)
  const foliage=[],stands=[]
  function group(type,points,shade=false){
    for(const row of batch(scene,type,points,shade)){
      const {m}=row,fine=m.geometry,coarse=geometryFor(fine,true)
      const farGeometry=geometryFor(fine,'far')
      if(farGeometry!==coarse){
        const remote=new InstancedMesh(farGeometry,m.material,row.total)
        remote.layers.mask=m.layers.mask
        remote.castShadow=shade;remote.receiveShadow=m.receiveShadow
        scene.add(remote)
        const chart=geometryFor(fine,'miniature')
        stands.push({type,m,fine,coarse,shade,remote,farGeometry,chart,canopy:row.canopy,cull:splitWindow(row,remote,shade?2.4:.22)})
      }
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
    // Restore every shadow caster on sun captures. On intervening
    // frames draw only visible instances. Distant rocks, flowers and
    // crowns still have the original plant anchors and paint colours.
    // Distant crowns are behind the subject on the close lens. At chart
    // height the aperture and bend are fully closed. Preserve both effects
    // for every intermediate view, where trees can cross the line of sight.
    const clear=distance<near*.85||distance>=100
    for(const {type,m,fine,coarse,shade,remote,canopy,cull,farGeometry,chart} of stands){
      const threshold=book.performance.miniature.grove
      const range=threshold*(remote.geometry===chart?.93:1.07)
      remote.geometry=compact&&(type==='boulder'||distance>range)?chart:farGeometry
      if(shade)remote.material=clear?canopy:m.material
      const small=type==='blossom'
      const ring=shade?(compact?near:canopyRing):(compact?near*.72:near)
      m.geometry=compact?coarse:fine
      cull(visible,eye,ring,small?(compact?mid:far):Infinity,
        small?scale*(compact?.65:1):1,shade&&sunPass)
    }
    const inside=(range)=>(x,y,z,r)=>(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<(range+r)**2&&visible(x,y,z,r)
    const tuft=inside(compact?near:mid),flowers=inside(compact?mid:far)
    for(const {m,fine,coarse,cull,type} of foliage){
      m.geometry=distance>near||compact?coarse:fine
      const density=scale*(compact?.65:1)
      cull(type==='grass'?tuft:flowers,density)
    }
  }
  return {animate,clip}
}
