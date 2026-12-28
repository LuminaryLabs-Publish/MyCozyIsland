import {landscapeAudio,levels} from './soundscape.js'
const splashes=new Set(['cast','bite','water','miss','catch'])
const chimes=new Set(['festival','ending','bell','ripe','harvest','cook','shell'])

export function audioKit(book,map,mobile=false){
  const cap=book?.audio.voices[mobile?0:1]??32
  let world,values=book?.audiomix.defaults,paused=false
  const last=new Map(),takes=new Map()
  function mix(input){
    values=levels(book.audiomix.defaults,input)
    world?.set(values)
    return values
  }
  const music=book?null:new Audio(new URL('./media/supper.mp3',import.meta.url))
  if(music){music.loop=true;music.volume=.29}
  const spare=[]
  let ctx,master,noise,enabled=false,active=0
  function unlock(){
    if(!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain();master.connect(ctx.destination)
      const maxBytes=book?book.performance.soundCacheMiB[mobile?0:1]*1048576:Infinity
      noise=ctx.createBuffer(1,Math.min(ctx.sampleRate*4,maxBytes/4),ctx.sampleRate)
      const channel=noise.getChannelData(0)
      for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
      if(book){
        world=landscapeAudio(ctx,book,map,mobile,master,noise,fire)
        world.set(values);world.pause(paused)
      }else{
        const wave=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),gain=ctx.createGain()
        wave.buffer=noise;wave.loop=true;filter.type='lowpass';filter.frequency.value=480
        lfo.frequency.value=.108;gain.gain.value=235;lfo.connect(gain).connect(filter.frequency)
        const level=ctx.createGain();level.gain.value=.092
        wave.connect(filter).connect(level).connect(master);wave.start();lfo.start()
      }
    }
    ctx.resume().catch(()=>{})
  }
  function toggle(on){
    enabled=on
    if(on){unlock();music?.play().catch(()=>{})}else music?.pause()
    world?.toggle(on)
    if(master)master.gain.value=on?1:0
    if(ctx&&!on&&!active)ctx.suspend().catch(()=>{})
  }
  // Sources are one-shot. Keep a bounded set of filter/envelope pairs,
  // releasing each only once the scheduled sound actually ends.
  function channel(){
    const filter=ctx.createBiquadFilter(),level=ctx.createGain()
    filter.connect(level)
    const pan=book?ctx.createStereoPanner():null
    if(pan)level.connect(pan)
    const bus={filter,level,pan,release(event){
      event.target.disconnect();(pan??level).disconnect()
      if(spare.length<16)spare.push(bus)
      active--
      if(!enabled&&!active)ctx.suspend().catch(()=>{})
    }}
    return bus
  }
  function connect(voice,key="ui",position=0){
    const bus=spare.pop()||channel()
    bus.filter.frequency.cancelScheduledValues(0)
    bus.level.gain.cancelScheduledValues(0)
    voice.connect(bus.filter)
    if(bus.pan){
      bus.pan.pan.value=position;bus.pan.connect(world.buses[key])
    }else bus.level.connect(master)
    voice.onended=bus.release
    active++
    return bus
  }
  function rustle(start,span,from,to,volume,book){
    const voice=ctx.createBufferSource(),{filter:band,level}=connect(voice)
    voice.buffer=noise;band.type='bandpass';band.Q.value=book?1.4:.85
    band.frequency.setValueAtTime(from,start);band.frequency.exponentialRampToValueAtTime(to,start+span)
    level.gain.setValueAtTime(.001,start);level.gain.linearRampToValueAtTime(volume,start+.009)
    level.gain.exponentialRampToValueAtTime(.001,start+span)
    voice.start(start,Math.random()*2,span)
  }
  function fire(key,hz,duration,volume,pan=0,delay=0,tone=false,end=.62){
    // Keep four slots available for immediate UI and interaction cues.
    if(active>=cap-((key==='steps'||key==='ambience')?4:0))return
    const t=ctx.currentTime+delay
    const source=tone?ctx.createOscillator():ctx.createBufferSource()
    const {filter,level}=connect(source,key,pan)
    filter.type=tone?'lowpass':'bandpass';filter.Q.value=tone?.6:.95
    const f=tone?source.frequency:filter.frequency
    if(tone){source.type='sine';filter.frequency.value=5500}
    else {source.buffer=noise;source.playbackRate.value=.86+Math.random()*.24}
    f.setValueAtTime(hz,t);f.exponentialRampToValueAtTime(hz*end,t+duration)
    level.gain.setValueAtTime(.0001,t)
    level.gain.linearRampToValueAtTime(volume,t+Math.min(.025,duration*.09))
    level.gain.exponentialRampToValueAtTime(.0001,t+duration)
    if(tone)source.start(t)
    else source.start(t,Math.random()*2)
    source.stop(t+duration+.01)
  }
  function fx(name){
    if(!enabled||!ctx||name==='info')return
    const t=ctx.currentTime
    let pitchScale=1
    if(world){
      const cue=book.foley.events[name]
      if(!cue||active+2>cap||t-(last.get(name)??-1)<.045)return
      last.set(name,t)
      const [pitch,d,tail]=cue
      const count=book.foley.variants-(book.foley.extra.includes(name)?0:1)
      const take=((takes.get(name)??-1)+1)%count
      takes.set(name,take)
      pitchScale=1+.014*(take-(count-1)*.5)
      const hz=pitch*pitchScale
      if(name==='pencil'||name==='tap'){
        fire('ui',hz,d,.112,0,0,false,tail/hz)
        fire('ui',tail,d*.54,.065,0,d*.55,name==='tap')
        return
      }
      if(name!=='cover'&&name!=='paper'){
        const reward=chimes.has(name),wet=splashes.has(name)
        if(reward||name==='bite')world.reward()
        fire('effects',hz,d,reward?.105:wet?.35:.41,0,0,reward,reward?1:.46)
        fire('effects',tail,d*.58,reward?.045:.19,0,d*.21,reward||name==='bite',reward?1:.63)
        return
      }
    }
    if(name==='cover'||name==='paper'){
      // A short band-limited rustle followed by the page (or cover) landing.
      const cover=name==='cover',duration=cover?.17:.082
      rustle(t,duration,1100*pitchScale,4600*pitchScale,cover?.052:.042,cover)
      rustle(t+duration*.72,duration*.86,(cover?680:3450)*pitchScale,(cover?162:900)*pitchScale,cover?.16:.033,cover)
      return
    }
    const wet=splashes.has(name),chime=chimes.has(name)
    const voice=chime?ctx.createOscillator():ctx.createBufferSource()
    const {filter,level:out}=connect(voice)
    const d=chime?.69:wet?.38:.13
    if(chime){voice.type='sine';voice.frequency.value=name==='bell'?460:815}
    else{voice.buffer=noise;voice.playbackRate.value=.83+Math.random()*.37}
    filter.type='lowpass';filter.Q.value=1
    filter.frequency.setValueAtTime(wet?2100:chime?2800:510,t)
    filter.frequency.exponentialRampToValueAtTime(wet?350:240,t+d)
    out.gain.setValueAtTime(.001,t);out.gain.exponentialRampToValueAtTime(chime?.11:wet?.22:.37,t+.012)
    out.gain.exponentialRampToValueAtTime(.001,t+d)
    voice.start(t);voice.stop(t+d+.01)
  }
  return {toggle,fx,mix,
    pause(on){paused=on;world?.pause(on)},
    update(s,cs,mode){if(enabled&&world)world.update(s,cs,mode)}
  }
}
