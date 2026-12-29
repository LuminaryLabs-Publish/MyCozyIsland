// Batch planted scenery only after the camera has finished its root tests.
// The logical meshes stay independent. Hide them only inside the colour pass.
// Keep active bends, shadow captures and alternative placements on their
// original path, including the first frame of a turn.
import {InstancedMesh} from './vendor/view.js'

export function plantDraws(scene,plants,material){
  const groups=new Map(),hidden=[]
  for(const m of plants){
    const geometry=m.geometry
    let group=groups.get(geometry)
    if(!group)groups.set(geometry,group={rows:[]})
    m.updateMatrix()
    group.rows.push({m,pose:m.matrix.clone(),boxes:new WeakMap()})
  }
  const batches=[]
  for(const {rows} of groups.values()){
    if(rows.length<2)continue
    const first=rows[0].m
    const draw=new InstancedMesh(first.geometry,material,rows.length)
    draw.layers.mask=first.layers.mask
    draw.receiveShadow=first.receiveShadow
    draw.frustumCulled=false
    draw.visible=false
    draw.name='Garden '+first.geometry.name
    scene.add(draw)
    batches.push({rows,draw,slots:[]})
  }
  function begin(visible,ink){
    const count=ink.bendCount.value,bends=ink.bends.value
    for(const {rows,draw,slots} of batches){
      let n=0,dirty=false
      plant:for(const row of rows){
        const {m,pose,boxes}=row
        if(!m.visible||m.layers.mask!==draw.layers.mask||m.receiveShadow!==draw.receiveShadow)continue
        m.updateMatrix()
        if(!pose.equals(m.matrix))continue
        // The shader keys both fruit and crown by the original base.
        // A single bending tree must not break up unrelated batches.
        for(let i=0;i<count*4;i+=4){
          const x=bends[i]-m.position.x,z=bends[i+1]-m.position.z
          if(x*x+z*z<=.000001)continue plant
        }
        let box=boxes.get(m.geometry)
        if(!box){
          // Local wind displacement is bounded by 96 mm in x and
          // 84 mm vertically. Small flower sway scales with height.
          const bounds=m.geometry.boundingBox
          const pad=m.geometry.name.startsWith('flowers')?.125*bounds.max.y:.1
          box=bounds.clone().expandByScalar(pad).applyMatrix4(pose)
          if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere()
          box.sphere=m.geometry.boundingSphere.clone().applyMatrix4(pose)
          boxes.set(m.geometry,box)
        }
        const {center,radius}=box.sphere
        if(visible(center.x,center.y,center.z,radius)&&visible.boxAt(box,draw.position)>=0){
          // A close and a distant specimen can share a variant. Leave
          // the second level alone instead of forcing a detail switch.
          if(n&&m.geometry!==draw.geometry)continue
          if(!n)draw.geometry=m.geometry
          if(slots[n]!==row){
            draw.setMatrixAt(n,pose)
            slots[n]=row
            dirty=true
          }
          n++
        }
        hidden.push(m)
        m.visible=false
      }
      draw.visible=n>0
      draw.count=n
      if(dirty)draw.instanceMatrix.needsUpdate=true
    }
  }
  function end(){
    for(const m of hidden)m.visible=true
    hidden.length=0
    for(const batch of batches)batch.draw.visible=false
  }
  return {begin,end}
}
