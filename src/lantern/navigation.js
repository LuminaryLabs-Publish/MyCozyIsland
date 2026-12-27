import {walkable,distance} from './world.js'
import {nearest} from './game.js'
// Movement resolves X before Z. Check the whole step rectangle against each
// trunk and building rather than sampling two points on a diagonal.
function clears(map,p,x,z){
  for(const o of map.obstacles){
    const dx=Math.max(0,Math.min(p.x,x)-o.x,o.x-Math.max(p.x,x))
    const dz=Math.max(0,Math.min(p.z,z)-o.z,o.z-Math.max(p.z,z))
    if(dx*dx+dz*dz<(o.r+.24)**2)return false
  }
  return true
}
// Routes use exactly the same clearance test as the walker. No fast travel.
export function route(map,s,target){
  const point=target.kind?o=>nearest({...o,shell:s.shell},map)===target:o=>true
  const queue=[{x:s.x,z:s.z,px:0,pz:0,from:null}],visited=new Set(['0,0'])
  let end=null
  for(let i=0;i<queue.length;i++){
    const p=queue[i]
    if(distance(p,target)<(target.kind==='plot'||target.kind==='shell'?.67:target.kind?1.12:.3)&&point(p)){end=p;break}
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]){
      const px=p.px+u,pz=p.pz+v,key=px+','+pz
      if(visited.has(key))continue
      const x=s.x+px*.32,z=s.z+pz*.32
      if(!walkable(map,x,z)||!walkable(map,(x+p.x)*.5,(z+p.z)*.5)||!clears(map,p,x,z))continue
      visited.add(key);queue.push({x,z,px,pz,from:p})
    }
  }
  if(!end)return null
  const path=[]
  // Keep every bend and the original swept clearance. Reaching each
  // intermediate grid point would brake the walker every 32 cm.
  let dx,dz
  while(end.from){
    const x=end.px-end.from.px,z=end.pz-end.from.pz
    if(x!==dx||z!==dz)path.push({x:end.x,z:end.z})
    dx=x;dz=z;end=end.from
  }
  return path.reverse()
}
