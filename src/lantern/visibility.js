// Perspective view of the current frame. A sphere touching any edge is
// retained, including behind the near plane when the camera is very close.
export function visibleSphere(camera){
  const e=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements
  const xLimit=1/p[0],yLimit=1/p[5]
  const padX=Math.hypot(1,xLimit),padY=Math.hypot(1,yLimit)
  return (x,y,z,r)=>{
    const d=-(e[2]*x+e[6]*y+e[10]*z+e[14])
    if(d+r<camera.near||d-r>camera.far)return false
    if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])>d*xLimit+r*padX)return false
    return Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])<=d*yLimit+r*padY
  }
}

// The terrain is fixed. Cluster the original faces once, using bounds of
// all three vertices, and draw visible clusters through one index buffer.
export function terrainWindow(geometry){
  const position=geometry.attributes.position,index=geometry.index
  const groups=new Map()
  for(let i=0;i<index.count;i+=3){
    const a=index.array[i]
    const tile=Math.floor(position.getX(a)/2.5)+32*Math.floor(position.getZ(a)/2.5)
    if(!groups.has(tile))groups.set(tile,[])
    groups.get(tile).push(a,index.array[i+1],index.array[i+2])
  }
  const cells=[]
  for(const list of groups.values()){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(const v of list){
      const x=position.getX(v),y=position.getY(v),z=position.getZ(v)
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
    }
    const r=.5*Math.hypot(x1-x0,y1-y0,z1-z0)+.001
    cells.push({x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,r,ids:new index.array.constructor(list)})
  }
  return visible=>{
    let dirty=false
    for(const cell of cells){
      const show=visible(cell.x,cell.y,cell.z,cell.r)
      if(cell.show!==show){cell.show=show;dirty=true}
    }
    if(!dirty)return
    let end=0
    for(const cell of cells)if(cell.show){
      index.array.set(cell.ids,end);end+=cell.ids.length
    }
    geometry.setDrawRange(0,end)
    if(end){
      index.clearUpdateRanges();index.addUpdateRange(0,end);index.needsUpdate=true
    }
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
