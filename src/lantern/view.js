import {makeActing} from './acting.js'
import {printingPress} from './paper.js'
import {createObjectFidelityProfile,createVFXDescriptor,createComputeBufferDescriptor,describeSceneLights,describeSceneCamera,latticeHash} from './vendor/services.js'
import * as T from './vendor/view.js'
import {library} from './geometry.js'
import {shore} from './coast.js'
import {random,ground,radius,distance,floor} from './world.js'
import {nearest,seconds} from './game.js'
const {sin,cos,PI}=Math,vec=(...v)=>new T.Vector3(...v)
function disk(scene,color,ring=false){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 tint;varying vec2 v;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(tint,'+(ring?'smoothstep(.88,.915,d)*(1.-smoothstep(.955,.99,d))':'.31*(1.-smoothstep(.1,1.,d))')+');}'
  }))
  mesh.rotation.x=-PI/2;scene.add(mesh)
  return mesh
}
export async function createView(game,canvas,source){
  const {engine,map}=game
  const {assets,mesh,batch,breeze,ink}=await library(engine,source)
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const rig=describeSceneCamera({fov:48,near:.12,far:240})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(rig.fov,1,rig.near,rig.far)
  const press=printingPress(renderer,camera)
  const env=shore(scene,map,ink)
  scene.fog=new T.Fog(0xffd8ac,24,106)
  const [key,fill]=describeSceneLights([{id:'sun',intensity:2.36,color:'#ffe1ab',position:[-10,14,-8],castsShadow:true},
    {id:'sky',kind:'hemisphere',color:'#fffaff',intensity:1.96,metadata:{ground:'#ffbd98'}}])
  const sun=new T.DirectionalLight(key.color,key.intensity)
  sun.position.set(...key.position)
  const sky=new T.HemisphereLight(fill.color,fill.metadata.ground,fill.intensity)
  scene.add(sun,sky)
  sun.castShadow=key.castsShadow
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:18,bottom:-18,near:.1,far:52})
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.026;sun.shadow.bias=-.00034
  const rnd=random(7284)
  function place(type,x,y,z,v=0,scale=1,angle=0,parent=scene){
    const m=mesh(type,v)
    m.castShadow=m.receiveShadow=!['cloud','gull','shell','coconuts'].includes(type)
    m.position.set(x,y,z);m.rotation.y=angle;m.scale.setScalar(scale)
    parent.add(m);return m
  }
  function shade(x,y,z,w,d){
    const m=disk(scene,0x472b37)
    m.position.set(x,y+.022,z);m.scale.set(w,d,1)
    return m
  }
  const cabin=map.anchors.cottage,tower=map.anchors.tower
  const house=place('cottage',cabin.x,cabin.y,cabin.z),light=place('lighthouse',tower.x,tower.y,tower.z)
  shade(cabin.x,cabin.y,cabin.z,3.65,3);shade(tower.x,tower.y,tower.z,2.8,2.51)
  place('pier',9.25,.63,1.5)
  const trees=map.palms.map((o,i)=>{
    shade(o.x,o.y,o.z,1.2,1.1)
    return ['palm','coconuts'].map(f=>place(f,o.x,o.y,o.z,i,o.scale,o.angle))
  })
  const stacks=map.stations.slice(3).map(o=>place('shell',o.x,o.y+.05,o.z,0,1.36,rnd()*5))
  const boat=place('boat',16,.08,-4,0,1.32,.04)
  const float=place('float',17,.08,1.5);float.visible=false
  const beacon=place('lamp',tower.x,tower.y+6.65,tower.z,0,5.35)
  beacon.material=new T.MeshBasicMaterial({color:0xffe282})
  const beam=new T.Group()
  beam.position.copy(beacon.position);scene.add(beam)
  const ray=place('ray',0,0,10.5,0,1,0,beam)
  ray.rotation.x=-Math.PI/2;ray.castShadow=false
  ray.material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying float d;void main(){d=position.y/21.+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float d;void main(){gl_FragColor=vec4(1.,.84,.41,.22*d*d);}'})
  function halo(o,size){
    const glow=new T.Mesh(new T.PlaneGeometry(size,size),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 p;void main(){p=uv-.5;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy;gl_Position=projectionMatrix*m;}',
      fragmentShader:'varying vec2 p;void main(){float d=length(p);gl_FragColor=vec4(1.,.62,.16,.9*pow(max(0.,1.-2.*d),2.7));}'}))
    glow.position.copy(o.position);scene.add(glow);return glow
  }
  const crown=halo(beacon,6)
  const string=place('garland',0,0,0)
  const lamps=[0,1,2,3].map(i=>place('lamp',9.46+i*1.65,1.265,2.5))
  const blooms=lamps.map(l=>halo(l,1.6))
  const flags=Array.from({length:20},(_,i)=>place('pennant',-4.2+i*.47,4.06-.86*sin(i/19*PI),-3.26,i))
  const gulls=Array.from({length:6},()=>place('gull',0,0,0))
  const clouds=Array.from({length:13},(_,i)=>{
    const a=i/13*PI*2
    return place('cloud',sin(a)*57,7+rnd()*10,cos(a)*57,i,.63+rnd()*.84,a)
  })
  const grass=[],flowers=[],rocks=[],road=[],border=[]
  for(let i=0;i<980;i++){
    const x=rnd()*24-12,z=rnd()*20-10,r=radius(x,z)
    if(r>.775||Math.abs(x)<4.3&&z<5.7&&z> -1.7||Math.abs(x-5.55)<1||
      Math.abs(x+5.6)<1.36||Math.abs(z-1.5)<1.31&&x>3.9||Math.abs(z-5.34)<.85)continue
    const p={x,y:ground(x,z)-.016,z,v:i,scale:.45+rnd()*.69,angle:rnd()*6.28}
    if(latticeHash([Math.round(x*10),Math.round(z*10)],7284)%11===0)flowers.push(p);else grass.push(p)
  }
  for(let i=0;i<26;i++){
    let a=i*2.4,x=cos(a)*(15+3*rnd()),z=sin(a)*(12+rnd()*3)
    if(x>8&&Math.abs(z)<4)continue
    rocks.push({x,y:-.31,z,angle:a,v:i,scale:.7+rnd()*1.21})
  }
  for(let i=0;i<13;i++){
    let x=i*.72-4.35,z=5.55-.3*cos(x*.74)
    road.push({x,z,y:ground(x,z)+.02,v:i,scale:.74+rnd()*.33})
    border.push(place('flowers',x,ground(x,6.42),6.42,i,.83))
  }
  for(let i=0;i<7;i++)for(let side of [-1,1]){
    const x=side*(5.27+.3*sin(i)),z=-.62+i*.8
    road.push({x,z,y:ground(x,z)+.015,v:i,scale:.97})
  }
  const foliage=[...batch(scene,'grass',grass,false),...batch(scene,'flowers',flowers,false)]
  const profile=createObjectFidelityProfile({id:'coastal-detail',forms:[
    {id:'full',qualities:['high'],metadata:{density:1,sky:1}},
    {id:'compact',qualities:['low'],metadata:{density:.34,sky:.54}}]})
  batch(scene,'step',road,false);batch(scene,'boulder',rocks)
  const fields=map.plots.map(o=>[place('bed',o.x,o.y,o.z),place('crop',o.x,o.y+.104,o.z)])
  const farmer=new T.Group(),body=place(game.actor.creatureId,0,0,0,0,1,0,farmer)
  const limbs=[-1,1].map(s=>[place('leg',s*.146,.421,0,0,1,0,farmer),place('arm',s*.329,.891,0,0,1,0,farmer)])
  const animate=makeActing({place,scene,farmer,body,limbs,vec,assets,cabin})
  farmer.name=game.actor.id;scene.add(farmer)
  const shadow=shade(0,0,0,.59,.49),ring=disk(scene,0xffef89,true)
  const buffer=createComputeBufferDescriptor({id:'feedback',elementCount:100,byteLength:1200,stride:12,usage:['vertex']})
  const glows=new T.BufferGeometry(),pts=new Float32Array(buffer.byteLength/4),colors=new Float32Array(pts.length)
  glows.setAttribute('position',new T.Float32BufferAttribute(pts,3));glows.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const dots=new T.Points(glows,new T.PointsMaterial({vertexColors:true,size:.091,transparent:true,depthWrite:false}))
  dots.frustumCulled=false;scene.add(dots)
  const particles=[]
  function burst(o,type){
    const color=type==='water'||type==='bite'||type==='cast'?0x72e6ff:type==='till'?0xa65e34:type==='plant'?0x9ddc34:0xffe14a
    const fx=createVFXDescriptor({kind:'burst',trigger:type,durationSeconds:.58,payload:{count:cameraState.scale<.8?12:21}})
    for(let i=0;i<fx.payload.count;i++)particles.push({x:o.x,y:(o.y??floor(o.x,o.z))+.4,z:o.z,
      vx:(rnd()-.5)*3,vy:rnd()*2.9+1,vz:(rnd()-.5)*3,c:new T.Color(color),life:fx.durationSeconds+rnd()*.3})
    if(particles.length>80)particles.splice(0,particles.length-80)
  }
  const cameraTarget=vec(),camPos=vec(),focus=vec()
  const cameraState={angle:0,zoom:1,scale:1,quality:'auto',reduced:false}
  const renderStats={samples:0,frames:0,ratio:0,low:0,high:0}
  let festival=false,frameTime=0,prevSteps=0,t=0,mix=0,active=false,gesture=0
  function resize(){
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h;camera.updateProjectionMatrix()
    const dpr=Math.min(devicePixelRatio,1.7,Math.sqrt(2050000/(w*h)))
    renderer.setPixelRatio(dpr*cameraState.scale);renderer.setSize(w,h,false)
    const compact=cameraState.scale<.8
    press.resize(w,h,compact)
    const form=profile.forms[compact?1:0]
    for(const {m,total} of foliage)m.count=Math.ceil(total*form.metadata.density)
    clouds.forEach((m,i)=>m.visible=i<clouds.length*form.metadata.sky)
    renderer.shadowMap.autoUpdate=!compact
    renderer.shadowMap.needsUpdate=true
    Object.assign(renderStats,{ratio:renderer.getPixelRatio(),width:canvas.width,height:canvas.height,detail:form.id})
  }
  function quality(mode){
    cameraState.quality=mode;cameraState.scale=mode==='low'?.7:1
    renderStats.low=renderStats.high=0;resize()
  }
  function adapt(dt){
    if(cameraState.quality!=='auto'||dt<=0)return
    dt=Math.min(.5,dt)
    frameTime+=dt;renderStats.samples++
    if(frameTime>2){
      const rate=renderStats.samples/frameTime;renderStats.fps=+rate.toFixed(1)
      renderStats.low=rate<30?renderStats.low+1:0
      renderStats.high=rate>53?renderStats.high+1:0
      if(renderStats.low>=2&&cameraState.scale>.7||renderStats.high>=4&&cameraState.scale<1){
        cameraState.scale=Math.min(1,Math.max(.7,cameraState.scale+(rate<30?-.15:.15)))
        renderStats.low=renderStats.high=0;resize()
      }
      frameTime=renderStats.samples=0
    }
  }
  addEventListener('resize',resize);resize()
  function draw(s,mode,delta,events){
    const reduced=cameraState.reduced,dt=Math.min(delta,.12)
    adapt(delta);renderStats.frames++
    if(!reduced)t+=dt
    env.t.value=t;breeze.value=t
    const menu=mode==='menu',ending=mode==='ending'
    if(ending&&events.length)festival=events.some(e=>e.type==='festival')
    const aim=s.lit?.74:0
    env.night.value+=(aim-env.night.value)*(reduced?1:Math.min(dt*.75,1))
    sun.intensity=key.intensity-env.night.value*1.12
    sky.intensity=fill.intensity-env.night.value*.42
    const near=nearest(s,map)
    for(let i=0;i<fields.length;i++){
      const b=s.beds[i],[base,crop]=fields[i]
      base.geometry=assets.bed[b.stage===0?0:b.stage>=3?3:b.stage]
      crop.visible=b.stage>=2
      if(crop.visible){
        crop.geometry=assets.crop[b.crop]
        crop.scale.setScalar(b.stage===2?.23:b.stage===4?1:.29+.52*(1-b.wait/seconds[b.crop]))
        crop.rotation.z=.04*sin(t*2+i)
      }
    }
    trees.forEach(([trunk,nuts],i)=>nuts.visible=!s.palm[i]&&trunk.visible)
    stacks.forEach((m,i)=>{m.visible=!s.shell[i+3];m.rotation.y=.15*sin(t+i)+i})
    string.visible=s.meals>1
    for(const [i,f] of flags.entries()){f.visible=string.visible;f.rotation.x=.11*sin(3*t+i*.4)}
    for(let f of border)f.visible=s.meals>2
    for(let f of [...lamps,...blooms])f.visible=s.meals>3
    beacon.visible=s.lit
    const target=s.lit?13.6:18.4
    boat.position.x+=(target-boat.position.x)*(reduced?1:Math.min(1,dt*1.06))
    boat.position.z+=((s.lit?-.52:-5)-boat.position.z)*(reduced?1:Math.min(1,dt*1.06))
    boat.position.y=.075+.081*sin(t*1.62);boat.rotation.z=.047*sin(t*1.12)
    env.eye.value.set(boat.position.x,boat.position.z)
    float.visible=!!s.cast;float.position.y=s.cast>=1.6&&s.cast<=2.95?.035+.065*sin(t*20):.225+.04*sin(t*3)
    gulls.forEach((m,i)=>{let a=t*.104+i*.46
      m.position.set(cos(a)*20,6+i*.45+.5*sin(3*a),sin(a)*13-12);m.rotation.y=-a;m.rotation.z=.18*sin(t*3+i)})
    clouds.forEach((m,i)=>m.position.y+=sin(t*.4+i)*dt*.044)
    const y=floor(s.x,s.z),walking=Math.abs(s.steps-prevSteps)>.001
    farmer.position.set(s.x,y+.04,s.z);farmer.rotation.y=menu?0:s.angle
    const swing=walking?sin(s.steps*4.4):0
    prevSteps=s.steps;body.position.y=.041*Math.abs(swing)+.013*sin(t*2.35)
    for(const e of events)if(!['info','miss','ripe'].includes(e.type)){
      gesture=.39
      if(!reduced&&e.type!=='water')burst(e.type==='bite'||e.type==='cast'?float.position:near||s,e.type)
    }
    gesture=Math.max(0,gesture-dt)
    limbs.forEach(([leg,arm],i)=>{
      leg.rotation.x=(i?1:-1)*swing*.68
      arm.rotation.x=-leg.rotation.x-.98*sin(gesture*8)-(s.cast?.99:0)
    })
    animate({s,near,events,t,dt,reduced,walking,menu,ending,swing,float,fields})
    shadow.position.set(s.x,y+.046,s.z)
    ring.visible=!!near&&!menu&&!ending
    if(near){
      ring.position.set(near.x,near.y+(near.kind==='plot'?.19:.09),near.z)
      ring.scale.setScalar((near.kind==='plot'?.91:.68)+sin(t*4)*.029)
    }
    const pos=glows.attributes.position,col=glows.attributes.color
    let count=0
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i]
      if((p.life-=dt)<0){particles.splice(i,1);continue}
      p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=dt*p.vy;p.vy-=dt*5
      pos.setXYZ(count,p.x,p.y,p.z);col.setXYZ(count++,p.c.r,p.c.g,p.c.b)
    }
    glows.setDrawRange(0,count);pos.needsUpdate=col.needsUpdate=true
    const {angle:a,zoom}=cameraState,portrait=camera.aspect<.94
    if(menu){
      const offset=reduced?0:.6*sin(t*.14)
      camPos.set(portrait?6:5.6+offset,portrait?14:9,portrait?29:22)
      cameraTarget.set(portrait?0:-4.2,portrait?4.7:2.6,0)
    }else if(ending&&festival){
      camPos.set(-4.86,portrait?4.15:3.26,portrait?3.9:2.48)
      cameraTarget.set(-6.66,1.81,-1.51)
    }else if(ending){
      camPos.set(portrait?22:20,portrait?12:7.6,portrait?22:12);cameraTarget.set(9,4,-3)
    }else{
      const l=(portrait?10.5:8.4)*zoom
      const shoulder=portrait?.52:2.6
      camPos.set(s.x+sin(a)*l+cos(a)*shoulder,y+l*(portrait?.65:.54),s.z+cos(a)*l-sin(a)*shoulder)
      const lead=portrait?1.5:2.25,side=portrait?.56:1.62
      cameraTarget.set(s.x-sin(a)*lead+cos(a)*side,y+(portrait?.85:1.98),s.z-cos(a)*lead-sin(a)*side)
    }
    const alpha=!active||reduced?1:1-Math.exp(-dt*(menu||ending?2.65:5.7))
    camera.position.lerp(camPos,alpha);focus.lerp(cameraTarget,alpha)
    camera.lookAt(focus);active=true
    crown.visible=beam.visible=beacon.visible=s.lit&&light.visible
    crown.position.copy(beacon.position).addScaledVector(vec().subVectors(camera.position,beacon.position).normalize(),.86)
    beam.rotation.y=1.29+.97*sin(t*.72)
    beam.rotation.x=.11
    if(!renderer.shadowMap.autoUpdate&&(renderStats.frames%4===0||events.length))renderer.shadowMap.needsUpdate=true
    camera.updateMatrixWorld()
    ink.dusk.value=env.night.value
    if(menu||ending)ink.subject.value.set(0,0,0)
    else ink.subject.value.copy(farmer.position).add(vec(0,.95,0)).applyMatrix4(camera.matrixWorldInverse).multiplyScalar(-1)
    press.draw(scene)
    renderStats.calls=renderer.info.render.calls;renderStats.triangles=renderer.info.render.triangles
  }
  function project(o,dy=0){
    const p=vec(o.x,(o.y??floor(o.x,o.z))+dy,o.z).project(camera)
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  const picker=new T.Raycaster()
  function hit(x,y){
    picker.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-2*y/innerHeight),camera)
    return picker.ray.intersectPlane(new T.Plane(vec(0,1,0),-.74),vec())
  }
  return {draw,hit,project,cameraState,quality,renderStats,resize}
}
