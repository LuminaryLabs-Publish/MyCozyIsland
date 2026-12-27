const splashes=new Set(['cast','bite','water','miss','catch'])
const chimes=new Set(['festival','ending','bell','ripe','harvest','cook','shell'])

export function audioKit(){
  const music=new Audio(new URL('./media/supper.mp3',import.meta.url))
  music.loop=true;music.volume=.29
  const spare=[]
  let ctx,master,noise,enabled=false,active=0
  function unlock(){
    if(!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain();master.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
      const channel=noise.getChannelData(0)
      for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
      const wave=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),gain=ctx.createGain()
      wave.buffer=noise;wave.loop=true;filter.type='lowpass';filter.frequency.value=480
      lfo.frequency.value=.108;gain.gain.value=235;lfo.connect(gain).connect(filter.frequency)
      const level=ctx.createGain();level.gain.value=.092
      wave.connect(filter).connect(level).connect(master);wave.start();lfo.start()
    }
    ctx.resume().catch(()=>{})
  }
  function toggle(on){
    enabled=on
    if(on){unlock();music.play().catch(()=>{})}else music.pause()
    if(master)master.gain.value=on?1:0
    if(ctx&&!on&&!active)ctx.suspend().catch(()=>{})
  }
  // Sources are one-shot. Keep a bounded set of filter/envelope pairs,
  // releasing each only once the scheduled sound actually ends.
  function channel(){
    const filter=ctx.createBiquadFilter(),level=ctx.createGain()
    filter.connect(level)
    const bus={filter,level,release(event){
      event.target.disconnect();level.disconnect()
      if(spare.length<16)spare.push(bus)
      active--
      if(!enabled&&!active)ctx.suspend().catch(()=>{})
    }}
    return bus
  }
  function connect(voice){
    const bus=spare.pop()||channel()
    bus.filter.frequency.cancelScheduledValues(0)
    bus.level.gain.cancelScheduledValues(0)
    voice.connect(bus.filter);bus.level.connect(master)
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
  function fx(name){
    if(!enabled||!ctx||name==='info')return
    const t=ctx.currentTime
    if(name==='cover'||name==='paper'){
      // A short band-limited rustle followed by the page (or cover) landing.
      const book=name==='cover',duration=book?.17:.082
      rustle(t,duration,1100,4600,book?.052:.042,book)
      rustle(t+duration*.72,duration*.86,book?680:3450,book?162:900,book?.16:.033,book)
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
  return {toggle,fx}
}
