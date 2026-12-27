import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {library} from '../../src/lantern/geometry.js'
const read=n=>readFileSync(new URL('../../src/lantern/factories/'+n+'.nexus',import.meta.url),'utf8')
const {engine}=await createGame(read('Atoll'),{models:atelier})
const {assets,detail,mesh}=await library(engine,read('Model'))
let models=0
for(const [type,variants] of Object.entries(assets)){
 for(const g of variants){
   models++
   const {position,normal,color,stroke}=g.attributes
   assert.equal(stroke.count,position.count,type)
   assert.equal(stroke.itemSize,3,type)
   assert(position.count>0&&color.count===normal.count&&normal.count===position.count,type)
   for(const attr of [position,normal,color,stroke])assert(attr.array.every(Number.isFinite),type)
   const {min,max}=g.boundingBox
   assert(max.y>min.y&&max.x>min.x&&max.z>min.z,type)
 }
}
console.log(models,'factory outputs inspected across',Object.keys(assets).length,'families')

assert.equal(models,62)
assert.equal(Object.keys(assets).length,35)
for(const name of ['can','hoe','pouch','rod','forearm','float','oil','pot','table','ripe','drop','thread','ripple']){
  assert(assets[name].length)
}
const nodes=Object.keys(assets).map(name=>mesh(name))
const scene={traverse:visit=>nodes.forEach(visit)}
const baseline=nodes.map(m=>m.geometry)
detail(scene,true)
for(const [i,m] of nodes.entries()){
  assert(m.geometry.attributes.stroke.array.every(Number.isFinite))
  assert(m.geometry.attributes.position.count<=baseline[i].attributes.position.count)
  assert.equal(m.geometry.userData.asset.id,baseline[i].userData.asset.id)
}
assert.notEqual(nodes.find(m=>m.geometry.name==='palm-0-eco'),undefined)
detail(scene,false)
for(const [i,m] of nodes.entries())assert.equal(m.geometry,baseline[i])
console.log('All drawing attributes finite and original factory geometry restored after Eco')

function bytes(g) {
  const positions=g.getAttribute('position'),index=g.index
  assert(index && index.count%3===0,g.name)
  for (const i of index.array) assert(i<positions.count,g.name)
  return index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
}
const all=Object.entries(assets).flatMap(([name,list])=>list.map((g,i)=>mesh(name,i)))
const totals=()=>all.reduce((n,node)=>n+bytes(node.geometry),0)
const complete={traverse:f=>all.forEach(f)}
const fullBytes=totals()
detail(complete,true)
const ecoBytes=totals()
assert(fullBytes<5600000 && ecoBytes<4400000 && ecoBytes<fullBytes)
detail(complete,false)
assert.equal(totals(),fullBytes)
console.log('Mesh attributes and indices in bytes', {fullBytes,ecoBytes})
