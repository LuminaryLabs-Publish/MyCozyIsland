import {op,random,ground,shoreDistance,pathDistance,pond,walkable} from './world.js'
const tau=2*Math.PI
const point=(kind,x,z,r=0,angle=0,scale=1,v=0)=>({kind,x,z,r,angle,scale,v,y:ground(x,z)})
const blocked=(list,x,z,r)=>list.some(p=>(x-p.x)**2+(z-p.z)**2<( (p.r??0)+r)**2)
function mark({seed,landmarks,samples}){
  const rand=random(seed+49),sites=landmarks.map(row=>point(...row)),rocks=[]
  for(const stop of sites){
    if(shoreDistance(stop.x,stop.z)<stop.r||pathDistance(stop.x,stop.z)<stop.r+.65)
      throw Error('Landmark missing footing '+stop.kind)
  }
  for(let i=0;i<samples;i++){
    const x=rand()*102-51,z=rand()*102-51,shore=shoreDistance(x,z)
    if(shore>-.1||shore< -2.8||x>0&&Math.abs(z)<8||Math.hypot(x-pond.x,z-pond.z)<9)continue
    const scale=.42+rand()**2*1.92
    rocks.push({...point('boulder',x,z,0,rand()*tau,scale,i),y:-.19*scale})
  }
  return {landscape:{sites,rocks}}
}
function canopy({seed,clearings,spacing,belts}){
  const rand=random(seed+83),trees=[]
  for(const [kind,cx,cz,rx,rz,count] of belts){
    let planted=0
    for(let j=0;j<count*35&&planted<count;j++){
      const theta=rand()*tau,r=Math.sqrt(rand())
      const x=cx+Math.cos(theta)*rx*r,z=cz+Math.sin(theta)*rz*r
      const bank=shoreDistance(x,z)
      if(x*x+z*z<174||bank<3.35||pathDistance(x,z)<1.68||blocked(clearings,x,z,3))continue
      if(blocked(trees,x,z,spacing-.32))continue
      const scale=.77+rand()*.47
      const tree=point(kind,x,z,.39*scale,rand()*tau,scale,trees.length)
      tree.y-=.092
      trees.push(tree);planted++
    }
  }
  return {trees}
}
function understory({seed,trees,clearings,meadow,count}){
  const rand=random(seed+94),[mx,mz,extent]=meadow
  const beds={shrub:[],blossom:[],lily:[],reeds:[],grass:[]}
  function plant(kind,x,z,scale,y=ground(x,z)-.025){
    const a=beds[kind]
    a.push({x,y,z,scale,v:a.length,angle:rand()*tau})
  }
  for(let i=0;i<count;i++){
    const x=rand()*94-47,z=rand()*94-47
    if(x*x+z*z<134||shoreDistance(x,z)<2.25||pathDistance(x,z)<1.26||blocked(clearings,x,z,.83))continue
    const meadow=(x-mx)**2+(z-mz)**2<extent**2
    const cluster=Math.cos(.57*x+.14*z)+Math.sin(.48*z-.34*x)
    const family=meadow&&cluster>-.6?'blossom':cluster>.98?'shrub':cluster<-.2?'grass':'blossom'
    plant(family,x,z,.65+rand()*.68)
    if(meadow&&family==='blossom'){
      for(let k=0;k<3;k++){
        const u=x+rand()*2-1,v=z+rand()*2-1
        if(pathDistance(u,v)>1.03&&shoreDistance(u,v)>1.8)plant(family,u,v,.58+rand()*.63)
      }
    }
  }
  for(let i=0;i<160;i++){
    const a=rand()*tau,r=i<64?.38+rand()*.5:1+rand()*.16
    const x=pond.x+Math.sin(a)*r*pond.rx,z=pond.z+Math.cos(a)*r*pond.rz
    const bank=shoreDistance(x,z)
    if(i<64&&bank<-.39&&!blocked(beds.lily,x,z,.62))plant('lily',x,z,.64+rand()*.56,0)
    if(i>=64&&bank>-.18&&bank<.61&&pathDistance(x,z)>1.2)plant('reeds',x,z,.65+rand()*.7)
  }
  return {grove:{trees,beds}}
}
function compose({farm,landscape,grove,span}){
  if(span!==farm.terrain.width||span!==farm.terrain.depth)throw Error('Mismatched island survey')
  const island={...farm,landscape,grove,obstacles:[...farm.obstacles,...landscape.sites,...grove.trees]}
  for(const stop of island.terrain.regions)
    if(!walkable(island,stop.x,stop.z))throw Error('Blocked trail '+stop.id)
  return {island}
}
export const landscapeOps=[
  op('landscape.mark',{seed:'integer',landmarks:'array',samples:'integer'},{landscape:'object'},mark),
  op('botanical.grove',{seed:'integer',clearings:'array',spacing:'number',belts:'array'},{trees:'array'},canopy),
  op('botanical.understory',{seed:'integer',trees:'array',clearings:'array',meadow:'array',count:'integer'},{grove:'object'},understory),
  op('atlas.island',{farm:'object',landscape:'object',grove:'object',span:'integer'},{island:'object'},compose)
]
export const maps=['Landscape','Botanical','Island']
export async function populate(engine,docs,farm,seed){
  const {landscape}=await engine.n.sequence.run(docs.Landscape,{seed})
  const {grove}=await engine.n.sequence.run(docs.Botanical,{seed,clearings:landscape.sites})
  const {island}=await engine.n.sequence.run(docs.Island,{farm,landscape,grove})
  return island
}
