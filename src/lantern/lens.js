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
    const dist=mix((portrait?10.5:8.4)*Math.min(z,explore),wide*Math.cos(cinematic.pitch),map)
    const height=mix(dist*((portrait?.65:.54)+travel*.37-detail*.23),wide*Math.sin(cinematic.pitch),map)
    const shoulder=(portrait?.52:2.6)*(1-.61*detail)*(1-map)
    const lead=(portrait?1.5:2.25)*(1-.76*detail)*(1-map)
    const side=(portrait?.56:1.62)*(1-.62*detail)*(1-map)
    const x=s.x*(1-map),q=s.z*(1-map),base=mix(y,0,map)
    eye.set(x+sn*dist+co*shoulder,base+height+detail*.94,q+co*dist-sn*shoulder)
    target.set(x-sn*lead+co*side,base+mix(portrait?.85:1.84,1.04,detail)*(1-map),q-co*lead-sn*side)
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
// Only the sight segment from character to lens can open a building.
// Approach the worktop for a preview even when the door faces the camera.
export function binder({architecture,occlusion},cabin){
  let fold=0
  return (eye,pos,dt,active,reduced)=>{
    const x=eye.x-pos.x,z=eye.z-pos.z
    const dx=cabin.x-pos.x,dz=cabin.z-pos.z
    const k=clamp((x*dx+z*dz)/Math.max(.001,x*x+z*z))
    const gap=Math.hypot(dx-x*k,dz-z*k)
    const slice=(1-smooth(1.55,3.15,gap))*(1-smooth(2.4,5.2,pos.y+1+k*(eye.y-pos.y-1)-cabin.y))
    const peek=1-smooth(architecture.reach*.45,architecture.reach*.62,Math.hypot(dx,dz))
    const desired=active?Math.max(slice,peek)*(1-smooth(11,22,Math.hypot(x,z))):0
    fold+= (desired-fold)*(reduced?1:1-Math.exp(-dt*occlusion.response))
    if(Math.abs(fold-desired)<.001)fold=desired
    return fold
  }
}

// The windmill and light tower share a hinge with their attachments. Choose
// the side once per obstruction so crossing the centre cannot flip a building.
export function paperHinge(anchor,high,profile){
  let hand=0
  return (eye,pos,dt,enabled,still,out)=>{
    const dx=eye.x-pos.x,dz=eye.z-pos.z,len=Math.max(.01,Math.hypot(dx,dz))
    const u=dx/len,v=dz/len,x=anchor.x-pos.x,z=anchor.z-pos.z
    const along=x*u+z*v,side=x*v-z*u
    const height=pos.y+1+(eye.y-pos.y-1)*along/len-anchor.y
    const blocked=enabled?smooth(.05,1.4,along)*(1-smooth(len-.2,len+1.9,along))*
      (1-smooth(1.1,3.9,Math.abs(side)))*(1-smooth(high-1,high+1.7,height)):0
    if(!blocked)hand=0
    else if(!hand||still)hand=side<-.02?-1:1
    const k=still?1:1-Math.exp(-dt*profile.response)
    const oldX=out.x,oldY=out.y,oldZ=out.z
    const bend=hand*Math.sin(blocked*1.21)
    out.x+=(bend*v-out.x)*k
    out.z+=(-bend*u-out.z)*k
    out.y=Math.sqrt(Math.max(0,1-out.x*out.x-out.z*out.z))
    if(!blocked&&out.x*out.x+out.z*out.z<1e-6)out.set(0,1,0)
    return Math.abs(out.x-oldX)+Math.abs(out.y-oldY)+Math.abs(out.z-oldZ)>.0002
  }
}

export function clearGround(eye,s,y,ground){
  let correction=0
  for(let j=1;j<=6;j++){
    const u=j/6
    const h=ground(s.x+(eye.x-s.x)*u,s.z+(eye.z-s.z)*u)
    correction=Math.max(correction,(h+.47-(y+1+(eye.y-y-1)*u))/u)
  }
  eye.y+=correction
}
