import {terrainWindow} from './visibility.js'
import {drawingMaterial} from './paper.js'
import * as T from './vendor/view.js'
import {ground,radius,random} from './world.js'
const vertexShader=`
varying vec3 p;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  p=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
const sky=`
varying vec3 p;
uniform vec3 sun;
uniform float night;
uniform sampler2D wax;
void main(){
 vec3 d=normalize(p-cameraPosition);
 float h=max(d.y,0.);
 vec2 paper=vec2(atan(d.x,-d.z),h);
 vec3 chalk=texture2D(wax,mat2(1.,-.7,.65,1.)*paper*1.6).rgb;
 vec3 c=mix(vec3(1.,.72,.42),vec3(1.,.54,.345),smoothstep(.01,.22,h));
 c=mix(c,vec3(.41,.74,.85),smoothstep(.18,.65,h));
 c=mix(c,mix(vec3(.92,.37,.48),vec3(.21,.23,.55),smoothstep(.0,.34,h)),night);
 float r=length(d-sun);
 c+=vec3(.06,.136,.068)*exp(-r*5.);
 c=mix(c,mix(vec3(1.,.959,.64),vec3(1.,.90,.82),night),1.-smoothstep(.068,.072,r));
 c+=.22*(chalk.r-.5)+.18*(chalk.g-.5);
 gl_FragColor=vec4(c,1.);
}`
const sea=`
varying vec3 p;
uniform float t,night,wakePower,lamps,lineOut,lean;
uniform vec2 eye;
uniform sampler2D wax;
uniform vec3 sun;
// Linear filtering does the four-neighbour blend on the original lattice.
// Force LOD 0 so derivative jumps at cell boundaries cannot blur the glints.
float noise(vec2 v){
 vec2 f=fract(v);
 return textureLod(wax,(floor(v)+f*f*(3.-2.*f)+.5)/256.,0.).a;
}
void main(){
 vec2 v=p.xz;
 float r=length(v/vec2(12.5,10.6));
 if(r<4.2){
   float a=atan(v.y,v.x);
   r/=1.+.038*sin(a*5.)+.033*cos(a*3.)+.025*sin(a*8.);
 }
 vec3 d=normalize(p-cameraPosition);
 // Distant water keeps its marker wash and paper tooth. Expensive
 // crest, wake and sparkle work stays around the playable shoreline.
 if(lean>0.&&r>4.1){
   vec2 chalk=texture2D(wax,v*vec2(.063,.153)+vec2(.01*t,.005*t)).rg;
   vec3 wash=vec3(.078,.47,.655);
   float rim=clamp(1.+d.y,0.,1.);rim*=rim;
   wash=mix(wash,vec3(.52,.63,.724),rim*rim*.69);
   wash+=.13*(chalk.r-.5)+.16*(chalk.g-.5);
   float sunwash=pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),34.)*rim;
   wash=mix(wash,vec3(1.,.65,.29),sunwash*.71);
   gl_FragColor=vec4(mix(wash,wash*vec3(.52,.57,.84)+vec3(.125,.02,.09),night),1.);
   return;
 }
 float rough=noise(v*vec2(.83,2.3)+vec2(t*.32,-t*.38));
 float bank=noise(v*.62+t*.03)*.12+noise(v*.17-t*.05)*.19;
 vec3 c=mix(vec3(.43,.94,.795),vec3(.02,.69,.737),smoothstep(.88,1.69,r-bank));
 c=mix(c,vec3(.078,.47,.655),smoothstep(1.5,3.4,r-bank));
 float fres=clamp(1.+d.y,.0,1.);fres*=fres;fres*=fres;
 c=mix(c,vec3(.52,.63,.724),fres*.69);
 c+=.19*(bank-.16)+.062*(rough-.51);
 float foam=0.;
 if(r<1.3){
 float wave=sin(33.*r+1.8*t+2.8*rough);
 foam=(1.-smoothstep(1.022,1.066,r+.046*rough+.023*wave))+
    smoothstep(.84,.97,wave)*(1.-smoothstep(1.04,1.29,r))*.68;
 }
 vec3 chalk=texture2D(wax,v*vec2(.063,.153)+vec2(.01*t,.005*t)).rgb;
 c+=.13*(chalk.r-.5)+.16*(chalk.g-.5);
 float rip=noise(v*vec2(.64,4.9)+vec2(-.19*t,t*.44))+.13*rough;
 float glint=smoothstep(.955,1.063,rip)*smoothstep(.45,.85,rough);
 // Avoid sparkles masking the bite. Leave the wave and colour underneath.
 float glare=1.;
 if(lineOut>0.)glare=smoothstep(.44,1.48,length((v-vec2(17.,1.5))*vec2(.78,1.)));
 glint*=glare;
 float refl=pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),34.)*pow(1.+d.y,1.9)*glare;
 c=mix(c,vec3(1.,.65,.29),refl*(.43+.57*rough));
 float shine=smoothstep(.64,.84,rip)*(1.-smoothstep(28.,90.,length(p-cameraPosition)));
 c+=refl*shine*vec3(1.,.79,.56);
 vec2 wake=v-eye;
 if(abs(wake.x)<5.&&abs(wake.y)<5.){
 float hull=length(wake*vec2(.35,.82));
 float trail=smoothstep(-.5,1.1,wake.x)*(1.-smoothstep(1.9,5.,wake.x));
 float crest=abs(abs(wake.y+.52*wake.x)-.30*wake.x);
 foam+=.82*trail*wakePower*(1.-smoothstep(.01,.29,crest+.11*sin(t*3.2-4.3*wake.x)))*rough;
 foam+=.68*(1.-smoothstep(.03,.16,abs(hull-.89-.09*sin(t*2.+v.x*4.))));
 c*=1.-.48*(1.-smoothstep(.57,1.22,hull));
 }
 if(lamps*night>.0)c+=vec3(.94,.83,.51)*night*lamps*exp(-length((v-vec2(12.,2.6))*vec2(.36,1.21)))*(.34+.56*rough);
 c=mix(c,vec3(.96,1.,.89),clamp(foam+glint,0.,1.));
 c=mix(c,c*vec3(.52,.57,.84)+vec3(.125,.02,.09),night);
 gl_FragColor=vec4(c,1.);
}`
export function shore(scene,map,ink){
  const sun=new T.Vector3(.061,.117,-1).normalize()
  const uniforms={lean:{value:0},lineOut:{value:0},wakePower:{value:0},lamps:{value:0},eye:{value:new T.Vector2()},wax:ink.wax,t:{value:0},sun:{value:sun},night:{value:0}}
  // Reconstruct the world ray at the far plane. The chalk and sun are
  // still evaluated per pixel, with no tessellated sky dome or seams.
  const skyMesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,
    vertexShader:`varying vec3 p;
      void main(){
        vec2 slope=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        p=cameraPosition+vec3(slope,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,fragmentShader:sky,depthWrite:false}))
  skyMesh.frustumCulled=false
  const water=new T.Mesh(new T.PlaneGeometry(385,385),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:sea}))
  water.rotation.x=-Math.PI/2
  // Fill only the pixels still visible beyond the opaque island.
  water.renderOrder=10;skyMesh.renderOrder=11
  scene.add(skyMesh,water)
  const grid=new T.PlaneGeometry(30,26,155,138)
  grid.rotateX(-Math.PI/2)
  const {position:q}=grid.attributes, colors=[],r=random(map.terrain.seed)
  const base=new T.Color(),sand=new T.Color(0xffcf84),green=new T.Color(0x8fc342),dry=new T.Color(0xd2b04e),dark=new T.Color(0x479641)
  for(let i=0;i<q.count;i++){
    const x=q.getX(i),z=q.getZ(i),y=ground(x,z),rho=radius(x,z)
    q.setY(i,y)
    const path=Math.min(Math.abs(z-1.5+.41*Math.sin(x))+(x<3.6?4:0),
      Math.abs(x+5.24+Math.sin(z*.91)*.62)+(z< -1.45||z>4?3:0),
      Math.abs(x-5.35-.31*Math.cos(z))+(z< -4||z>4.8?3:0),
      Math.abs(z-5.47+Math.cos(x*.74)*.3)+(Math.abs(x)>5.4?2:0))
    const d=.5+.25*Math.cos(.75*x+1.5*z)+.25*Math.sin(2*x-.74*z)
    base.copy(green).lerp(dark,.51*d).lerp(dry,Math.max(0,.25*Math.sin(x*2+z*.6)))
    base.lerp(sand,Math.max(0,Math.min(1,(.82-path+r()*.29)*2.1)))
    base.lerp(sand,Math.min(1,Math.max(0,(rho-.74+.025*d+r()*.017)*14)))
    base.multiplyScalar((.931+r()*.107)*(1-.25*Math.max(0,Math.min(1,(rho-.9)*12))))
    colors.push(...base.toArray())
  }
  grid.setAttribute('color',new T.Float32BufferAttribute(colors,3));grid.computeVertexNormals()
  const marks=[]
  for(let i=0;i<q.count;i++)marks.push(.16*q.getX(i)-.059*q.getZ(i),.21*q.getZ(i)+.077*q.getX(i),0)
  grid.setAttribute('stroke',new T.Float32BufferAttribute(marks,3))
  // Keep the coastal normals and partially submerged triangles unchanged.
  const indices=grid.index.array,dryFaces=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(q.getY(a)>=0||q.getY(b)>=0||q.getY(c)>=0)dryFaces.push(a,b,c)
  }
  grid.setIndex(dryFaces)
  const land=new T.Mesh(grid,[drawingMaterial(ink,'terrain')])
  land.layers.set(1);land.receiveShadow=true;scene.add(land)
  // Reuse vertices on a coarser interior grid. Preserve the entire outside
  // ring, including the shoreline and every shared junction with fine cells.
  const coarse=[],stride=156
  const interior=(x,y)=>x>=0&&x<154&&y>=0&&y<138&&
    radius(q.getX((y+1)*stride+x+1),q.getZ((y+1)*stride+x+1))<.74
  for(let y=0;y<138;y+=2)for(let x=0;x<155;x+=2){
    const a=y*stride+x,b=a+stride,c=b+stride,w=x===154?1:2
    if(!interior(x,y)){
      for(let j=0;j<2;j++)for(let i=0;i<w;i++){
        const k=a+j*stride+i,f=k+stride
        if(Math.max(q.getY(k),q.getY(f),q.getY(k+1))>=0)coarse.push(k,f,k+1)
        if(Math.max(q.getY(f),q.getY(f+1),q.getY(k+1))>=0)coarse.push(f,f+1,k+1)
      }
      continue
    }
    const l=interior(x-2,y),r=interior(x+2,y),t=interior(x,y-2),d=interior(x,y+2)
    if(l&&r&&t&&d){coarse.push(a,c,a+2,c,c+2,a+2);continue}
    // Where two cells meet a fine edge, triangulate a fan and include its
    // midpoint. No T-junctions and no cracks when the camera approaches.
    const fan=[a]
    if(!l)fan.push(b)
    fan.push(c)
    if(!d)fan.push(c+1)
    fan.push(c+2)
    if(!r)fan.push(b+2)
    fan.push(a+2)
    if(!t)fan.push(a+1)
    fan.push(a)
    for(let i=1;i<fan.length;i++)coarse.push(b+1,fan[i-1],fan[i])
  }
  // Share the vertex attributes. Only the index buffers differ.
  const lean=new T.BufferGeometry().setIndex(coarse)
  for(const [name,attribute] of Object.entries(grid.attributes))lean.setAttribute(name,attribute)
  const fullView=terrainWindow(grid),leanView=terrainWindow(lean)
  return {...uniforms,detail:compact=>land.geometry=compact?lean:grid,
    cull:visible=>(land.geometry===grid?fullView:leanView)(visible)}
}
