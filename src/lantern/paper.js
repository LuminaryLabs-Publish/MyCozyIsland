// Marker and wax for the Nexus seaside provider. The red channel holds bands of
// pigment, green holds broken pencil lines and blue holds fine stock texture.
import {maxHinges} from './sightline.js'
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
  const move=fac==='shrub'?14:fac==='butterfly'?15:
    fac==='banyan'||fac==='fan'?1:fac==='reeds'||fac==='blossom'?3:
    fac==='mill'?16:fac==='sails'?17:fac==='stall'||fac==='umbrella'||fac==='sign'?18:fac==='crop'?19:fac==='palm'||fac==='coconuts'?1:fac==='gull'?2:fac==='grass'||fac==='flowers'?3:
    fac==='boat'&&kind==='quad'&&cy>1?4:fac==='cottage'?(part[14]??5):fac==='lighthouse'?13:fac==='cloud'?6:fac==='bed'&&asset.variant===3&&['stone','quad'].includes(kind)?7:0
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
#if defined(STATIC_SHEET)
vWet=vec3(0.);
#else
vWet=vec3(modelMatrix[3].xz,length(position.xz));
#endif
#ifdef USE_INSTANCING
 vWet.xy=instanceMatrix[3].xz;
 #ifndef PLANTED
   vStroke.xy+=fract(instanceMatrix[3].xz*.715);
 #endif
#endif
#ifndef STATIC_SHEET
#ifdef PLANTED
float phase=clock*1.6+instanceMatrix[3].x*1.92;
#else
float phase=clock*1.6+modelMatrix[3].x*1.92;
#endif
if(stroke.z==1.){
  float sway=smoothstep(2.,4.9,position.y);
  transformed.x+=.096*sin(phase+position.z*.84)*sway;
  transformed.y+=.084*sin(phase*1.22+position.x*1.65)*sway;
}else if(stroke.z==15.){
  transformed.y+=abs(position.x)*.8*sin(phase*6.);
}else if(stroke.z==2.){
  transformed.y+=abs(position.x)*.46*sin(phase*4.)*smoothstep(-.52,.41,sin(phase*.87));
}else if(stroke.z==3.){
  transformed.x+=.125*max(0.,position.y-.025)*smoothstep(.025,.21,position.y)*sin(phase+7.*vStroke.x);
}else if(stroke.z==19.){
  transformed.x-=.04*max(0.,position.y-.04)*smoothstep(.04,.31,position.y)*sin(clock*2.+dot(modelMatrix[3].xz,vec2(.7,.2)));
}else if(stroke.z==4.){
  transformed.z+=.10*sin(position.y*2.+phase)*smoothstep(.0,.25,abs(position.z));
}
transformed+=rootDelta;
#endif`
// Work in the planted frame, including the instance's scale and yaw.
// The integral (flex.y) places a section and flex.x turns it. Resting
// vertices stay put. The upper crown is rigid around a raised pivot.
const rootVertex=`
vec3 rootDelta=vec3(0.);
#if !defined(STATIC_SHEET) && !defined(CANOPY)
if(bendCount>0&&(stroke.z==1.||stroke.z==3.||stroke.z==5.||
    (stroke.z>=8.&&stroke.z<=14.)||(stroke.z>=16.&&stroke.z<=19.))){
  mat4 frame=modelMatrix;
  #ifdef USE_INSTANCING
    frame=modelMatrix*instanceMatrix;
  #endif
  vec3 mount=stroke.z==17.?vec3(0.,4.71,2.13):vec3(0.);
  vec2 root=frame[3].xz-mount.xz;
  for(int i=0;i<bendCount;i++){
    vec2 offset=bends[i].xy-root;
    if(dot(offset,offset)>.000001)continue;
    // Evaluate after the root match, with no extra vertex streams.
    vec3 arc=arcs[i];
    float h=position.y-arc.x;
    if(h<=0.&&stroke.z!=17.)break;
    float u=clamp(h/arc.y,0.,1.);
    float tangent=u*u*(3.-2.*u);
    vec4 flex=vec4(tangent*arc.z,u==1.?h-.5*arc.y:arc.y*u*u*u*(1.-.5*u),
                   6.*u*(1.-u)*arc.z/arc.y,tangent);
    if(stroke.z==17.)flex=vec4(1.,arc.x+.5*arc.y,0.,1.);
    mat3 basis=mat3(frame);
    float size2=dot(basis[0],basis[0]),size=sqrt(size2);
    vec3 p=basis*position+mount;
    vec2 b=bends[i].zw;
    float c=sqrt(max(0.,1.-dot(b,b)));
    vec2 q=-b/(1.+c);
    mat3 change=mat3(vec3(b.x*q.x,-b.x,b.y*q.x),vec3(b.x,c-1.,b.y),
                     vec3(b.x*q.y,-b.y,b.y*q.y));
    vec3 lever=vec3(p.x*flex.x,stroke.z==17.?p.y-flex.y:size*flex.y,p.z*flex.x);
    rootDelta=((change*lever)*basis)/size2;
    // Transport normals by the local derivative of the same arc.
    vec3 n=basis*objectNormal;
    if(flex.x==1.)n+=change*n;
    else{
      mat3 jac=mat3(1.)+change*flex.x;
      jac[1]+=change*vec3(p.x*flex.z/size,flex.w-flex.x,p.z*flex.z/size);
      n=mat3(cross(jac[1],jac[2]),cross(jac[2],jac[0]),cross(jac[0],jac[1]))*n;
    }
    objectNormal=(n*basis)/size2;
    break;
  }
}
#endif
#include <defaultnormal_vertex>
`
// Conversion stays local to this page. Use the exact transfer at the
// toe and for High. A fit in successive square roots avoids six component
// powers per fragment while under pressure.
const encode=`
vec3 paintSRGB(vec3 v){
  if(!fastShadow)return sRGBTransferOETF(vec4(v,1.)).rgb;
  vec3 s=sqrt(v),q=sqrt(s);
  vec3 f=.662002687*s+.684122060*q-.323583601*sqrt(q)-.022541147*v;
  return mix(f,12.92*v,lessThanEqual(v,vec3(.0031308)));
}
`
const shade=`
vec3 g=texture2D(wax,vStroke.xy).rgb;
vec3 second=texture2D(wax,mat2(.61,.36,-.27,.62)*vStroke.xy+.33).rgb;
// The wash and graphite follow paper coordinates on the surface. Zooming
// back out evaluates the same mask in reverse, with no temporal noise.
float depth=vViewPosition.z;
float nib=(g.r+second.g-1.)*finish.y;
float farFade=1.-smoothstep(ranges.y,wash.x,depth);
float pigment=1.-smoothstep(ranges.z,wash.y,depth*(1.+nib*.56));
float pencil=1.-smoothstep(wash.x,wash.y*1.42,depth*(1.+nib*.5));
float fibres=1.-smoothstep(ranges.x,ranges.y,depth);
float ink=(g.r-.5)*.31+(g.g-.5)*.49+(second.r-.5)*.16;
float skip=smoothstep(.61,.84,g.g*.55+g.b*.45);
float cross=smoothstep(.59,.83,second.g*.7+second.r*.3);
float direct=dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),.01);
float light=smoothstep(.04,.46,direct);
vec3 paint=paintSRGB(max(outgoingLight,vec3(.0)));
vec3 local=paintSRGB(diffuseColor.rgb);
paint=mix(paint,local,.38);
float luma=dot(paint,vec3(.25,.65,.1));
paint=mix(vec3(luma),paint,1.13);
paint=mix(paint,paint*vec3(.90,.93,1.07)+vec3(.056,.021,.086),.93-light*.93);
paint+=vec3(.094,.052,.007)*light;
vec3 base=mix(paint,local,.54);
vec3 washColor=mix(vec3(1.,.91,.69),base,.79+.09*pencil);
paint=mix(washColor,paint,pigment);
paint+=ink*(.19+.81*farFade)*(.58*paint+.24)*finish.x;
paint+=fibres*.06*(g.b-.5);
float graphite=1.-smoothstep(.025,.12,abs(pigment-.45+nib*.52));
paint*=1.-.13*graphite*(1.-skip);
paint=mix(paint,vec3(1.,.905,.68),farFade*(.35*skip+.18*cross));
float rim=1.-abs(dot(normalize(vViewPosition),normal));
paint=mix(paint,vec3(.23,.113,.073),smoothstep(.69,.97,rim)*.40*farFade);
#if !defined(STATIC_SHEET) && !defined(LANDMARK) && !defined(CANOPY)
if(abs(vStroke.z-7.)<.5&&soil.z<1.18&&distance(soil.xy,vWet.xy)<.05){
  float wetRadius=(soil.z-.51)*2.36+.17*(g.r-.5);
  paint+=vec3(.203,.133,.042)*smoothstep(wetRadius-.09,wetRadius+.065,vWet.z);
}
#endif
#ifdef STATIC_SHEET
if(abs(vStroke.z-6.)<.5)paint=mix(vec3(.925,.47,.52),vec3(1.,.89,.62),.42+.36*normal.y+1.1*ink);
#endif
paint*=mix(vec3(1.),vec3(.76,.77,.97),dusk);
gl_FragColor=vec4(clamp(paint,0.,1.),1.);
`
// One hardware comparison already bilinearly filters the four neighbouring
// depths. Keep the wider five-tap penumbra at the top two detail levels.
const shadowFilter=`
#include <shadowmap_pars_fragment>
uniform bool fastShadow;
${encode}
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
 uniform bool localShade;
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
  if(kind==='solid'||kind==='occluder'||kind==='canopy')m.side=T.DoubleSide
  if(kind==='closed')m.shadowSide=T.DoubleSide
  // Fixed forms and terrain never run the leaning or wind code. Program
  // defines are part of the renderer cache key and survive quality changes.
  if(kind==='terrain'||kind==='closed')m.defines={...m.defines,STATIC_SHEET:1}
  if(kind==='canopy')m.defines={...m.defines,CANOPY:1}
  if(kind==='occluder')m.defines={...m.defines,LANDMARK:1}
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,controls)
    shader.vertexShader='attribute vec3 stroke; uniform vec3 arcs['+maxHinges+']; varying vec3 vStroke,vWet,vActor; uniform mat4 actorLight; uniform float clock; uniform int bendCount; uniform vec4 bends['+maxHinges+'];\n'+
      shader.vertexShader.replace('#include <defaultnormal_vertex>',rootVertex)
        .replace('#include <begin_vertex>',deform)
        .replace('#include <shadowmap_vertex>',`#include <shadowmap_vertex>
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vActor=(actorLight*shadowWorldPosition).xyz;
          #endif`)
    shader.fragmentShader='varying vec3 vStroke,vWet; uniform sampler2D wax; uniform vec3 finish,ranges,wash; uniform float dusk; uniform vec3 soil;\n'+
      shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowFilter)
        .replace('#include <colorspace_fragment>',shade)
  }
  return m
}
// Resolve silhouettes from depth discontinuities, not triangle edges. The width
// tracks CSS pixels and weakens toward the horizon. The final wash follows the scene.
export function printingPress(renderer,camera,illustration){
  // All opaque surfaces share ordinary depth, including the farmer.
  const depthTexture=new T.DepthTexture(1,1)
  const target=new T.WebGLRenderTarget(1,1,{depthTexture})
  const print=new T.Scene(),orthographic=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniform={
    broadOnly:{value:false},aa:{value:new T.Vector3()},lineWeight:{value:illustration.line},paperWeight:{value:illustration.paper},
    art:{value:target.texture},depthInk:{value:target.depthTexture},fibre:{value:paperStock()},
    period:{value:new T.Vector2(...illustration.paperMetres)},
    unproject:{value:camera.projectionMatrixInverse},viewToWorld:{value:camera.matrixWorld},
    pixel:{value:new T.Vector2()},range:{value:new T.Vector2(camera.near,camera.far)}}
  const mat=new T.ShaderMaterial({uniforms:uniform,depthTest:false,depthWrite:false,
    vertexShader:`
    uniform mat4 unproject,viewToWorld;
    varying vec2 v;
    varying vec3 ray;
    varying vec4 paperEye,paperRay;
    // Both paper projections are linear in world space. Project the eye
    // and ray on the vertices, then scale by the real depth per fragment.
    // The sky keeps the independent, normalised dome projection.
    vec4 projectStock(vec3 p){
      vec2 a=p.xz+p.y*vec2(.47,-.82);
      vec2 b=p.xz+p.y*vec2(-.7,.32);
      return vec4(a,mat2(.93,-.72,.60,1.)*b);
    }
    void main(){
      v=uv;
      vec3 p=(unproject*vec4(position.xy,1.,1.)).xyz;
      ray=mat3(viewToWorld)*(p/-p.z);
      paperEye=projectStock(viewToWorld[3].xyz);
      paperRay=projectStock(ray);
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:`
    uniform sampler2D art,depthInk,fibre;
    uniform vec2 pixel,range,period; uniform vec3 aa;
    uniform float lineWeight,paperWeight;
    uniform bool broadOnly;
    varying vec2 v;
    varying vec3 ray;
    varying vec4 paperEye,paperRay;
    float distanceAt(vec2 q){
      float z=texture2D(depthInk,q).x;
      return range.x*range.y/(range.y-z*(range.y-range.x));
    }
    void main(){
      vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
      float d=distanceAt(v),x1=distanceAt(v-dx),x2=distanceAt(v+dx);
      float y1=distanceAt(v-dy),y2=distanceAt(v+dy);
      vec4 sheet=paperEye+paperRay*d;
      if(d>range.y*.99)sheet=paperRay*(period.y*2./length(ray));
      vec3 broad=texture2D(fibre,sheet.xy/period.y).rgb;
      vec3 stock=broad;
      float rub=broad.g;
      if(!broadOnly){
        float atlas=smoothstep(14.,65.,d);
        stock=mix(texture2D(fibre,sheet.xy/period.x).rgb,broad,atlas);
        rub=mix(texture2D(fibre,sheet.zw/(1.12*period.x)).g,broad.g,atlas);
      }
      float glint=smoothstep(.72,.91,stock.b)*.14+smoothstep(.64,.84,rub)*.21;
      float offset=(rub-.5)*.19*(1.-glint)+(stock.b-.5)*paperWeight+(stock.g-.5)*.046;
      float close=min(d,min(min(x1,x2),min(y1,y2)));
      float edge=max(abs(x1+x2-2.*d),abs(y1+y2-2.*d))/max(close,.1);
      float line=smoothstep(.009,.045,edge)*mix(1.,.36,smoothstep(14.,62.,close));
      vec3 base=texture2D(art,v).rgb;
      // Eco only. Resolve diagonal contrast along its tangent before
      // adding grain. Reuse the depth footprint to soften ink stair steps.
      if(aa.x>0.){
        vec3 luma=vec3(.299,.587,.114);
        vec3 left=texture2D(art,v-dx).rgb,right=texture2D(art,v+dx).rgb;
        vec3 down=texture2D(art,v-dy).rgb,up=texture2D(art,v+dy).rgb;
        vec2 grad=abs(vec2(dot(right-left,luma),dot(up-down,luma)));
        float peak=max(grad.x,grad.y);
        float blend=aa.x*smoothstep(aa.y,aa.y*2.5,peak);
        // Reuse the four taps, favoring the pair parallel to the edge.
        vec3 tangent=mix(left+right,down+up,(grad.x+.01)/(grad.x+grad.y+.02))*.5;
        base=mix(base,tangent,blend);
        // Estimate how much of the output pixel crosses a depth boundary.
        // The line centre stays dark while its outer rim rolls off.
        vec2 phase=fract(v*vec2(textureSize(depthInk,0)))-.5;
        vec4 jumps=smoothstep(vec4(.025),vec4(.09),abs(vec4(x1,x2,y1,y2)-d)/max(close,.1));
        vec4 reach=clamp(.5+vec4(-phase.x,phase.x,-phase.y,phase.y),0.,1.);
        float cover=clamp(dot(jumps,reach),0.,1.);
        line*=1.-aa.z*(1.-cover)*min(1.,dot(jumps,vec4(1.)));
      }
      vec3 ink=mix(vec3(.225,.098,.048),vec3(.052,.182,.163),smoothstep(.0,.28,base.g-base.r));
      vec3 c=mix(base,ink,lineWeight*line*(1.13-.34*stock.r));
      c=mix(c,vec3(1.,.923,.764),glint)+offset;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`})
  // A single full-screen triangle avoids running neighbouring fragment
  // quads twice along an internal diagonal, especially at high DPR.
  const cover=new T.BufferGeometry()
  cover.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  cover.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
  const plane=new T.Mesh(cover,mat)
  plane.frustumCulled=false;print.add(plane)
  renderer.info.autoReset=false
  function resize(w,h,width,height,requested,eco){
    uniform.aa.value.set(eco?.strength??0,eco?.threshold??.1,illustration.ecoInkSoftening)
    age=Infinity
    const samples=Math.min(requested,renderer.capabilities.maxSamples)
    if(target.samples!==samples){target.dispose();target.samples=samples}
    target.setSize(width,height)
    uniform.pixel.value.set(Math.max(.76/width,1/w),Math.max(.76/height,1/h))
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
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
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
    // Even the steepest corner ray must travel past the 65 m blend
    // before reaching the island ceiling (above clouds, tower and glints).
    const e=camera.matrixWorld.elements,p=camera.projectionMatrix.elements
    const descent=e[9]+Math.abs(e[1]/p[0])+Math.abs(e[5]/p[5])
    uniform.broadOnly.value=camera.position.y>35+65*Math.max(0,descent)
    renderer.render(print,orthographic)
    return reuse&&!refreshed
  }
  return {resize,draw}
}
