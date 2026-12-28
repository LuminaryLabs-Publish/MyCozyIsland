import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {docs} from './survey.mjs'
import {levels,surface} from '../../src/lantern/soundscape.js'
import {regions} from '../../src/lantern/terrain.js'
const settings=name=>JSON.parse(docs[name]).steps[0].bind.settings.value
const {regions:zones,beds,calls}=settings('Ambience')
for(const id of [...regions.map(x=>x.id),'garden','mill','tower']){
  const [bed,call]=zones[id]
  assert(beds[bed]>0&&calls[call][2]>=2,id)
}
const {surfaces,variants,events,extra}=settings('Foley')
const found=new Set()
for(let x=-50;x<=50;x++)for(let z=-50;z<=50;z++)found.add(surface(x,z))
assert.deepEqual(found,new Set(Object.keys(surfaces)))
assert.equal(surface(12,1.5),'wood')
assert.equal(surface(0,2),'soil')
assert.equal(surface(6,-35),'stone')
assert.equal(variants*found.size,36)
assert.equal(Object.values(calls).reduce((n,row)=>n+row[2],0),40)
for(const key of extra)assert(events[key])
assert.equal(Object.keys(events).length*(variants-1)+extra.length,108)
const {defaults}=settings('AudioMix')
assert.deepEqual(levels(defaults,null),defaults)
assert.deepEqual(levels(defaults,{music:-1,effects:Infinity,ui:2}),{...defaults,music:0,ui:1})
assert.deepEqual(Object.keys(defaults),Object.keys(settings('Accessibility').labels))
const {files,titles}=settings('Music')
assert.equal(new Set(files).size,10)
assert.equal(files.length,titles.length)
for(const file of files)assert(statSync(new URL('../../src/lantern/media/'+file,import.meta.url)).size>300000)
console.log('12 regions and anchors, six surfaces, 10 score files, mix migration and cue recipes passed')
