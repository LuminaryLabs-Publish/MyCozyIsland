// Check the actual factory receipts and the meshes selected by the renderer.
import assert from 'node:assert/strict'
import {docs} from './survey.mjs'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {library} from '../../src/lantern/geometry.js'

const {engine}=await createGame(docs.Atoll,{models:atelier})
const {assets,geometryFor}=await library(engine,docs.Model)
const session=engine.n.sequence.prepare(docs.Model)
const limits={cottage:390,lighthouse:250,mill:190,boat:185,shell:75}
const channels={cottage:[5,8,9,10,11,12],lighthouse:[13],mill:[16],boat:[0,4],shell:[0]}
for(const [family,limit] of Object.entries(limits)){
  const {asset}=await session.run({family,variant:0,seed:73})
  const fine=assets[family][0],lean=geometryFor(fine,true),stamp=geometryFor(fine,'far')
  assert.notEqual(stamp,lean)
  assert.equal(stamp.userData.asset.id,fine.userData.asset.id)
  assert(stamp.index.count>0&&stamp.index.count/3<=limit,family)
  assert(stamp.index.count<lean.index.count/3,family)
  const {position,stroke}=stamp.attributes
  assert(stamp.index.array.every(i=>i<position.count))
  for(const attr of Object.values(stamp.attributes))assert(attr.array.every(Number.isFinite))
  const ids=new Set()
  for(let i=0;i<stroke.count;i++)ids.add(stroke.getZ(i))
  assert.deepEqual(ids,new Set(channels[family]),family)
  for(const k of ['x','y','z']){
    const span=fine.boundingBox.max[k]-fine.boundingBox.min[k]
    for(const edge of ['min','max'])
      assert(Math.abs(stamp.boundingBox[edge][k]-fine.boundingBox[edge][k])<.065*span,[family,edge,k])
  }
  const palette=new Set(asset.pieces.map(p=>p[1]))
  assert(asset.distant.every(p=>palette.has(p[1])),family)
  if(family==='mill'){
    const spindle=asset.pieces.find(p=>p[0]==='beam'&&p[3]===4.71&&p[7]===2.12)
    assert(spindle&&asset.distant.some(p=>p.every((n,i)=>n===spindle[i])))
  }
  console.log(family,'full / compact / chart triangles',fine.index.count/3,lean.index.count/3,stamp.index.count/3)
}
