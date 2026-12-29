import {terrainWindow} from './visibility.js'
import {drawingMaterial} from './paper.js'
import * as T from './vendor/view.js'
import {random} from './world.js'
import {shoreDistance,ground,pathDistance,cliff,tideAtlas} from './terrain.js'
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
uniform sampler2D tide;
uniform float tideSpan,deepRadius;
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
 // The painted wash, bright tide marks and the walkable shore all
 // follow the same irregular bank, including the harbour and pond.
 float edge=max(abs(v.x),abs(v.y));
 float shelf=-20.;
 if(edge<64.)shelf=mix(textureLod(tide,.5+v/tideSpan,0.).r*26.-20.,-20.,smoothstep(56.,64.,edge));
 float r=1.-shelf*.122;
 vec3 d=normalize(p-cameraPosition);
 // Distant water keeps its marker wash and paper tooth. Expensive
 // crest, wake and sparkle work stays around the playable shoreline.
 if(r>3.42&&(lean>0.||dot(v,v)>deepRadius*deepRadius)){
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
 float pond=1.-smoothstep(7.,8.5,length((v-vec2(-22.,-20.))*vec2(.88,1.1)));
 c=mix(c,mix(vec3(.55,.88,.69),vec3(.16,.61,.62),smoothstep(.95,1.62,r)),pond);
 float fres=clamp(1.+d.y,.0,1.);fres*=fres;fres*=fres;
 c=mix(c,vec3(.52,.63,.724),fres*.69);
 c+=.19*(bank-.16)+.062*(rough-.51);
 float foam=0.;
 if(r<1.3){
 float wave=sin(33.*r+(1.8-pond)*t+2.8*rough);
 foam=(1.-smoothstep(1.022,1.066,r+.046*rough+.023*wave))+
    smoothstep(.84,.97,wave)*(1.-smoothstep(1.04,1.29,r))*.68;
 foam*=1.-pond*.69;
 // A pale, broken second contour reads like a dry-brush stroke at map scale.
 float second=abs(r-1.212-.024*wave-.04*rough);
 foam+=.57*(1.-smoothstep(.01,.034,second))*smoothstep(.26,.68,rough);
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
// Cull water buried under solid ground once, before the first frame. Blocks
// share the terrain lattice and align with its largest eight-cell face.
// No LOD can bridge a block boundary. Keep low sand for depth precision when
// looking down from the chart. The outer ring uses the same edge vertices.
const oceanRadius=1100
function waterSurface(q,steps){
  const block=8,stride=steps+1,n=steps/block
  const side=n+3,positions=[],indices=[]
  const axis=i=>i===0?-oceanRadius:i===n+2?oceanRadius:q.getX((i-1)*block)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++)positions.push(axis(i),0,axis(j))
  function submerged(start){
    for(let y=0;y<=block;y++)for(let x=0;x<=block;x++){
      if(q.getY(start+y*stride+x)<=.32)return true
    }
    return false
  }
  for(let j=0;j<side-1;j++)for(let i=0;i<side-1;i++){
    if(i>0&&j>0&&i<=n&&j<=n&&!submerged(((j-1)*stride+i-1)*block))continue
    const a=i+j*side,b=a+side
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  surface.setIndex(indices)
  return surface
}
export function shore(scene,map,ink){
  const sun=new T.Vector3(.061,.117,-1).normalize()
  const {data,side,metres}=tideAtlas()
  const pixels=new Uint8Array(data.length*4)
  for(let i=0;i<data.length;i++)pixels[4*i]=data[i]
  const tide=new T.DataTexture(pixels,side,side)
  tide.minFilter=tide.magFilter=T.LinearFilter
  tide.needsUpdate=true
  const uniforms={deepRadius:{value:2200},tide:{value:tide},tideSpan:{value:metres},lean:{value:0},lineOut:{value:0},wakePower:{value:0},lamps:{value:0},eye:{value:new T.Vector2()},wax:ink.wax,t:{value:0},sun:{value:sun},night:{value:0}}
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
  // Spend the extra samples where the camera sees painted details up
  // close. The outer trails and tide line share a 60 cm lattice.
  const half=104,steps=half*2,stride=steps+1
  const axis=n=>Math.sign(n)*(Math.min(Math.abs(n),40)*.3+Math.max(0,Math.abs(n)-40)*.625)
  const grid=new T.PlaneGeometry(104,104,steps,steps)
  const q=grid.attributes.position,seed=random(map.terrain.seed)
  const colors=new Float32Array(q.count*3),marks=new Float32Array(q.count*3)
  const banks=new Float32Array(q.count),paths=new Float32Array(q.count)
  const clamp=t=>Math.min(1,Math.max(0,t))
  const base=new T.Color(),sand=new T.Color(0xffd694),green=new T.Color(0x91c34c)
  const dark=new T.Color(0x428948),dry=new T.Color(0xd2ad48),ochre=new T.Color(0xc08651)
  const stone=new T.Color(0x8d7166),straw=new T.Color(0xe5d255),woods=new T.Color(0x3b8e65)
  const track=new T.Color(0xf5c579),blush=new T.Color(0xd98561)
  for(let i=0;i<q.count;i++){
    const x=axis(i%stride-half),z=axis(Math.floor(i/stride)-half)
    const bank=shoreDistance(x,z),y=ground(x,z,bank)
    q.setXYZ(i,x,y,z)
    const path=pathDistance(x,z)
    banks[i]=bank;paths[i]=path
    const d=.5+.25*Math.cos(.75*x+1.5*z)+.25*Math.sin(2*x-.74*z)
    const bloom=.5+.34*Math.sin(.21*x+.09*z)+.16*Math.cos(.25*z-.1*x)
    const field=clamp(1-((x-3)/22)**2-((z-30)/19)**2)
    const forest=clamp(1-((x+28)/25)**2-((z+12)/21)**2)
    base.copy(green).lerp(dark,.40*d+.15*bloom).lerp(dry,.21*bloom)
    base.lerp(straw,field*(.43+.45*bloom)).lerp(woods,forest*(.5+.33*d))
    const rock=cliff(x,z)
    const face=rock*clamp((4.45-bank)*1.3)
    base.lerp(sand,clamp((3.12+.56*d+.34*seed()-bank)*1.24))
    base.lerp(ochre,face).lerp(stone,face*(.47+.38*Math.sin(3.2*y+.62*x)))
    base.lerp(blush,clamp((1.41+.19*d-path)*2)*.40)
    base.lerp(track,clamp((1.10+.21*seed()+.09*bloom-path)*2.45))
    base.lerp(sand,clamp((.87+.11*d-path)*2.16)*(.44+.3*d))
    base.multiplyScalar((.94+seed()*.11)*(1-.23*clamp((1-bank)*1.21)))
    base.toArray(colors,i*3)
    marks[i*3]=.16*x-.059*z
    marks[i*3+1]=.21*z+.077*x
  }
  const water=new T.Mesh(waterSurface(q,steps),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:sea}))
  // Fill only the pixels still visible beyond the opaque island.
  water.renderOrder=10;skyMesh.renderOrder=11
  scene.add(skyMesh,water)
  grid.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  grid.computeVertexNormals()
  grid.setAttribute('stroke',new T.Float32BufferAttribute(marks,3))
  // A patch keeps every sample along its perimeter, even at map scale.
  // This lets adjacent patches choose different detail without skirts or
  // cracks. Every level shares the original colours, normals and stroke UVs.
  // Use Hilbert order to keep nearby tiles adjacent in each immutable index buffer. A view
  // spanning several rows can then submit fewer short, disjoint ranges.
  function order(x,y,span){
    let d=0
    for(let bit=span>>1;bit>0;bit>>=1){
      const right=x&bit?1:0,up=y&bit?1:0
      d+=bit*bit*((3*right)^up)
      if(!up){
        if(right){x=span-1-x;y=span-1-y}
        const t=x;x=y;y=t
      }
    }
    return d
  }
  const patch=16,pieces=[],levels=[[],[],[],[],[],[]],boundary=new Uint8Array(q.count)
  function dryFace(list,a,b,c){
    if(q.getY(a)>=0||q.getY(b)>=0||q.getY(c)>=0)list.push(a,b,c)
  }
  // At chart distance keep the trail on a finer lattice. Check every
  // original height against the two candidate planes, including the outer
  // bank and each cliff. Any wet sample forces subdivision to the tide line.
  function chartCell(at,size,m,span,tolerance){
    if(size===8&&paths[m]<.8+.52*span||size===4&&paths[m]<.45+.32*span)return false
    const a=q.getY(at),b=q.getY(at+size*stride),c=q.getY(at+size*(stride+1)),d=q.getY(at+size)
    for(let y=0;y<=size;y++)for(let x=0;x<=size;x++){
      const h=q.getY(at+y*stride+x)
      const plane=a+((d-a)*x+(b-a)*y+(a+c-b-d)*Math.max(0,x+y-size))/size
      if(h<=0||Math.abs(plane-h)>tolerance)return false
    }
    return true
  }
  // Triangulate one half of a chart cell from its right-angle corner.
  // Walk the two marked legs to their common diagonal without adding a
  // centre vertex. Adjacent cells use the exact same boundary samples.
  function chartHalf(list,origin,width,down,right){
    const next=(step,i)=>{
      do{i++}while(!boundary[origin+step*i])
      return i
    }
    let y=next(down,0),x=next(right,0)
    list.push(origin,origin+y*down,origin+x*right)
    while(y<width||x<width){
      const l=origin+y*down,r=origin+x*right
      if(y<=x){y=next(down,y);list.push(l,origin+y*down,r)}
      else{x=next(right,x);list.push(l,origin+x*right,r)}
    }
  }
  function bake(start,level,width=patch){
    const stitched=width===steps
    const list=levels[stitched?(level===3?4:5):level],tiles=[],first=list.length
    const mark=(at,size)=>{
      if(size===1){
        const b=at+stride
        dryFace(list,at,b,at+1);dryFace(list,b,b+1,at+1)
        if(level)boundary[at]=boundary[b]=boundary[at+1]=boundary[b+1]=1
        return
      }
      const h=size/2,m=at+h*(stride+1),v=at+size*stride
      // Resolve narrow paths and steep banks at higher density than lawns.
      // Keep every intersected wet cell at native resolution in all levels.
      const span=(q.getX(at+size)-q.getX(at)+q.getZ(v)-q.getZ(at))*.5
      if(banks[m]<-span*1.6)return
      const rock=cliff(q.getX(m),q.getZ(m))
      const rough=Math.abs(q.getY(m)-(q.getY(at+size)+q.getY(v))*.5)
      const merge=stitched?chartCell(at,size,m,span,level===2?.085:.135):
        level===3?chartCell(at,size,m,span,.18):
        level===1?rock===0&&banks[m]>4.5&&paths[m]>1.7:
        banks[m]>span*1.5&&rough<.12&&
        (size===2||(!rock&&paths[m]>.95+span*.5))
      if(!merge){
        mark(at,h);mark(at+h,h);mark(at+h*stride,h);mark(at+h*(stride+1),h)
        return
      }
      boundary[at]=boundary[v]=boundary[at+size]=boundary[v+size]=1
      tiles.push(at,size)
    }
    const side=1<<level
    if(level)for(let y=0;y<=width;y++){
      const i=start+y*stride
      boundary.fill(0,i,i+width+1)
      if(!y||y===width)boundary.fill(1,i,i+width+1)
      else boundary[i]=boundary[i+width]=1
    }
    for(let j=0;j<width;j+=side)for(let i=0;i<width;i+=side)mark(start+j*stride+i,side)
    for(let k=0;k<tiles.length;k+=2){
      const a=tiles[k],w=tiles[k+1],b=a+w*stride,c=b+w,d=a+w
      if(level===3||stitched){
        chartHalf(list,a,w,stride,1)
        chartHalf(list,c,w,-stride,-1)
        continue
      }
      const edge=[]
      for(let i=a;i<b;i+=stride)if(boundary[i])edge.push(i)
      for(let i=b;i<c;i++)if(boundary[i])edge.push(i)
      for(let i=c;i>d;i-=stride)if(boundary[i])edge.push(i)
      for(let i=d;i>a;i--)if(boundary[i])edge.push(i)
      if(edge.length===4)list.push(a,b,d,b,c,d)
      else{
        // A shared edge can border several shorter cells.
        const mid=(a+c)/2
        for(let j=0;j<edge.length;j++)list.push(mid,edge[j],edge[(j+1)%edge.length])
      }
    }
    const run={start:first,count:list.length-first}
    if(!run.count||level>=3||stitched)return run
    // Fixed four-cell clusters. Use all the vertices for bounds including
    // transition fans. Include the surrounding banks on the walking lens.
    const bins=[]
    for(let i=first;i<list.length;i+=3){
      const v=Math.min(list[i],list[i+1],list[i+2])-start
      const col=Math.min(list[i]%stride,list[i+1]%stride,list[i+2]%stride)-start%stride
      const bin=order(Math.floor(col/4),Math.floor(v/(4*stride)),4)
      const cluster=bins[bin]??=[]
      cluster.push(list[i],list[i+1],list[i+2])
    }
    let offset=first
    run.cells=[]
    for(const bin of bins){
      if(!bin)continue
      const begin=offset
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
      for(const v of bin){
        const x=q.getX(v),y=q.getY(v),z=q.getZ(v)
        x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
        x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
        list[offset++]=v
      }
      run.cells.push({start:begin,count:bin.length,x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
        hx:(x1-x0)*.5,hy:(y1-y0)*.5,hz:(z1-z0)*.5})
    }
    return run
  }
  const sequence=[],gridSpan=2**Math.ceil(Math.log2(steps/patch))
  for(let j=0;j<steps;j+=patch)for(let i=0;i<steps;i+=patch)
    sequence.push({i,j,key:order(i/patch,j/patch,gridSpan)})
  sequence.sort((a,b)=>a.key-b.key)
  for(const {i,j} of sequence){
    const a=j*stride+i,c=a+patch*(stride+1)
    const full=bake(a,0)
    if(!full.count)continue
    let lo=Infinity,hi=-Infinity
    for(let y=0;y<=patch;y++)for(let x=0;x<=patch;x++){
      const v=q.getY(a+y*stride+x)
      lo=Math.min(lo,v);hi=Math.max(hi,v)
    }
    const dx=q.getX(c)-q.getX(a),dz=q.getZ(c)-q.getZ(a)
    pieces.push({x:q.getX(a)+dx*.5,y:(lo+hi)*.5,z:q.getZ(a)+dz*.5,
      hx:dx*.5,hy:(hi-lo)*.5,hz:dz*.5,r:Math.hypot(dx,dz,hi-lo)*.5+.001,runs:[full,bake(a,1),bake(a,2),bake(a,3)],far:false,chart:false})
  }
  // Above the last mixed level there are no fine neighbours. Stitch
  // the same accepted chart cells globally without artificial patch seams.
  const island=bake(0,3,steps)
  // Once the nearest walking tiles leave range, switch to a continuous
  // four-cell mesh. Use a tighter height limit than the map and retain
  // all wet edges and path samples. Reuse the surveyed vertex buffers.
  bake(0,2,steps)
  const material=[drawingMaterial(ink,'terrain')]
  const meshes=levels.map((index,l)=>{
    const g=l?new T.BufferGeometry():grid
    if(l)for(const [k,attr] of Object.entries(grid.attributes))g.setAttribute(k,attr)
    g.setIndex(index)
    return g
  })
  const land=new T.Mesh(grid,material),atlas=new T.Mesh(meshes[2],material),chart=new T.Mesh(meshes[3],material)
  for(const m of [land,atlas,chart]){m.layers.set(1);m.receiveShadow=true;scene.add(m)}
  atlas.visible=chart.visible=false
  const pool=levels.map(()=>pieces.map(()=>({materialIndex:0})))
  meshes[4].addGroup(island.start,island.count,0)
  const approachWindow=terrainWindow(meshes[5])
  // A short off-screen gap costs less than another draw. Never bridge
  // a patch rendered by a different mesh, which would double its surface.
  let lastLevel
  function include(level,groups,{start,count}){
    if(!count)return
    const last=groups[groups.length-1]
    const gap=lastLevel===level?768:0
    lastLevel=level
    if(last&&last.start+last.count+gap>=start)last.count=start+count-last.start
    else{
      const run=pool[level][groups.length]??={materialIndex:0}
      run.start=start;run.count=count;groups.push(run)
    }
  }
  let local=0
  function detail(compact){
    local=compact?1:0
    land.geometry=meshes[local]
    land.visible=true;atlas.visible=chart.visible=false
  }
  function cull(visible,eye){
    // Keep the horizon unless the sea spans every ray within the far plane.
    skyMesh.visible=!visible.aboveWater?.(oceanRadius-1)
    // Bring the simpler open-water wash in from the horizon as the lens
    // rises. Do not toggle every deep-water pixel at a single altitude.
    uniforms.deepRadius.value=eye?Math.max(0,150-2*eye.y):2200
    // The approach band overlaps the map band so reversing a wheel or
    // pinch across the threshold does not churn the index buffer.
    if(local&&eye&&eye.y>=(chart.geometry===meshes[4]?84:90)){
      land.visible=atlas.visible=false
      chart.geometry=meshes[4]
      chart.visible=true
      return
    }
    chart.geometry=meshes[3]
    if(local&&eye&&eye.y>=(atlas.geometry===meshes[5]?38:41)){
      land.visible=chart.visible=false
      atlas.geometry=meshes[5]
      approachWindow(visible)
      atlas.visible=atlas.geometry.groups.length>0
      return
    }
    atlas.geometry=meshes[2]
    const near=land.geometry.groups,far=atlas.geometry.groups,wide=chart.geometry.groups
    near.length=far.length=wide.length=0
    lastLevel=-1
    for(const tile of pieces){
      const {x,y,z,r}=tile
      const state=visible.box?visible.box(tile):visible(x,y,z,r)?1:-1
      if(state<0)continue
      const radius=(local?18:32)+r+(tile.far?0:3)
      const d=eye?(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2:0
      tile.far=d>radius*radius
      tile.chart=local===1&&d>(r+(tile.chart?70:75))**2
      const level=tile.chart?3:tile.far?2:local,groups=tile.chart?wide:tile.far?far:near
      const run=tile.runs[level]
      if(state===0&&run.cells){
        for(const cell of run.cells)if(visible.box(cell)>=0)include(level,groups,cell)
      }else include(level,groups,run)
    }
    land.visible=!!near.length;atlas.visible=!!far.length;chart.visible=!!wide.length
  }
  return {...uniforms,detail,cull}
}
