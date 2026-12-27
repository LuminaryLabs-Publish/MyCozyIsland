// One bounded Nexus vertex stream for chips of soil, leaves, spray, star
// accents and translucent kitchen steam. Effects never change game state.
import * as T from './vendor/view.js'
import {createVFXDescriptor,createComputeBufferDescriptor} from './vendor/services.js'
import {random} from './world.js'
const {sin,cos,PI}=Math
// Reserve the rest of the point stream for the shell accents and steam.
const capacity=76
const styles={
  till:[0,.128,.53,13],plant:[1,.089,.49,8],harvest:[1,.166,.77,14],gather:[1,.135,.84,11],
  bite:[2,.107,.47,16],cast:[2,.068,.42,8],catch:[2,.14,.53,18],miss:[2,.069,.39,7],
  shell:[3,.18,.67,8],cook:[3,.18,.97,14],bell:[3,.19,.86,13],festival:[3,.23,1.32,26],ending:[3,.22,1.21,20]
}
const bursts=Object.create(null)
for(const [trigger,[kind,size,durationSeconds,count]] of Object.entries(styles)){
  const fx=createVFXDescriptor({kind:'burst',trigger,durationSeconds,payload:{count,compact:Math.ceil(count*.58)}})
  bursts[trigger]={kind,size,duration:fx.durationSeconds,count:fx.payload.count,compact:fx.payload.compact}
}
export function feedback(scene,canvas,cabin,stacks,float){
  const buffer=createComputeBufferDescriptor({id:'feedback',elementCount:96,byteLength:1152,stride:12,usage:['vertex']})
  const part=()=>new T.Float32BufferAttribute(new Float32Array(buffer.byteLength/4),3)
  const marks=new T.BufferGeometry(),pos=part(),shape=part(),randomN=random(52027)
  marks.setAttribute('position',pos);marks.setAttribute('shape',shape)
  const height={value:1},positions={start:0,count:0},shapes={start:0,count:0}
  const cloud=new T.Points(marks,new T.ShaderMaterial({
    uniforms:{height},transparent:true,depthWrite:false,
    vertexShader:`
    uniform float height;
    attribute vec3 shape;
    varying vec3 brush;
    void main(){
      vec4 q=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp(shape.y*height/max(.1,-q.z),2.,92.);
      brush=shape;
    }`,
    fragmentShader:`
    varying vec3 brush;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float a=brush.z*4.+brush.x;
      if(brush.x<2.)p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
      float d=length(p),alpha=1.-smoothstep(.57,1.,brush.z);
      vec3 c;
      if(brush.x<.5){
        d=length(p*vec2(1.05,1.53))+.12*sin(6.*p.x);
        c=mix(vec3(.34,.139,.066),vec3(.78,.41,.15),smoothstep(-.38,.2,-p.y));
      }else if(brush.x<1.5){
        d=abs(p.y*2.16)+p.x*p.x;
        c=mix(vec3(.11,.43,.28),vec3(.8,.91,.16),smoothstep(-.23,.08,p.y));
      }else if(brush.x<2.5){
        d=length(p*vec2(1.52,1.04))+p.y*.17;
        c=mix(vec3(.13,.68,.95),vec3(1.,1.,.94),smoothstep(-.33,.32,-p.y));
      }else if(brush.x<3.5){
        d=pow(sqrt(abs(p.x))+sqrt(abs(p.y)),2.);
        c=mix(vec3(1.,1.,.83),vec3(1.,.69,.09),smoothstep(.33,.8,d));
      }else{
        c=vec3(1.,.927,.79);
        alpha*=.39*sin(brush.z*3.14159)*(1.-smoothstep(.2,.92,d));
      }
      gl_FragColor=vec4(c,alpha*(1.-smoothstep(.72,1.,d)));
    }`}))
  cloud.frustumCulled=false;scene.add(cloud)
  const pool=Array.from({length:capacity},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,kind:0,size:0,age:0,duration:0}))
  const kitchen={x:cabin.x+1.1,y:cabin.y+1.1,z:cabin.z+2.35}
  let end=0,count=0,n=0
  function point(x,y,z,id,width,phase){
    pos.setXYZ(n,x,y,z);shape.setXYZ(n,id,width,phase);n++
  }
  function emit(type,o,eco){
    const fx=bursts[type]
    if(!fx)return
    const {kind,size,duration}=fx,total=eco?fx.compact:fx.count
    if(kind===2)o=float.position
    if(type==='cook'||type==='festival')o=kitchen
    for(let i=0;i<total;i++){
      const a=randomN()*PI*2,r=(randomN()*.72+.32)*(kind===3?1.74:1.06)
      const v=pool[end]
      v.x=o.x;v.y=(o.y??.74)+(kind===2?.03:.22);v.z=o.z
      v.kind=kind;v.size=size*(.71+randomN()*.61)
      v.vx=r*cos(a);v.vy=1.06+randomN()*2.83;v.vz=r*sin(a)
      v.age=type==='till'?-.25:0;v.duration=duration
      end=(end+1)%capacity
    }
    count=Math.min(capacity,count+total)
  }
  return ({s,dt,t,near,events,eco,reduced})=>{
    height.value=canvas.height
    if(reduced)count=0
    else for(const {type} of events)emit(type,near||s,eco)
    n=0
    // Pack survivors toward the newest end, preserving alpha blend order.
    let alive=0
    for(let i=0;i<count;i++){
      const index=(end+capacity-1-i)%capacity,v=pool[index],age=v.age+=dt
      if(age>=v.duration)continue
      if(i!==alive){
        const dst=(end+capacity-1-alive)%capacity
        pool[index]=pool[dst];pool[dst]=v
      }
      alive++
      if(age<0)continue
      const py=v.y+age*(v.vy-age*(v.kind===3?1.1:4.7))
      if(py<0)continue
      point(v.x+age*v.vx,py,v.z+age*v.vz,v.kind,v.size,age/v.duration)
    }
    count=alive
    for(const m of stacks)if(m.visible){
      const a=reduced?.5:Math.max(0,sin(t*2.48+m.position.x))
      if(a>.1)point(m.position.x,m.position.y+.236,m.position.z,3,.245*a,.13)
    }
    if(!reduced){
      const size=eco?3:6
      for(let i=0;i<size;i++){
        const p=(t*.51+i/size)%1
        point(cabin.x+1.4+p*.88,cabin.y+4.78+p*1.8,cabin.z-.86+.14*sin(7.*p+t),4,.42+.66*p,p)
        if(s.meals)point(cabin.x+1.1+.068*sin(t*3.+6.*p),cabin.y+1.15+p*.82,cabin.z+2.35,4,.12+.28*p,p)
      }
    }
    marks.setDrawRange(0,n)
    if(n){
      // The renderer clears the ranges after upload. Only stream live triples.
      positions.count=shapes.count=n*3
      pos.updateRanges[0]=positions;shape.updateRanges[0]=shapes
      pos.needsUpdate=shape.needsUpdate=true
    }
    cloud.visible=n!==0
  }
}
