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
void main(){
 vec3 d=normalize(p-cameraPosition);
 float h=max(d.y,0.);
 vec3 c=mix(vec3(1.,.79,.57),vec3(.32,.73,.84),smoothstep(.0,.26,h));
 c=mix(c,vec3(.12,.46,.76),smoothstep(.32,1.,h));
 c=mix(c,mix(vec3(.95,.48,.52),vec3(.14,.23,.46),smoothstep(.0,.48,h)),night);
 float r=length(d-sun);
 c+=vec3(1.,.58,.13)*.42*exp(-r*4.);
 c+=vec3(1.,.86,.47)*.28*exp(-r*14.);
 c=mix(c,vec3(1.,.99,.81),1.-smoothstep(.05,.052,r));
 gl_FragColor=vec4(c,1.);
}`
const sea=`
varying vec3 p;
uniform float t,night;
uniform vec3 sun;
float hash(vec2 x){
  vec3 a=fract(vec3(x.xyx)*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 v){
 vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 v=p.xz;
 float a=atan(v.y,v.x);
 float r=length(v/vec2(12.5,10.6))/(1.+.038*sin(a*5.)+.033*cos(a*3.)+.025*sin(a*8.));
 vec3 d=normalize(p-cameraPosition);
 float rough=noise(v*vec2(.83,2.3)+vec2(t*.32,-t*.38));
 float bank=noise(v*.62+t*.03)*.12+noise(v*.17-t*.05)*.19;
 vec3 c=mix(vec3(.42,.91,.79),vec3(.06,.695,.736),smoothstep(.88,1.69,r-bank));
 c=mix(c,vec3(.055,.435,.63),smoothstep(1.5,3.4,r-bank));
 float fres=pow(clamp(1.+d.y,.0,1.),4.);
 c=mix(c,vec3(.98,.76,.59),fres*.92);
 c+=.19*(bank-.16)+.062*(rough-.51);
 float wave=sin(33.*r+1.8*t+2.8*rough);
 float foam=(1.-smoothstep(1.022,1.066,r+.046*rough+.023*wave))+
    smoothstep(.84,.97,wave)*(1.-smoothstep(1.04,1.29,r))*.68;
 float rip=noise(v*vec2(1.3,8.)+vec2(-.19*t,t*.44))+.16*rough;
 float glint=smoothstep(.955,1.063,rip)*smoothstep(.45,.85,rough);
 float refl=pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),34.)*pow(1.+d.y,1.9);
 c=mix(c,vec3(1.,.74,.42),refl*(.5+.52*rough));
 c+=refl*smoothstep(.63,.9,rip)*vec3(1.,.92,.72);
 c=mix(c,vec3(.96,1.,.89),clamp(foam+glint,0.,1.));
 c=mix(c,c*vec3(.52,.57,.84)+vec3(.125,.02,.09),night);
 gl_FragColor=vec4(c,1.);
}`
export function shore(scene,map){
  const sun=new T.Vector3(-.06,.082,-1).normalize()
  const uniforms={t:{value:0},sun:{value:sun},night:{value:0}}
  const skyMesh=new T.Mesh(new T.SphereGeometry(188,32,24),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:sky,side:T.BackSide,depthWrite:false}))
  const water=new T.Mesh(new T.PlaneGeometry(385,385),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:sea}))
  water.rotation.x=-Math.PI/2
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
  const land=new T.Mesh(grid,new T.MeshLambertMaterial({vertexColors:true}))
  land.receiveShadow=true;scene.add(land)
  return uniforms
}
