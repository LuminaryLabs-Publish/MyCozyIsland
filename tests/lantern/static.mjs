import {strict as assert} from 'node:assert'
import {readFileSync,statSync} from 'node:fs'
import {resolve,dirname,relative} from 'node:path'
import {execFileSync} from 'node:child_process'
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
  if(file.includes('/vendor/'))return
  assert(!/https?:\/\/cdn\./.test(body),file)
  for(let [,url] of body.matchAll(/(?:from\s*['"]|(?:href|src)=["']|new URL\(['"]|url\()((?:\.\/|media\/)[^'"\s)]+)/g)){
    walk(resolve(dirname(file),url))
  }
}
for(const f of ['index.html','menu.html','game.html'])walk(f)
for(const name of Object.keys(docs))walk('src/lantern/factories/'+name+'.nexus')
assert(seen.size>=23,seen.size)
console.log('Static paths and JavaScript syntax verified for',seen.size,'files.')
