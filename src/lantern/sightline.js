// A hinge is keyed by its planting, never by a slot in a culled instance
// buffer. Test the upright mesh, so clearing the view cannot undo its own fix.
import {Matrix4,Raycaster,Vector3} from './vendor/view.js'

export const maxHinges=16
const probes=[
  // height, horizontal offset, weight. Brim, face, shoulders, waist, boots.
  [1.56,0,5],[1.25,0,5],[.9,0,4],[1.84,0,3],
  // On a steep view the front and back of the straw brim are as
  // important as its sides. The last coordinate runs toward the eye.
  [1.54,0,4,.61],[1.54,.42,3,.42],[1.54,-.42,3,.42],
  [1.54,0,3,-.6],[1.54,.42,2,-.42],[1.54,-.42,2,-.42],
  [1.54,-.6,2],[1.54,.6,2],[1.25,-.31,2],[1.25,.31,2],
  [.86,-.34,1],[.86,.34,1],[.49,0,1],[.2,0,1],
  [.5,.22,1,.3],[.5,-.22,1,.3],[.16,0,1,.24]
]
const trees=new WeakMap()
const a=new Vector3(),b=new Vector3(),c=new Vector3(),point=new Vector3()
const ray=new Raycaster().ray
// Factory parts keep their triangles together. Bound consecutive runs once
// per geometry, shared by all plantings. Both faces of paper can hide a ray.
function bounds(geometry){
  let node=trees.get(geometry)
  if(node)return node
  const p=geometry.attributes.position,index=geometry.index.array
  function build(start,end){
    const box=geometry.boundingBox.clone().makeEmpty()
    if(end-start<=48){
      for(let i=start;i<end;i++)box.expandByPoint(point.fromBufferAttribute(p,index[i]))
      return {box,start,end}
    }
    const mid=start+3*Math.floor((end-start)/6)
    const left=build(start,mid),right=build(mid,end)
    return {box:box.union(left.box).union(right.box),left,right}
  }
  node=build(0,index.length)
  trees.set(geometry,node)
  return node
}
// Every node on one probe uses the same inverse direction. Stop at
// the target sample, including for a tree just behind the gardener.
// Explicitly handle a parallel ray lying on a box face (0 * Infinity).
const reciprocal=new Vector3()
let segmentLength
function crosses({min,max}){
  const o=ray.origin,r=reciprocal
  let low=0,high=segmentLength
  if(!r.x){if(o.x<min.x||o.x>max.x)return false}
  else{
    const a=(min.x-o.x)*r.x,b=(max.x-o.x)*r.x
    low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b))
    if(high<low)return false
  }
  if(!r.y){if(o.y<min.y||o.y>max.y)return false}
  else{
    const a=(min.y-o.y)*r.y,b=(max.y-o.y)*r.y
    low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b))
    if(high<low)return false
  }
  if(!r.z)return o.z>=min.z&&o.z<=max.z
  const a=(min.z-o.z)*r.z,b=(max.z-o.z)*r.z
  return Math.max(low,Math.min(a,b))<=Math.min(high,Math.max(a,b))
}
function intersects(node,p,index,limit){
  if(!crosses(node.box))return false
  if(node.left)return intersects(node.left,p,index,limit)||intersects(node.right,p,index,limit)
  for(let i=node.start;i<node.end;i+=3){
    a.fromBufferAttribute(p,index[i])
    b.fromBufferAttribute(p,index[i+1])
    c.fromBufferAttribute(p,index[i+2])
    if(ray.intersectTriangle(a,b,c,false,point)&&point.distanceToSquared(ray.origin)<limit)return true
  }
  return false
}

const rotation=new Matrix4(),toLocal=new Matrix4(),origin=new Vector3(),end=new Vector3()
// Invert the same rigid rotation used by paper.js. The rays move into model
// space, keeping the source meshes, simulation, picking and shadow map fixed.
function blocked(row,x,z,samples,eye,stop=Infinity){
  const cos=Math.sqrt(1-x*x-z*z),q=1/(1+cos)
  const u=1-x*x*q,v=-x*z*q,w=1-z*z*q
  const root=row.root
  rotation.set(u,-x,v,0, x,cos,z,0, v,-z,w,0, 0,0,0,1)
  point.copy(root).applyMatrix4(rotation).negate().add(root)
  rotation.setPosition(point)
  let mask=0,weight=0
  for(const part of row.parts){
    const {geometry,inverse}=part
    toLocal.multiplyMatrices(inverse,rotation)
    origin.copy(eye).applyMatrix4(toLocal)
    const tree=bounds(geometry)
    ray.origin.copy(origin)
    for(let i=0;i<samples.length;i++){
      if(mask&(1<<i))continue
      end.copy(samples[i]).applyMatrix4(toLocal)
      const dir=ray.direction.subVectors(end,origin)
      const limit=dir.lengthSq()
      if(!limit)continue
      segmentLength=Math.sqrt(limit)
      dir.divideScalar(segmentLength)
      reciprocal.set(dir.x?1/dir.x:0,dir.y?1/dir.y:0,dir.z?1/dir.z:0)
      if(intersects(tree,geometry.attributes.position,geometry.index.array,limit)){
        mask|=1<<i
        weight+=probes[i][2]
        if(weight>=stop)return weight
      }
    }
  }
  return weight
}

// Recheck from the unbent pose, then try progressively larger clearances.
// Prefer leaning away from the subject along the camera plane. An offset
// canopy can clear more cheaply sideways, even if its root is on axis.
const directions=[null,0,.65,-.65,1.25,-1.25,1.55,-1.55]
function solve(row,samples,eye,dx,dz,side,limit,reduced){
  // A small change in the camera or a new detail mesh must not force
  // a new side. Keep a solution only while the real rays still clear
  // and it stays on the camera-facing side of the planting.
  const tracking=!reduced&&row.hold&&!row.lift&&(row.tx||row.tz)
  if(tracking&&row.residual===0&&row.tx*dx+row.tz*dz>=0){
    if(!blocked(row,0,0,samples,eye,1))return false
    if(!blocked(row,row.tx,row.tz,samples,eye,1))return true
  }
  const obstruction=blocked(row,0,0,samples,eye)
  if(!obstruction)return false
  row.lift=0
  let best=obstruction,tx=0,tz=0
  const lateral=Math.max(-1,Math.min(1,side/1.35))
  const angle=Math.atan2(lateral,.82)
  // If a stronger tilt is needed, test the same side before searching
  // across the figure. Never pin a direction once it no longer works.
  const prior=tracking?Math.atan2(row.tx*dz-row.tz*dx,row.tx*dx+row.tz*dz):0
  for(let pass=tracking&&Math.abs(prior)<Math.PI/2?-1:0;pass<directions.length;pass++){
    const offset=pass<0?prior:pass?directions[pass]:angle
    if(pass===1&&angle===0)continue
    const sx=dx*Math.cos(offset)+dz*Math.sin(offset)
    const sz=dz*Math.cos(offset)-dx*Math.sin(offset)
    for(let i=1;i<=5;i++){
      const k=limit*i/5
      const cost=blocked(row,sx*k,sz*k,samples,eye,best)
      if(cost<best){
        best=cost;tx=sx*k;tz=sz*k
        if(!cost)break
      }
    }
    if(!best)break
  }
  row.tx=tx;row.tz=tz;row.residual=best
  return true
}

// Closed form of a critically damped spring. A new direction inherits
// velocity, and a long frame cannot finish the whole tilt in one step.
export function settle(row,dt,seconds,reduced,tx=row.tx,tz=row.tz,wx=0,wz=0){
  const t=Math.min(Math.max(dt,0),.08),rate=2/seconds,e=Math.exp(-rate*t)
  const x=row.x-tx,z=row.z-tz
  const u=row.vx+rate*x,v=row.vz+rate*z
  row.x=tx+(x+u*t)*e;row.z=tz+(z+v*t)*e
  row.vx=(row.vx-rate*u*t)*e;row.vz=(row.vz-rate*v*t)*e
  // Exact response to a target moving at (wx,wz) over this interval.
  // Carry both position and velocity through a change of direction.
  if(wx||wz){
    const travel=t*(1+e)-2*(1-e)/rate,follow=1-(1+rate*t)*e
    row.x+=wx*travel;row.z+=wz*travel
    row.vx+=wx*follow;row.vz+=wz*follow
    return
  }
  // Compare the remaining distance with velocity over one spring time.
  // Release the slot only when both are visually negligible.
  if(reduced||Math.abs(x)+Math.abs(z)+(Math.abs(row.vx)+Math.abs(row.vz))/rate<.0004){
    row.x=tx;row.z=tz;row.vx=row.vz=0
  }
}

// The solver selects discrete clear poses. Move a separate spring target
// through the hinge plane, including across the farmer on a reversal.
// Never restart the visible spring or jump a full arc after a late draw.
function glide(row,dt,seconds,profile){
  if(!dt)return
  const dx=row.tx-row.gx,dz=row.tz-row.gz
  if(dx||dz){
    const duration=Math.sqrt(dx*dx+dz*dz)*profile.sweep/row.limit
    const wx=dx/duration,wz=dz/duration
    settle(row,Math.min(dt,duration),seconds,false,row.gx,row.gz,wx,wz)
    if(dt<duration){
      row.gx+=wx*dt;row.gz+=wz*dt
      return
    }
    row.gx=row.tx;row.gz=row.tz
    dt-=duration
  }
  if(dt>0)settle(row,dt,seconds,false)
}

function advance(row,dt,profile,enabled,reduced){
  const x=row.x,z=row.z
  dt=Math.min(profile.maxFrame,Math.max(0,dt))
  if(row.hit)row.hold=profile.hold
  if(reduced){
    if(!row.hit)row.tx=row.tz=row.hold=0
    row.gx=row.tx;row.gz=row.tz
    settle(row,0,profile.seconds,true)
  }else if(row.hit){
    glide(row,dt,profile.seconds,profile)
  }else{
    // Split the same bounded time between holding and returning.
    const held=enabled?Math.min(dt,row.hold):0
    row.hold=enabled?Math.max(0,row.hold-held):0
    if(held)glide(row,held,profile.seconds,profile)
    if(!row.hold){
      row.tx=row.tz=0
      glide(row,dt-held,profile.release,profile)
    }
  }
  return x!==row.x||z!==row.z||(!row.hit&&row.hold>0)
}

const key=(x,z)=>Math.fround(x)+','+Math.fround(z)
export function sightlines(scene,ink,profile,architecture){
  const limits={palm:profile.lean,fan:profile.lean,banyan:profile.lean,
    shrub:profile.brush,reeds:profile.grass,blossom:profile.grass,grass:profile.grass,flowers:profile.grass,
    stall:profile.landmark,umbrella:profile.brush,sign:profile.brush,crop:profile.brush,
    cottage:architecture.landmark,lighthouse:profile.landmark,mill:profile.landmark}
  const rows=[],buildings=[]
  const part={inverse:new Matrix4()},extra={inverse:new Matrix4()}
  const single=[part],pair=[part,extra]
  const meshes=scene.children.filter(m=>m.geometry?.userData.asset)
  const family=m=>m.geometry.name.split('-')[0]
  const sails=meshes.find(m=>family(m)==='sails')
  const fruit=meshes.filter(m=>family(m)==='coconuts')
  for(const m of meshes){
    const type=family(m)
    if(!limits[type])continue
    const companion=type==='mill'?sails:type==='palm'?fruit.find(n=>n.position.equals(m.position)):null
    const targets=['cottage','lighthouse','mill','stall'].includes(type)?buildings:rows
    targets.push({m,type,companion})
  }
  const extents=new WeakMap()
  const states=new Map(),samples=probes.map(()=>new Vector3())
  const lastEye=new Vector3(Infinity,0,0),lastActor=lastEye.clone()
  let lastEnabled=false
  const raised=new Vector3(),pivot=new Vector3(),direction=new Vector3(),aim=new Vector3()
  const pitch={x:0,z:0,tx:0,tz:0,gx:0,gz:0,vx:0,vz:0,hold:0,hit:false,limit:profile.landmark}
  function inspect(objects,eye,actor,assist,reduced){
    let lift=0
    let dx=eye.x-actor.x,dz=eye.z-actor.z
    const span=Math.max(.001,Math.hypot(dx,dz))
    dx/=span;dz/=span
    const slope=Math.max(0,(eye.y-actor.y-.2)/span)
    for(let i=0;i<probes.length;i++){
      const [y,w,,run=0]=probes[i],side=w*profile.clearance,front=run*profile.clearance
      samples[i].set(actor.x+dz*side+front*dx,actor.y+y,actor.z-dx*side+front*dz)
    }
    for(const {m,type,companion} of objects){
      if(!m.visible)continue
      const geometry=m.geometry,box=geometry.boundingBox
      let size=extents.get(geometry)
      if(size===undefined){
        size=Math.hypot(Math.max(-box.min.x,box.max.x),Math.max(-box.min.z,box.max.z))
        extents.set(geometry,size)
      }
      const instanced=m.isInstancedMesh
      if(!instanced)m.updateMatrix()
      const data=instanced?m.instanceMatrix.array:m.matrix.elements
      for(let i=0;i<(instanced?m.count:1);i++){
        const j=i*16,x=data[j+12],y=data[j+13],z=data[j+14]
        const ax=x-actor.x,az=z-actor.z,along=ax*dx+az*dz,side=ax*dz-az*dx
        // Compare squared distances before taking a square root. Only a
        // few instances actually overlap the camera-to-brim corridor.
        const scale2=data[j]**2+data[j+1]**2+data[j+2]**2
        const gap=Math.max(-along,along-span,Math.abs(side))-.72
        if(gap>0&&gap*gap>size*size*scale2)continue
        const scale=Math.sqrt(scale2),r=size*scale+.72
        if(y+box.max.y*scale<actor.y+.18+slope*Math.max(0,along-r))continue
        const id=key(x,z)
        let row=states.get(id)
        if(!row)row={root:new Vector3(x,y,z),type,limit:limits[type],x:0,z:0,vx:0,vz:0,gx:0,gz:0,tx:0,tz:0,hold:0}
        part.geometry=geometry
        part.inverse.fromArray(data,j).invert()
        row.parts=single
        if(companion?.visible){
          companion.updateMatrix()
          extra.geometry=companion.geometry
          extra.inverse.copy(companion.matrix).invert()
          row.parts=pair
        }
        if(solve(row,samples,eye,dx,dz,side,limits[type],reduced)){
          // A solid wall can cover the whole figure at its safe hinge
          // limit. Test a steeper orbit only for unresolved architecture.
          // Never punch through it or fully flatten the camera.
          if(assist&&row.residual>=2){
            const max=Math.max(0,profile.maxPitch*Math.PI/180-Math.atan2(eye.y-pivot.y,span))
            const tx=limits[type]*dx,tz=limits[type]*dz
            let best=row.residual
            for(let angle=0;angle<max;){
              angle=Math.min(max,angle+Math.PI/45)
              raised.copy(eye).sub(pivot).applyAxisAngle(direction,angle).add(pivot)
              const score=blocked(row,tx,tz,samples,raised,best)
              if(score<best){best=score;row.lift=angle;row.tx=tx;row.tz=tz}
              if(!score)break
            }
            lift=Math.max(lift,row.lift)
          }
          row.building=assist;row.hit=true
          states.set(id,row)
        }
      }
    }
    return lift
  }
  let refreshPlants=false,pitchMoving=false,lastRotor=Infinity,lastReduced=false
  function adjust(eye,focus,actor,dt,enabled,reduced,refresh){
    // During chart rotation there is no protected subject. Finish the
    // previous tilt, then leave the solver idle until follow mode returns.
    if(!enabled&&!lastEnabled&&!pitch.x){
      refreshPlants=pitchMoving=false
      return focus
    }
    pivot.copy(actor);pivot.y+=1
    direction.set(actor.z-eye.z,0,eye.x-actor.x).normalize()
    // Moving sails can cross a stationary view. Check the live rotor
    // every few degrees when the farmer is within reach of the mill.
    const rotor=sails?.rotation.z
    const spinning=enabled&&sails?.visible&&sails.position.distanceToSquared(actor)<225&&
      Math.abs(rotor-lastRotor)>.045
    refreshPlants=refresh||spinning||lastEnabled!==enabled||lastReduced!==reduced||
      lastActor.distanceToSquared(actor)>1e-6||lastEye.distanceToSquared(eye)>1e-6
    if(refreshPlants){
      lastActor.copy(actor);lastEye.copy(eye);lastEnabled=enabled
      lastRotor=rotor;lastReduced=reduced
      for(const row of states.values())row.hit=false
      const lift=enabled?inspect(buildings,eye,actor,true,reduced):0
      pitch.hit=lift>0
      if(lift){
        // Pitch is in radians, unlike a mesh's sine-of-tilt vector. A
        // tall wall must not leave the camera returning for many seconds.
        pitch.limit=Math.max(profile.landmark,lift,pitch.gx)
        pitch.tx=lift
      }
    }
    pitchMoving=advance(pitch,dt,profile,enabled,reduced)
    if(!pitch.x)return focus
    const angle=Math.min(pitch.x,Math.max(0,profile.maxPitch*Math.PI/180-
      Math.atan2(eye.y-pivot.y,Math.hypot(eye.x-pivot.x,eye.z-pivot.z))))
    eye.sub(pivot).applyAxisAngle(direction,angle).add(pivot)
    return aim.copy(focus).sub(pivot).applyAxisAngle(direction,angle).add(pivot)
  }
  function update(eye,actor,dt,enabled,reduced,refresh=false){
    if(!enabled&&!states.size)return pitchMoving
    if(refreshPlants||pitchMoving||refresh){
      for(const row of states.values())if(!row.building)row.hit=false
      if(enabled)inspect(rows,eye,actor,false,reduced)
    }
    let n=0,moving=false,occupied=0
    for(const row of states.values())if(row.x||row.z)occupied++
    const bends=ink.bends.value
    ink.house.value.set(0,1,0);ink.tower.value.set(0,1,0)
    for(const [id,row] of states){
      // Reserve slots for visible hinges until their return is complete.
      // A queued planting must enter from upright, never halfway through
      // a motion that was advanced while its shader slot was unavailable.
      const active=row.x||row.z
      if(!active&&occupied>=maxHinges){
        if(!row.hit)states.delete(id)
        continue
      }
      if(advance(row,dt,profile,enabled,reduced))moving=true
      if(active&&!(row.x||row.z))occupied--
      if(!active&&(row.x||row.z))occupied++
      if(!row.x&&!row.z&&!row.hit&&!row.hold){states.delete(id);continue}
      if(!row.x&&!row.z)continue
      bends[n*4]=row.root.x;bends[n*4+1]=row.root.z
      bends[n*4+2]=row.x;bends[n*4+3]=row.z
      const up=Math.sqrt(1-row.x*row.x-row.z*row.z)
      if(row.type==='cottage')ink.house.value.set(row.x,up,row.z)
      if(row.type==='lighthouse')ink.tower.value.set(row.x,up,row.z)
      n++
    }
    ink.bendCount.value=n
    return moving||pitchMoving
  }
  return {adjust,update,pitch}
}
