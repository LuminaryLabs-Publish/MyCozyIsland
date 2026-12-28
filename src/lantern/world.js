import {pointQuery} from './vendor/services.js'
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function random(seed){
  let x=seed>>>0
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}
import {ground,floor,onLand,regions} from './terrain.js'
export {radius,ground,floor,onLand,shoreDistance,pathDistance,pond,regions,trails,cliff} from './terrain.js'
const point=(kind,x,z,r=0,extra={})=>({kind,x,z,y:floor(x,z),r,...extra})
export function op(id,inputs,outputs,execute){return {id,version:'1',inputs,outputs,execute,pure:true}}
export const layout=[
  op('coast.survey',{seed:'integer'},{terrain:'object'},({seed})=>({terrain:{seed,width:100,depth:100,regions,beach:.94,sea:0}})),
  op('garden.beds',{terrain:'object'},{plots:'array'},()=>({plots:Array.from({length:12},(_,i)=>point('plot',i%4*2-3,Math.floor(i/4)*2,0,{id:i}))})),
  op('harbor.place',{terrain:'object'},{stations:'array'},()=>({stations:[
    point('kitchen',-6,-.85),point('beacon',6,-3.65),point('fish',15,1.5),
    point('shell',-7,6.45),point('shell',2,8.9),point('shell',8.5,-4.85),
    point('shell',-9.8,-1.5),point('shell',9,5),point('shell',0,-9.3)
  ].map((s,id)=>({...s,id}))})),
  op('grove.plant',{terrain:'object',stations:'array'},{palms:'array'},({terrain})=>{
    const rnd=random(terrain.seed)
    return {palms:[[-6,4.3],[5.8,4.35],[-9.4,1.6],[8.45,-1.7],[-9,-4.6],[-3.6,-6.8],
      [2,-6.6],[-1,-8.1],[6.6,-7],[-7.4,-6],[8.8,3.9],[-4.2,7.3]]
      .map(([x,z],id)=>point('palm',x,z,.38,{id,scale:id<2?.95:.81+rnd()*.37,angle:rnd()*6.28}))}
  }),
  op('island.compose',{terrain:'object',plots:'array',stations:'array',palms:'array'},{island:'object'},o=>({island:{...o,
    obstacles:[...o.palms,point('cottage',-6,-3.85,2.25),point('tower',6,-5.85,1.45)],
    spawn:{x:-1.89,z:4.97},anchors:{cottage:point('cottage',-6,-3.85),tower:point('tower',6,-5.85)}
  }}))
]
// A static obstacle can touch several 4 m buckets. Include the player's
// radius and one extra step so each stride consults only its starting cell.
const footprints=new WeakMap(),empty=[]
export function nearby(map,x,z){
  const objects=map.obstacles
  if(objects.length<24)return objects
  let index=footprints.get(objects)
  if(!index||index.count!==objects.length){
    const buckets=new Map()
    for(const o of objects){
      const margin=o.r+1
      for(let j=Math.floor((o.z-margin)/4);j<=Math.floor((o.z+margin)/4);j++)
        for(let i=Math.floor((o.x-margin)/4);i<=Math.floor((o.x+margin)/4);i++){
          const id=j*64+i
          if(!buckets.has(id))buckets.set(id,[])
          buckets.get(id).push(o)
        }
    }
    index={count:objects.length,buckets}
    footprints.set(objects,index)
  }
  return index.buckets.get(Math.floor(z/4)*64+Math.floor(x/4))??empty
}
export function walkable(map,x,z){
  if(!onLand(x,z))return false
  // Broad phase rejects distant obstacles without allocating query records.
  for(const o of nearby(map,x,z)){
    if(Math.abs(x-o.x)>o.r+.24||Math.abs(z-o.z)>o.r+.24)continue
    const collider={id:o.kind,shape:{id:o.kind+'-footprint',type:'sphere',radius:o.r+.24},pose:{position:[o.x,0,o.z]}}
    if(pointQuery([collider],{point:[x,0,z]}).length)return false
  }
  return true
}

// Pick against the same height field as the walker. A shallow camera can
// put a tap several metres beyond the intended shore on a flat pick plane.
export function pickIsland(map,origin,direction,state){
  if(direction.y>=-1e-5)return null
  const {x,y,z}=origin
  const high=Math.max(0,(y-8)/-direction.y),low=y/-direction.y
  const gap=t=>y+direction.y*t-floor(x+direction.x*t,z+direction.z*t)
  // Check from near to far to avoid picking through the near bank.
  const step=Math.max(.08,Math.min(.25,(low-high)/8))
  let a=high,b=a
  while(b<low&&b<800&&gap(b)>0){a=b;b=Math.min(low,b+step)}
  if(b>=800||gap(b)>0)return null
  for(let i=0;i<12;i++){
    const mid=(a+b)/2
    if(gap(mid)>0)a=mid;else b=mid
  }
  const px=x+direction.x*b,pz=z+direction.z*b
  if(!onLand(px,pz))return null
  for(const plot of map.plots)if(Math.abs(px-plot.x)<.90&&Math.abs(pz-plot.z)<.89)return plot
  for(const palm of map.palms)if((px-palm.x)**2+(pz-palm.z)**2<.72**2)return palm
  for(const site of map.stations){
    if(site.kind==='shell'&&state.shell[site.id])continue
    if((px-site.x)**2+(pz-site.z)**2<.59**2)return site
  }
  return {x:px,z:pz,y:floor(px,pz)}
}
