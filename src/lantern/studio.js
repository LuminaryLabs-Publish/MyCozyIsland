// Nexus compiles the authored controls once. The renderer samples the result
// synchronously so a moving camera never schedules a Sequence transaction.
import {op} from './world.js'
import {describeSceneCamera} from './vendor/services.js'

const ordered=(v,n)=>Array.isArray(v)&&v.length===n&&v.every((x,i)=>Number.isFinite(x)&&x>0&&(!i||x>v[i-1]))
function check(ok,label){if(!ok)throw Error('Invalid island '+label)}
const operations={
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
    const {hinge,reach,angle}=settings
    check(hinge.length===2&&hinge.every(Number.isFinite)&&reach>2&&angle>0&&angle<100,'roof')
    return {...settings,radians:angle*Math.PI/180}
  },
  Occlusion:settings=>{
    const {aperture,treeDegrees,landmarkDegrees,brushDegrees,seconds}=settings
    check(aperture>.5&&seconds>0&&[treeDegrees,landmarkDegrees,brushDegrees].every(
      angle=>Number.isFinite(angle)&&angle>0&&angle<=15),'visibility')
    const sine=degrees=>Math.sin(degrees*Math.PI/180)
    return {...settings,lean:sine(treeDegrees),landmark:sine(landmarkDegrees),brush:sine(brushDegrees),response:1/seconds}
  },
  Illustration:settings=>{
    check(settings.wax>0&&settings.line>0&&settings.paper>0&&ordered(settings.paperMetres,2),'pigment')
    return settings
  },
  Reveal:settings=>{
    check(ordered(settings.bands,5)&&settings.stroke>0,'reveal bands')
    return settings
  },
  Performance:settings=>{
    check(ordered(settings.targets,2)&&ordered(settings.rings,3),'detail rings')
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
  return out
}
