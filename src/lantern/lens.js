import {ground as islandGround,surfaceCeiling} from './terrain.js'
export const clamp=x=>Math.min(1,Math.max(0,x))
export function smooth(a,b,x){
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
const mix=(a,b,t)=>a+(b-a)*t
// The map always fits the longer projected diameter, including portrait and
// arbitrary yaw. The fixed vertical field of view keeps the lens continuous.
export function frameIsland(aspect,fov,span){
  return Math.max(1,1/Math.max(.18,aspect))*span*.656/Math.tan(fov*Math.PI/360)
}
export function composeLens(profile,span){
  const {camera:{stops:[close,walk,explore,atlas],fov},cinematic}=profile
  let elapsed=0,inFlight=false
  return function place({cs,aspect,menu,delta,s,y,a,eye,target,t}){
    const portrait=aspect<.94
    const skip=inFlight&&!cs.intro&&!menu
    const flight=cs.intro&&!cs.reduced&&!menu
    if(!flight)elapsed=0
    else elapsed+=Math.max(0,Math.min(.25,delta))
    inFlight=flight
    const phase=smooth(0,cinematic.duration,elapsed)
    if(flight&&phase>=1)cs.intro=false
    const z=menu?atlas:flight?mix(atlas,cs.zoom,phase):cs.zoom
    const detail=smooth(walk,close,z),travel=smooth(walk,explore,z)
    const map=smooth(explore,atlas,z),wide=frameIsland(aspect,fov,span)
    const opening=menu?1:flight?1-smooth(0,.48,phase):0
    const orbit=menu?.068*Math.sin(t*.14):flight?cinematic.turn*Math.sin(phase*Math.PI):a
    const yaw=flight?orbit+phase*a:orbit
    const sn=Math.sin(yaw),co=Math.cos(yaw)
    // Track eye distance separately from pitch. Lifting the lens keeps the
    // farmer at the same scale and the camera aligned to the travel heading.
    const arms=portrait?profile.camera.portrait:profile.camera.desktop
    const [nearPitch,walkPitch,farPitch]=profile.camera.pitchDegrees
    const arm=z<=walk?mix(arms[0],arms[1],clamp((z-close)/(walk-close))):
      mix(arms[1],arms[2],clamp((z-walk)/(explore-walk)))
    const radius=mix(arm,wide,map)
    const degrees=mix(mix(walkPitch,nearPitch,detail),farPitch,travel)
    const pitch=mix(degrees*Math.PI/180,cinematic.pitch,map)
    const dist=radius*Math.cos(pitch)
    const lead=mix(mix(portrait?1.15:1.28,.08,detail),2.1,travel)*(1-map)
    const side=(portrait?.12:mix(1.1,.32,detail))*(1-map)
    const x=s.x*(1-map),q=s.z*(1-map),base=mix(y,0,map)
    target.set(x-sn*lead+co*side,base+(.98-.19*detail)*(1-map),q-co*lead-sn*side)
    eye.set(target.x+sn*dist,target.y+radius*Math.sin(pitch),target.z+co*dist)
    if(opening){
      // Keep the artwork beside the paper title. Unfold the same island on Play.
      const pitch=cinematic.menuPitch*Math.PI/180
      const d=wide*(portrait?.86:1.03),shift=portrait?0:-span*Math.min(.44,aspect*.218)
      eye.x=mix(eye.x,shift+d*Math.cos(pitch)*sn,opening)
      eye.y=mix(eye.y,d*Math.sin(pitch),opening)
      eye.z=mix(eye.z,d*Math.cos(pitch)*co,opening)
      target.x=mix(target.x,shift,opening)
      target.y=mix(target.y,portrait?span*.18:0,opening)
      target.z=mix(target.z,0,opening)
    }
    return {map,skip,flight,z}
  }
}
export function clearGround(eye,s,y,ground){
  let correction=0
  // On the ascent, later probes quickly clear even the highest possible
  // ridge. Other providers keep their original six-sample contract.
  const rising=ground===islandGround&&eye.y>=y+1
  for(let j=1;j<=6;j++){
    const u=j/6
    const line=y+1+(eye.y-y-1)*u
    if(rising&&line>=surfaceCeiling+.47)break
    const h=ground(s.x+(eye.x-s.x)*u,s.z+(eye.z-s.z)*u)
    correction=Math.max(correction,(h+.47-line)/u)
  }
  eye.y+=correction
}
