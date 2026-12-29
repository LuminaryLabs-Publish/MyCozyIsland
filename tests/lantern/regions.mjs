import assert from 'node:assert/strict'
import {createGame,valid,key} from '../../src/lantern/game.js'
import {floor,ground,walkable,random,distance} from '../../src/lantern/world.js'
import {docs} from './survey.mjs'
import {createNavigator} from '../../src/lantern/navigation.js'
import {direction,studio} from '../../src/lantern/studio.js'
import {atelier} from '../../src/lantern/models.js'
import {composeLens,clearGround} from '../../src/lantern/lens.js'
import {Vector3} from '../../src/lantern/vendor/view.js'
const bank=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
async function start(storage){
 const g=await createGame(docs.Atoll,{models:[...atelier,...direction],docs,storage})
 const book=await studio(g.engine,docs)
 const {asset}=await g.engine.n.sequence.run(docs.Model,{family:'cottage',seed:1967,variant:0})
 assert(asset)
 return {...g,book}
}
const storage=bank(),run=await start(storage)
const {map,book}=run
const regions=map.terrain.regions
assert.equal(Object.keys(docs).length,20)
console.log('Factory count, obstacles, regions',Object.keys(docs).length,map.obstacles.length,regions.length)
let tickCount=0
function walk(g,goal,nav=createNavigator(g.map)){
 const {api,engine,map}=g,events=[]
 nav.request(api.read(),goal)
 let path,n=0
 while(path===undefined){path=nav.advance();assert(++n<2048)}
 assert(path,'journey unavailable '+JSON.stringify([api.read().x,api.read().z,goal]))
 for(const point of path){
  while(distance(api.read(),point)>=.00075){
   const prev=api.read(),left=distance(prev,point),d=Math.max(4.5/60,left)
   api.move((point.x-prev.x)/d,(point.z-prev.z)/d)
   engine.tick(1/60)
   tickCount++
   const next=api.read()
   assert(valid(next,map))
   assert(Math.abs((next.steps-prev.steps)-Math.min(left,.075))<1e-8,JSON.stringify(['blocked stride',prev.x,prev.z,next.x,next.z,point]))
   events.push(...api.drain())
  }
 }
 api.move(0,0)
 if(!goal.kind)assert(distance(api.read(),goal)<.00075)
 return events.filter(e=>e.type==='discover').map(e=>e.index)
}
const direct=[]
for(const [i,region] of regions.entries()){
 const store=bank(),g=await start(store)
 const first=walk(g,region)
 assert(first.includes(i));assert(g.api.read().sketches&1<<i)
 assert(g.api.save())
 const restored=await start(store)
 assert.equal(restored.status,'saved')
 assert.deepEqual(restored.api.read(),g.api.read())
 assert.deepEqual(walk(restored,region),[])
 direct.push([region.id,g.api.read().steps.toFixed(1),first])
}
console.log('Actual 60Hz simulation from spawn',JSON.stringify(direct))
const all=[]
for(const goal of regions)all.push(...walk(run,goal))
assert.deepEqual([...all].sort(),[0,1,2,3,4,5,6,7,8])
assert.equal(run.api.read().sketches,511)
assert(run.api.save())
for(let i=0;i<4;i++){
 const resumed=await start(storage)
 assert.equal(resumed.status,'saved')
 assert.deepEqual(resumed.api.read(),run.api.read())
 assert(resumed.api.save())
}
console.log('Discovery events unique, 511/511 mask after four reloads. Total controlled steps',tickCount)
const nav=createNavigator(map)
for(const a of regions){
 walk(run,a,nav)
 for(const b of regions){assert.deepEqual(walk(run,b,nav),[]);assert.deepEqual(walk(run,a,nav),[])}
}
console.log('162 more region routes, no duplicate discovery. Actual ticks',tickCount)
const rng=random(99321)
const tap=()=>{for(;;){
 const x=rng()*100-50,z=rng()*100-50
 if(walkable(map,x,z))return {x,z}
}}
for(let i=0;i<350;i++)walk(run,tap(),nav)
console.log('350 random routes, cumulative engine ticks',tickCount)
const place=composeLens(book,100),eye=new Vector3(),target=new Vector3()
let under=0,worst=0,hit=null,total=0
for(let n=0;n<1600;n++){
 const s=tap(),y=floor(s.x,s.z)
 for(const zoom of [.42,.9,1.7,2.6,3.5])for(const aspect of [1.78,.462])for(let k=0;k<8;k++){
  let a=k*Math.PI/4
  place({cs:{zoom},aspect,menu:false,delta:1/60,s,y,a,eye,target,t:0})
  clearGround(eye,s,y,ground)
  let low=99
  for(let j=1;j<=48;j++){
    const u=j/48
    const h=ground(s.x+(eye.x-s.x)*u,s.z+(eye.z-s.z)*u)
    low=Math.min(low,y+1+(eye.y-y-1)*u-h)
  }
  total++
  if(low<0)under++
  if(low<worst){worst=low;hit={s,y,zoom,aspect,a,eye:eye.clone()}}
 }
}
console.log('Terrain occlusion survey at 48 samples',{total,under,worst,hit})
assert.equal(under,0)

// The bounded terrain path must produce exactly the full six-probe lift
// at the ridge, on a steep descent and at both ends of the zoom range.
for(const y of [0,1,7])for(const height of [2,8,17,40,86,145,285]){
  for(let i=0;i<48;i++){
    const s={x:7+Math.sin(i)*9,z:-31+Math.cos(i)*8}
    const eye={x:s.x+14*Math.sin(i*1.7),y:height,z:s.z+14*Math.cos(i*1.7)}
    const full={...eye}
    clearGround(eye,s,y,ground)
    clearGround(full,s,y,(x,z)=>ground(x,z))
    assert.equal(eye.y,full.y)
  }
}
console.log('1,008 bounded zoom paths matched the full terrain survey')
