import {docs} from './survey.mjs'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createGame,nearest,key,load} from '../../src/lantern/game.js'
import {createNavigator,route} from '../../src/lantern/navigation.js'
import {distance,walkable,ground,floor,onLand,shoreDistance,pathDistance,pond,regions,pickIsland} from '../../src/lantern/world.js'

const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
const {api,engine,map}=await createGame(readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8'),{storage,docs})
const start=api.read(),pier=map.stations[2],nav=createNavigator(map)
const sites=[...map.stations,...map.palms,...map.plots]
assert.equal(sites.length,33)
assert(api.save())
const original=store.get(key)
function complete(budget){
  for(let i=0;i<512;i++){
    const result=nav.advance(budget)
    if(result!==undefined){
      assert.equal(nav.advance(),undefined,'finished route replayed')
      return result
    }
  }
  assert.fail('search exceeded bounded work for an island crossing')
}

// Check both axis moves every 60 Hz tick, including the exact last stride.
function replay(from,target,path){
  assert(path,'missing route to '+JSON.stringify(target))
  let {x,z}=from
  for(const p of path){
    let left
    while((left=Math.hypot(p.x-x,p.z-z))>=.00075){
      const fraction=Math.min(1,(4.5/60)/left)
      x+=(p.x-x)*fraction
      assert(walkable(map,x,z),'blocked X step')
      z+=(p.z-z)*fraction
      assert(walkable(map,x,z),'blocked Z step')
    }
  }
  if(target.kind)assert.equal(nearest({x,z,shell:from.shell},map),target)
  else assert(distance({x,z},target)<.00075)
  return {x,z,shell:from.shell}
}

// Slicing and cache reuse must preserve the same route and active save.
const origins=[start]
for(const site of sites){
  nav.request(start,site)
  const path=complete(1)
  assert.deepEqual(path,route(map,start,site))
  origins.push(replay(start,site,path))
}
for(const from of origins.slice(1))for(const site of sites){
  nav.request(from,site)
  replay(from,site,complete())
}
// Exact pier and coast positions, plus a trunk, the bank and the narrow
// gap where the western palm meets the cottage. Test each approach both ways.
for(const tap of [
  {x:15.876,z:2.325},{x:-1.35,z:-9.7689},{x:5.20924,z:4.16180},
  {x:11.332611181325422,z:4.724699691772942},{x:-8.45589003580235,z:-4.302751371810007}
]){
  const at=replay(start,tap,route(map,start,tap))
  replay(at,pier,route(map,at,pier))
}
for(const {x,z} of [...map.obstacles,{x:15.5,z:2.4},{x:16,z:1.5}])
  assert.equal(route(map,start,{x,z}),null,'accepted water or blocked footprint')
const shell=map.stations[3],cooldown=start.shell.slice()
cooldown[shell.id]=5
assert.equal(route(map,{...start,shell:cooldown},shell),null)
assert.deepEqual(route(map,start,{x:start.x,z:start.z}),[])

const preview=createNavigator(map)
preview.warm(start)
preview.cancel()
assert.equal(preview.advance(),undefined,'Play inherited a title route')
preview.warm(start)
preview.request(start,pier)
assert.equal(preview.warm(start),false,'warmup replaced a live request')
let visit
for(let n=0;n<512&&visit===undefined;n++)visit=preview.advance()
replay(start,pier,visit)
let count=0
while(preview.warm(start))assert(++count<1024)
assert.equal(preview.advance(),undefined)
assert.equal(store.get(key),original)
assert.deepEqual(api.read(),JSON.parse(original))
console.log('Immediate Play, interrupted warmup and full title cache preserved the save')

nav.request(start,pier)
assert.equal(nav.advance(1),undefined)
nav.request(start,sites[0])
assert.deepEqual(complete(1),route(map,start,sites[0]),'stale route won')
nav.request(start,pier)
assert.equal(nav.advance(1),undefined)
assert(api.save())
assert.equal(store.get(key),original)
assert.deepEqual(api.read(),JSON.parse(original))
nav.cancel()
api.move(-1,0)
engine.tick(1/60)
assert.equal(nav.advance(),undefined,'manual takeover resumed the route')
assert(Math.abs(start.x-api.read().x-4.5/60)<1e-10)
assert(api.save())
assert.deepEqual(load(storage,map).s,api.read())
assert.equal(store.get(key+'.backup'),original)
console.log('Verified 1,122 trips, off-grid taps, blocked footprints, cancellation and save isolation.')

// Exercise traversals longer than the old 16 m routing extent. A 32-bit
// frontier and parent chain must cover all four quadrants including the
// southern shore, and every segment must work with actual X-then-Z steps.
assert.equal(map.terrain.width,100)
assert.equal(map.terrain.depth,100)
assert.deepEqual(map.terrain.regions,regions)
for(const [x,z] of [[-50,-6],[50,21],[6,-50],[6,50]]){
  assert(Math.abs(ground(x,z))<.002)
  assert(shoreDistance(x*.98,z*.98)>0)
  assert(shoreDistance(x*1.02,z*1.02)<0)
}
for(const region of regions){
  const {x,z}=region
  assert(walkable(map,x,z),region.id+' unreachable')
  if(region.id!=='harbor')assert(pathDistance(x,z)<.01,region.id+' missing trail')
  for(const goal of regions){
    nav.request({...region,shell:start.shell},goal)
    replay(region,goal,complete())
  }
  // At map scale even a portrait camera high above the island can pick
  // a trail or station. Use an oblique ray, not just a vertical probe.
  const eye={x:x-16,y:280,z:z+84}
  const dy=floor(x,z)-eye.y,d=Math.hypot(16,dy,84)
  const picked=pickIsland(map,eye,{x:16/d,y:dy/d,z:-84/d},start)
  assert(picked&&distance(picked,region)<.002,region.id+' aerial pick missed')
}
for(const {x,z} of [pond,{x:17,z:1.5},{x:42,z:0},{x:-55,z:0}]){
  assert(!onLand(x,z))
  assert.equal(pickIsland(map,{x,y:260,z},{x:0,y:-1,z:0},start),null)
  assert.equal(route(map,start,{x,z}),null)
}
for(let i=0;i<=100;i++){
  const u=i/100
  assert(shoreDistance(18.4-3.5*u,-5+4.25*u)<-2.9,'hull touched shore')
}
console.log(regions.length**2,'regional passages, four coastline limits, map picking, pond and hull clearance passed.')
