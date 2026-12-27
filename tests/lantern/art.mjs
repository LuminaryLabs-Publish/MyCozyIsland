import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {library} from '../../src/lantern/geometry.js'
const read=n=>readFileSync(new URL('../../src/lantern/factories/'+n+'.nexus',import.meta.url),'utf8')
const {engine}=await createGame(read('Atoll'),{models:atelier})
const {assets}=await library(engine,read('Model'))
let models=0
for(const [type,variants] of Object.entries(assets)){
 for(const g of variants){
   models++
   const {position,normal,color}=g.attributes
   assert(position.count>0&&color.count===normal.count&&normal.count===position.count,type)
   for(const attr of [position,normal,color])assert(attr.array.every(Number.isFinite),type)
   const {min,max}=g.boundingBox
   assert(max.y>min.y&&max.x>min.x&&max.z>min.z,type)
 }
}
console.log(models,'factory outputs inspected across',Object.keys(assets).length,'families')
