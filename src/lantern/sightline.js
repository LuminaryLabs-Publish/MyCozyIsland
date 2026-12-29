import {displace,section} from './roots.js'
// A hinge is keyed by its planting, never by a slot in a culled instance
// buffer. Test the upright mesh, so clearing the view cannot undo its own fix.
import {Matrix4,Vector3} from './vendor/view.js'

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
const delta=new Vector3()
// The solver owns a spatial ordering, independent of paint and draw order.
// Partition on triangle centroids. A long wall can cross a cell even if
// its centroid does not, so bounds still include all three corners.
function bounds(geometry){
  let node=trees.get(geometry)
  if(node)return node
  const p=geometry.attributes.position,positions=p.array,index=geometry.index.array.slice()
  const centres=new Float32Array(index.length)
  for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++)
    centres[i+k]=positions[index[i]*3+k]+positions[index[i+1]*3+k]+positions[index[i+2]*3+k]
  function split(start,end){
    let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X
    for(let i=start;i<end;i+=3){
      x=Math.min(x,centres[i]);X=Math.max(X,centres[i])
      y=Math.min(y,centres[i+1]);Y=Math.max(Y,centres[i+1])
      z=Math.min(z,centres[i+2]);Z=Math.max(Z,centres[i+2])
    }
    const axis=X-x>Y-y?(X-x>Z-z?0:2):(Y-y>Z-z?1:2)
    const cut=(axis===0?X+x:axis===1?Y+y:Z+z)*.5
    let mid=start
    for(let i=start;i<end;i+=3)if(centres[i+axis]<cut){
      if(i!==mid)for(let k=0;k<3;k++){
        const c=centres[i+k],v=index[i+k]
        centres[i+k]=centres[mid+k];centres[mid+k]=c
        index[i+k]=index[mid+k];index[mid+k]=v
      }
      mid+=3
    }
    return mid===end||mid===start?start+3*Math.floor((end-start)/6):mid
  }
  // Work in the upright crown frame. Only the lower, curling section
  // needs a residual offset. Cache its lever and conservative bounds.
  const {root,pivot,rotor}=geometry.userData
  let residual
  if(root&&!rotor){
    const ring={}
    for(let i=0;i<p.count;i++){
      const fixed=1-section(p.getY(i),root,ring).turn
      if(!fixed)continue
      residual??=new Float32Array(p.count*3)
      residual[3*i]=p.getX(i)*fixed
      residual[3*i+1]=p.getY(i)-pivot-ring.rise
      residual[3*i+2]=p.getZ(i)*fixed
    }
  }
  function build(start,end){
    const box=geometry.boundingBox.clone().makeEmpty()
    const offsets=residual?box.clone():null
    let left,right
    if(end-start<=24){
      for(let i=start;i<end;i++){
        box.expandByPoint(point.fromBufferAttribute(p,index[i]))
        if(offsets)offsets.expandByPoint(point.fromArray(residual,3*index[i]))
      }
    }else{
      const mid=split(start,end)
      left=build(start,mid);right=build(mid,end)
      box.union(left.box).union(right.box)
      if(offsets){
        offsets.union(left.offsets).union(right.offsets)
        left.offsets=right.offsets=null
      }
    }
    const node={box,start,end,left,right,offsets,live:null,stamp:0}
    if(offsets&&(offsets.min.lengthSq()||offsets.max.lengthSq())){
      node.live=box.clone()
      node.center=offsets.getCenter(new Vector3())
      node.half=offsets.getSize(new Vector3()).multiplyScalar(.5)
    }
    return node
  }
  node=build(0,index.length)
  node.offsets=null
  node.index=index
  node.residual=residual
  trees.set(geometry,node)
  return node
}
// Every node on one probe uses the same inverse direction. Stop at
// the target sample, including for a tree just behind the gardener.
// Explicitly handle a parallel ray lying on a box face (0 * Infinity).
const reciprocal=new Vector3()
function crosses({min,max}){
  const o=origin,r=reciprocal
  let low=0,high=1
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
// A fully turned section needs no correction. On the other sections the
// inverse rotation of the unturned lever reproduces the drawn triangle.
let lever,turnX,turnZ,cosine,stamp=0
// Translate the residual box by its centre and enclose the transformed
// half extents. Compute only on first contact in a candidate pose. All
// 21 rays can reuse this bound without inflating the entire lower trunk.
function shifted(node){
  if(node.stamp===stamp)return node.live
  const {center,half,box,live}=node
  const x=turnX,z=turnZ,c=cosine
  const run=x*center.x+z*center.z,side=center.y-run/(1+c)
  const rx=Math.abs(x),rz=Math.abs(z),radius=rx*half.x+rz*half.z
  const width=half.y+radius/(1+c)
  const y=(c-1)*center.y-run,h=(1-c)*half.y+radius
  live.min.set(box.min.x+x*side-rx*width,box.min.y+y-h,box.min.z+z*side-rz*width)
  live.max.set(box.max.x+x*side+rx*width,box.max.y+y+h,box.max.z+z*side+rz*width)
  node.stamp=stamp
  return live
}
function vertex(v,p,i){
  v.fromBufferAttribute(p,i)
  const j=i*3
  displace(v,turnX,turnZ,cosine,lever[j],lever[j+1],lever[j+2])
}
// Two-sided Möller-Trumbore on the finite camera-to-player segment.
// Work with signed barycentric numerators. A hit at the subject itself
// is excluded. No normalisation or world-space hit point is needed.
export function occludes(o,d,a,b,c){
  const ex=b.x-a.x,ey=b.y-a.y,ez=b.z-a.z
  const fx=c.x-a.x,fy=c.y-a.y,fz=c.z-a.z
  const px=d.y*fz-d.z*fy,py=d.z*fx-d.x*fz,pz=d.x*fy-d.y*fx
  const det=ex*px+ey*py+ez*pz
  if(!det)return false
  const x=o.x-a.x,y=o.y-a.y,z=o.z-a.z
  const u=x*px+y*py+z*pz
  if(det>0?u<0||u>det:u>0||u<det)return false
  const qx=y*ez-z*ey,qy=z*ex-x*ez,qz=x*ey-y*ex
  const v=d.x*qx+d.y*qy+d.z*qz
  if(det>0?v<0||u+v>det:v>0||u+v<det)return false
  const t=fx*qx+fy*qy+fz*qz
  return det>0?t>=0&&t<det:t<=0&&t>det
}
function intersects(node,p,index){
  const curved=lever&&node.live
  if(!crosses(curved?shifted(node):node.box))return false
  if(node.left)return intersects(node.left,p,index)||intersects(node.right,p,index)
  for(let i=node.start;i<node.end;i+=3){
    if(curved){
      vertex(a,p,index[i]);vertex(b,p,index[i+1]);vertex(c,p,index[i+2])
    }else{
      a.fromBufferAttribute(p,index[i])
      b.fromBufferAttribute(p,index[i+1])
      c.fromBufferAttribute(p,index[i+2])
    }
    if(occludes(origin,delta,a,b,c))return true
  }
  return false
}

const rotation=new Matrix4(),toLocal=new Matrix4(),origin=new Vector3(),end=new Vector3()
// Undo the rigid motion of the crown once per candidate and leave the
// shared geometry untouched. The root correction above handles the arc.
function blocked(row,x,z,samples,eye,stop=Infinity){
  const cos=Math.sqrt(1-x*x-z*z),q=1/(1+cos)
  const u=1-x*x*q,v=-x*z*q,w=1-z*z*q
  const root=row.pivot
  rotation.set(u,-x,v,0, x,cos,z,0, v,-z,w,0, 0,0,0,1)
  point.copy(root).applyMatrix4(rotation).negate().add(root)
  rotation.setPosition(point)
  let mask=0,weight=0
  for(const part of row.parts){
    const {geometry,inverse}=part
    toLocal.multiplyMatrices(inverse,rotation)
    origin.copy(eye).applyMatrix4(toLocal)
    const tree=bounds(geometry)
    lever=x||z?tree.residual:null
    if(lever){
      stamp++
      const m=inverse.elements
      turnX=-(m[0]*x+m[8]*z)*row.scale
      turnZ=-(m[2]*x+m[10]*z)*row.scale
      cosine=cos
    }
    for(let i=0;i<samples.length;i++){
      if(mask&(1<<i))continue
      end.copy(samples[i]).applyMatrix4(toLocal)
      const dir=delta.subVectors(end,origin)
      if(!dir.x&&!dir.y&&!dir.z)continue
      reciprocal.set(dir.x?1/dir.x:0,dir.y?1/dir.y:0,dir.z?1/dir.z:0)
      if(intersects(tree,geometry.attributes.position,tree.index)){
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
  const tracking=!reduced&&!row.lift&&(row.tx||row.tz)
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

// One exponential blend from the displayed tilt to the live sightline.
export function dampTilt(row,dt,profile,reduced){
  const dx=row.tx-row.x,dz=row.tz-row.z
  if(!dx&&!dz)return false
  const t=Math.min(profile.maxFrame,Math.max(0,dt))
  if(!t&&!reduced)return false
  const distance=Math.hypot(dx,dz)
  // Cap the speed of a large reversal. Evaluate the remaining distance
  // at the end of the step so a nearly settled bend needs no extra draw.
  const {maxSpeed,damping}=profile
  const capped=Math.min(t,Math.max(0,distance/maxSpeed-1/damping))
  const remaining=(distance-maxSpeed*capped)*Math.exp(-damping*(t-capped))
  if(reduced||remaining<.0002){
    row.x=row.tx;row.z=row.tz
  }else{
    const blend=1-remaining/distance
    row.x+=dx*blend
    row.z+=dz*blend
  }
  return true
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
  const pitch={x:0,z:0,tx:0,tz:0}
  // For solid architecture re-test the least steep working pitch first
  // on following frames. A failed clearance still runs the full search.
  function lookOver(row,eye,span,tx,tz,best){
    const max=Math.max(0,profile.maxPitch*Math.PI/180-Math.atan2(eye.y-pivot.y,span))
    for(let angle=0;angle<max;){
      angle=Math.min(max,angle+Math.PI/45)
      raised.copy(eye).sub(pivot).applyAxisAngle(direction,angle).add(pivot)
      const score=blocked(row,tx,tz,samples,raised,best)
      if(score<best){best=score;row.lift=angle;row.tx=tx;row.tz=tz}
      if(!score)return true
    }
    return false
  }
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
        if(!row)row={root:new Vector3(x,y,z),pivot:new Vector3(),type,x:0,z:0,tx:0,tz:0}
        row.arc=geometry.userData.root
        row.scale=scale
        row.pivot.set(x,y+(geometry.userData.pivot??0)*scale,z)
        part.geometry=geometry
        part.inverse.fromArray(data,j).invert()
        row.parts=single
        if(companion?.visible){
          companion.updateMatrix()
          extra.geometry=companion.geometry
          extra.inverse.copy(companion.matrix).invert()
          row.parts=pair
        }
        const tx=limits[type]*dx,tz=limits[type]*dz
        if(assist&&row.lift&&!reduced){
          if(!blocked(row,0,0,samples,eye,1)){row.lift=0;continue}
          if(blocked(row,tx,tz,samples,eye,1)&&lookOver(row,eye,span,tx,tz,1)){
            row.hit=true
            lift=Math.max(lift,row.lift)
            continue
          }
        }
        if(solve(row,samples,eye,dx,dz,side,limits[type],reduced)){
          if(assist&&row.residual>=2){
            lookOver(row,eye,span,tx,tz,row.residual)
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
      pitch.tx=enabled?inspect(buildings,eye,actor,true,reduced):0
    }
    pitchMoving=dampTilt(pitch,dt,profile,reduced)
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
      if(!row.hit)row.tx=row.tz=0
      if(dampTilt(row,dt,profile,reduced))moving=true
      if(active&&!(row.x||row.z))occupied--
      if(!active&&(row.x||row.z))occupied++
      if(!row.x&&!row.z&&!row.hit){states.delete(id);continue}
      if(!row.x&&!row.z)continue
      if(row.arc)ink.arcs.value.set(row.arc,n*3)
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
