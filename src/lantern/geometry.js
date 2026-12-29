import {bindRoot} from './roots.js'
import {maxHinges} from './sightline.js'
import {markPart,paperStock,drawingMaterial} from './paper.js'
import {forms} from './vendor/forms.js'
// Within a single part, both paper coordinates and paint are functions of
// position. Share identical corners before adding those attributes. Weld
// neither across part boundaries (different ink seeds) nor across hard edges.
function indexPart(g){
  const {position,normal}=g.attributes,p=position.array,n=normal.array
  const positions=[],normals=[],indices=[],remap=[],byX=new Map()
  for(let j=0;j<p.length;j+=3){
    // Sail tips and bow quads collapse to a single triangle. Discard the
    // zero-area half before it leaves an unused vertex in every buffer.
    if(n[j]===0&&n[j+1]===0&&n[j+2]===0){remap.push(-1);continue}
    let bucket=byX.get(p[j])
    if(!bucket)byX.set(p[j],bucket=[])
    let k=bucket.find(i=>p[j+1]===positions[i+1]&&p[j+2]===positions[i+2]&&
      n[j]===normals[i]&&n[j+1]===normals[i+1]&&n[j+2]===normals[i+2])
    if(k===undefined){
      k=positions.length
      bucket.push(k)
      positions.push(p[j],p[j+1],p[j+2])
      normals.push(n[j],n[j+1],n[j+2])
    }
    remap.push(k/3)
  }
  const source=g.index?.array
  for(let i=0;i<(source?.length??position.count);i+=3){
    const a=remap[source?source[i]:i],b=remap[source?source[i+1]:i+1],c=remap[source?source[i+2]:i+2]
    if(a>=0&&b>=0&&c>=0&&a!==b&&b!==c&&a!==c)indices.push(a,b,c)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.clearGroups()
  return g.setIndex(indices)
}
const templates=new Map()
function form(key){
  if(templates.has(key))return new T.BufferGeometry().copy(templates.get(key))
  let geo
  // Preserve the exact icosahedral outline of a distant crown. Use a
  // radial normal at each shared corner instead of 60 face corners.
  if(key==='crown'){
    geo=new T.IcosahedronGeometry(1,0)
    geo.attributes.normal.array.set(geo.attributes.position.array)
  }
  // At map distances all four rock surfaces together span a handful
  // of pixels. Keep their separate axes and hues, sharing the equator.
  else if(key==='pebble')geo=new T.SphereGeometry(1,4,2).scale(1.05,1,1.05)
  else if(key==='silhouette')geo=new T.SphereGeometry(1,5,2)
  else if(key==='floret')geo=new T.SphereGeometry(1,5,2).scale(.866,1,.866)
  else if(key==='crumb'){
    // The lower half lies in the dirt. Sink the rim to meet the furrow
    // even at the edge of a raised bed and keep all five upper facets.
    const ball=new T.SphereGeometry(1,5,2)
    ball.setIndex(Array.from(ball.index.array.subarray(0,15)))
    geo=ball.toNonIndexed()
    geo.scale(1,1.55,1);geo.translate(0,-.55,0)
    geo.computeVertexNormals()
  }
  // Joint ends are inside the adjacent segment or the canopy.
  else if(key==='twig')geo=new T.CylinderGeometry(1,1,1,3,1,true)
  else if(key==='pin')geo=new T.CylinderGeometry(1,1,1,4)
  else{
    const data=forms[key]
    geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(data.normals,3))
  }
  geo.deleteAttribute('uv')
  templates.set(key,indexPart(geo))
  return new T.BufferGeometry().copy(geo)
}
import {createAssetDescriptor,createMaterialDescriptor,sceneInstance,sceneSort} from './vendor/services.js'
import * as T from './vendor/view.js'
const vec=(x,y,z)=>new T.Vector3(x,y,z)
function frond([kind,c,x,y,z,a,l,w,rise,cuts],small,eco){
  const pts=[],indices=[],n=eco==='miniature'?2:eco==='far'?(cuts?5:2):cuts?(eco?12:24):small?(eco?2:3):(eco?4:7)
  const vein=kind==='vein',ca=Math.cos(a),sa=Math.sin(a)
  function at(t,s){
    const arc=Math.sin(Math.PI*t)
    let width=vein?w*(1-t):w*Math.pow(arc,.66)
    // The same three notches survive a quality change, including the tip.
    if(cuts&&Math.round(t*24)%8===6)width*=.29
    const k=t*l,dy=t*rise+arc*l*.29
    pts.push(x+k*ca-sa*s*width,y+dy+(vein?.011:-Math.abs(s)*width*.52),z+k*sa+ca*s*width)
    return pts.length/3-1
  }
  if(vein){
    // Compact palms keep the rib ends and every other bend.
    for(let i=1;i<=11;i+=eco?2:1){
      const a=at(i/12,-1),b=at(i/12,1)
      if(i>1)indices.push(a-2,b-2,a,b-2,b,a)
    }
  }else for(let side of [-1,1]){
    // Share knots along each blade half. Split only the central crease.
    let a=at(0,0),b=a
    for(let i=1;i<=n;i++){
      const c=at(i/n,0),d=i===n?c:at(i/n,side)
      if(a!==b)indices.push(a,side>0?b:c,side>0?c:b)
      if(c!==d)indices.push(side>0?b:c,d,side>0?c:b)
      a=c;b=d
    }
  }
  const g=new T.BufferGeometry().setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
  return g
}
export function assemble(asset,eco=false){
  const groups=[],hulls=[]
  let count=0
  const miniature=eco==='miniature',far=eco==='far'||miniature
  // Long supports need interior rings in the arc. Do not tessellate
  // their tips or any parts of an unrelated asset.
  const segments=(a,b)=>{
    if(!asset.root||asset.family==='sails'||far&&asset.family!=='sign')return 1
    const [foot,span]=asset.root
    if(Math.min(a,b)>=foot+span||Math.max(a,b)<=foot)return 1
    return Math.min(9,Math.max(1,Math.round(Math.abs(b-a)*(far?2:eco?4:5)/span)))
  }
  const pieces=miniature&&asset.miniature?asset.miniature:far?asset.distant:asset.pieces
  for(const [partIndex,p] of pieces.entries()){
    if(eco&&p[15])continue
    // A walking shot still shows the eyes, brim, band and backpack.
    // The short hat stitches are thinner than a pixel at this scale.
    if(eco===true&&asset.family==='farmer'&&p[0]==='beam'&&p[3]>1.5&&p[8]<.011)continue
    if(miniature&&asset.family==='boulder'&&partIndex>1)continue
    const [kind,c,x,y,z,w,h,d,rx,ry,rz]=p
    let g
    if(kind==='quad'){
      g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute([...p.slice(2,11),...p.slice(2,5),...p.slice(8,14)],3))
      g.computeVertexNormals()
    }else if(kind==='frond'||kind==='vein')g=frond(p,asset.family==='grass'||asset.family==='flowers',eco)
    else if(kind==='beam'){
      const diff=vec(w-x,h-y,d-z)
      // Sample a thin stem densely inside its flexible span. Above
      // the curve one section reaches the flower head. Keep the same
      // five-sided contact ring for compact and distant flowers.
      const stem=asset.family==='flowers'&&eco
      const steps=stem?(far?1:5):segments(y,h)
      g=steps>1||stem?new T.CylinderGeometry(1,1,1,eco?5:7,steps):
        form(miniature?'twig':far||rx<.015||eco&&rx<.04?'pin':'spar')
      if(stem&&!far){
        const top=Math.min(.95,(asset.root[0]+asset.root[1]-y)/(h-y))
        const pos=g.attributes.position
        for(let i=0;i<pos.count;i++){
          const u=pos.getY(i)+.5
          if(u>0&&u<1)pos.setY(i,u*top*steps/(steps-1)-.5)
        }
      }
      g.scale(rx,diff.length()+.015,rx)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),diff.normalize()))
      g.translate((x+w)/2,(y+h)/2,(z+d)/2)
    }else{
      if(kind==='box'){
        const steps=segments(y-h/2,y+h/2)
        g=steps>1?new T.BoxGeometry(w,h,d,1,steps,1):form('box').scale(w,h,d)
      }
      if(kind==='oval'){
        const flower=asset.family==='flowers'
        const key=far?'silhouette':flower&&eco?'floret':flower||eco||Math.max(w,h,d)<.058?'petal':'oval'
        g=form(key)
        // Align the low-poly poles down each scallop rib so the fine tips
        // retain their length and a turn cannot invert the highlight.
        if(eco&&asset.family==='shell'&&d>2*w)g.rotateX(Math.PI/2)
        g.scale(w,h,d)
      }
      if(kind==='stone'){
        if(miniature)g=asset.family==='banyan'?form('silhouette').scale(1.08,1,1.08):form('pebble')
        else if(far)g=form(asset.family==='banyan'?'crown':'silhouette')
        else g=eco&&asset.family==='bed'&&w<.1?form('crumb'):new T.IcosahedronGeometry(1,0)
        g.scale(w,h,d)
      }
      if(kind==='round'){
        const r=Math.max(w,d)
        const sides=far&&['pier','sign','leg','arm','forearm'].includes(asset.family)?4:
          eco&&asset.family==='farmer'&&r>.28?12:
          eco?(r<.04?4:h<.05?6:7):(r<.095?9:16)
        g=new T.CylinderGeometry(d,w,h,sides,segments(y-h/2,y+h/2))
        // Only the visible sides and tops of the garden stakes are needed.
        if(eco&&asset.family==='bed'){
          const top=g.groups[1]
          g.setIndex(Array.from(g.index.array.subarray(0,top.start+top.count)))
        }
      }
      g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
    }
    if(!g.index||kind==='round')indexPart(g)
    // Retained leaf and fruit panels retain their original ink phase.
    const original=far?asset.pieces.indexOf(p):partIndex
    markPart(g,kind==='vein'?['frond',...p.slice(1)]:p,asset,original<0?partIndex:original)
    g.deleteAttribute('uv')
    const colors=new Float32Array(g.attributes.position.count*3),col=new T.Color(c),pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      let ambient=kind==='frond'?.86+.26*Math.min(1,Math.max(0,(pos.getY(i)-y+.8)/1.36)):.98
      // Darken the cut end grain and the vertical face of the soil roll.
      if(asset.family==='pier'&&kind==='box'&&d>2&&Math.abs(g.attributes.normal.getZ(i))>.9)
        ambient=pos.getY(i)<-.05?.34:.72
      if(asset.family==='bed'&&kind==='quad'&&Math.max(Math.abs(pos.getX(i)),Math.abs(pos.getZ(i)))>.80)
        ambient=.68
      colors[3*i]=col.r*ambient;colors[3*i+1]=col.g*ambient;colors[3*i+2]=col.b*ambient
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    // Only closed miniature solids can hide their own undersides.
    // Keep the full index for lower cameras, open leaves and shadows.
    if(miniature&&kind==='stone')hulls.push([count,count+g.index.count])
    count+=g.index.count
    groups.push(g)
  }
  const geo=T.mergeGeometries(groups)
  bindRoot(geo,asset)
  if(hulls.length)geo.userData.hulls=hulls
  // Linear pigments need less bandwidth than positions. UNORM16 preserves
  // even the dark ink channels to within one part in 65535.
  const color=geo.attributes.color
  color.array=Uint16Array.from(color.array,v=>Math.round(Math.min(1,Math.max(0,v))*65535))
  color.normalized=true
  geo.computeBoundingBox()
  return geo
}
export async function library(engine,source){
  const compact=new Map(),full=new Map(),distant=new Map(),miniatures=new Map()
  const assets={},session=engine.n.sequence.prepare(source)
  const types={mill:1,sails:1,stall:1,umbrella:1,sign:1,fan:3,
    banyan:4,shrub:3,reeds:2,lily:2,blossom:3,butterfly:2,cottage:1,lighthouse:1,boat:1,farmer:1,arm:1,leg:1,pier:1,cloud:3,gull:1,
    palm:4,coconuts:4,flowers:4,crop:4,bed:4,grass:2,shell:1,step:4,boulder:3,lamp:1,pennant:4,garland:1,ray:1,
    can:1,hoe:1,pouch:1,rod:1,float:1,oil:1,pot:1,table:1,forearm:1,drop:1,ripple:1,ripe:1,thread:2}
  const breeze={value:0}
  const finish=createMaterialDescriptor({id:'hand-painted',roughness:.83,metalness:.014})
  const ink={tower:{value:vec(0,1,0)},house:{value:vec(0,1,0)},
    arcs:{value:new Float32Array(maxHinges*3)},
    bends:{value:new Float32Array(maxHinges*4)},bendCount:{value:0},finish:{value:vec(0,0,0)},
    ranges:{value:vec(0,0,0)},wash:{value:vec(0,0,0)},localShade:{value:false},actorDepth:{value:null},actorLight:{value:new T.Matrix4()},
    fastShadow:{value:false},soil:{value:vec(0,0,2)},clock:breeze,wax:{value:paperStock()},dusk:{value:0}}
  const solid=drawingMaterial(ink),occluder=drawingMaterial(ink,'occluder'),closed=drawingMaterial(ink,'closed')
  const canopy=drawingMaterial(ink,'canopy')
  solid.name=finish.id
  for(const [type,n] of Object.entries(types)){
    assets[type]=[]
    for(let variant=0;variant<n;variant++){
      const {asset}=await session.run({family:type,variant,seed:73})
      const descriptor=createAssetDescriptor({id:type+'-'+variant,type:'mesh',providerId:'atelier',source:{family:type,variant,seed:73}})
      const geo=assemble(asset)
      geo.name=descriptor.id;geo.userData.asset=descriptor
      assets[type].push(geo)
      if(asset.distant){
        const far=assemble(asset,'far')
        far.name=descriptor.id+'-far';far.userData.asset=descriptor
        distant.set(geo,far)
        if(['boulder','palm','fan','banyan','shrub'].includes(type)){
          const chart=assemble(asset,'miniature')
          chart.name=descriptor.id+'-chart';chart.userData.asset=descriptor
          miniatures.set(geo,chart)
        }
      }
      // Derive both profiles from the same accepted factory result. Only
      // background and repeating meshes change. Tools and crops stay intact.
      if(['fan','banyan','shrub','reeds','lily','blossom','butterfly','palm','coconuts','cloud','shell','pier','gull','grass','flowers','bed','cottage','lighthouse','farmer','arm','forearm'].includes(type)){
        const coarse=assemble(asset,true)
        coarse.name=descriptor.id+'-eco';coarse.userData.asset=descriptor
        compact.set(geo,coarse);full.set(coarse,geo)
      }
    }
  }
  const blocking=new Set(['fan','banyan','shrub','mill','stall','umbrella','sails','cottage','lighthouse','palm','coconuts'])
  // Keep the two faces of leaves, fabric, open surfaces and leaning scenery.
  const open=new Set(['lily','sign','reeds','blossom','butterfly','boat','gull','flowers','crop','bed','grass','pennant'])
  const material=type=>blocking.has(type)?occluder:open.has(type)?solid:closed
  const mesh=(type,i=0)=>new T.Mesh(assets[type][i%assets[type].length],material(type))
  function batch(scene,type,placements,shadow=true){
    const template=new T.Group(),instancesByVariant=[]
    for(let i=0;i<assets[type].length;i++){
      const rows=placements.filter(p=>(p.v||0)%assets[type].length===i)
      if(!rows.length)continue
      const m=new T.InstancedMesh(assets[type][i],material(type),rows.length)
      const instances=sceneSort(rows.map(({x,y,z},index)=>sceneInstance({id:String(index),assetId:m.geometry.name,materialId:finish.id,depth:0,position:[x,y,z]})))
      instances.forEach(({id,position:[x,y,z]},idx)=>{
        const {angle=0,scale=1}=rows[Number(id)]
        template.position.set(x,y,z);template.rotation.y=angle;template.scale.setScalar(scale)
        template.updateMatrix();m.setMatrixAt(idx,template.matrix)
      })
      m.layers.set(1)
      m.castShadow=shadow;m.receiveShadow=true;scene.add(m);instancesByVariant.push({m,total:m.count,canopy})
    }
    return instancesByVariant
  }
  function detail(scene,eco){
    const variants=eco?compact:full
    scene.traverse(node=>{
      const g=variants.get(node.geometry)
      if(g)node.geometry=g
    })
  }
  const geometryFor=(asset,eco)=>{
    if(eco==='miniature'&&miniatures.has(asset))return miniatures.get(asset)
    if((eco==='far'||eco==='miniature')&&distant.has(asset))return distant.get(asset)
    return eco?compact.get(asset)??asset:asset
  }
  return {assets,mesh,batch,breeze,ink,detail,geometryFor}
}
