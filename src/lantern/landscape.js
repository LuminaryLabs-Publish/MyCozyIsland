import {InstancedMesh,BufferGeometry,Vector3} from './vendor/view.js'
import {instanceWindow,splitWindow} from './visibility.js'
import {ground} from './world.js'

// A chart ray moves at most this far sideways per metre down.
// Reject a closed face only if its outward normal points away from
// every eye in this cone. Open leaves and stems always keep both sides.
const run=.92
function chartSurface(chart){
  const hulls=chart.userData.hulls
  if(!hulls)return chart
  const {position,stroke}=chart.attributes
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3()
  const indices=chart.index.array,keep=[]
  let hull=0
  const sway=y=>{const t=Math.max(0,Math.min(1,(y-2)/2.9));return t*t*(3-2*t)}
  for(let i=0;i<indices.length;i+=3){
    while(hull<hulls.length&&i>=hulls[hull][1])hull++
    if(hull<hulls.length&&i>=hulls[hull][0]){
      a.fromBufferAttribute(position,indices[i])
      b.fromBufferAttribute(position,indices[i+1]).sub(a)
      c.fromBufferAttribute(position,indices[i+2]).sub(a)
      normal.crossVectors(b,c)
      // Bound the change of each edge under the shader's two sine
      // waves over *all* phases. Neither wave moves the local Z axis.
      let x=0,y=0,z=0
      if(stroke.getZ(indices[i])===1){
        const h=sway(a.y)
        const limit=(edge,k,scale)=>{
          const t=sway(a.y+edge.y)
          return scale*(Math.abs(t-h)+Math.min(t,h)*Math.min(2,Math.abs(k)))
        }
        const bx=limit(b,.84*b.z,.096),by=limit(b,1.65*b.x,.084)
        const cx=limit(c,.84*c.z,.096),cy=limit(c,1.65*c.x,.084)
        x=Math.abs(b.z)*cy+Math.abs(c.z)*by
        y=Math.abs(b.z)*cx+Math.abs(c.z)*bx
        z=Math.abs(b.x)*cy+Math.abs(b.y)*cx+Math.abs(c.x)*by+Math.abs(c.y)*bx+bx*cy+by*cx
      }
      if(normal.y+y+run*Math.hypot(Math.abs(normal.x)+x,Math.abs(normal.z)+z)<-1e-5)continue
    }
    keep.push(indices[i],indices[i+1],indices[i+2])
  }
  if(keep.length===indices.length)return chart
  const g=new BufferGeometry()
  for(const [key,attribute] of Object.entries(chart.attributes))g.setAttribute(key,attribute)
  g.setIndex(keep)
  g.name=chart.name+'-overhead'
  g.userData.asset=chart.userData.asset
  g.userData.root=chart.userData.root
  g.userData.pivot=chart.userData.pivot
  g.boundingBox=chart.boundingBox
  return g
}

// All grove plantings use yaw and a uniform scale. Include the full
// motion envelope for the crown when bounding the furthest possible ray.
function chartBounds(m,chart){
  if(!chart.userData.hulls)return null
  const {min,max}=chart.boundingBox
  const radius=Math.hypot(Math.max(-min.x,max.x)+.096,Math.max(-min.z,max.z))
  const array=m.instanceMatrix.array
  let reach=0,top=-Infinity
  for(let i=0;i<m.count*16;i+=16){
    const scale=Math.hypot(array[i],array[i+1],array[i+2])
    reach=Math.max(reach,Math.hypot(array[i+12],array[i+14])+radius*scale)
    top=Math.max(top,array[i+13]+(max.y+.084)*scale)
  }
  return {reach,top,geometry:chartSurface(chart)}
}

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
        stands.push({type,m,fine,coarse,shade,remote,farGeometry,chart,top:chartBounds(m,chart),canopy:row.canopy,
          cull:splitWindow(row,remote,shade?2.4:.22,[coarse,farGeometry,chart])})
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
  function clip(visible,eye,compact,distance,sunPass,settled=true){
    const scale=touch?book.performance.touchDensity:1
    // Restore every shadow caster on sun captures. On intervening
    // frames draw only visible instances. Distant rocks, flowers and
    // crowns still have the original plant anchors and paint colours.
    // Distant crowns are behind the subject on the close lens. At chart
    // height the trees stand upright. Preserve the directional bend
    // for every intermediate view, where trees can cross the line of sight.
    // The upright shader omits the hinge. A fast zoom can reach the
    // chart well before a leaning crown finishes its return.
    const clear=settled&&(distance<near*.85||distance>=100)
    const overhead=compact&&distance>=100&&settled&&!sunPass
    const reach=overhead?Math.hypot(eye.x,eye.z):0
    for(const {type,m,fine,coarse,shade,remote,canopy,cull,farGeometry,chart,top} of stands){
      const threshold=book.performance.miniature.grove
      const range=threshold*(remote.geometry===chart?.93:1.07)
      remote.geometry=compact&&(type==='boulder'||distance>range)?chart:farGeometry
      if(overhead&&top&&reach+top.reach<run*(eye.y-top.top))remote.geometry=top.geometry
      if(shade)remote.material=clear?canopy:m.material
      const small=type==='blossom'
      const ring=shade?(compact?near:canopyRing):(compact?near*.72:near)
      m.geometry=compact?coarse:fine
      cull(visible,eye,ring,small?(compact?mid:far):Infinity,
        small?scale*(compact?.65:1):1,shade&&sunPass,shade&&settled)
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
