import {strict as assert} from 'node:assert'
import {readFileSync,statSync} from 'node:fs'
import {resolve,dirname,relative} from 'node:path'
import {execFileSync} from 'node:child_process'
import {monarch,createEngine} from '../../src/lantern/vendor/core.js'
import {docs} from './survey.mjs'
const seen=new Set()
function walk(path){
  const file=resolve(path)
  assert(!relative(process.cwd(),file).startsWith('..'))
  if(seen.has(file))return
  seen.add(file)
  assert(statSync(file).size>0,file)
  if(!/\.(html|js|css)$/.test(file))return
  const body=readFileSync(file,'utf8')
  if(file.endsWith('.js'))execFileSync(process.execPath,['--check',file])
  if(file.includes('/vendor/')){
    // Check the optional Monarch imports too, even though normal play
    // only fetches the realtime, service and Sequence modules.
    if(file.endsWith('/core.js')||file.includes('/monarch/')){
      for(const [,chunk] of body.matchAll(/(?:from|import)\s*\(?["'](\.\/(?:monarch\/)?[\w-]+\.js)["']/g))
        walk(resolve(dirname(file),chunk))
    }
    return
  }
  assert(!/https?:\/\/cdn\./.test(body),file)
  for(let [,url] of body.matchAll(/(?:from\s*['"]|(?:href|src)=["']|new URL\(['"]|url\()((?:\.\/|media\/)[^'"\s)]+)/g)){
    walk(resolve(dirname(file),url))
  }
}
for(const f of ['index.html','menu.html','game.html'])walk(f)
for(const name of Object.keys(docs))walk('src/lantern/factories/'+name+'.nexus')
assert(seen.size>=23,seen.size)
console.log('Static paths and JavaScript syntax verified for',seen.size,'files.')

assert.equal(monarch.branch,'0.0.9')
assert.equal(monarch.revision,'c4820cd95900292ed1a704b8fbbc41e8580e0e51')
assert.equal(monarch.packageVersion,'0.0.8')
assert([...seen].some(file=>file.includes('/monarch/configured-scene-runtime-kit-')))
const engine=createEngine()
assert.equal(typeof engine.registerTickCheckpoint,'function')
assert.equal(typeof engine.n.sequence.prepare,'function')
assert.equal(typeof engine.open,'function')
console.log('Monarch branch, revision, realtime, Sequence and optional scene chunks verified')
