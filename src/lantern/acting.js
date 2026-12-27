// Nexus actions drive this pose layer. No simulation, input, or timers are
// written here. All geometry, including the tiny water and line segments,
// is instantiated from the island's Model.nexus library.
import {seconds} from './game.js'
import {floor} from './world.js'
const {sin,cos,PI,abs,max}=Math
const sat=x=>Math.min(1,Math.max(0,x))
function ease(x){x=sat(x);return x*x*(3-2*x)}
export function makeActing({place,scene,farmer,body,limbs,vec,assets,cabin}){
  const tools=['hoe','pouch','can','rod'].map(kind=>place(kind,0,0,0,0,1,0,farmer))
  const [hoe,pouch,can,rod]=tools
  const forearms=limbs.map(()=>place('forearm',0,0,0,0,1,0,farmer))
  const effects=(family,n,v=0)=>Array.from({length:n},()=>{
    const m=place(family,0,0,0,v,1,0,scene)
    m.castShadow=m.receiveShadow=m.visible=false
    return m
  })
  const drops=effects('drop',10),waves=effects('ripple',3),tip=effects('thread',5)
  const line=effects('thread',8,1),markers=effects('ripe',12)
  const shelf=(name,x)=>place(name,cabin.x+x,cabin.y+.80,cabin.z+2.35)
  shelf('pot',1.10)
  const oil=shelf('oil',1.51)
  const table=place('table',cabin.x-1.12,cabin.y+.182,cabin.z+2.35,0,.79)
  const yUp=vec(0,1,0),down=vec(0,-1,0),axis=vec(),pole=vec(),middle=vec()
  const end=vec(),start=vec(),last=vec(),next=vec(),delta=vec()
  const grips=[vec(),vec()]
  // Read the lowest vertices of the authored boot and blade once. A bevel
  // or sole change then moves the support point with the factory mesh.
  function lowest(mesh){
    const p=mesh.geometry.attributes.position
    let index=0
    for(let j=1;j<p.count;j++)if(p.getY(j)<p.getY(index))index=j
    return vec().fromBufferAttribute(p,index)
  }
  const blade=lowest(hoe),sole=lowest(limbs[0][0])
  const feet=limbs.map(([leg])=>{
    leg.matrixAutoUpdate=false
    return {leg,stance:false,x:0,z:0}
  })
  function elevation(x,z,near,s){
    if(near?.kind==='plot'){
      const edge=max(abs(near.x-x),abs(near.z-z))
      if(edge<.92){
        if(edge>.806)return .156
        return edge>.657?.14:s.beds[near.id].stage?.138:.11
      }
    }
    if(near?.kind==='kitchen'&&abs(cabin.x-x)<1.825){
      const rise=cabin.z+3.01-z
      if(rise>=0)return .135+.056*Math.min(3,Math.floor(rise/.30))
    }
    return 0
  }
  function plantFeet(s,near,walking,reduced){
    const moving=walking&&!reduced,angle=farmer.rotation.y,cs=cos(angle),sn=sin(angle)
    const stride=4.4,limit=1.04,cycle=2*PI,air=cycle-2*limit
    for(let i=0;i<2;i++){
      const foot=feet[i],leg=foot.leg,hip=leg.position.x
      // Travel distance drives both feet, including a short airborne
      // interval. Match toe-off and touchdown velocities on the return.
      const phase=moving?((s.steps*stride+(1-i)*PI+limit)%cycle)-limit:0
      const stance=moving&&phase<=limit
      const u=sat((phase-limit)/air)
      const travel=phase<=limit?-phase/stride:
        (limit*(2*ease(u)-1)-air*u*(1-u)*(1-2*u))/stride
      const lift=.088*sin(PI*u)**2
      let x=s.x+cs*hip+sn*(sole.z+travel),z=s.z-sn*hip+cs*(sole.z+travel)
      // Keep the planted sole in world space during a curved approach.
      // Replant on a sharp reversal, warp or restart.
      if(stance&&foot.stance&&(x-foot.x)**2+(z-foot.z)**2<.13**2){
        x=foot.x;z=foot.z
      }
      foot.stance=stance;foot.x=x;foot.z=z
      const localX=(x-s.x)*cs-(z-s.z)*sn,localZ=(x-s.x)*sn+(z-s.z)*cs
      const surface=floor(x,z)+elevation(x,z,near,s)
      const y=Math.min(.2,max(-.2,surface-farmer.position.y))+lift
      // A sheared leg keeps the whole boot sole level as the hip passes
      // over it. One affine transform serves the paint and shadow passes.
      leg.matrix.set(1,(localX-hip-sole.x)/sole.y,0,hip,
        0,(y-leg.position.y)/sole.y,0,leg.position.y,
        0,(localZ-sole.z)/sole.y,1,0, 0,0,0,1)
      leg.matrixWorldNeedsUpdate=true
    }
  }
  function link(mesh,from,to,base=1){
    const d=delta.subVectors(to,from),length=Math.max(.001,d.length())
    mesh.scale.y=length/base
    mesh.position.copy(from).lerp(to,.5)
    mesh.quaternion.setFromUnitVectors(yUp,d.multiplyScalar(1/length))
    mesh.visible=true
  }
  // Solve two linked arm segments. Pole points out and down so elbows never
  // fold through the bib. The palm centre coincides with the grip at any yaw.
  function arm(i,shoulder,grip,side){
    const upper=limbs[i][1],lower=forearms[i]
    axis.subVectors(grip,shoulder)
    const distance=Math.max(.001,axis.length())
    axis.divideScalar(distance)
    pole.set(side*.72,-1,-.35)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const reach=Math.max(.262,distance*.5)
    middle.copy(shoulder).addScaledVector(axis,distance*.5)
      .addScaledVector(pole,Math.sqrt(Math.max(0,reach*reach-distance*distance*.25)))
    upper.position.copy(shoulder)
    upper.quaternion.setFromUnitVectors(down,delta.subVectors(middle,shoulder).normalize())
    upper.scale.y=reach/.262
    lower.position.copy(middle)
    lower.quaternion.setFromUnitVectors(down,delta.subVectors(grip,middle).normalize())
    lower.scale.y=reach/.255
  }
  function hold(tool,y,z,tilt,a,b){
    tool.visible=true
    tool.position.set(tool===can?-.062:0,y,z);tool.rotation.x=tilt
    tool.updateMatrix()
    grips[0].set(...a).applyMatrix4(tool.matrix)
    grips[1].set(...b).applyMatrix4(tool.matrix)
  }
  function pour(near,progress){
    start.set(0,.197,.48)
    can.localToWorld(start)
    // Aim for the soil beyond the stem. Keep the arc legible for a
    // farmer standing right on a plot as well as one at its boundary.
    const dx=near.x-farmer.position.x,dz=near.z-farmer.position.z,d=Math.hypot(dx,dz)
    const offset=d<.8?.53:.395
    end.set(near.x+(d>.01?dx/d:1)*offset,near.y+.165,near.z+(d>.01?dz/d:0)*offset)
    // Each droplet follows a parabolic path from the moving sprinkler rose.
    const flight=.294,span=.55
    for(let i=0;i<drops.length;i++){
      const m=drops[i],phase=(progress-.19)/flight-i/10
      const u=phase-Math.floor(phase)
      const emittedTime=progress-.19-u*flight
      if(emittedTime<0||emittedTime>span)continue
      m.visible=true
      m.position.copy(start).lerp(end,u)
      m.position.x+=.17*sin(i*8.73)*u
      m.position.z+=.12*cos(i*3.01)*u
      m.position.y+=1.098*u*(1-u)
      m.quaternion.setFromUnitVectors(yUp,delta.subVectors(end,start).addScaledVector(yUp,1.098*(1-2*u)).normalize())
      m.scale.setScalar(1.105+.24*sin(i*3.724))
    }
    waves.forEach((m,i)=>{
      const age=(progress-.19-flight-i*.125)/.253
      if(age<=0||age>=1)return
      m.position.copy(end);m.position.x-=dx*.147;m.position.z-=dz*.147;m.position.y+=i*.004
      m.rotation.y=i*1.81
      m.visible=true
      m.scale.setScalar(.121+.475*ease(age))
    })
  }
  function fishing(float,castTime,bite,reduced){
    // The last third of the rod flexes as the hooked float pulls the line.
    const bend=reduced?.13:.106+.29*(1-ease(castTime/.36))+(bite?.146+.031*sin(castTime*27):0)
    rod.updateWorldMatrix(true,false)
    last.set(0,0,.84).applyMatrix4(rod.matrixWorld)
    for(let i=0;i<tip.length;i++){
      const u=(i+1)/tip.length
      next.set(0,-bend*u*u,.84+.57*u).applyMatrix4(rod.matrixWorld)
      link(tip[i],last,next);last.copy(next)
    }
    start.copy(last)
    end.copy(float.position).addScaledVector(yUp,.307)
    for(let i=0;i<line.length;i++){
      const u=(i+1)/line.length
      next.copy(start).lerp(end,u)
      next.y-=(bite?.031:.113)*sin(PI*u)
      link(line[i],last,next)
      last.copy(next)
    }
    const age=castTime-(bite?1.60:0)
    if(age<.59&&!reduced){
      const wave=waves[0]
      wave.visible=true;wave.position.copy(float.position)
      wave.position.y=.062;wave.scale.setScalar(.128+age*.88)
    }
  }
  const durations={till:.68,plant:.65,water:1.09,harvest:.66,gather:.56,shell:.52,catch:.48,cook:.85,festival:.85,bell:.5}
  let kind='',age=0,target=null
  return function animate({s,near,events,t,dt,reduced,walking,menu,ending,swing,float,fields}){
    for(const set of [tools,drops,waves,tip,line])for(const m of set)m.visible=false
    oil.visible=!!s.meals&&!s.lit;table.visible=s.meals>=4
    age+=dt
    for(const event of events)if(Object.hasOwn(durations,event.type)){
      kind=event.type;age=0;target=near
    }
    if(age>=durations[kind]||walking||menu||ending||s.cast||s.time===0)kind=''
    const u=kind?age/durations[kind]:0
    // Match the boot soles to the raised frames and porch treads. Only
    // displace the visual actor, leaving the engine's ground query intact.
    if(near?.kind==='plot'){
      const edge=max(abs(near.x-s.x),abs(near.z-s.z))
      const depth=s.beds[near.id].stage?.138:.106
      farmer.position.y=near.y+.04+depth*ease((.993-edge)/.16)
    }else if(near?.kind==='kitchen'&&abs(near.x-s.x)<1.76){
      const rise=cabin.z+3.036-s.z
      if(rise>0)farmer.position.y=cabin.y+.04+(.128+.056*Math.min(3,Math.floor(rise/.30)))*ease(rise/.107)
    }
    const working=kind&&target?.kind==='plot'
    const ready=near?.kind==='plot'&&!walking&&!menu&&!ending&&!kind&&s.beds[near.id].stage===2
    const aim=working?target:ready?near:null
    const fishingNow=s.cast>0
    const bite=s.cast>=1.6&&s.cast<=2.95
    const reach=reduced?0:sin(PI*u)
    const lean=working?.21*reach:ready?.049:fishingNow?.056:.143*reach
    // Rotate the torso about the hips. Preserve the planted feet and the
    // walk-cycle offsets supplied by the view.
    body.rotation.x=lean
    body.position.z=-.47*sin(lean)
    body.position.y+=.47*(1-cos(lean))
    if(aim||fishingNow||kind==='catch'){
      const at=aim||float.position
      const dx=at.x-s.x,dz=at.z-s.z
      if(dx*dx+dz*dz>.0064)farmer.rotation.y=Math.atan2(dx,dz)-(aim?.262:0)
    }
    plantFeet(s,near,walking,reduced)
    let holding=true
    if(ready||kind==='water'&&working){
      const tilt=ready?0:reduced?.28:.363*ease(u/.24)*(1-ease((u-.75)/.23))
      hold(can,.61+tilt*.13,.459,tilt,[-.178,.185,-.063],[.178,.185,-.063])
      if(!reduced&&!ready)pour(aim,u)
    }else if(kind==='plant'){
      hold(pouch,.73-.21*reach,.413,.18+.484*reach,[-.143,.05,0],[.143,.05,0])
    }else if(kind==='till'){
      const hit=reduced?1:ease(u/.45)*(1-ease((u-.58)/.42))
      const strike=reduced?.44:-.55+1.035*hit
      const close=working?1-ease(Math.hypot(aim.x-s.x,aim.z-s.z)/.9):0
      hoe.scale.z=1-.32*close
      const tipY=blade.y*cos(strike)-blade.z*hoe.scale.z*sin(strike)
      const y=working?aim.y+.125-farmer.position.y-tipY:.652
      hold(hoe,.652+(y-.652)*hit,.428-.113*close,strike,[0,0,-.137],[0,0,.067])
    }else if(fishingNow||kind==='catch'){
      const tilt=reduced?-.44:-.49-.66*(fishingNow?1-ease(s.cast/.36):reach)+(bite?.089:0)
      hold(rod,.779,.413,tilt,[0,0,-.117],[0,0,.072])
      if(fishingNow)fishing(float,s.cast,bite,reduced)
    }else holding=false
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const root=start.set(side*.304,.871,.027).applyQuaternion(body.quaternion).add(body.position)
      if(!holding){
        const phase=reduced?0:side*swing
        grips[i].set(side*(.35-.143*reach),.425+.121*Math.abs(phase)+.107*reach,.022+phase*.29+.402*reach)
      }
      arm(i,root,grips[i],side)
    }
    fields.forEach(([base,crop],i)=>{
      const b=s.beds[i],marker=markers[i]
      // A planted sprout stays visible under the rim of the hat. Growth is
      // keyed to the saved timer, including perennials after picking.
      if(b.stage===2)crop.scale.setScalar(.412)
      if(b.stage===3)crop.scale.setScalar(.421+.461*(1-b.wait/seconds[b.crop]))
      marker.visible=b.stage===4
      if(marker.visible){
        marker.position.copy(base.position)
        marker.position.y+=[1.41,1.03,1.50,2.04][b.crop]+.036*sin(2.21*t+i)
        marker.rotation.y=.23*sin(t*1.7+i)
      }
      if(kind==='water'&&target?.id===i&&b.stage===3&&!reduced){
        if(u<.446)base.geometry=assets.bed[2]
        const pulse=sat((u-.446)/.391)
        crop.rotation.z+=sin(PI*pulse)*.34
      }
    })
  }
}
