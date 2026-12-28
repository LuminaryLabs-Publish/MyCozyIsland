import {assertPortableValue,createCharacterDescriptor} from './vendor/services.js'
import {createEngine,defineResource,defineDomainServiceKit} from './vendor/core.js'
import {landscapeOps,populate} from './atlas.js'
import {walkable,layout} from './world.js'
export const crops=['Taro','Sweet potato','Pineapple','Coconut']
export const seconds=[14,20,28,36]
export const items=[...crops,'Reef fish','Shell']
export const orders=[
  {name:'Lantern supper',need:[1,1,1,1,1,0],reward:'The lantern oil'},
  {name:'Taro chowder',need:[2,0,0,1,1,0],reward:'Garden bunting'},
  {name:'Sunset skewers',need:[0,2,2,0,1,0],reward:'Hibiscus border'},
  {name:'Palm pudding',need:[1,1,1,3,0,0],reward:'Pier lanterns'}
]
export const key='myCozyIsland.lantern.1'
const zeros=n=>Array(n).fill(0)
const bed=()=>({stage:0,crop:-1,wait:0})
export function fresh(map){
  return {version:1,...map.spawn,angle:Math.PI,seed:0,time:0,beds:map.plots.map(bed),
    palm:zeros(map.palms.length),shell:zeros(map.stations.length),bag:zeros(6),harvest:zeros(4),
    meals:0,lit:false,cast:0,steps:0,sketches:0,visits:0,revision:0}
}
export function valid(s,map){
  const count=n=>Number.isSafeInteger(n)&&n>=0&&n<1e9
  const positive=n=>Number.isFinite(n)&&n>=0&&n<1e10
  const list=(v,n,test)=>Array.isArray(v)&&v.length===n&&v.every(test)
  return s?.version===1&&[s.x,s.z,s.angle].every(Number.isFinite)&&walkable(map,s.x,s.z)&&
    count(s.seed)&&s.seed<4&&positive(s.time)&&positive(s.steps)&&count(s.visits)&&count(s.revision)&&
    (s.sketches===undefined||count(s.sketches)&&s.sketches<512)&&typeof s.lit==='boolean'&&count(s.meals)&&(!s.lit||s.meals>0)&&positive(s.cast)&&
    list(s.bag,6,count)&&list(s.harvest,4,count)&&list(s.palm,map.palms.length,positive)&&
    list(s.shell,map.stations.length,positive)&&list(s.beds,12,b=>b&&count(b.stage)&&b.stage<=4&&
      (b.stage<2?b.crop===-1:count(b.crop)&&b.crop<4)&&positive(b.wait))
}
// The first paper edition used this same save key. Its eastern beach
// predates the inlet. Only relocate positions possible on that old survey.
function restore(s,map){
  if(s?.version===1&&s.sketches===undefined){
    const {x,z}=s
    if(!Number.isFinite(x)||!Number.isFinite(z))return null
    const a=Math.atan2(z,x)
    const coast=.965*(1+.038*Math.sin(a*5)+.033*Math.cos(a*3)+.025*Math.sin(a*8))
    const pier=x>9.2&&x<15.9&&Math.abs(z-1.5)<.85
    if(!pier&&Math.hypot(x/12.5,z/10.6)>=coast)return null
    s={...s,sketches:0}
    if(!walkable(map,x,z)){
      // Recover on the garden path. Keep every field besides the two coordinates.
      s.x=map.spawn.x;s.z=map.spawn.z
    }
  }
  return valid(s,map)?s:null
}
function snapshot(storage,map){
  let status='new',original=null
  for(const k of [key,key+'.backup']){
    try{
      const raw=storage.getItem(k)
      if(k===key)original=raw
      if(raw===null)continue
      const s=restore(JSON.parse(raw),map)
      if(s)return {s:{...s,cast:0},status:k===key?'saved':'backup',original}
      status='invalid'
    }catch{status='unavailable'}
  }
  return {s:fresh(map),status,original}
}
export function load(storage,map){
  const {s,status}=snapshot(storage,map)
  return {s,status}
}
function write(storage,s,map,reset,old){
  if(!valid(s,map))return null
  const data=JSON.stringify({...s,cast:0})
  // A second save from a panel or page hide must keep the last distinct backup.
  if(old!==data){
    if(!reset&&old){
      let p
      try{p=JSON.parse(old)}catch{}
      if(restore(p,map))storage.setItem(key+'.backup',old)
    }
    storage.setItem(key,data)
    if(storage.getItem(key)!==data)return null
  }
  if(reset)storage.removeItem(key+'.backup')
  return data
}
export function persist(storage,s,map,reset=false){
  try{return write(storage,s,map,reset,storage.getItem(key))!==null}catch{return false}
}
export const recipe=s=>orders[s.meals===0?0:1+(s.meals-1)%3]
export const missing=s=>recipe(s).need.map((n,i)=>Math.max(0,n-s.bag[i]))
export const castProgress=s=>Math.min(1,s.cast/3.5)
export function hint(s){
  if(s.cast)return s.cast>=1.6&&s.cast<=2.95?'Reel in now!':'Watch the float'
  if(!s.meals){
    if(!s.beds.some(b=>b.stage)&&!s.harvest.some(Boolean))return 'Till a garden bed'
    if(s.beds.some(b=>b.stage===1))return 'Plant a seed'
    if(s.beds.some(b=>b.stage===2))return 'Water your seedlings'
    if(s.beds.some(b=>b.stage===4))return 'Harvest a ripe crop'
    const m=missing(s)
    const i=m.findIndex((v,i)=>i<3&&v&&!s.beds.some(b=>b.crop===i))
    if(i>=0)return 'Grow '+crops[i].toLowerCase()
    if(m[3])return 'Gather a wild coconut'
    if(m[4])return 'Fish at the east pier'
    if(m.some(Boolean))return 'Let your garden grow'
    return 'Cook at the cottage'
  }
  if(!s.lit)return s.bag[5]<3?'Collect shells · '+s.bag[5]+' / 3':'Light the tower'
  return s.meals>=4?'All dishes served · '+s.meals:recipe(s).name+' · '+s.meals+' / 4'
}
export function nearest(s,map){
  let best=null,d=Infinity
  for(let group=0;group<3;group++){
    const sites=group===0?map.plots:group===1?map.palms:map.stations
    for(const p of sites){
      if(p.kind==='shell'&&s.shell[p.id])continue
      const dx=s.x-p.x,dz=s.z-p.z,m=dx*dx+dz*dz
      if(m<d&&m<(p.kind==='shell'?1.45**2:1.63**2)){best=p;d=m}
    }
  }
  return best
}
export function prompt(s,o){
  if(s.cast)return s.cast>=1.6&&s.cast<=2.95?'Reel in!':'Wait for a bite'
  if(!o)return ''
  if(o.kind==='plot'){
    const b=s.beds[o.id]
    return ['Till soil','Plant '+crops[s.seed],'Water '+crops[b.crop],crops[b.crop]+' · '+Math.ceil(b.wait)+'s','Harvest '+crops[b.crop]][b.stage]
  }
  if(o.kind==='palm')return s.palm[o.id]?'Coconuts · '+Math.ceil(s.palm[o.id])+'s':'Gather coconuts'
  return {kitchen:'Cook '+recipe(s).name,beacon:s.lit?'Ring the bell':'Light the tower',fish:'Cast a line',shell:'Pick up shell'}[o.kind]
}
function cool(arr,dt){
  for(let i=0;i<arr.length;i++)if(arr[i]>0)arr[i]=Math.max(0,arr[i]-dt)
}
function grow(s,dt,emit){
  s.time+=dt
  cool(s.palm,dt);cool(s.shell,dt)
  for(const b of s.beds)if(b.stage===3){
    b.wait=Math.max(0,b.wait-dt)
    if(!b.wait){b.stage=4;emit('ripe',crops[b.crop]+' is ready')}
  }
  if(s.cast){
    const old=s.cast;s.cast+=dt
    if(old<1.6&&s.cast>=1.6)emit('bite','Reel in now!')
    if(s.cast>3.5){s.cast=0;emit('miss','The fish slipped away. Cast again.')}
  }
}
function act(s,o,emit){
  if(s.cast){
    if(s.cast>=1.6&&s.cast<=2.95){s.bag[4]++;emit('catch','Reef fish +1')}
    else emit('miss',s.cast<1.6?'Too soon! Wait for the splash.':'It got away. Try again!')
    s.cast=0
    return
  }
  if(!o)return emit('info','Move closer to a bed, palm or landmark')
  const i=o.id
  switch(o.kind){
    case 'plot':{
      const b=s.beds[i]
      if(b.stage===0){b.stage=1;emit('till','Soil loosened · Choose a seed')}
      else if(b.stage===1){b.stage=2;b.crop=s.seed;emit('plant',crops[b.crop]+' planted')}
      else if(b.stage===2){b.stage=3;b.wait=seconds[b.crop];emit('water','Watered · '+b.wait+'s to grow')}
      else if(b.stage===4){
        const c=b.crop;s.harvest[c]++;s.bag[c]+=2
        s.beds[i]=c===3?{stage:3,crop:3,wait:seconds[3]}:bed()
        emit('harvest',crops[c]+' +2')
      }else emit('info','Growing · '+Math.ceil(b.wait)+' seconds left')
      break
    }
    case 'palm':
      if(s.palm[i])return emit('info','Try another palm')
      s.palm[i]=45;s.bag[3]+=2;emit('gather','Coconut +2');break
    case 'shell':
      if(!s.shell[i]){s.shell[i]=90;s.bag[5]++;emit('shell','Shell +1')}
      break
    case 'fish':s.cast=.001;emit('cast','Wait for the float to dip');break
    case 'kitchen':{
      if(s.meals&&!s.lit)return emit('info','Take the lantern oil to the tower')
      const m=missing(s),r=recipe(s)
      if(m.some(Boolean))return emit('info','Needed · '+m.map((n,j)=>n?items[j]+' ×'+n:'').filter(Boolean).join(', '))
      r.need.forEach((n,j)=>s.bag[j]-=n);s.meals++;emit(s.meals===4?'festival':'cook',r.name+' ready · '+(s.meals<=4?r.reward:'Supper '+s.meals));break
    }
    case 'beacon':
      if(s.lit){s.visits++;emit('bell','Welcome home!');break}
      if(!s.meals)return emit('info','Cook the lantern supper first')
      if(s.bag[5]<3)return emit('info','Find '+(3-s.bag[5])+' more shells on the beach')
      s.bag[5]-=3;s.lit=true;emit('ending','The light is back!');break
  }
}
export async function createGame(source,{storage,models=[],seed=1967,docs}={}){
  const engine=createEngine({sequence:{operations:[...layout,...models,...landscapeOps]}})
  const {island:farm}=await engine.n.sequence.run(source,{seed})
  const map=docs?await populate(engine,docs,farm,seed):farm
  assertPortableValue(map,'Island')
  const actor=createCharacterDescriptor({id:'gardener',creatureId:'farmer',status:'active',bindings:{motionActorId:'walker',poseId:'stride'}})
  const saved=storage?snapshot(storage,map):{s:fresh(map),status:'new'}
  let original=saved.original,conflict=false
  function commit(s,reset=false){
    if(!storage||conflict)return false
    try{
      if(storage.getItem(key)!==original){conflict=true;return false}
      const data=write(storage,s,map,reset,original)
      if(data===null)return false
      original=data;return true
    }catch{return false}
  }
  const State=defineResource('island.save'), control={x:0,z:0,commands:[],events:[]}
  const read=()=>engine.world.getResource(State)
  const emit=(type,text)=>control.events.push({type,text})
  function kit(name,phase,fn,service={}){
    engine.installKit(defineDomainServiceKit({id:'lantern-'+name,domain:name,domainPath:'n:'+name,apiName:name,
      stability:'stable',version:'1.0.0',services:[name],...service,
      systems:[{phase,name:'island-'+name,system:(world,{delta})=>fn(world,delta)}]}))
  }
  kit('voyage','input',w=>{
    const s={...read()}
    // Copy on write. A growing crop touches only its own clock. Commands
    // may mutate any bed, cooldown or inventory slot and need private copies.
    const command=control.commands.length>0
    if(command){
      s.beds=s.beds.map(b=>({...b}));s.bag=s.bag.slice();s.harvest=s.harvest.slice()
    }else if(s.beds.some(b=>b.stage===3)){
      s.beds=s.beds.map(b=>b.stage===3?{...b}:b)
    }
    if(command||s.palm.some(Boolean))s.palm=s.palm.slice()
    if(command||s.shell.some(Boolean))s.shell=s.shell.slice()
    w.setResource(State,s)
  },{resources:{State},initWorld:({world})=>world.setResource(State,saved.s),
    createApi:()=>({read,move:(x,z)=>{control.x=x;control.z=z},command:c=>control.commands.push(c),
      drain:()=>control.events.splice(0),save:()=>commit(read()),conflict:()=>conflict,
      restart:()=>{const s=fresh(map);engine.world.setResource(State,s);control.commands.length=0;control.events.length=0;return commit(s,true)}})})
  kit('walker','simulate',(_,dt)=>{
    const s=read(),{x,z}=control,l=Math.hypot(x,z)
    if(s.cast||l<.01)return
    const d=dt*4.5/Math.max(1,l),px=s.x,pz=s.z
    if(walkable(map,px+x*d,pz))s.x+=x*d
    if(walkable(map,s.x,pz+z*d))s.z+=z*d
    s.angle=Math.atan2(x,z);s.steps+=Math.hypot(s.x-px,s.z-pz)
    // Crossing a landmark in either walking mode inks it once in the journal.
    if(s.sketches!==511)for(let i=0;i<map.terrain.regions.length;i++){
      const o=map.terrain.regions[i]
      if((s.sketches&(1<<i))||(s.x-o.x)**2+(s.z-o.z)**2>3.24)continue
      s.sketches|=1<<i
      const n=map.terrain.regions.reduce((n,_,j)=>n+((s.sketches>>j)&1),0)
      control.events.push({type:'discover',index:i,text:'Sketched · '+n+' of 9'})
      break
    }
  })
  kit('orchard','simulate',(_,dt)=>grow(read(),dt,emit))
  kit('supper','resolve',()=>{
    if(!control.commands.length)return
    const s=read()
    let used=false
    for(const c of control.commands.splice(0)){
      if(Number.isInteger(c)&&c>=0&&c<4)s.seed=c
      if(c==='cancel'&&s.cast){s.cast=0;emit('info','Fishing line put away')}
      if(c?.type==='clear'&&!used){
        const o=nearest(s,map)
        if(o?.kind==='plot'&&c.id===o.id&&c.revision===s.revision&&s.beds[c.id].stage>=2){
          used=true;s.beds[c.id]=bed();s.revision++
          emit('till','Bed cleared · Ready to till')
        }else emit('info','Walk closer to the selected bed')
      }
      if(c==='act'&&!used){used=true;act(s,nearest(s,map),emit);s.revision++}
    }
  })
  return {engine,map,actor,api:engine.n.voyage,status:saved.status}
}
