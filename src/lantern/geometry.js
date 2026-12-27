import {forms} from './vendor/forms.js'
function form(key){
  const geo=new T.BufferGeometry(),data=forms[key]
  geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(data.normals,3))
  return geo
}
import {createAssetDescriptor,createMaterialDescriptor,sceneInstance,sceneSort} from './vendor/services.js'
import * as T from './vendor/view.js'
const vec=(x,y,z)=>new T.Vector3(x,y,z)
function frond([,c,x,y,z,a,l,w,rise,cuts],small){
  const pts=[],n=cuts?24:small?3:7
  function at(t,s){
    let width=w*Math.pow(Math.sin(Math.PI*t),.66)
    if(cuts&&Math.round(t*n)%4===3&&t>.24)width*=.29
    const k=t*l,dy=t*rise+Math.sin(Math.PI*t)*l*.29
    return [x+k*Math.cos(a)-Math.sin(a)*s*width,y+dy-Math.abs(s)*width*.52,z+k*Math.sin(a)+Math.cos(a)*s*width]
  }
  for(let i=0;i<n;i++)for(let side of [-1,1]){
    const t=i/n,v=(i+1)/n,A=at(t,0),B=at(t,side),C=at(v,0),D=at(v,side)
    pts.push(...(side>0?[...A,...B,...C,...B,...D,...C]:[...A,...C,...B,...C,...D,...B]))
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
  return g
}
export function assemble(asset){
  const groups=[]
  for(const p of asset.pieces){
    const [kind,c,x,y,z,w,h,d,rx,ry,rz]=p
    let g
    if(kind==='quad'){
      g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute([...p.slice(2,11),...p.slice(2,5),...p.slice(8,14)],3))
      g.computeVertexNormals()
    }else if(kind==='frond')g=frond(p,asset.family==='grass'||asset.family==='flowers')
    else if(kind==='beam'){
      const diff=vec(w-x,h-y,d-z)
      g=form('spar').scale(rx,diff.length()+.015,rx)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),diff.normalize()))
      g.translate((x+w)/2,(y+h)/2,(z+d)/2)
    }else{
      if(kind==='box')g=form('box').scale(w,h,d)
      if(kind==='oval')g=form(asset.family==='flowers'?'petal':'oval').scale(w,h,d)
      if(kind==='stone')g=new T.IcosahedronGeometry(1,0).scale(w,h,d)
      if(kind==='round')g=new T.CylinderGeometry(d,w,h,16)
      g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
    }
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const colors=[],col=new T.Color(c),pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      const ambient=kind==='frond'?.86+.26*Math.min(1,Math.max(0,(pos.getY(i)-y+.8)/1.36)):.98
      colors.push(col.r*ambient,col.g*ambient,col.b*ambient)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    groups.push(g)
  }
  const geo=T.mergeGeometries(groups)
  geo.computeBoundingBox()
  return geo
}
export async function library(engine,source){
  const assets={},session=engine.n.sequence.prepare(source)
  const types={cottage:1,lighthouse:1,boat:1,farmer:1,arm:1,leg:1,pier:1,cloud:3,gull:1,
    palm:4,coconuts:4,flowers:4,crop:4,bed:4,grass:2,shell:1,step:4,boulder:3,lamp:1,pennant:4,garland:1,ray:1}
  const breeze={value:0}
  const finish=createMaterialDescriptor({id:'hand-painted',roughness:.83,metalness:.014})
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const glazed=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:finish.roughness,metalness:finish.metalness})
  const wind=solid.clone()
  wind.onBeforeCompile=shader=>{
    shader.uniforms.clock=breeze
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float sway=clamp((position.y-2.)*.45,0.,1.);
    transformed.x+=.093*sin(clock*1.45+position.z)*sway;
    transformed.y+=.068*sin(clock*1.9+position.x*2.)*sway;
    `)
  }
  for(const [type,n] of Object.entries(types)){
    assets[type]=[]
    for(let variant=0;variant<n;variant++){
      const {asset}=await session.run({family:type,variant,seed:73})
      const descriptor=createAssetDescriptor({id:type+'-'+variant,type:'mesh',providerId:'atelier',source:{family:type,variant,seed:73}})
      const geo=assemble(asset)
      geo.name=descriptor.id;geo.userData.asset=descriptor
      assets[type].push(geo)
    }
  }
  const mesh=(type,i=0)=>new T.Mesh(assets[type][i%assets[type].length],type==='palm'?wind:['farmer','boat','lighthouse','cottage'].includes(type)?glazed:solid)
  function batch(scene,type,placements,shadow=true){
    const template=new T.Group(),instancesByVariant=[]
    for(let i=0;i<assets[type].length;i++){
      const rows=placements.filter(p=>(p.v||0)%assets[type].length===i)
      if(!rows.length)continue
      const m=new T.InstancedMesh(assets[type][i],type==='palm'?wind:solid,rows.length)
      const instances=sceneSort(rows.map(({x,y,z},index)=>sceneInstance({id:String(index),assetId:m.geometry.name,materialId:finish.id,depth:0,position:[x,y,z]})))
      instances.forEach(({id,position:[x,y,z]},idx)=>{
        const {angle=0,scale=1}=rows[Number(id)]
        template.position.set(x,y,z);template.rotation.y=angle;template.scale.setScalar(scale)
        template.updateMatrix();m.setMatrixAt(idx,template.matrix)
      })
      m.castShadow=shadow;m.receiveShadow=true;scene.add(m);instancesByVariant.push({m,total:m.count})
    }
    return instancesByVariant
  }
  return {assets,mesh,batch,breeze}
}
