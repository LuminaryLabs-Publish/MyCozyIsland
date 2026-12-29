// Assemble the fixed landmarks from their own distant Nexus meshes. World
// positions and stroke coordinates stay intact. The main and retained
// layers remain separate so the depth replay never paints a building twice.
import {Mesh,mergeGeometries} from './vendor/view.js'

export function chartLandmarks(scene,assets,geometryFor){
  const types=['sign','stall','umbrella','mill','cottage','lighthouse']
  const sets=new Map()
  for(const m of scene.children){
    if(!m.isMesh||m.isInstancedMesh||!types.some(t=>assets[t]?.includes(m.geometry)))continue
    const g=geometryFor(m.geometry,'far')
    // These buildings have no wind or per-root colour animation. Keep
    // moving parts (sails, fruit, lights, etc.) on the live render path.
    const channel=g.attributes.stroke
    let fixed=true
    for(let i=0;i<channel.count;i++){
      const tag=channel.getZ(i)
      if((tag>=1&&tag<=4)||tag===7||tag===15){fixed=false;break}
    }
    if(!fixed)continue
    m.updateMatrix()
    const key=m.layers.mask
    let group=sets.get(key)
    if(!group)sets.set(key,group=[])
    group.push({m,g,pose:m.matrix.clone()})
  }
  const batches=[]
  for(const [mask,parts] of sets){
    if(parts.length<2)continue
    const merged=mergeGeometries(parts.map(({g,pose})=>g.clone().applyMatrix4(pose)))
    const batch=new Mesh(merged,parts[0].m.material)
    batch.layers.mask=mask
    batch.name='Map landmarks'
    batch.receiveShadow=true
    batch.visible=false
    scene.add(batch)
    batches.push({parts,batch})
  }
  // Never change logical visibility, casting or picking outside this
  // draw. Fall back if the pose, model, layer or population changes.
  return function groupChart(enable){
    for(const {parts,batch} of batches){
      if(enable){
        if(!parts.every(({m,g,pose})=>{
          m.updateMatrix()
          return m.visible&&m.geometry===g&&m.layers.mask===batch.layers.mask&&m.matrix.equals(pose)
        }))continue
      }else if(!batch.visible)continue
      batch.visible=enable
      for(const {m} of parts)m.visible=!enable
    }
  }
}
