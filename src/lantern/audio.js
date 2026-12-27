export function audioKit(){
  const music=new Audio(new URL('./media/supper.mp3',import.meta.url))
  music.loop=true;music.volume=.29
  let ctx,master,noise,enabled=false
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
  }
  function fx(name){
    if(!enabled||!ctx||name==='info')return
    const t=ctx.currentTime,out=ctx.createGain(),filter=ctx.createBiquadFilter()
    const wet=['cast','bite','water','miss','catch'].includes(name)
    const chime=['festival','ending','bell','ripe','harvest','cook','shell'].includes(name)
    const voice=chime?ctx.createOscillator():ctx.createBufferSource()
    const d=chime?.69:wet?.38:.13
    if(chime){voice.type='sine';voice.frequency.value=name==='bell'?460:815}
    else{voice.buffer=noise;voice.playbackRate.value=.83+Math.random()*.37}
    filter.type='lowpass';filter.frequency.setValueAtTime(wet?2100:chime?2800:510,t)
    filter.frequency.exponentialRampToValueAtTime(wet?350:240,t+d)
    out.gain.setValueAtTime(.001,t);out.gain.exponentialRampToValueAtTime(chime?.11:wet?.22:.37,t+.012)
    out.gain.exponentialRampToValueAtTime(.001,t+d)
    voice.connect(filter).connect(out).connect(master);voice.start(t);voice.stop(t+d+.01)
  }
  return {toggle,fx}
}
