// Marker and wax for the Nexus seaside provider. The red channel holds bands of
// pigment, green holds broken pencil lines and blue holds fine stock texture.
import * as T from './vendor/view.js'
import {random} from './world.js'
const {sin,cos,PI}=Math
// Alpha is a periodic value-noise lattice for the ocean. Preserve RGB and
// its random sequence. Match the old float hash around the near shoreline.
function lattice(x,y){
  const f=Math.fround,unit=x=>f(x-Math.floor(x))
  let a=unit(f(x*f(.1031))),b=unit(f(y*f(.1031)))
  const k=f(33.33)
  const v=f(f(f(a*f(b+k))+f(b*f(a+k)))+f(a*f(a+k)))
  a=f(a+v);b=f(b+v)
  return Math.round(unit(f(f(a+b)*a))*255)
}
let stock
export function paperStock(){
  if(stock)return stock
  const n=256,bytes=new Uint8Array(n*n*4),rng=random(62814)
  const fields=[4,8,16,32,64,128].map(w=>Float32Array.from({length:w*w},rng))
  function sample(k,x,y){
    const f=fields[k],w=4<<k
    x*=w;y*=w
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
    const q=(i,j)=>f[(j&(w-1))*w+(i&(w-1))]
    return (1-b)*((1-a)*q(i,j)+a*q(i+1,j))+b*((1-a)*q(i,j+1)+a*q(i+1,j+1))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=(x+n*y)*4
    const bend=v+.015*sin(2*PI*u)+.022*(sample(1,u,v)-.5)
    const band=sample(0,u,bend*5),rib=sample(2,u,bend*6)
    const tooth=rng(),scratch=sample(3,u,bend*5+.025*sample(2,u,v))
    bytes[i]=(band*.55+rib*.25+.20*sample(3,u,v))*255
    bytes[i+1]=(scratch*.56+.24*tooth+.20*sample(5,u,bend*2))*255
    bytes[i+2]=(tooth*.65+.35*sample(5,u,v))*255
    bytes[i+3]=lattice(x>=128?x-256:x,y>=128?y-256:y)
  }
  stock=new T.DataTexture(bytes,n,n)
  stock.wrapS=stock.wrapT=T.RepeatWrapping
  stock.generateMipmaps=true;stock.minFilter=T.LinearMipmapLinearFilter;stock.magFilter=T.LinearFilter
  stock.needsUpdate=true
  return stock
}
// Draw into the undeformed part frame. Each seed is fixed when the factory runs.
// Curved surfaces use an oblique projection so a seam never crosses the brim.
export function markPart(g,part,asset,index){
  const [kind,,cx,cy,cz,w,h,d,,ry]=part
  const p=g.attributes.position,stroke=new Float32Array(p.count*3)
  const seed=(asset.variant*3.71+index*.618034)%1
  const leaf=kind==='frond',beam=kind==='beam',fac=asset.family
  const vertical=kind==='round'&&h>Math.max(w,d)*2||kind==='box'&&h>w&&h>d
  const dir=leaf?w:beam?Math.atan2(d-cz,w-cx):kind==='quad'?0:-ry+(kind==='box'&&d>w?PI/2:0)
  const c=cos(dir),s=sin(dir)
  const move=fac==='palm'||fac==='coconuts'?1:fac==='gull'?2:fac==='grass'||fac==='flowers'?3:
    fac==='boat'&&kind==='quad'&&cy>1?4:fac==='cottage'||fac==='lighthouse'?5:fac==='cloud'?6:fac==='bed'&&asset.variant===3&&['stone','quad'].includes(kind)?7:0
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-cx,y=p.getY(i)-cy,z=p.getZ(i)-cz
    const along=x*c+z*s,across=z*c-x*s
    let a=along-.27*y,b=across*.81+y
    if(leaf){a=along;b=across*.91+along*(across>0?.46:-.46)+.18*y}
    if(vertical){a=y;b=along+.76*across+.16*y}
    if(fac==='bed'||fac==='farmer'&&kind==='round'){a=x;b=z*.75+y+.13*x}
    stroke[3*i]=a*.42+seed
    stroke[3*i+1]=b*.49+seed*.77
    stroke[3*i+2]=move
  }
  g.setAttribute('stroke',new T.Float32BufferAttribute(stroke,3))
}
const deform=`
#include <begin_vertex>
vStroke=stroke;
vWet=vec3(modelMatrix[3].xz,length(position.xz));
#ifdef USE_INSTANCING
 vWet.xy=instanceMatrix[3].xz;
 vStroke.xy+=fract(instanceMatrix[3].xz*.715);
#endif
float phase=clock*1.6+modelMatrix[3].x*1.92;
if(stroke.z==1.){
  float sway=smoothstep(2.,4.9,position.y);
  transformed.x+=.096*sin(phase+position.z*.84)*sway;
  transformed.y+=.084*sin(phase*1.22+position.x*1.65)*sway;
}else if(stroke.z==2.){
  transformed.y+=abs(position.x)*.46*sin(phase*4.)*smoothstep(-.52,.41,sin(phase*.87));
}else if(stroke.z==3.){
  transformed.x+=.125*position.y*sin(phase+7.*vStroke.x);
}else if(stroke.z==4.){
  transformed.z+=.10*sin(position.y*2.+phase)*smoothstep(.0,.25,abs(position.z));
}`
const aperture=`
#include <clipping_planes_fragment>
#ifdef APERTURE
if(subject.z>0.&&vViewPosition.z<subject.z-.54){
  // A localized aperture keeps the target readable through leaves and windows.
  vec2 delta=vViewPosition.xy*subject.z/vViewPosition.z-subject.xy;
  float gap=length(delta*vec2(.9,.84));
  if(gap<1.82)discard;
  if(gap<1.92&&gap<1.87+.095*(texture2D(wax,vStroke.xy).r-.5))discard;
}
#endif
`
const shade=`
vec3 g=texture2D(wax,vStroke.xy).rgb;
vec3 second=texture2D(wax,mat2(.61,.36,-.27,.62)*vStroke.xy+.33).rgb;
float farFade=1.-smoothstep(17.,58.,vViewPosition.z);
float ink=(g.r-.5)*.31+(g.g-.5)*.49+(second.r-.5)*.16;
float skip=smoothstep(.61,.84,g.g*.55+g.b*.45);
float cross=smoothstep(.59,.83,second.g*.7+second.r*.3);
float direct=dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),.01);
float light=smoothstep(.04,.46,direct);
vec3 paint=sRGBTransferOETF(vec4(max(outgoingLight,vec3(.0)),1.)).rgb;
vec3 local=sRGBTransferOETF(diffuseColor).rgb;
paint=mix(paint,local,.38);
float luma=dot(paint,vec3(.25,.65,.1));
paint=mix(vec3(luma),paint,1.13);
paint=mix(paint,paint*vec3(.90,.93,1.07)+vec3(.056,.021,.086),.93-light*.93);
paint+=vec3(.094,.052,.007)*light;
paint+=ink*(.36+.64*farFade)*(.58*paint+.24);
paint=mix(paint,vec3(1.,.905,.68),farFade*(.35*skip+.18*cross));
float rim=1.-abs(dot(normalize(vViewPosition),normal));
paint=mix(paint,vec3(.23,.113,.073),smoothstep(.69,.97,rim)*.40*farFade);
if(vStroke.z>6.5&&soil.z<1.18&&distance(soil.xy,vWet.xy)<.05){
  float wetRadius=(soil.z-.51)*2.36+.17*(g.r-.5);
  paint+=vec3(.203,.133,.042)*smoothstep(wetRadius-.09,wetRadius+.065,vWet.z);
}
if(abs(vStroke.z-6.)<.5)paint=mix(vec3(.925,.47,.52),vec3(1.,.89,.62),.42+.36*normal.y+1.1*ink);
paint*=mix(vec3(1.),vec3(.76,.77,.97),dusk);
gl_FragColor=vec4(clamp(paint,0.,1.),1.);
`
// A discard in the shared shader inhibited early depth rejection across
// the whole island. Only canopy and buildings can open a sight line.
// One hardware comparison already bilinearly filters the four neighbouring
// depths. Keep the wider five-tap penumbra at the top two detail levels.
const shadowFilter=`
#include <shadowmap_pars_fragment>
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
 uniform bool fastShadow,localShade;
 uniform highp sampler2DShadow actorDepth;
 varying vec3 vActor;
 float contactShade(sampler2DShadow depthMap, vec2 size, float strength, float bias, float radius, vec4 point){
   float visibility=1.;
   if(fastShadow){
     vec3 q=point.xyz/point.w;
     q.z+=bias;
     if(q.x>=0.&&q.x<=1.&&q.y>=0.&&q.y<=1.&&q.z<=1.)
       visibility=mix(1.,texture(depthMap,q),strength);
   }else visibility=getShadow(depthMap,size,strength,bias,radius,point);
   // Both maps see the same light. Combine occlusion once at overlaps.
   if(localShade&&max(abs(vActor.x),abs(vActor.y))<1.&&abs(vActor.z)<1.){
     vec3 uvz=vActor*.5+.5;
     uvz.z-=.00175;
     visibility=min(visibility,mix(1.,texture(actorDepth,uvz),strength));
   }
   return visibility;
 }
 #define getShadow contactShade
#endif
`
export function drawingMaterial(controls,kind='solid'){
  const m=new T.MeshLambertMaterial({vertexColors:true})
  if(kind==='solid'||kind==='occluder')m.side=T.DoubleSide
  if(kind==='closed')m.shadowSide=T.DoubleSide
  if(kind==='occluder')m.defines={...m.defines,APERTURE:1}
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,controls)
    shader.vertexShader='attribute vec3 stroke; varying vec3 vStroke,vWet,vActor; uniform mat4 actorLight; uniform float clock;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',deform)
        .replace('#include <shadowmap_vertex>',`#include <shadowmap_vertex>
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vActor=(actorLight*shadowWorldPosition).xyz;
          #endif`)
    shader.fragmentShader='varying vec3 vStroke,vWet; uniform sampler2D wax; uniform vec3 subject; uniform float dusk; uniform vec3 soil;\n'+
      shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowFilter)
        .replace('#include <clipping_planes_fragment>',aperture)
        .replace('#include <colorspace_fragment>',shade)
  }
  return m
}
// Resolve silhouettes from depth discontinuities, not triangle edges. The width
// tracks CSS pixels and weakens toward the horizon. The paper fibres stay still.
export function printingPress(renderer,camera){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
  const print=new T.Scene(),orthographic=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniform={art:{value:target.texture},depthInk:{value:target.depthTexture},wax:{value:paperStock()},
    pixel:{value:new T.Vector2()},screen:{value:new T.Vector2()},range:{value:new T.Vector2(camera.near,camera.far)}}
  const mat=new T.ShaderMaterial({uniforms:uniform,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    uniform sampler2D art,depthInk,wax;
    uniform vec2 pixel,screen,range;
    varying vec2 v;
    float distanceAt(vec2 q){
      float z=texture2D(depthInk,q).x;
      return range.x*range.y/(range.y-z*(range.y-range.x));
    }
    void main(){
      vec3 stock=texture2D(wax,v*screen/349.).rgb;
      vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
      float d=distanceAt(v),x1=distanceAt(v-dx),x2=distanceAt(v+dx);
      float y1=distanceAt(v-dy),y2=distanceAt(v+dy);
      float close=min(d,min(min(x1,x2),min(y1,y2)));
      float edge=max(abs(x1+x2-2.*d),abs(y1+y2-2.*d))/max(close,.1);
      float line=smoothstep(.009,.045,edge)*(1.-smoothstep(14.,45.,close));
      vec3 base=texture2D(art,v).rgb;
      vec3 ink=mix(vec3(.225,.098,.048),vec3(.052,.182,.163),smoothstep(.0,.28,base.g-base.r));
      vec3 c=mix(base,ink,.72*line*(1.13-.34*stock.r));
      vec3 rub=texture2D(wax,mat2(.93,-.72,.60,1.)*v*screen/390.).rgb;
      float glint=smoothstep(.72,.91,stock.b)*.14+smoothstep(.64,.84,rub.g)*.21;
      c+=(rub.g-.5)*.19;
      c=mix(c,vec3(1.,.923,.764),glint);
      c+=(stock.b-.5)*.074+(stock.g-.5)*.046;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`})
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  plane.frustumCulled=false;print.add(plane)
  renderer.info.autoReset=false
  function resize(w,h,width,height,requested){
    age=Infinity
    const samples=Math.min(requested,renderer.capabilities.maxSamples)
    if(target.samples!==samples){target.dispose();target.samples=samples}
    target.setSize(width,height)
    uniform.pixel.value.set(Math.max(.76/width,1/w),Math.max(.76/height,1/h))
    uniform.screen.value.set(w,h)
  }
  // The slowest automatic tier can retain opaque scenery between wind
  // updates when the lens is still. Replay both colour AND depth, so a tool,
  // wave or bird passes behind the correct surface. Never cache the farmer,
  // crops, particles, sky, sea, HUD or a moving camera.
  let layer,replay,age=Infinity
  function makeLayer(){
    layer=new T.WebGLRenderTarget(target.width,target.height,{depthTexture:new T.DepthTexture(target.width,target.height)})
    replay=new T.Mesh(plane.geometry,new T.ShaderMaterial({
      uniforms:{paint:{value:layer.texture},inkDepth:{value:layer.depthTexture}},
      vertexShader:mat.vertexShader,
      fragmentShader:`uniform sampler2D paint,inkDepth;
        varying vec2 v;
        void main(){
          gl_FragColor=texture2D(paint,v);
          gl_FragDepth=texture2D(inkDepth,v).x;
        }`
    }))
    replay.frustumCulled=false
    replay.renderOrder=-10
    replay.visible=false
  }
  const normal=3,scenery=2,action=1
  function draw(scene,hold=0,dt=0){
    const reuse=hold>0&&!renderer.shadowMap.needsUpdate
    let refreshed=false
    if(reuse){
      if(!layer){makeLayer();scene.add(replay)}
      if((age+=dt)>=hold){
        layer.setSize(target.width,target.height)
        camera.layers.mask=scenery
        renderer.setRenderTarget(layer)
        renderer.render(scene,camera)
        refreshed=true
        age=0
      }
      camera.layers.mask=action
      replay.visible=true
    }else{
      age=Infinity
      if(layer&&target.samples){
        layer.dispose();replay.material.dispose();scene.remove(replay)
        layer=replay=null
      }
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    camera.layers.mask=normal
    if(replay)replay.visible=false
    renderer.setRenderTarget(null)
    renderer.render(print,orthographic)
    return reuse&&!refreshed
  }
  return {resize,draw}
}
