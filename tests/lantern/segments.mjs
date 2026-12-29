import assert from 'node:assert/strict'
import {Raycaster,Vector3} from '../../src/lantern/vendor/view.js'
import {occludes} from '../../src/lantern/sightline.js'
import {random} from '../../src/lantern/world.js'

// A probe covers the half-open segment [eye, subject). Check edges,
// winding, parallel paths and the exact endpoint before the random sweep.
const a=new Vector3(-1,-1,0),b=new Vector3(1,-1,0),c=new Vector3(0,1,0)
const eye=new Vector3(0,0,1),step=new Vector3(0,0,-2)
assert(occludes(eye,step,a,b,c))
assert(occludes(eye,step,c,b,a))
assert(!occludes(eye,step,a,b,b))
assert(!occludes(eye,step.set(0,0,-1),a,b,c))
assert(!occludes(eye,step.set(0,0,-.5),a,b,c))
assert(!occludes(eye,step.set(1,0,0),a,b,c))
assert(!occludes(eye,step.set(0,0,0),a,b,c))
assert(occludes(eye,step.set(0,-2,-2),a,b,c))
assert(occludes(eye,step.set(0,2,-2),a,b,c))

const rand=random(4122),ray=new Raycaster().ray,point=new Vector3()
const fill=v=>v.set(rand()*2-1,rand()*2-1,rand()*2-1)
let hits=0
for(let i=0;i<8192;i++){
  fill(a);fill(b);fill(c);fill(eye)
  fill(step).sub(eye)
  ray.origin.copy(eye)
  ray.direction.copy(step).normalize()
  const ref=!!ray.intersectTriangle(a,b,c,false,point)&&point.distanceToSquared(eye)<step.lengthSq()
  if(ref)hits++
  assert.equal(occludes(eye,step,a,b,c),ref,'segment '+i)
}
assert(hits>200)
console.log('8192 finite probes matched the reference including',hits,'hits')
