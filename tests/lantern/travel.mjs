import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createGame,nearest,valid} from '../../src/lantern/game.js'
import {route} from '../../src/lantern/navigation.js'
import {distance} from '../../src/lantern/world.js'
const {api,engine,map}=await createGame(readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8'))
const tick=()=>engine.tick(1/60)
const s=api.read
const use=()=>{api.command('act');tick();return api.drain().at(-1)?.type}
function walk(o){
  let waypoints=route(map,s(),o)
  assert(waypoints,'missing route to '+JSON.stringify(o))
  let n=0
  for(const p of waypoints){
    while(distance(s(),p)>=.009){
      const d=Math.max(4.5/60,distance(s(),p))
      api.move((p.x-s().x)/d,(p.z-s().z)/d);tick()
      assert(valid(s(),map))
      assert(++n<1000,'stuck on '+JSON.stringify([o,p,s().x,s().z]))
    }
  }
  api.move(0,0)
  assert.equal(nearest(s(),map),o)
}
for(const o of [...map.stations,...map.palms,...map.plots])walk(o)
for(let i=0;i<3;i++){
  walk(map.plots[8+i]);api.command(i);assert.equal(use(),'till');assert.equal(use(),'plant');assert.equal(use(),'water')
}
walk(map.palms[1]);assert.equal(use(),'gather')
walk(map.stations[2]);assert.equal(use(),'cast')
for(let i=0;i<124;i++)tick()
assert.equal(use(),'catch')
for(const o of map.stations.slice(3,6)){walk(o);assert.equal(use(),'shell')}
for(let i=0;i<1800;i++)tick()
for(let i=0;i<3;i++){walk(map.plots[8+i]);assert.equal(use(),'harvest')}
walk(map.stations[0]);assert.equal(use(),'cook')
walk(map.stations[1]);assert.equal(use(),'ending')
console.log('Walked all sites and finished the campaign.',s().steps.toFixed(1),'metres')
// No resource injection. Cook the additional recipes from the same saved garden.
for(let meal=2;meal<=4;meal++){
  for(let i=0;i<3;i++){
    walk(map.plots[i]);api.command(i);use();use();use()
  }
  walk(map.palms[meal]);assert.equal(use(),'gather')
  walk(map.stations[2]);assert.equal(use(),'cast')
  for(let i=0;i<125;i++)tick()
  assert.equal(use(),'catch')
  for(let i=0;i<1700;i++)tick()
  for(let i=0;i<3;i++){walk(map.plots[i]);assert.equal(use(),'harvest')}
  walk(map.stations[0]);assert.equal(use(),meal===4?'festival':'cook')
  assert.equal(s().meals,meal)
}
assert(s().lit&&valid(s(),map))
console.log('Cooked every postgame dish from grown, gathered and caught ingredients.')
