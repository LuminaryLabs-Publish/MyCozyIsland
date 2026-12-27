import {walkable,onLand,distance} from './world.js'
import {nearest} from './game.js'

// A 32 cm grid covers the Atoll, including the eastern pier (x < 15.9).
// The outer ring at ±16 is water, so a walkable node has eight valid indices.
const step=.32,extent=50,width=extent*2+1,size=width*width
const X=i=>(i%width-extent)*step,Z=i=>(Math.floor(i/width)-extent)*step
const index=(x,z)=>(Math.round(z/step)+extent)*width+Math.round(x/step)+extent
const offsets=[1,-1,width,-width,width+1,-width-1,width-1,1-width]
const diagonal=step*Math.SQRT2

// The walker resolves X before Z. Check the whole swept box against each
// footprint and keep diagonal links on shore, even at the mouth of the pier.
function clears(map,x,z,u,v){
  const left=Math.min(x,u),right=Math.max(x,u),top=Math.min(z,v),bottom=Math.max(z,v)
  for(const o of map.obstacles){
    const dx=Math.max(0,left-o.x,o.x-right),dz=Math.max(0,top-o.z,o.z-bottom)
    if(dx*dx+dz*dz<=(o.r+.24)**2)return false
  }
  return (x===u||z===v||onLand(x,v)&&onLand(u,z))&&onLand((x+u)/2,(z+v)/2)
}

// Off-grid starts and taps can sit on a curved bank or against a trunk.
// Check their actual X-then-Z strides. The whole cell's bounding box may
// overlap a footprint even when each individual stride is safe.
function connects(map,x,z,u,v){
  const d=Math.hypot(u-x,v-z),stride=4.5/60
  let a=x,b=z
  for(let t=stride;t<d+stride;t+=stride){
    const k=Math.min(1,t/d),c=x+(u-x)*k,e=z+(v-z)*k
    if(!onLand(c,b)||!onLand(c,e)||!clears(map,a,b,c,e))return false
    a=c;b=e
  }
  return true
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
function frontier(){
  const heap=new Int16Array(size+1),position=new Int16Array(size)
  const cost=new Float64Array(size),rank=new Float64Array(size),parent=new Int16Array(size)
  let count=0
  const before=(a,b)=>rank[a]<rank[b]-1e-9||Math.abs(rank[a]-rank[b])<=1e-9&&cost[a]>cost[b]
  function put(at,i){
    heap[at]=i;position[i]=at
  }
  function offer(i,from,g,goal){
    if(position[i]<0||position[i]&&cost[i]<=g+1e-9)return
    const dx=Math.abs(X(i)-goal.x),dz=Math.abs(Z(i)-goal.z)
    cost[i]=g;parent[i]=from
    // Weighted A* limits detours explored behind the cottage and tower.
    rank[i]=g+1.5*(Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz))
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
function trace(parent,i,start,goal){
  const path=goal.kind?[]:[{x:goal.x,z:goal.z}]
  while(i>=0){
    const p={x:X(i),z:Z(i)}
    i=parent[i]
    const prev=i<0?start:{x:X(i),z:Z(i)},next=path.at(-1)
    const x=p.x-prev.x,z=p.z-prev.z
    if(!x&&!z)continue
    if(next){
      const u=next.x-p.x,v=next.z-p.z
      if(Math.abs(x*v-z*u)<1e-10&&x*u+z*v>=0)continue
    }
    path.push(p)
  }
  return path.reverse()
}

// One navigator belongs to one island. A new request replaces any unfinished
// search. Neither the graph nor the frontier is part of the saved game.
export function createNavigator(map){
  const grid=graph(map),open=frontier()
  let start,goal,reach,pending=false
  function request(s,target){
    start=s;goal=target;pending=true
    reach=target.kind==='plot'||target.kind==='shell'?.67:1.12
  }
  function cancel(){start=goal=undefined}
  function arrived(x,z){
    const d=Math.hypot(x-goal.x,z-goal.z)
    return goal.kind?d<reach&&nearest({x,z,shell:start.shell},map)===goal:
      d<=diagonal&&connects(map,x,z,goal.x,goal.z)
  }
  function finish(path){cancel();return path}
  function advance(maxNodes=64){
    if(!goal)return
    // Keep the node limit even on fast machines. Also yield early during
    // cold graph discovery, where terrain and collision queries cost more.
    const deadline=performance.now()+1
    if(pending){
      pending=false
      if(!walkable(map,start.x,start.z)||!goal.kind&&!walkable(map,goal.x,goal.z)||
        goal.kind==='shell'&&start.shell[goal.id])return finish(null)
      if(arrived(start.x,start.z))return finish(goal.kind||!distance(start,goal)?[]:[{x:goal.x,z:goal.z}])
      open.reset()
      const center=index(start.x,start.z)
      for(let k=-1;k<8;k++){
        const i=k<0?center:center+offsets[k],x=X(i),z=Z(i)
        if(grid.legal(i)&&connects(map,start.x,start.z,x,z))
          open.offer(i,-1,Math.hypot(x-start.x,z-start.z),goal)
      }
    }
    for(let n=0;n<maxNodes;n++){
      if(n%8===0&&performance.now()>=deadline)return
      const i=open.pop()
      if(i<0)return finish(null)
      if(arrived(X(i),Z(i)))return finish(trace(open.parent,i,start,goal))
      const links=grid.neighbors(i)
      for(let k=0;k<8;k++)if(links&(1<<k))
        open.offer(i+offsets[k],i,open.cost[i]+(k<4?step:diagonal),goal)
    }
  }
  return {request,advance,cancel}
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
