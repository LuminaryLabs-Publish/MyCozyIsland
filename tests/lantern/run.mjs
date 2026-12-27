import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createGame,valid,load,persist,key,nearest} from '../../src/lantern/game.js'
import {feedback} from '../../src/lantern/feedback.js'
import {audioKit} from '../../src/lantern/audio.js'
import {distance,walkable} from '../../src/lantern/world.js'
const source=readFileSync(new URL('../../src/lantern/factories/Atoll.nexus',import.meta.url),'utf8')
let writes=0
const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,v)},removeItem:k=>store.delete(k)}
const {api,engine,map}=await createGame(source,{storage})
const result=await engine.n.sequence.run(source,{seed:1967},{record:true})
assert.deepEqual((await engine.n.sequence.reproduce(result.receipt)).outputs.island,map)
const step=(n=1)=>{while(n--)engine.tick(1/30)}
const act=()=>{api.command('act');step();return api.drain().at(-1)?.type}
const read=api.read
function visit(o){
  const s=read()
  let found=false
  for(let a=0;a<16;a++){
    let x=o.x+Math.cos(a*.393)*.78,z=o.z+Math.sin(a*.393)*.78
    if(walkable(map,x,z)&&nearest({x,z,shell:s.shell},map)===o){
      Object.assign(s,{x,z});found=true;break
    }
  }
  assert(found,JSON.stringify(o))
}
for(const o of [...map.plots,...map.stations,...map.palms])visit(o)
visit(map.stations[0]);assert.equal(act(),'info');assert.equal(read().meals,0)
for(let i=0;i<4;i++){
  visit(map.plots[i]);api.command(i);api.command('act');assert.equal(act(),'till')
  assert.equal(act(),'plant');assert.equal(act(),'water')
}
assert(api.save())
const planted=store.get(key)
step(1100)
for(let i=0;i<4;i++){visit(map.plots[i]);assert.equal(act(),'harvest')}
assert.equal(read().beds[3].stage,3);assert.deepEqual(read().bag,[2,2,2,2,0,0])
visit(map.palms[0]);assert.equal(act(),'gather');assert.equal(act(),'info')
visit(map.stations[2]);assert.equal(act(),'cast');assert.equal(act(),'miss')
assert.equal(act(),'cast');step(55);assert.equal(act(),'catch')
visit(map.stations[0]);assert.equal(act(),'cook');assert.equal(act(),'info')
visit(map.stations[1]);assert.equal(act(),'info')
for(const o of map.stations.slice(3,6)){visit(o);assert.equal(act(),'shell')}
visit(map.stations[1]);assert.equal(act(),'ending');assert(read().lit);assert.equal(act(),'bell')
assert(api.save());assert(load(storage,map).s.lit)
const intact=store.get(key),savedWrites=writes
assert(api.save());assert(persist(storage,{...read(),cast:1},map))
assert.equal(writes,savedWrites)
assert.equal(store.get(key+'.backup'),planted)
assert(!persist({...storage,setItem(){throw Error('quota')}},{...read(),steps:0,time:0},map,true))
assert.equal(store.get(key+'.backup'),planted)
store.set(key,'{')
const recovered=await createGame(source,{storage})
assert.equal(recovered.status,'backup');assert(recovered.api.save())
assert.equal(store.get(key),planted);assert.equal(store.get(key+'.backup'),planted)
store.set(key,intact)
assert.equal(load(null,map).status,'unavailable');assert(!valid({...read(),x:999},map))
assert(api.restart());assert(!read().lit);assert.equal(read().meals,0)
assert(!store.has(key+'.backup'))
api.move(0,1);step(140);assert(walkable(map,read().x,read().z));assert(distance(read(),map.spawn)>1)
console.log('Factory reproduction, 33 interaction sites, crops, repeated input, missed and successful fishing, meal, beacon, storage recovery, restart and coastline passed.')
api.move(0,0)
for(const o of map.plots){visit(o);api.command(3);act();act();act()}
assert(read().beds.every(b=>b.crop===3&&b.stage===3))
const old=read().revision
api.command({type:'clear',id:0,revision:old});step();assert.equal(read().beds[0].crop,3)
api.command({type:'clear',id:11,revision:old-1});step();assert.equal(read().beds[11].crop,3)
api.command({type:'clear',id:11,revision:old});step();assert.equal(read().beds[11].stage,0)
api.command(0);act();act();act();assert.equal(read().beds[11].crop,0)
assert.equal(read().beds.filter(b=>b.crop===3).length,11)
console.log('Recovered a full perennial garden and rejected mismatched and stale clear commands.')
const another=await createGame(source,{storage})
assert(api.save())
const beforeConflict=writes
assert(!another.api.save())
assert(another.api.conflict())
assert(!another.api.restart())
assert.equal(writes,beforeConflict)
assert.equal(load(storage,map).s.beds[11].crop,0)
console.log('Duplicate saves skip writes, failed resets preserve backups and stale tabs cannot replace the garden.')

// Fill the particle ring, expire the middle of a burst, then switch motion modes.
let cloud
const cabin=map.anchors.cottage
const effects=feedback({add:o=>{cloud=o}},{height:600},cabin,[],{position:map.stations[2]})
const {shape,position}=cloud.geometry.attributes
function burst(dt,types=[],eco=false,reduced=false){
  effects({s:read(),dt,t:1,events:types.map(type=>({type})),eco,reduced})
  const n=cloud.geometry.drawRange.count
  assert.equal(cloud.visible,n!==0)
  for(const attr of [position,shape]){
    if(n)assert.deepEqual(attr.updateRanges,[{start:0,count:n*3}])
    attr.clearUpdateRanges()
  }
  return n
}
assert.equal(burst(0,['festival','festival','festival','plant','miss','catch']),76+6)
assert.equal(burst(.4),69+6)
assert.equal(shape.getX(0),2);assert.equal(shape.getX(18),1);assert.equal(shape.getX(26),3)
assert.equal(burst(.2),43+6)
assert.equal(burst(0,['plant'],false,true),0)
assert.equal(burst(.24,['till'],true),3)
assert.equal(burst(.02,[],true),8+3)
assert.equal(burst(1),6)
console.log('Burst overlap, expiry, delayed soil, reduced motion and live upload ranges passed.')

// Observe the Web Audio schedule without a device or a wall-clock dependency.
let filters=0,suspended=false,playing=false
const voices=[]
const param=()=>({cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})
function node(){
  return {frequency:param(),Q:param(),gain:param(),playbackRate:param(),
    connect(next){this.next=next;return next},disconnect(){this.next=null},
    start(at,offset,span){if(at!==undefined){this.at=at;this.span=span;voices.push(this)}},
    stop(at){this.until=at}}
}
class AudioContextStub{
  currentTime=2
  sampleRate=8000
  createBuffer(){return {getChannelData:()=>new Float32Array(32000)}}
  createBufferSource(){return node()}
  createOscillator(){return node()}
  createGain(){return node()}
  createBiquadFilter(){filters++;return node()}
  async resume(){suspended=false}
  async suspend(){suspended=true}
}
globalThis.window={AudioContext:AudioContextStub}
globalThis.AudioContext=AudioContextStub
globalThis.Audio=class{async play(){playing=true}pause(){playing=false}}
const sound=audioKit()
function finishVoices(){
  for(const target of voices)target.onended({target})
  voices.length=0
}
sound.toggle(true);assert(playing)
for(let i=0;i<12;i++)sound.fx('ripe')
assert.equal(new Set(voices.map(v=>v.next)).size,12)
assert(voices.every(v=>v.until===2+.69+.01))
finishVoices()
const warmed=filters
for(let i=0;i<100;i++){
  sound.fx('paper');sound.fx('cover');sound.fx('cast');sound.fx('info')
  assert.equal(voices.length,5)
  assert.equal(voices[1].at,2+.082*.72);assert.equal(voices[3].span,.17*.86)
  assert.equal(voices[4].until,2+.38+.01);assert.equal(voices[4].next.Q.value,1)
  finishVoices()
}
assert.equal(filters,warmed)
sound.fx('bell');sound.toggle(false);sound.fx('paper')
assert(!playing&&!suspended);assert.equal(voices.length,1)
finishVoices();assert(suspended)
sound.toggle(true);assert(playing&&!suspended)
delete globalThis.Audio;delete globalThis.AudioContext;delete globalThis.window
console.log('Overlapping cues, 100 page and cast cycles, mute and resume kept timings and reused channels.')
