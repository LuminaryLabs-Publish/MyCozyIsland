// Run separately from tests and browser profiling. Includes in-memory storage
// and JSON validation. No disk, browser layout, graphics or vsync are timed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createGame} from '../../src/lantern/game.js'
import {createNavigator} from '../../src/lantern/navigation.js'
const data=new Map()
const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
const {api,map,engine}=await createGame(readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8'),{storage})
let nav=createNavigator(map)
const sites=[...map.stations,...map.palms,...map.plots]
function stats(name,values){
  values.sort((a,b)=>a-b)
  const at=p=>+values[Math.ceil(p*values.length)-1].toFixed(4)
  console.log(JSON.stringify({name,n:values.length,medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:at(1)}))
}
function search(name,count){
  const setup=[],slices=[],requests=[]
  for(let k=0;k<count;k++)for(const site of sites){
    const start=performance.now()
    nav.request(api.read(),site)
    setup.push(performance.now()-start)
    let path
    do{
      const t=performance.now()
      path=nav.advance()
      slices.push(performance.now()-t)
    }while(path===undefined)
    assert(path)
    requests.push(performance.now()-start)
  }
  stats(name+' setup',setup)
  stats(name+' slice',slices)
  stats(name+' total CPU',requests)
}
search('initial',1)
search('reused',5)
nav=createNavigator(map)
const warm=[]
let again=true
while(again){
  const start=performance.now()
  again=nav.warm(api.read())
  warm.push(performance.now()-start)
}
stats('title slice',warm)
search('after title',1)
const move=[],writes=[],unchanged=[]
for(let i=0;i<3600;i++){
  const a=i*1.9/60,start=performance.now()
  api.move(.48*Math.sin(a),.48*Math.cos(a))
  engine.tick(1/60)
  move.push(performance.now()-start)
  if(i%12===0)for(const out of [writes,unchanged]){
    const t=performance.now()
    assert(api.save())
    out.push(performance.now()-t)
  }
}
stats('moving tick',move)
stats('save',writes)
stats('unchanged save',unchanged)
