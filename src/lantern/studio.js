// Nexus compiles the authored controls once. The renderer samples the result
// synchronously so a moving camera never schedules a Sequence transaction.
import {op} from './world.js'
import {describeSceneCamera} from './vendor/services.js'

const ordered=(v,n)=>Array.isArray(v)&&v.length===n&&v.every((x,i)=>Number.isFinite(x)&&x>0&&(!i||x>v[i-1]))
function check(ok,label){if(!ok)throw Error('Invalid island '+label)}
const orderedCall=a=>Array.isArray(a)&&a.length===3&&a.every(v=>v>0)
function profile(validate){
  return settings=>{check(validate(settings),'sound profile');return settings}
}
const operations={
  Audio:profile(s=>ordered(s.voices,2)&&ordered(s.layers,2)&&s.interval>0&&s.step>0),
  Music:profile(s=>s.files.length===10&&s.files.every(x=>/^[a-z0-9]+[.]mp3$/.test(x))&&s.titles.length===10&&s.hold>s.dwell&&s.dwell>0),
  Ambience:profile(s=>s.cycle>0&&Object.values(s.regions).every(([bed,cue])=>s.beds[bed]>0&&orderedCall(s.calls[cue]))),
  Acoustics:profile(s=>s.reach>0&&s.pan>=0&&s.pan<=1&&s.indoor>0&&s.overview>0),
  AudioMix:profile(s=>[s.duck,s.pause,...Object.values(s.defaults)].every(v=>v>=0&&v<=1)),
  Accessibility:profile(s=>Object.keys(s.labels).length===5),
  Foley:profile(s=>s.variants>=2&&[...Object.values(s.surfaces),...Object.values(s.events)].every(a=>a.every(x=>x>0))),
  Antialiasing:settings=>{
    const {strength,threshold,world,output}=settings
    check(strength>=0&&strength<=1&&threshold>0&&world>=.69&&world<=output&&output<=1,'Eco edges')
    return settings
  },
  Camera:settings=>{
    check(settings.outerSpeed>0&&settings.outerSpeed<=1,'outer zoom')
    const {stops,fov,near,far}=settings
    check(ordered(stops,4)&&fov>20&&fov<80&&near>0&&far>400,'camera')
    check(ordered(settings.pitchDegrees,3)&&settings.pitchDegrees[2]<90&&
      ordered(settings.desktop,3)&&ordered(settings.portrait,3),'camera framing')
    return {...settings,lens:describeSceneCamera({fov,near,far})}
  },
  Cinematic:settings=>{
    check(settings.duration>0&&settings.mapPitch>50&&settings.mapPitch<90&&settings.turn>=0,'cinematic')
    return {...settings,pitch:settings.mapPitch*Math.PI/180}
  },
  Architecture:settings=>{
    const {height,radius,angle}=settings
    check(height>0&&radius>0&&angle>0&&angle<=20,'architecture')
    return {...settings,landmark:Math.sin(angle*Math.PI/180)}
  },
  Occlusion:settings=>{
    const {clearance,treeDegrees,landmarkDegrees,brushDegrees,grassDegrees,damping,maxSpeed,maxFrame}=settings
    check(settings.maxPitch>50&&settings.maxPitch<85&&clearance>.5&&[treeDegrees,landmarkDegrees,brushDegrees,grassDegrees].every(
      angle=>Number.isFinite(angle)&&angle>0&&angle<=45),'visibility')
    check([damping,maxSpeed,maxFrame].every(v=>Number.isFinite(v)&&v>0)&&maxFrame<=.08,'hinge timing')
    const sine=degrees=>Math.sin(degrees*Math.PI/180)
    return {...settings,grass:sine(grassDegrees),lean:sine(treeDegrees),landmark:sine(landmarkDegrees),brush:sine(brushDegrees)}
  },
  Illustration:settings=>{
    check(settings.ecoInkSoftening>=0&&settings.ecoInkSoftening<=.5&&settings.wax>0&&settings.line>0&&settings.paper>0&&ordered(settings.paperMetres,2),'pigment')
    return settings
  },
  Reveal:settings=>{
    check(ordered(settings.bands,5)&&settings.stroke>0,'reveal bands')
    return settings
  },
  Performance:settings=>{
    check(ordered(settings.soundCacheMiB,2)&&ordered(settings.targets,2)&&ordered(settings.rings,3),'detail rings')
    check(settings.petalPixels>0&&settings.petalPixels<=3,'petal projection')
    const small=settings.miniature
    check(small&&ordered([small.palms,settings.rings[0],small.garden,small.actor,small.landmark,small.grove,settings.rings[2]],7),'miniature distances')
    for(const key of ['desktop','touch']){
      const tier=settings.pressure?.[key]
      check(tier&&tier.floor>=.36&&tier.floor<.56&&Number.isInteger(tier.pixels)&&tier.pixels>=110000,'motion budget')
    }
    return settings
  }
}
export const names=Object.keys(operations)
export const direction=Object.entries(operations).map(([name,compile])=>
  op('atlas.'+name.toLowerCase(),{settings:'object'},{profile:'object'},({settings})=>({profile:compile(settings)})))
export async function studio(engine,documents){
  const out={}
  for(const name of names){
    const {profile}=await engine.n.sequence.run(documents[name],{})
    out[name.toLowerCase()]=profile
  }
  check(out.camera.pitchDegrees[2]<out.cinematic.mapPitch,'overview pitch')
  check(ordered([out.music.dwell,out.cinematic.musicFade,out.music.hold],3),'music transition')
  return out
}
