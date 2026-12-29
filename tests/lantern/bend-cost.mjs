import assert from 'node:assert/strict'
import {docs} from './survey.mjs'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {direction,studio} from '../../src/lantern/studio.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {sightlines as after} from '../../src/lantern/sightline.js'
import {library} from '../../src/lantern/geometry.js'
import {composeLens} from '../../src/lantern/lens.js'
import {Vector3} from '../../src/lantern/vendor/view.js'
const {engine}=await createGame(docs.Atoll,{models:[...atelier,...direction],docs})
const config=await studio(engine,docs)
const {mesh,ink}=await library(engine,docs.Model)
// Optional comparison against a trusted checkout. Load only the old
// visibility solver so the geometry, camera and damping profile are held
// constant. Warm both paths, alternate first mover and compare each pose.
const reference=process.env.ISLAND_REFERENCE_CHECKOUT
const builds=[after]
if(reference){
  const file=resolve(reference,'src/lantern/sightline.js')
  builds.unshift((await import(pathToFileURL(file))).sightlines)
}
const actor=new Vector3()
for(const kind of ['palm','lighthouse','cottage','mill']){
 const z=kind==='palm'?1.35:kind==='cottage'?3.55:2.55
 const m=mesh(kind,3),children=[m]
 if(kind==='palm')children.push(mesh('coconuts',3))
 if(kind==='mill'){
   const wing=mesh('sails')
   wing.position.set(0,4.71,2.13)
   children.push(wing)
 }
 const timing=builds.map(()=>[])
 for(let pass=-1;pass<4;pass++){
   const views=builds.map(build=>({
     solver:build({children},ink,config.occlusion,config.architecture),lens:composeLens(config,100),
     eye:new Vector3(),target:new Vector3()
   }))
   for(let i=0;i<240;i++){
     const t=i/60,a=.72*Math.sin(t*2.2)
     actor.set(.75*Math.sin(2*t),0,-z)
     const zoom=.42+(.5-.5*Math.cos(t*2*Math.PI))*1.1
     let first
     for(const k of !reference?[0]:(pass+i)%2?[1,0]:[0,1]){
       const {solver,lens,eye,target}=views[k]
       lens({cs:{zoom},aspect:1.5,delta:1/60,s:actor,y:0,a,eye,target,t})
       const start=performance.now()
       solver.adjust(eye,target,actor,1/60,true,false,true)
       solver.update(eye,actor,1/60,true,false,true)
       const elapsed=performance.now()-start
       if(pass>=0)timing[k].push(elapsed)
       if(!reference)continue
       const pose=[...eye.toArray(),solver.pitch.x,ink.bendCount.value,...ink.bends.value.slice(0,ink.bendCount.value*4)]
       if(first)assert.deepEqual(first,pose,kind+' '+pass+' '+i)
       first=pose
     }
   }
 }
 const stats=timing.map(samples=>{
   const a=samples.slice().sort((a,b)=>a-b),at=f=>+a[Math.ceil(a.length*f)-1].toFixed(4)
   return {median:at(.5),p95:at(.95),p99:at(.99),max:at(1),mean:+(a.reduce((a,b)=>a+b,0)/a.length).toFixed(4)}
 })
 const faster=reference?timing[1].filter((d,i)=>d<timing[0][i]).length:undefined
 console.log(JSON.stringify({kind,samples:timing[0].length,unit:'ms',baseline:reference?stats[0]:undefined,current:stats.at(-1),faster}))
}
