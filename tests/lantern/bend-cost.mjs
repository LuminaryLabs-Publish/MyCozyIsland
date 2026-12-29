import {docs} from './survey.mjs'
import {createGame} from '../../src/lantern/game.js'
import {atelier} from '../../src/lantern/models.js'
import {direction,studio} from '../../src/lantern/studio.js'
import {sightlines} from '../../src/lantern/sightline.js'
import {library} from '../../src/lantern/geometry.js'
import {composeLens} from '../../src/lantern/lens.js'
import {Vector3} from '../../src/lantern/vendor/view.js'
const {engine}=await createGame(docs.Atoll,{models:[...atelier,...direction],docs})
const config=await studio(engine,docs)
const {mesh,ink}=await library(engine,docs.Model)
// CPU sightline timing only. Force a fresh test on every frame while
// moving, turning and zooming. Exclude mesh construction and warmup.
console.log('family median_ms p95_ms max_ms mean_ms')
for(const kind of ['palm','lighthouse','cottage','mill']){
 const z=kind==='palm'?1.35:kind==='cottage'?3.55:2.55
 const m=mesh(kind,3),children=[m]
 if(kind==='palm')children.push(mesh('coconuts',3))
 if(kind==='mill'){
   const wing=mesh('sails')
   wing.position.set(0,4.71,2.13)
   children.push(wing)
 }
 const solver=sightlines({children},ink,config.occlusion,config.architecture)
 const actor=new Vector3(),eye=new Vector3(),target=new Vector3(),lens=composeLens(config,100)
 const times=[]
 for(let i=-20;i<240;i++){
   const t=i/60,a=.72*Math.sin(t*2.2)
   actor.set(.75*Math.sin(2*t),0,-z)
   const zoom=.42+(.5-.5*Math.cos(t*2*Math.PI))*1.1
   lens({cs:{zoom},aspect:1.5,delta:1/60,s:actor,y:0,a,eye,target,t})
   const start=performance.now()
   solver.adjust(eye,target,actor,1/60,true,false,true)
   solver.update(eye,actor,1/60,true,false,true)
   if(i>=0)times.push(performance.now()-start)
 }
 times.sort((a,b)=>a-b)
 console.log(kind,...[times[120],times[227],times[239],times.reduce((a,b)=>a+b,0)/times.length].map(i=>+i.toFixed(3)))
}
