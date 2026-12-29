import {plantDraws} from './plant-draw.js'
import {chartLandmarks} from './chart.js'
import {plantIsland} from './landscape.js'
import {composeLens,smooth,clearGround} from './lens.js'
import {sightlines} from './sightline.js'
import {frameBudget,orbitPoint} from './cadence.js'
import {instanceWindow,visibleSphere,splitWindow} from './visibility.js'
import {feedback} from './feedback.js'
import {makeActing} from './acting.js'
import {printingPress,drawingMaterial} from './paper.js'
import {createObjectFidelityProfile,describeSceneLights,latticeHash} from './vendor/services.js'
import * as T from './vendor/view.js'
import {library} from './geometry.js'
import {shore} from './coast.js'
import {random,ground,radius,floor,pickIsland} from './world.js'
import {nearest} from './game.js'
const {sin,cos,PI}=Math,vec=(...v)=>new T.Vector3(...v)
function disk(scene,color,ring=false){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)}},
    vertexShader:`varying vec2 v;void main(){
      v=uv;vec4 pos=vec4(position,1.);
      #ifdef USE_INSTANCING
        pos=instanceMatrix*pos;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*pos;
    }`,
    fragmentShader:'uniform vec3 tint;varying vec2 v;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(tint,'+(ring?'smoothstep(.88,.915,d)*(1.-smoothstep(.955,.99,d))':'.31*(1.-smoothstep(.1,1.,d))')+');}'
  }))
  mesh.rotation.x=-PI/2;scene.add(mesh)
  return mesh
}
// Keep the island depth in the sun map. A separate scene draws the farmer
// and held tools into a 4.8 m square with the same texel density and bias.
// Full quality retains the original wide penumbra for the entire scene.
function walkingLight(renderer,farmer,sun,ink){
  const eye=new T.OrthographicCamera(-2.4,2.4,2.4,-2.4,.1,10.1)
  const actors=new T.Scene()
  actors.name='island-actor-shadow'
  actors.matrixWorldAutoUpdate=false
  const offset=sun.position.clone().normalize().multiplyScalar(5)
  const pivot=vec(),depth=new T.DepthTexture(128,128)
  depth.minFilter=depth.magFilter=T.LinearFilter
  depth.compareFunction=renderer.getContext().LEQUAL
  const tile=new T.WebGLRenderTarget(128,128,{depthTexture:depth})
  // Bind a depth texture even if the first frame uses the full shadow map.
  renderer.initRenderTarget(tile)
  ink.actorDepth.value=depth
  const surface=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const cast=[]
  farmer.traverse(m=>{
    if(!m.castShadow)return
    // Share the authoritative transform and geometry. The shadow scene
    // never updates the island or makes its own animation decisions.
    const shade=new T.Mesh(m.geometry,surface)
    shade.matrixAutoUpdate=shade.matrixWorldAutoUpdate=false
    shade.matrixWorld=m.matrixWorld
    actors.add(shade)
    cast.push({m,shade})
  })
  function enable(local){
    ink.localShade.value=local
    for(const {m} of cast)m.castShadow=!local
  }
  function draw(){
    pivot.copy(farmer.position);pivot.y+=.95
    eye.position.copy(pivot).add(offset)
    eye.lookAt(pivot)
    farmer.updateWorldMatrix(true,true)
    for(const {m,shade} of cast){
      shade.geometry=m.geometry
      shade.visible=m.visible
      for(let p=m.parent;p&&shade.visible;p=p.parent)shade.visible=p.visible
    }
    const pending=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    try{
      renderer.setRenderTarget(tile)
      renderer.render(actors,eye)
    }finally{renderer.shadowMap.needsUpdate=pending}
    ink.actorLight.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    ink.actorDepth.value=tile.depthTexture
  }
  return {enable,draw}
}

export async function createView(game,canvas,source,initialQuality='auto'){
  const {engine,map}=game
  const touch=matchMedia('(pointer:coarse)').matches||
    navigator.maxTouchPoints>0&&matchMedia('(hover:none)').matches
  const {book}=game
  const budget=frameBudget(touch,book.performance.targets,book.performance.pressure,book.antialiasing)
  const {assets,mesh,batch,breeze,ink,detail,geometryFor}=await library(engine,source)
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const rig=book.camera.lens
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(rig.fov,1,rig.near,rig.far)
  const visible=visibleSphere(camera)
  const {occlusion,architecture,reveal,illustration}=book
  const press=printingPress(renderer,camera,illustration)
  ink.finish.value.set(illustration.wax,reveal.stroke,0)
  ink.ranges.value.set(...reveal.bands.slice(0,3))
  ink.wash.value.set(reveal.bands[3],reveal.bands[4],0)
  const frame=composeLens(book,map.terrain.width??26)
  // Depth casters share a fixed world-space sun. The camera, UI, sky,
  // grain, glints and shader wind do not move this shadow camera.
  renderer.shadowMap.autoUpdate=false
  let shadowTime=0,shadowMode='',shadowTail=0,wasWalking=false,shadowVersion=-1,shadowYaw
  const env=shore(scene,map,ink)
  scene.fog=new T.Fog(0xffd8ac,24,106)
  const [key,fill]=describeSceneLights([{id:'sun',intensity:2.36,color:'#ffe1ab',position:[-10,14,-8],castsShadow:true},
    {id:'sky',kind:'hemisphere',color:'#fffaff',intensity:1.96,metadata:{ground:'#ffbd98'}}])
  const sun=new T.DirectionalLight(key.color,key.intensity)
  sun.position.set(...key.position).normalize().multiplyScalar(86)
  const sky=new T.HemisphereLight(fill.color,fill.metadata.ground,fill.intensity)
  // Layer one contains the reusable backdrop. Lights illuminate both.
  camera.layers.enable(1);sun.layers.enable(1);sky.layers.enable(1)
  scene.add(sun,sky)
  sun.castShadow=key.castsShadow
  Object.assign(sun.shadow.camera,{left:-54,right:54,top:54,bottom:-54,near:.1,far:148})
  sun.shadow.mapSize.setScalar(touch?1024:2048);sun.shadow.normalBias=.039;sun.shadow.bias=-.00014
  const rnd=random(7284)
  function place(type,x,y,z,v=0,scale=1,angle=0,parent=scene){
    const m=mesh(type,v)
    if(['palm','coconuts','cottage','lighthouse','bed','cloud','pier','pot','table','oil','garland','flowers'].includes(type))m.layers.set(1)
    m.castShadow=m.receiveShadow=!['cloud','gull','shell','coconuts'].includes(type)
    m.position.set(x,y,z);m.rotation.y=angle;m.scale.setScalar(scale)
    parent.add(m);return m
  }
  // All fixed, feathered contact marks share one instanced draw. Keep
  // the animated boot contact independent of the retained background.
  const shadow=disk(scene,0x472b37)
  const marks=new T.InstancedMesh(shadow.geometry,shadow.material,map.palms.length+2)
  marks.layers.set(1);scene.add(marks)
  let nextMark=0
  function shade(x,y,z,w,d){
    shadow.position.set(x,y+.022,z);shadow.scale.set(w,d,1)
    shadow.updateMatrix();marks.setMatrixAt(nextMark++,shadow.matrix)
  }
  const cabin=map.anchors.cottage,tower=map.anchors.tower
  const house=place('cottage',cabin.x,cabin.y,cabin.z)
  const windmill=map.landscape.sites.find(p=>p.kind==='mill')
  const light=place('lighthouse',tower.x,tower.y,tower.z)
  shade(cabin.x,cabin.y,cabin.z,3.65,3);shade(tower.x,tower.y,tower.z,2.8,2.51)
  const pier=place('pier',9.25,.63,1.5)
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
    return place('cloud',sin(a)*(64+rnd()*28),10+rnd()*12,cos(a)*(67+rnd()*18),i,.63+rnd()*.84,a)
  })
  const grass=[],flowers=[],road=[],border=[]
  for(let i=0;i<980;i++){
    const x=rnd()*24-12,z=rnd()*20-10,r=radius(x,z)
    if(r>.775||Math.abs(x)<4.3&&z<5.7&&z> -1.7||Math.abs(x-5.55)<1||
      Math.abs(x+5.6)<1.36||Math.abs(z-1.5)<1.31&&x>3.9||Math.abs(z-5.34)<.85)continue
    const p={x,y:ground(x,z)-.016,z,v:i,scale:.45+rnd()*.69,angle:rnd()*6.28}
    if(latticeHash([Math.round(x*10),Math.round(z*10)],7284)%11===0)flowers.push(p);else grass.push(p)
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
  const foliage=batch(scene,'grass',grass,false)
  // These are the non-casting garden flowers. Choose a shared petal
  // surface per planting only when even the widest petal is minified.
  const gardenFlowers=batch(scene,'flowers',flowers,false).map(row=>{
    const {m,total}=row,far=new T.InstancedMesh(geometryFor(m.geometry,'far'),m.material,total)
    far.layers.mask=m.layers.mask;far.receiveShadow=m.receiveShadow
    scene.add(far)
    return splitWindow(row,far,.18,[geometryFor(m.geometry,true),far.geometry])
  })
  const profile=createObjectFidelityProfile({id:'coastal-detail',forms:[
    {id:'full',qualities:['high'],metadata:{density:1,sky:1}},
    {id:'compact',qualities:['low'],metadata:{density:.34,sky:.54}}]})
  const plants=foliage.map(instanceWindow),stones=batch(scene,'step',road,false).map(instanceWindow)
  const wild=plantIsland({map,book,scene,batch,place,geometryFor,touch})
  const roots=trees.flat()
  const miniature=book.performance.miniature
  const landmarks=[house,light,boat,...stacks,...scene.children.filter(m=>m.geometry===assets.mill[0])]
    .map(m=>[m,m.geometry,geometryFor(m.geometry,true),geometryFor(m.geometry,'far'),
      stacks.includes(m)?miniature.garden:miniature.landmark])
  const props=[pier,...scene.children.filter(o=>o.geometry===assets.stall[0])]
    .map(o=>[o,o.geometry,geometryFor(o.geometry,true),geometryFor(o.geometry,'far')])
  // Some distant silhouettes reuse the compact mesh. Keep the distance
  // band independent of geometry identity, including across quality changes.
  const silhouette=roots.map(m=>({m,fine:m.geometry,coarse:geometryFor(m.geometry,true),
    far:geometryFor(m.geometry,'far'),chart:geometryFor(m.geometry,'miniature'),distant:false}))
  const lastView=new T.Matrix4()
  let density=1,cloudLimit=clouds.length,frustumDirty=true,walkingDetail=false
  // The pose solver owns one logical base per plot. Present like bases in
  // a single batch. Repack changed slots only, never the simulation's plots.
  const fields=map.plots.map(o=>{
    const anchor=mesh('bed')
    anchor.position.set(o.x,o.y,o.z);anchor.updateMatrix()
    return [anchor,place('crop',o.x,o.y+.104,o.z)]
  })
  const patches=assets.bed.map(g=>{
    const m=new T.InstancedMesh(g,fields[0][0].material,fields.length)
    m.castShadow=m.receiveShadow=true;m.layers.set(1)
    m.frustumCulled=false // clipPatches owns the visible set
    scene.add(m)
    return m
  })
  const soil=patches.map(m=>[m,m.geometry,geometryFor(m.geometry,true),geometryFor(m.geometry,'far')])
  const stages=new Int8Array(fields.length).fill(-1)
  const slots=patches.map(()=>new Int16Array(fields.length).fill(-1))
  function updatePatches(){
    for(let i=0;i<fields.length;i++){
      const k=assets.bed.indexOf(fields[i][0].geometry)
      if(stages[i]!==k){
        stages[i]=k
        renderer.shadowMap.needsUpdate=true
      }
    }
  }
  // Keep every caster during a sun capture, then restore the camera
  // window on the next draw. Beds are axis aligned and unit scale.
  function clipPatches(visible,sunPass){
    for(let k=0;k<patches.length;k++){
      const m=patches[k],order=slots[k],box=m.geometry.boundingBox
      let end=0,dirty=false
      for(let i=0;i<fields.length;i++){
        if(stages[i]!==k)continue
        const base=fields[i][0]
        if(!sunPass&&visible.boxAt(box,base.position)<0)continue
        if(order[end]!==i){
          order[end]=i
          m.setMatrixAt(end,base.matrix);dirty=true
        }
        end++
      }
      m.visible=end>0;m.count=end
      if(dirty){
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0,end*16)
        m.instanceMatrix.needsUpdate=true
      }
    }
  }
  const farmer=new T.Group(),body=place(game.actor.creatureId,0,0,0,0,1,0,farmer)
  const limbs=[-1,1].map(s=>[place('leg',s*.146,.421,0,0,1,0,farmer),place('arm',s*.329,.891,0,0,1,0,farmer)])
  const animate=makeActing({place,scene,farmer,body,limbs,vec,assets,cabin})
  // The figure uses the same depth test as every other opaque mesh.
  const figure=drawingMaterial(ink,'closed')
  farmer.traverse(m=>{if(m.isMesh)m.material=figure})
  farmer.name=game.actor.id;scene.add(farmer)
  // Bind animated props once, before the first detail switch. Keep the
  // scene graph, action transforms and materials intact.
  const stamps=new Map(),smallParts=[]
  for(const type of ['step','gull','sign','sails','leg','arm','forearm']){
    for(const fine of assets[type])stamps.set(fine,{fine,coarse:geometryFor(fine,true),
      far:geometryFor(fine,'far'),actor:['leg','arm','forearm'].includes(type)})
  }
  scene.traverse(m=>{
    const variant=stamps.get(m.geometry)
    if(variant)smallParts.push({m,...variant})
  })
  const clearView=sightlines(scene,ink,occlusion,architecture)
  const groupChart=chartLandmarks(scene,assets,geometryFor)
  const planted=drawingMaterial(ink,'canopy')
  planted.defines.PLANTED=1
  const garden=plantDraws(scene,[...roots,...border],planted)
  const walkingSun=walkingLight(renderer,farmer,sun,ink)
  const distantBody=geometryFor(assets.farmer[0],'far')
  const travelBody=geometryFor(assets.farmer[0],true)
  shadow.scale.set(.59,.49,1)
  const ring=disk(scene,0xffef89,true)
  const drawSize={height:1}
  const effects=feedback(scene,drawSize,cabin,stacks,float)
  const glints=lamps.map(l=>{
    const light=disk(scene,0xffb93b)
    light.position.copy(l.position);light.position.z-=.46;light.position.y=.649
    light.scale.set(1.26,.71,1);light.material.blending=T.AdditiveBlending
    return light
  })
  const baseEye=vec(),cameraTarget=vec(),camPos=vec(),focus=vec(),eyeDirection=vec()
  const cameraState={angle:0,zoom:1,scale:1,quality:'auto',reduced:false}
  const renderStats={frames:0,resizes:0,ratio:0,target:budget.target}
  let priorAngle,priorZoom,priorX,priorZ,orbiting=false,zooming=false,pivotX=0,pivotZ=0
  let festival=false,prevSteps=0,t=0,active=false,soak=2,castHold=0
  let pendingSize=false,lastWidth,lastHeight,lastDpr,lastTier,lastQuality
  function resize(){
    pendingSize=false
    const w=innerWidth,h=innerHeight,dpr=devicePixelRatio
    if(w===lastWidth&&h===lastHeight&&dpr===lastDpr&&lastTier===budget.scale&&lastQuality===cameraState.quality)return
    lastWidth=w;lastHeight=h;lastDpr=dpr;lastTier=budget.scale;lastQuality=cameraState.quality
    renderStats.resizes++
    camera.aspect=w/h;camera.updateProjectionMatrix()
    const {ratio,worldWidth,worldHeight,samples}=budget.size(w,h,dpr)
    cameraState.scale=budget.scale
    if(renderer.getPixelRatio()!==ratio||canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
      renderer.setDrawingBufferSize(w,h,ratio)
    const compact=budget.compact
    const refresh=renderStats.detail!==profile.forms[compact?1:0].id||ink.localShade.value!==(cameraState.quality!=='high')
    walkingSun.enable(cameraState.quality!=='high')
    if(refresh){detail(scene,compact);env.detail(compact)}
    env.lean.value=compact?1:0
    drawSize.height=worldHeight
    ink.fastShadow.value=budget.scale<.9
    press.resize(w,h,worldWidth,worldHeight,samples,cameraState.quality==='low'?book.antialiasing:null)
    Object.assign(renderStats,{worldWidth,worldHeight,samples})
    const form=profile.forms[compact?1:0]
    density=form.metadata.density;frustumDirty=true
    cloudLimit=clouds.length*(budget.scale<=.5?.39:form.metadata.sky)
    // Neither the output size nor an offscreen scale change moves the sun.
    if(refresh)renderer.shadowMap.needsUpdate=true
    Object.assign(renderStats,{ratio:renderer.getPixelRatio(),width:canvas.width,height:canvas.height,detail:form.id})
  }
  function quality(mode){
    cameraState.quality=mode
    budget.reset(mode);resize()
  }
  // Set up just the selected profile and upload the shared stock before
  // the title draw warms the garden and the final paper pass.
  renderer.initTexture(ink.wax.value)
  quality(initialQuality)
  // Browser bars and rotation can publish a burst of intermediate sizes.
  // Allocate once at draw time, including a paused backdrop repaint.
  addEventListener('resize',()=>{pendingSize=true})
  function draw(s,mode,delta,events,near=nearest(s,map),a=cameraState.angle){
    const reduced=cameraState.reduced,dt=Math.min(delta,.12)
    if(budget.sample(delta,renderStats)||pendingSize||lastDpr!==devicePixelRatio)resize()
    renderStats.frames++
    if(!reduced)t+=dt
    env.t.value=t;breeze.value=t
    const menu=mode==='menu',ending=mode==='ending'
    if(ending&&events.length)festival=events.some(e=>e.type==='festival')
    const aim=s.lit?.74:0
    env.night.value+=(aim-env.night.value)*(reduced?1:Math.min(dt*.75,1))
    sun.intensity=key.intensity-env.night.value*1.12
    sky.intensity=fill.intensity-env.night.value*.42
    let growing=false
    for(let i=0;i<fields.length;i++){
      const b=s.beds[i],[base,crop]=fields[i]
      if(b.stage===3)growing=true
      base.geometry=assets.bed[Math.min(3,b.stage)]
      crop.visible=b.stage>=2
      if(crop.visible){
        crop.geometry=assets.crop[b.crop]
        crop.scale.setScalar(1)
      }
    }
    trees.forEach(([trunk,nuts],i)=>nuts.visible=!s.palm[i]&&trunk.visible)
    stacks.forEach((m,i)=>{m.visible=!s.shell[i+3];m.rotation.y=.15*sin(t+i)+i})
    string.visible=s.meals>1
    for(let i=0;i<flags.length;i++){
      const f=flags[i]
      f.visible=string.visible
      if(f.visible)f.rotation.x=.11*sin(3*t+i*.4)
    }
    for(let f of border)f.visible=s.meals>2
    for(let i=0;i<lamps.length;i++)lamps[i].visible=blooms[i].visible=glints[i].visible=s.meals>3
    beacon.visible=s.lit
    const target=s.lit?14.9:18.4
    boat.position.x+=(target-boat.position.x)*(reduced?1:Math.min(1,dt*1.06))
    boat.position.z+=((s.lit?-.75:-5)-boat.position.z)*(reduced?1:Math.min(1,dt*1.06))
    boat.position.y=.075+.081*sin(t*1.62);boat.rotation.z=.047*sin(t*1.12)
    env.eye.value.set(boat.position.x,boat.position.z)
    env.wakePower.value=reduced?0:Math.min(1,Math.abs(target-boat.position.x)*1.65)
    env.lamps.value=s.meals>3?1:0
    env.lineOut.value=s.cast?1:0
    env.sun.value.set(menu?-.21:.032,menu?.096:.083,-1).normalize()
    float.visible=!!s.cast;float.position.y=s.cast>=1.6&&s.cast<=2.95?-.106+.036*sin(t*20):.014+.029*sin(t*3)
    gulls.forEach((m,i)=>{let a=t*.104+i*.46
      m.position.set(cos(a)*20,6+i*.45+.5*sin(3*a),sin(a)*13-12);m.rotation.y=-a;m.rotation.z=.18*sin(t*3+i)})
    if(!reduced)clouds.forEach((m,i)=>m.position.x+=cos(t*.132+i*.91)*dt*.39)
    const y=floor(s.x,s.z),walking=Math.abs(s.steps-prevSteps)>.001
    farmer.position.set(s.x,y+.04,s.z);farmer.rotation.y=menu?0:s.angle
    const swing=walking?sin(s.steps*4.4):0
    prevSteps=s.steps;body.position.y=.041*Math.abs(swing)+.013*sin(t*2.35)
    for(const event of events)if(event.type==='water'&&near?.kind==='plot'){
      ink.soil.value.set(near.x,near.z,0)
      soak=0
    }
    soak=reduced||menu?2:soak+dt
    ink.soil.value.z=soak
    animate({s,near,events,t,dt,reduced,walking,menu,ending,swing,float,fields})
    updatePatches()
    shadow.position.set(s.x,farmer.position.y+.006,s.z)
    ring.visible=!!near&&!menu&&!ending&&!s.cast
    if(near){
      ring.position.set(near.x,near.y+(near.kind==='plot'?.19:.09),near.z)
      ring.scale.setScalar((near.kind==='plot'?.91:.68)+sin(t*4)*.029)
    }
    effects({s,dt,t,near,events,eco:budget.compact,reduced})
    castHold=s.cast?book.cinematic.castingHold:walking||menu?0:Math.max(0,castHold-dt)
    const {zoom}=cameraState,portrait=camera.aspect<.94
    const lens=frame({cs:cameraState,aspect:camera.aspect,menu,delta,s,y,a,eye:camPos,target:cameraTarget,t})
    if(ending&&festival){
      camPos.set(-7.7,portrait?3.24:2.68,portrait?3.38:1.75)
      cameraTarget.set(-6.88,1.73,-1.51)
    }else if(ending){
      camPos.set(portrait?22:20,portrait?12:7.6,portrait?22:12);cameraTarget.set(9,4,-3)
    }else if(castHold>0){
      // Keep the bite legible above the packet strip at every normal zoom.
      const center=(s.x+float.position.x)*.5
      camPos.set(center-.53,portrait?5.1:3.94,portrait?11.3:8.27)
      cameraTarget.set(center,.49,1.47)
    }
    // The rotation centre migrates from the farmer to the chart origin.
    // Integrate it with the same damping as the view, so switching framing
    // during a turn never cuts the boom across a chord of the orbit.
    const orbit=mode==='play'&&!castHold&&!lens.flight
    camera.position.copy(baseEye)
    if(orbit&&orbiting&&a!==priorAngle){
      const c=cos(a-priorAngle),d=sin(a-priorAngle)
      orbitPoint(camera.position,pivotX,pivotZ,c,d)
      orbitPoint(focus,pivotX,pivotZ,c,d)
    }
    orbiting=orbit
    // Follow travel promptly without bouncing up every step of the
    // porch or pitching the lens on a change in ground height.
    const snap=!active||reduced||lens.skip||lens.flight
    const span=Math.min(delta,.25)
    const closeOrbit=orbit&&zoom<book.camera.stops[2]
    const alpha=snap?1:1-Math.exp(-span*(menu||ending?2.65:closeOrbit?9.4:5.7))
    pivotX+=(s.x*(1-lens.map)-pivotX)*alpha
    pivotZ+=(s.z*(1-lens.map)-pivotZ)*alpha
    const lift=closeOrbit&&!snap&&!zooming&&zoom===priorZoom?1-Math.exp(-span*5.7):alpha
    // Apply the hill correction before interpolating towards the desired pose.
    // Otherwise a lifted lens continually eases back into the hill.
    const follow=mode==='play'&&!castHold
    if(follow)clearGround(camPos,s,y,ground)
    const eyeY=camera.position.y,focusY=focus.y
    camera.position.lerp(camPos,alpha);focus.lerp(cameraTarget,alpha)
    camera.position.y=eyeY+(camPos.y-eyeY)*lift
    focus.y=focusY+(cameraTarget.y-focusY)*lift
    const settled=camera.position.distanceToSquared(camPos)<1e-9&&focus.distanceToSquared(cameraTarget)<1e-9
    if(settled){camera.position.copy(camPos);focus.copy(cameraTarget)}
    // Clear hilltops on a descending approach, without lifting the subject.
    if(follow&&!settled)clearGround(camera.position,s,y,ground)
    baseEye.copy(camera.position);active=true
    const distanceToEye=camera.position.distanceTo(focus)
    const overview=smooth(30,100,distanceToEye)
    scene.fog.near=19+distanceToEye*.87
    scene.fog.far=scene.fog.near+68+overview*210
    const [nearRing,middleRing,horizon]=book.performance.rings
    wild.animate(t,s,reduced,distanceToEye)
    for(let i=0;i<clouds.length;i++)
      clouds[i].visible=i<cloudLimit&&distanceToEye<horizon
    // Shrink the watercolor cloud edges through the ascent, before
    // their distribution around the distant horizon can become visible.
    const cloudScale=1-smooth(middleRing,horizon,distanceToEye)
    for(const m of clouds){
      m.userData.span??=m.scale.x
      m.scale.setScalar(m.userData.span*cloudScale)
    }
    const small=budget.compact&&budget.scale<=.56
    const ringDistance=small?miniature.palms:budget.compact?nearRing:middleRing
    for(const row of silhouette){
      const limit=ringDistance*(row.distant?.94:1.06)
      row.distant=row.m.position.distanceToSquared(camera.position)>limit*limit
      const radius=miniature.grove*(row.m.geometry===row.chart?.93:1.07)
      row.m.geometry=row.distant?(budget.compact&&distanceToEye>radius?row.chart:row.far):budget.compact?row.coarse:row.fine
    }
    // The original silhouette remains available throughout a cottage
    // opening or a cast. Never change the position, hit area or hinge.
    for(const [m,full,lean,small,range] of landmarks){
      const radius=range*(m.geometry===small?.94:1.06)
      const d=m.position.distanceToSquared(camera.position)
      const model=budget.compact&&d>radius*radius&&!(m===house&&ink.house.value.y<.9999)&&!(m===boat&&castHold)
      m.geometry=model?small:budget.compact||d>middleRing*middleRing?lean:full
    }
    // A map stamp still represents each bed's actual growing stage.
    // Use a distance band, so hovering at an edge cannot toggle details.
    for(const [m,full,lean,stamp] of props){
      const radius=(budget.compact?22:38)+(m.geometry===stamp?0:3)
      m.geometry=m.position.distanceToSquared(camera.position)>radius*radius?stamp:budget.compact?lean:full
    }
    const soilRange=camera.position.lengthSq()
    for(const [m,full,lean,stamp] of soil){
      const radius=(budget.compact?miniature.garden:40)+(m.geometry===stamp?0:4)
      m.geometry=soilRange>radius*radius?stamp:budget.compact?lean:full
    }
    // At a glance use the same figure with less tessellation. The
    // hat seams and close silhouette return before the face fills the lens.
    walkingDetail=budget.compact&&distanceToEye>(walkingDetail?7.7:8.6)
    const actorRange=budget.compact?miniature.actor:54
    body.geometry=distanceToEye>(body.geometry===distantBody?actorRange*.89:actorRange)
      ?distantBody:walkingDetail?travelBody:assets.farmer[0]
    for(const {m,fine,coarse,far,actor} of smallParts){
      const range=actor?miniature.actor:miniature.landmark
      m.geometry=budget.compact&&distanceToEye>range*(m.geometry===far?.89:1)?far:budget.compact?coarse:fine
    }
    ink.finish.value.z=overview
    renderStats.distance=distanceToEye
    shadowTime+=Math.max(0,delta)
    const local=ink.localShade.value
    const changed=events.some(e=>e.type!=='discover')||mode!==shadowMode||s.revision!==shadowVersion
    const dirty=changed||wasWalking!==walking
    const moving=walking||s.cast||shadowTail>0||Math.abs(target-boat.position.x)>.045
    if(events.length&&changed)shadowTail=1.25
    const settle=shadowTail>0&&shadowTail<=dt
    shadowTail=Math.max(0,shadowTail-dt)
    // Boat bob and crop sway are independent of camera and walker speed.
    // The sun is fixed. Refresh static depth for actual cutovers, crop
    // growth and the approaching hull. Wind and waves are vertex effects.
    const travelingBoat=Math.abs(target-boat.position.x)>.045
    const redraw=local?changed||settle||((growing||travelingBoat)&&shadowTime>=(budget.compact?1.6:.55)):
      dirty||settle||shadowTime>=(moving?1/24:.55)
    if(redraw)renderer.shadowMap.needsUpdate=true
    if(renderer.shadowMap.needsUpdate)shadowTime=0
    renderer.info.reset()
    // Camera yaw alone cannot change a world-space shadow. Sample the
    // resting pose with the island, and explicitly catch a turn
    // against an obstacle even if the boots have not translated.
    renderStats.actorShadow=local&&(renderer.shadowMap.needsUpdate||dirty||walking||
      s.cast>0||shadowTail>0||settle||farmer.rotation.y!==shadowYaw)
    if(renderStats.actorShadow){
      // The 128px actor light sees the body at under 35 pixels across.
      // Omit individual stitches only in this pass, keeping the moving
      // limbs, brim and tools. The colour pass still gets the full pose.
      const present=body.geometry
      if(budget.compact)body.geometry=distantBody
      try{walkingSun.draw()}finally{body.geometry=present}
      shadowYaw=farmer.rotation.y
    }
    shadowMode=mode;wasWalking=walking;shadowVersion=s.revision
    renderStats.shadow=renderer.shadowMap.needsUpdate
    const protect=follow&&!lens.flight&&overview<1
    const aimAt=clearView.adjust(camera.position,focus,farmer.position,delta,protect,reduced,frustumDirty||changed)
    camera.lookAt(aimAt)
    camera.updateMatrixWorld()
    if(!menu&&!ending&&!castHold&&zoom>3.6&&distanceToEye>29){
      const [x,y]=project(s,1.5)
      cameraState.pin={x,y}
    }else cameraState.pin=null
    ink.dusk.value=env.night.value
    const dragged=a!==priorAngle||zoom!==priorZoom||s.x!==priorX||s.z!==priorZ
    const upright=ink.bendCount.value===0
    const recull=renderStats.shadow||frustumDirty||!lastView.equals(camera.matrixWorld)
    if(recull){
      lastView.copy(camera.matrixWorld)
      frustumDirty=renderStats.shadow
      visible.update()
      // The long flat pier's sphere reaches the farm even when none of
      // the planks do. Its factory transform is translation only.
      pier.visible=renderStats.shadow||visible.boxAt(pier.geometry.boundingBox,pier.position)>=0
      clipPatches(visible,renderStats.shadow)
      env.cull(visible,camera.position)
      wild.clip(visible,camera.position,budget.compact,distanceToEye,renderStats.shadow,upright)
      const plantsNear=distanceToEye<book.performance.rings[2]
      for(const cull of plants)cull(visible,plantsNear?density:0)
      const petalRange=small?.155*1.14*drawSize.height*camera.projectionMatrix.elements[5]/
        (2*book.performance.petalPixels):Infinity
      for(const cull of gardenFlowers)
        cull(visible,camera.position,petalRange,Infinity,plantsNear?density:0,false,upright)
      for(const cull of stones)cull(visible)
    }
    // Test the live meshes after the camera, actor and instance windows settle.
    const leaning=clearView.update(camera.position,farmer.position,delta,protect,
      reduced,recull||changed)
    // Revisit the conservative bounds and canopy shader when the last
    // hinge settles, even if the player has stopped moving the camera.
    if(upright!==(ink.bendCount.value===0))frustumDirty=true
    renderStats.houseLean=1-ink.house.value.y
    renderStats.blockers=ink.bendCount.value
    // Lamp, beam and halo ride the same rigid cap as the lantern room.
    const pivot=light.geometry.userData.pivot
    beacon.position.copy(ink.tower.value).multiplyScalar(6.65-pivot).add(light.position)
    beacon.position.y+=pivot
    beam.position.copy(beacon.position)
    crown.visible=beam.visible=beacon.visible=s.lit&&light.visible
    crown.position.copy(beacon.position).addScaledVector(eyeDirection.subVectors(camera.position,beacon.position).normalize(),.86)
    beam.rotation.y=1.29+.97*sin(t*.72)
    beam.rotation.x=.11
    // Include damping after the final wheel event. The lens can still be
    // moving for several presents after a pinch or a map button release.
    if(zoom!==priorZoom&&priorZoom!==undefined)zooming=true
    if(!follow||lens.flight)zooming=false
    const turning=priorAngle!==undefined&&a!==priorAngle
    renderStats.motion=(walking?1:0)|(turning?2:0)|(zooming?4:0)
    if(zooming&&(settled||Math.abs(distanceToEye-camPos.distanceTo(cameraTarget))<.015))zooming=false
    priorAngle=a;priorZoom=zoom;priorX=s.x;priorZ=s.z
    const still=!leaning&&!lens.flight&&budget.scale<=.60&&mode==='play'&&settled&&!walking&&!dragged&&
      !s.cast&&!castHold&&!dirty&&soak>=1.18&&Math.abs(env.night.value-aim)<.003
    const merged=budget.compact&&distanceToEye>=100&&!renderStats.shadow&&!leaning&&!ink.bendCount.value
    const groupPlants=distanceToEye>miniature.palms&&!renderStats.shadow
    if(merged)groupChart(true)
    try{
      if(groupPlants)garden.begin(visible,ink)
      renderStats.retained=press.draw(scene,still?(reduced?30:.20):0,delta)
    }finally{
      if(groupPlants)garden.end()
      if(merged)groupChart(false)
    }
    const {calls,triangles}=renderer.info.render
    const {textures,geometries}=renderer.info.memory
    Object.assign(renderStats,{calls,triangles,textures,geometries})
  }
  function project(o,dy=0){
    const p=vec(o.x,(o.y??floor(o.x,o.z))+dy,o.z).project(camera)
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  const picker=new T.Raycaster(),touchPoint=new T.Vector2()
  function hit(x,y){
    picker.setFromCamera(touchPoint.set(x/innerWidth*2-1,1-2*y/innerHeight),camera)
    return pickIsland(map,picker.ray.origin,picker.ray.direction,game.api.read())
  }
  return {draw,hit,project,cameraState,quality,renderStats,resize}
}
