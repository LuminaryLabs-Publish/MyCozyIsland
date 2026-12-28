import {walkable,onLand,nearby} from './world.js'
import {nearest} from './game.js'

// A 32 cm grid spans the chart. Use 32-bit indices for all 103,041 cells.
// The outer ring at ±51.2 is water, so a walkable node has eight valid indices.
const step=.32,extent=160,width=extent*2+1,size=width*width
const X=i=>(i%width-extent)*step,Z=i=>(Math.floor(i/width)-extent)*step
const index=(x,z)=>(Math.round(z/step)+extent)*width+Math.round(x/step)+extent
const offsets=[1,-1,width,-width,width+1,-width-1,width-1,1-width]
const diagonal=step*Math.SQRT2,stride=4.5/60,deadzone=stride*.01
const straight=[]

// The walker resolves X before Z. Check the whole swept box against each
// footprint and keep diagonal links on shore, even at the mouth of the pier.
function clears(map,x,z,u,v){
  const left=Math.min(x,u),right=Math.max(x,u),top=Math.min(z,v),bottom=Math.max(z,v)
  for(const o of nearby(map,x,z)){
    const dx=Math.max(0,left-o.x,o.x-right),dz=Math.max(0,top-o.z,o.z-bottom)
    if(dx*dx+dz*dz<=(o.r+.24)**2)return false
  }
  return Math.max(x*x,u*u)+Math.max(z*z,v*v)<64||
    (x===u||z===v||onLand(x,v)&&onLand(u,z))&&onLand((x+u)/2,(z+v)/2)
}

// Off-grid starts and taps can sit on a curved bank or against a trunk.
// Check their actual X-then-Z strides. The whole cell's bounding box may
// overlap a footprint even when each individual stride is safe.
function connects(map,x,z,u,v){
  // The inner eight metres of the Atoll have no shoreline. There, one
  // conservative box test certifies all strides of a clear connection.
  if(Math.max(x*x,u*u)+Math.max(z*z,v*v)<64&&clears(map,x,z,u,v))return true
  const d=Math.hypot(u-x,v-z)
  let a=x,b=z
  for(let t=0;t<d;t+=stride){
    const k=Math.min(1,(t+stride)/d),c=x+(u-x)*k,e=z+(v-z)*k
    if(!onLand(c,b)||!onLand(c,e)||!clears(map,a,b,c,e))return false
    a=c;b=e
  }
  return true
}

// A legal save can sit between two touching footprints, where no one-bend
// path reaches a grid node. Work outwards from that exact point in bounded
// axis steps. Each leg also works in reverse for a tap inside the gap.
function narrowExit(map,x,z,u,v){
  const bends=[]
  let previousAxis
  for(let n=0;n<16;n++){
    let dx=u-x,dz=v-z
    while(Math.max(Math.abs(dx),Math.abs(dz))>=deadzone){
      if(previousAxis!=='x'&&Math.abs(dx)%stride>=deadzone&&connects(map,x,z,x+dx,z)){
        x+=dx;previousAxis='x';break
      }
      if(previousAxis!=='z'&&Math.abs(dz)%stride>=deadzone&&connects(map,x,z,x,z+dz)){
        z+=dz;previousAxis='z';break
      }
      dx*=.5;dz*=.5
    }
    if(x===u&&z===v)return bends
    if(Math.max(Math.abs(dx),Math.abs(dz))<deadzone)return null
    bends.push({x,z})
  }
  return null
}

// Near a concave bank a direct approach can fail. Try a single right-angle
// bend, checking both legs, and record the chosen shape for reconstruction.
function connection(map,x,z,u,v){
  if(connects(map,x,z,u,v))return straight
  // A turn cannot rely on the last fraction of a stride if the walker
  // would skip it as below the 1% input deadzone.
  if(Math.abs(x-u)%stride>=deadzone&&connects(map,x,z,u,z)&&connects(map,u,z,u,v))return [{x:u,z}]
  if(Math.abs(z-v)%stride>=deadzone&&connects(map,x,z,x,v)&&connects(map,x,v,u,v))return [{x,z:v}]
  return null
}

// Build only the part of this factory's graph the player actually visits.
// Unexplored cells and links cost nothing during startup. Each tested edge
// also gives the reverse edge, regardless of which destination is requested.
function graph(map){
  const land=new Int8Array(size),known=new Uint8Array(size),links=new Uint8Array(size)
  function legal(i){
    if(!land[i])land[i]=walkable(map,X(i),Z(i))?1:-1
    return land[i]===1
  }
  function neighbors(i){
    if(known[i]===255)return links[i]
    const x=X(i),z=Z(i)
    for(let k=0;k<8;k++){
      const bit=1<<k
      if(known[i]&bit)continue
      const j=i+offsets[k],reverse=1<<(k^1)
      known[i]|=bit;known[j]|=reverse
      if(legal(j)&&clears(map,x,z,X(j),Z(j))){
        links[i]|=bit;links[j]|=reverse
      }
    }
    return links[i]
  }
  return {legal,neighbors}
}

// A single indexed min-heap permits decrease-key without duplicate entries.
// Position 0 means unseen and -1 means closed. Ties favor progress toward the
// goal so a long straight crossing does not fan out over equivalent paths.
function octile(dx,dz){
  return Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz)
}
function remaining(x,z,goal){
  const dx=Math.abs(x-goal.x),dz=Math.abs(z-goal.z)
  // Across the inlet a direct estimate would spend dozens of frames
  // expanding into the sea. Price the detour through the dry head of the
  // channel when a segment intersects it. This orders the frontier only.
  if(goal.x>16&&z*goal.z<0&&x+(goal.x-x)*Math.abs(z)/dz>10.7)
    return octile(Math.abs(x-10.7),Math.abs(z))+octile(goal.x-10.7,Math.abs(goal.z))
  return octile(dx,dz)
}
function frontier(){
  const heap=new Int32Array(size+1),position=new Int32Array(size)
  const cost=new Float64Array(size),rank=new Float64Array(size),parent=new Int32Array(size)
  let count=0
  const before=(a,b)=>rank[a]<rank[b]-1e-9||Math.abs(rank[a]-rank[b])<=1e-9&&cost[a]>cost[b]
  function put(at,i){
    heap[at]=i;position[i]=at
  }
  function offer(i,from,g,goal){
    if(position[i]<0||position[i]&&cost[i]<=g+1e-9)return
    cost[i]=g;parent[i]=from
    // Weighted A* limits detours explored behind the cottage and tower.
    rank[i]=g+1.5*remaining(X(i),Z(i),goal)
    let at=position[i]||++count
    while(at>1&&before(i,heap[at>>1])){
      put(at,heap[at>>1]);at>>=1
    }
    put(at,i)
  }
  function pop(){
    if(!count)return -1
    const i=heap[1],last=heap[count--]
    position[i]=-1
    if(count){
      let at=1
      while(at*2<=count){
        let child=at*2
        if(child<count&&before(heap[child+1],heap[child]))child++
        if(!before(heap[child],last))break
        put(at,heap[child]);at=child
      }
      put(at,last)
    }
    return i
  }
  return {offer,pop,cost,parent,reset(){count=0;position.fill(0)}}
}

// Preserve every bend, including the two off-grid connections. Keeping all
// intermediate points would brake the walker every 32 cm on a straight.
function trace(parent,i,start,goal,arrival,departures){
  const path=[]
  function append(x,z){
    const p=path.at(-1),q=path.at(-2)
    if(p&&p.x===x&&p.z===z)return
    if(q){
      const u=p.x-q.x,v=p.z-q.z,a=x-p.x,b=z-p.z
      if(Math.abs(u*b-v*a)<1e-10&&u*a+v*b>=0)path.pop()
    }
    path.push({x,z})
  }
  if(!goal.kind){
    append(goal.x,goal.z)
    for(const p of arrival)append(p.x,p.z)
  }
  while(i>=0){
    append(X(i),Z(i))
    i=parent[i]
    // Negative parents identify the off-grid link used to enter the grid.
    if(i<0){
      const bends=departures[-1-i]
      for(let k=bends.length-1;k>=0;k--)append(bends[k].x,bends[k].z)
    }
  }
  append(start.x,start.z)
  path.pop()
  return path.reverse()
}

// One navigator belongs to one island. A new request replaces any unfinished
// search. Neither the graph nor the frontier is part of the saved game.
export function createNavigator(map){
  const grid=graph(map),open=frontier()
  const departures=new Array(9)
  let start,goal,reach,pending=false,warming=false,warmIndex=0
  // Rehearse common routes while the title has spare time. Only the
  // walkability cache is reused. Never follow a speculative path.
  const stops=[map.stations[2],...map.stations.filter((_,i)=>i!==2),...map.palms,...map.plots]
  function warm(s){
    if(warmIndex>=stops.length||goal&&!warming)return false
    if(!goal){request(s,stops[warmIndex]);warming=true}
    if(advance(32)!==undefined)warmIndex++
    return warmIndex<stops.length
  }
  function request(s,target){
    start=s;goal=target;pending=true;warming=false
    reach=(target.kind==='plot'||target.kind==='shell') ? .67 : 1.12
  }
  function cancel(){start=goal=undefined;warming=false}
  function arrived(x,z){
    const d=Math.hypot(x-goal.x,z-goal.z)
    if(goal.kind)return d<reach&&nearest({x,z,shell:start.shell},map)===goal
    return d<=1.5*diagonal&&(connection(map,x,z,goal.x,goal.z)||narrowExit(map,goal.x,goal.z,x,z))
  }
  function finish(path){cancel();return path}
  function advance(maxNodes=64){
    if(!goal)return
    // Keep the node limit even on fast machines. Also yield early during
    // cold graph discovery, where terrain and collision queries cost more.
    const deadline=performance.now()+.8
    if(pending){
      pending=false
      if(!walkable(map,start.x,start.z)||!goal.kind&&!walkable(map,goal.x,goal.z)||
        goal.kind==='shell'&&start.shell[goal.id])return finish(null)
      const direct=arrived(start.x,start.z)
      if(direct)return finish(trace(open.parent,-1,start,goal,direct))
      open.reset()
      const center=index(start.x,start.z)
      let linked=false
      for(let k=-1;k<8;k++){
        const i=k<0?center:center+offsets[k],x=X(i),z=Z(i)
        if(!grid.legal(i))continue
        const shape=connection(map,start.x,start.z,x,z)
        if(!shape)continue
        departures[k+1]=shape
        const g=!shape.length?Math.hypot(x-start.x,z-start.z):Math.abs(x-start.x)+Math.abs(z-start.z)
        open.offer(i,-2-k,g,goal)
        linked=true
      }
      if(!linked)for(let k=-1;k<8;k++){
        const i=k<0?center:center+offsets[k],x=X(i),z=Z(i)
        if(!grid.legal(i))continue
        departures[0]=narrowExit(map,start.x,start.z,x,z)
        if(departures[0]){
          open.offer(i,-1,Math.abs(x-start.x)+Math.abs(z-start.z),goal)
          break
        }
      }
    }
    for(let n=0;n<maxNodes;n++){
      if(n%4===0&&performance.now()>=deadline)return
      const i=open.pop()
      if(i<0)return finish(null)
      const arrival=arrived(X(i),Z(i))
      if(arrival)return finish(trace(open.parent,i,start,goal,arrival,departures))
      const links=grid.neighbors(i)
      for(let k=0;k<8;k++)if(links&(1<<k))
        open.offer(i+offsets[k],i,open.cost[i]+(k<4?step:diagonal),goal)
    }
  }
  return {request,advance,cancel,warm}
}

// Synchronous callers share a separate navigator so they cannot supersede
// the player's active route. The browser advances at most one slice per draw.
const routers=new WeakMap()
export function route(map,s,target){
  if(!routers.has(map))routers.set(map,createNavigator(map))
  const nav=routers.get(map)
  nav.request(s,target)
  let path
  do{path=nav.advance()}while(path===undefined)
  return path
}
