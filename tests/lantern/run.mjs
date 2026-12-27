import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createGame,valid,load,key,nearest,recipe,missing} from '../../src/lantern/game.js'
import {distance,walkable} from '../../src/lantern/world.js'
const source=readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8')
const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
const {api,engine,map}=await createGame(source,{storage})
const result=await engine.n.sequence.run(source,{seed:1967},{record:true})
assert.deepEqual((await engine.n.sequence.reproduce(result.receipt)).outputs.island,map)
const step=(n=1)=>{while(n--)engine.tick(1/30)}
const act=()=>{api.command('act');step();return api.drain().at(-1)?.type}
const read=api.read
function visit(o){
  const s=read()
  let found=false
  for(let a=0;a<16;a++){
    let x=o.x+Math.cos(a*.393)*.78,z=o.z+Math.sin(a*.393)*.78
    if(walkable(map,x,z)&&nearest({x,z,shell:s.shell},map)===o){
      Object.assign(s,{x,z});found=true;break
    }
  }
  assert(found,JSON.stringify(o))
}
for(const o of [...map.plots,...map.stations,...map.palms])visit(o)
visit(map.stations[0]);assert.equal(act(),'info');assert.equal(read().meals,0)
for(let i=0;i<4;i++){
  visit(map.plots[i]);api.command(i);api.command('act');assert.equal(act(),'till')
  assert.equal(act(),'plant');assert.equal(act(),'water')
}
assert(api.save());step(1100)
for(let i=0;i<4;i++){visit(map.plots[i]);assert.equal(act(),'harvest')}
assert.equal(read().beds[3].stage,3);assert.deepEqual(read().bag,[2,2,2,2,0,0])
visit(map.palms[0]);assert.equal(act(),'gather');assert.equal(act(),'info')
visit(map.stations[2]);assert.equal(act(),'cast');assert.equal(act(),'miss')
assert.equal(act(),'cast');step(55);assert.equal(act(),'catch')
visit(map.stations[0]);assert.equal(act(),'cook');assert.equal(act(),'info')
visit(map.stations[1]);assert.equal(act(),'info')
for(const o of map.stations.slice(3,6)){visit(o);assert.equal(act(),'shell')}
visit(map.stations[1]);assert.equal(act(),'ending');assert(read().lit);assert.equal(act(),'bell')
assert(api.save());assert(load(storage,map).s.lit)
const intact=store.get(key);store.set(key,'{');assert.equal(load(storage,map).status,'backup');store.set(key,intact)
assert.equal(load(null,map).status,'unavailable');assert(!valid({...read(),x:999},map))
assert(api.restart());assert(!read().lit);assert.equal(read().meals,0)
api.move(0,1);step(140);assert(walkable(map,read().x,read().z));assert(distance(read(),map.spawn)>1)
console.log('Factory reproduction, 33 interaction sites, crops, repeated input, missed and successful fishing, meal, beacon, storage recovery, restart and coastline passed.')
api.move(0,0)
for(const o of map.plots){visit(o);api.command(3);act();act();act()}
assert(read().beds.every(b=>b.crop===3&&b.stage===3))
const old=read().revision
api.command({type:'clear',id:0,revision:old});step();assert.equal(read().beds[0].crop,3)
api.command({type:'clear',id:11,revision:old-1});step();assert.equal(read().beds[11].crop,3)
api.command({type:'clear',id:11,revision:old});step();assert.equal(read().beds[11].stage,0)
api.command(0);act();act();act();assert.equal(read().beds[11].crop,0)
assert.equal(read().beds.filter(b=>b.crop===3).length,11)
console.log('Recovered a full perennial garden and rejected mismatched and stale clear commands.')
const another=await createGame(source,{storage})
assert(api.save())
assert(!another.api.save())
assert(another.api.conflict())
assert.equal(load(storage,map).s.beds[11].crop,0)
console.log('A second tab cannot silently replace the newer garden.')
