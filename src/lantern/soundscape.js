// Sound sources use the same island coordinates as walking and picking.
import {shoreDistance,cliff} from './terrain.js'
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=(param,value,now,time=.15)=>param.setTargetAtTime(value,now,time)
export function surface(x,z){
  if(x>9.35&&x<16.45&&Math.abs(z-1.5)<1.07||Math.abs(x+6)<2&&z<-.45&&z>-6)return 'wood'
  if(Math.abs(x)<4&&z> -1&&z<5)return 'soil'
  if(cliff(x,z)>.4)return 'stone'
  const bank=shoreDistance(x,z)
  return bank<1.35?'wet':bank<4?'sand':'grass'
}
export function levels(defaults,input){
  const out={...defaults}
  for(const key in out)if(Number.isFinite(input?.[key]))out[key]=clamp(input[key])
  return out
}

// Only two streaming players. Start a fade once the incoming player can play.
function score(ctx,bus,profile,fade){
  const players=[0,1].map(()=>{
    const media=new Audio(),gain=ctx.createGain()
    media.loop=true;media.preload='none';gain.gain.value=0
    ctx.createMediaElementSource(media).connect(gain).connect(bus)
    return {media,gain,id:-1}
  })
  let current=0,candidate=-1,since=0,last=-100,busy=false,live=false,token=0,timer
  function request(id,force=false){
    const now=ctx.currentTime
    if(!live||busy||players[current].id===id){candidate=-1;return}
    if(candidate!==id){candidate=id;since=now}
    if(!force&&(now-last<profile.hold||now-since<profile.dwell))return
    busy=true
    const old=players[current],next=players[1-current],run=++token
    next.media.src=new URL('./media/'+profile.files[id],import.meta.url)
    next.gain.gain.cancelScheduledValues(now);next.gain.gain.value=0
    next.media.play().then(()=>{
      if(token!==run)return
      const start=ctx.currentTime,duration=old.id<0?.7:fade
      last=start;current=1-current;next.id=id
      for(const p of players){
        const g=p.gain.gain
        g.cancelScheduledValues(start);g.setValueAtTime(g.value,start)
        g.linearRampToValueAtTime(p===next?1:0,start+duration)
      }
      timer=setTimeout(()=>{old.media.pause();old.id=-1;busy=false},duration*1000+40)
    }).catch(()=>{if(run===token){busy=false;last=ctx.currentTime}})
  }
  function toggle(on){
    if(live===on)return
    live=on
    if(!on){
      token++;clearTimeout(timer);busy=false
      for(const p of players)p.media.pause()
      players[1-current].id=-1
    }else{
      const p=players[current]
      if(p.id<0)request(0,true)
      else{
        p.gain.gain.cancelScheduledValues(ctx.currentTime);p.gain.gain.value=1
        p.media.play().catch(()=>{p.id=-1})
      }
    }
  }
  return {request,toggle}
}

export function landscapeAudio(ctx,book,map,mobile,master,noise,fire){
  const {audio,ambience,acoustics,audiomix,music,foley}=book
  const buses={},mix=ctx.createGain(),outdoor=ctx.createBiquadFilter()
  outdoor.type='lowpass';outdoor.frequency.value=18000
  const limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-9;limit.knee.value=6;limit.ratio.value=10
  mix.connect(limit).connect(master)
  outdoor.connect(mix)
  for(const key in audiomix.defaults){
    const bus=buses[key]=ctx.createGain()
    bus.gain.value=audiomix.defaults[key]
    bus.connect(key==='ambience'?outdoor:mix)
  }
  const duck=ctx.createGain()
  duck.connect(buses.music)
  const player=score(ctx,duck,music,book.cinematic.musicFade)
  const anchors=[...map.terrain.regions,{id:'garden',x:0,z:2},
    {...map.anchors.tower,id:'tower'},...map.landscape.sites.filter(s=>s.kind==='mill').map(s=>({...s,id:'mill'}))]
  const beds=[],capacity=audio.layers[mobile?0:1]
  for(const [id,freq] of Object.entries(ambience.beds)){
    if(beds.length===capacity)break
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    const gain=ctx.createGain(),pan=ctx.createStereoPanner()
    source.buffer=noise;source.loop=true;source.playbackRate.value=.72+beds.length*.069
    filter.type=id==='wave'||id==='wind'?'lowpass':'bandpass'
    filter.frequency.value=freq;filter.Q.value=.82
    gain.gain.value=0
    source.connect(filter).connect(gain).connect(pan).connect(buses.ambience)
    source.start(0,Math.random()*3)
    beds.push({id,filter,gain,pan})
  }
  const lastCall={}
  let next=0,steps=-1,call=0,cloth=0,variation=0
  const available=new Set(beds.map(b=>b.id))
  function update(s,cs,mode){
    const now=ctx.currentTime,x=s.x,z=s.z
    const wide=clamp((cs.zoom-1)/6),near=1-wide*(1-acoustics.overview)
    if(steps<0||s.steps<steps||mode!=='play')steps=s.steps
    if(s.steps-steps>=audio.step){
      steps=s.steps-(s.steps-steps)%audio.step
      const pair=foley.surfaces[surface(x,z)]
      const pitch=.9+.2*(variation++%foley.variants)/(foley.variants-1)
      fire('steps',pair[0]*pitch,.115,.20*near,0,0,false,.52)
      fire('steps',pair[1]*pitch,.085,.065*near,0,.035,false,.68)
      if(now>cloth){cloth=now+.8;fire('steps',foley.events.cloth[0]*pitch,.11/pitch,.017*near)}
    }
    if(now<next)return
    next=now+audio.interval
    let nearest=anchors[0],distance=Infinity
    for(const a of anchors){
      const d=Math.hypot(x-a.x,z-a.z)
      if(d<distance){nearest=a;distance=d}
    }
    const id=nearest.id,inside=id==='cottage'?clamp((4-distance)/3):0
    const day=(s.time%ambience.cycle)/ambience.cycle,night=s.lit||day>.83
    const [bed,cue]=ambience.regions[id]
    const strength=clamp(1-distance/acoustics.reach)
    const side=(nearest.x-x)*Math.cos(cs.angle)-(nearest.z-z)*Math.sin(cs.angle)
    const pan=side/Math.max(2,distance)*acoustics.pan*near
    const shore=shoreDistance(x,z),sea=clamp(1-shore/18)
    const direction=(shoreDistance(x-1,z)-shoreDistance(x+1,z))*Math.cos(cs.angle)
      -(shoreDistance(x,z-1)-shoreDistance(x,z+1))*Math.sin(cs.angle)
    smooth(outdoor.frequency,18000*(1-inside)+acoustics.indoor*inside,now,.4)
    for(const layer of beds){
      const ocean=layer.id==='wave',wind=layer.id==='wind'
      const local=layer.id===bed||mobile&&layer.id==='leaves'&&!available.has(bed)
      const level=ocean?.026+.13*sea+.05*wide:wind?.022+.02*wide:0
      const pulse=.82+.18*Math.sin(now*(ocean?.84:.53)+x*.05)
      smooth(layer.gain.gain,(level+(local?.052*strength*near:0))*pulse,now,.42)
      smooth(layer.pan.pan,ocean?Math.max(-.6,Math.min(.6,direction*.3))*near:local?pan:0,now,.35)
      if(local)smooth(layer.filter.frequency,ambience.beds[bed]*(.88+.18*pulse),now,.5)
    }
    if(now>=call&&mode==='play'){
      call=now+3+Math.random()*6
      const kind=night&&!inside?'cricket':cue
      const [hz,length,count]=ambience.calls[kind]
      const index=lastCall[kind]=((lastCall[kind]??0)+1+Math.floor(Math.random()*(count-1)))%count
      const f=hz*(.92+.16*index/(count-1))
      const span=length*(1.12-.24*index/(count-1))
      const volume=.027*near*(.3+.7*strength)
      const tone=['bird','gull','frog','drip','cricket','bee','chain'].includes(kind)
      fire('ambience',f,span,volume,pan,0,tone,kind==='bird'?1.41:.82)
      if(kind==='bird'||kind==='cricket')fire('ambience',f*1.12,span*.72,volume*.68,pan,span+.05,true,.84)
    }
    const track=mode==='menu'?0:mode==='ending'?9:wide>.56?6:inside>.25?5:
      s.cast||id==='harbor'||id==='pond'?4:night?8:day>.67?7:
      id==='garden'?2:id==='woodland'||id==='grove'?3:1
    player.request(track,mode==='ending')
  }
  return {buses,update,toggle:player.toggle,
    set(values){for(const key in buses)smooth(buses[key].gain,values[key],ctx.currentTime,.04)},
    pause(on){smooth(mix.gain,on?audiomix.pause:1,ctx.currentTime,.09)},
    reward(){
      const p=duck.gain,t=ctx.currentTime
      p.cancelScheduledValues(t);p.setTargetAtTime(audiomix.duck,t,.06);p.setTargetAtTime(1,t+.55,.42)
    }}
}
