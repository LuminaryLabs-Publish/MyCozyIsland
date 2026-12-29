// Perspective view of the current frame. A sphere touching any edge is
// retained, including behind the near plane when the camera is very close.
export function visibleSphere(camera){
  const e=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements
  const xLimit=1/p[0],yLimit=1/p[5]
  const padX=Math.hypot(1,xLimit),padY=Math.hypot(1,yLimit)
  const visible=(x,y,z,r)=>{
    const d=-(e[2]*x+e[6]*y+e[10]*z+e[14])
    if(d+r<camera.near||d-r>camera.far)return false
    if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])>d*xLimit+r*padX)return false
    return Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])<=d*yLimit+r*padY
  }
  // Project half-extents onto each world-space frustum plane. A flat
  // patch at a grazing angle occupies much less of the lens than a sphere.
  const planes=[]
  function plane(row,sign,scale,offset){
    const a=sign*e[row]-scale*e[2],b=sign*e[row+4]-scale*e[6],c=sign*e[row+8]-scale*e[10]
    planes.push([a,b,c,sign*e[row+12]-scale*e[14]+offset,Math.abs(a),Math.abs(b),Math.abs(c)])
  }
  for(const sign of [-1,1]){
    plane(0,sign,xLimit,0)
    plane(1,sign,yLimit,0)
  }
  plane(2,-1,0,-camera.near)
  plane(2,1,0,camera.far)
  visible.box=({x,y,z,hx,hy,hz})=>{
    let inside=1
    for(const p of planes){
      const d=p[0]*x+p[1]*y+p[2]*z+p[3],r=p[4]*hx+p[5]*hy+p[6]*hz+.002
      if(d < -r)return -1
      if(d < r)inside=0
    }
    return inside
  }
  const bounds={}
  visible.boxAt=({min,max},offset)=>{
    bounds.x=offset.x+(min.x+max.x)*.5;bounds.hx=(max.x-min.x)*.5
    bounds.y=offset.y+(min.y+max.y)*.5;bounds.hy=(max.y-min.y)*.5
    bounds.z=offset.z+(min.z+max.z)*.5;bounds.hz=(max.z-min.z)*.5
    return visible.box(bounds)
  }
  // Bound the ray intersection with a horizontal square at sea level.
  const m=camera.matrixWorld.elements
  const drop=m[9]-Math.abs(m[1])*xLimit-Math.abs(m[5])*yLimit
  visible.aboveWater=half=>{
    if(drop<=0||m[13]<=camera.near*2)return false
    const reach=(m[13]+.5)/drop
    return reach<camera.far&&
      Math.abs(m[12])+reach*(Math.abs(m[8])+Math.abs(m[0])*xLimit+Math.abs(m[4])*yLimit)<half&&
      Math.abs(m[14])+reach*(Math.abs(m[10])+Math.abs(m[2])*xLimit+Math.abs(m[6])*yLimit)<half
  }
  return visible
}

// The terrain is fixed. Cluster the original faces once, using bounds of
// all three vertices. Store cells in row order, then change only the
// visible ranges. A moving camera never rebuilds an index buffer.
export function terrainWindow(geometry){
  const position=geometry.attributes.position,index=geometry.index
  const groups=new Map()
  for(let i=0;i<index.count;i+=3){
    const a=index.array[i]
    const tile=Math.floor(position.getX(a)/5)+32*Math.floor(position.getZ(a)/5)
    if(!groups.has(tile))groups.set(tile,[])
    groups.get(tile).push(a,index.array[i+1],index.array[i+2])
  }
  const cells=[]
  let offset=0
  for(const key of Array.from(groups.keys()).sort((a,b)=>a-b)){
    const list=groups.get(key)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(const v of list){
      const x=position.getX(v),y=position.getY(v),z=position.getZ(v)
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
    }
    const r=.5*Math.hypot(x1-x0,y1-y0,z1-z0)+.001
    index.array.set(list,offset)
    cells.push({x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,r,start:offset,end:offset+list.length})
    offset+=list.length
  }
  index.needsUpdate=true
  const runs=geometry.groups
  const pool=[]
  return visible=>{
    let n=0,last=null
    for(const c of cells){
      if(!visible(c.x,c.y,c.z,c.r))continue
      // A short bridge over a few clipped shore faces costs less than
      // breaking the strip into two draws. No geometry changes ownership.
      if(!last||c.start-last.start-last.count>288){
        last=pool[n]??={materialIndex:0}
        last.start=c.start
        runs[n++]=last
      }
      last.count=c.end-last.start
    }
    runs.length=n
  }
}

// Only for non-casters. Keep a canonical copy so a turn, density change or
// return to High can restore every instance in the original factory order.
export function instanceWindow({m,total}){
  const attr=m.instanceMatrix,source=attr.array.slice()
  const order=new Int32Array(total).fill(-1),radii=new Float32Array(total)
  m.geometry.computeBoundingSphere()
  const bound=m.geometry.boundingSphere
  const radius=bound.radius+bound.center.length()+.18
  for(let i=0;i<total;i++){
    const j=i*16
    radii[i]=radius*Math.hypot(source[j],source[j+1],source[j+2])
  }
  m.frustumCulled=false
  return (visible,density=1)=>{
    let end=0,dirty=false
    const limit=Math.ceil(total*density)
    for(let i=0;i<limit;i++){
      const j=i*16
      if(!visible(source[j+12],source[j+13],source[j+14],radii[i]))continue
      if(order[end]!==i){
        order[end]=i;dirty=true
        for(let k=0;k<16;k++)attr.array[end*16+k]=source[j+k]
      }
      end++
    }
    m.visible=end>0;m.count=end
    if(dirty){attr.clearUpdateRanges();attr.addUpdateRange(0,end*16);attr.needsUpdate=true}
  }
}

// Stable instance slots for the near and distant meshes. A change to one
// stand never re-uploads the entire island. Hysteresis belongs to each
// planting, so small camera movements cannot switch a whole grove at once.
export function splitWindow({m,total},remote,pad=0,variants=[]){
  const source=m.instanceMatrix.array.slice()
  const centers=new Float32Array(total*4),far=new Uint8Array(total)
  m.geometry.computeBoundingSphere()
  const {center}=m.geometry.boundingSphere
  // The neutral bound must enclose all detail levels. A crown's
  // silhouette can be slightly wider in its simplified mesh.
  let radius=m.geometry.boundingSphere.radius
  for(const g of new Set(variants)){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const r=Math.hypot(p.getX(i)-center.x,p.getY(i)-center.y,p.getZ(i)-center.z)
      radius=Math.max(radius,r)
    }
  }
  for(let i=0;i<total;i++){
    const j=i*16,k=i*4
    for(let t=0;t<3;t++)centers[k+t]=source[j+12+t]+source[j+t]*center.x+source[j+t+4]*center.y+source[j+t+8]*center.z
    centers[k+3]=(radius+.18)*Math.hypot(source[j],source[j+1],source[j+2])+pad
  }
  function stream(mesh){
    mesh.frustumCulled=false
    const slot=new Int32Array(total).fill(-1),attr=mesh.instanceMatrix
    let first=total,last=0,end=0
    return {
      add(i){
        if(slot[end]!==i){
          slot[end]=i
          if(first>end)first=end
          last=end+1
          for(let k=0;k<16;k++)attr.array[end*16+k]=source[i*16+k]
        }
        end++
      },
      finish(){
        mesh.visible=end>0;mesh.count=end
        if(last>first){
          attr.clearUpdateRanges()
          attr.addUpdateRange(first*16,(last-first)*16)
          attr.needsUpdate=true
        }
        first=total;end=last=0
      }
    }
  }
  const close=stream(m),distant=stream(remote)
  return (visible,eye,ring,limit,density,all,upright=false)=>{
    const count=Math.ceil(total*density)
    for(let i=0;i<count;i++){
      const k=i*4,x=centers[k],y=centers[k+1],z=centers[k+2],r=centers[k+3]
      // A new blocker must first intersect the camera in its upright
      // pose. Restore the tilt margin through the entire damped return.
      // Keep distance-based LOD thresholds independent of that margin.
      if(!all&&!visible(x,y,z,upright?r-pad:r))continue
      const square=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
      if(square>(limit+r)**2)continue
      const cut=ring*(far[i]?.94:1.06)+r
      const away=square>cut*cut
      far[i]=+away
      if(away)distant.add(i)
      else close.add(i)
    }
    close.finish()
    distant.finish()
  }
}
