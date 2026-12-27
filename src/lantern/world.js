import {pointQuery} from './vendor/services.js'
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function random(seed){
  let x=seed>>>0
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}
export function radius(x,z){
  const a=Math.atan2(z,x)
  return Math.hypot(x/12.5,z/10.6)/(1+.038*Math.sin(a*5)+.033*Math.cos(a*3)+.025*Math.sin(a*8))
}
export function ground(x,z){
  const r=radius(x,z)
  return .74-.94*Math.pow(Math.max(0,(r-.66)/.4),1.55)+
    Math.min(1,Math.max(0,(r-.44)*4))*(.09*Math.sin(x*1.3)*Math.sin(z*1.6)+.07*Math.cos(x+z*2))
}
export function floor(x,z){
  return x>9.35&&Math.abs(z-1.5)<1.12?Math.max(.63,ground(x,z)):ground(x,z)
}
export const onLand=(x,z)=>radius(x,z)<.965||x>9.2&&x<15.9&&Math.abs(z-1.5)<.85
const point=(kind,x,z,r=0,extra={})=>({kind,x,z,y:floor(x,z),r,...extra})
export function op(id,inputs,outputs,execute){return {id,version:'1',inputs,outputs,execute,pure:true}}
export const layout=[
  op('coast.survey',{seed:'integer'},{terrain:'object'},({seed})=>({terrain:{seed,beach:.81,sea:0}})),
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
export function walkable(map,x,z){
  if(!onLand(x,z))return false
  // Broad phase rejects distant obstacles without allocating query records.
  for(const o of map.obstacles){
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
  const high=Math.max(0,(y-1)/-direction.y),low=y/-direction.y
  const gap=t=>y+direction.y*t-floor(x+direction.x*t,z+direction.z*t)
  // Check from near to far to avoid picking through the near bank.
  const step=Math.max(.08,Math.min(.25,(low-high)/8))
  let a=high,b=a
  while(b<low&&b<60&&gap(b)>0){a=b;b=Math.min(low,b+step)}
  if(b>=60||gap(b)>0)return null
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
