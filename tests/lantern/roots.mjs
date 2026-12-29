import {docs} from './survey.mjs'
import assert from 'node:assert/strict'
import {Vector3} from '../../src/lantern/vendor/view.js'
import {displace,section} from '../../src/lantern/roots.js'
import {sightlines} from '../../src/lantern/sightline.js'

const docsRoots=JSON.parse(docs.Model).steps.find(s=>s.id==='inspect').bind.roots.value
function vertex(geo,i,x,z){
  const {position}=geo.attributes
  const p=new Vector3().fromBufferAttribute(position,i)
  const {turn:w,rise}=section(p.y,geo.userData.root,{})
  return displace(p,x,z,Math.sqrt(1-x*x-z*z),w*p.x,rise,w*p.z)
}

// Exercise a real trunk before testing the remaining factory profiles.
export function checkPalm(config,mesh,ink,geometryFor){
  const palm=mesh('palm',3),fruit=mesh('coconuts',3)
  const trunk=palm.geometry,top=fruit.geometry
  const {position}=trunk.attributes
  const locked=new Set(),middle=new Set()
  for(let i=0;i<position.count;i++){
    const at=new Vector3().fromBufferAttribute(position,i)
    const moved=vertex(trunk,i,.38,-.41)
    if(at.y<=.04){
      locked.add(i)
      assert(at.equals(moved),'foot slipped')
    }
    const {turn}=section(at.y,trunk.userData.root,{})
    if(turn>0&&turn<1)middle.add(+turn.toFixed(2))
  }
  assert(locked.size>4&&middle.size>6)
  for(const lod of [false,true,'far','miniature']){
    const t=geometryFor(trunk,lod),f=geometryFor(top,lod)
    assert.equal(t.userData.pivot,trunk.userData.pivot)
    assert.equal(f.userData.pivot,trunk.userData.pivot)
    const {position}=f.attributes
    for(let i=0;i<position.count;i++){
      assert.equal(section(position.getY(i),f.userData.root,{}).turn,1)
      const p=new Vector3().fromBufferAttribute(position,i),q=p.clone()
      displace(q,.48,.28,Math.sqrt(1-.48**2-.28**2),p.x,p.y-t.userData.pivot,p.z)
      assert(vertex(f,i,.48,.28).distanceTo(q)<1e-6)
    }
  }
  const actor=new Vector3(0,0,-1.35),aim=new Vector3(0,1,-1.35)
  const compare=[]
  for(const hz of [60,30]){
    const solver=sightlines({children:[palm,fruit]},ink,config.occlusion,config.architecture)
    const eye=new Vector3(0,6,9),values=[]
    for(let frame=1;frame<=hz*4;frame++){
      if(frame>hz)eye.z=-9
      solver.adjust(eye,aim,actor,1/hz,true,false,false)
      solver.update(eye,actor,1/hz,true,false,false)
      if(frame%(hz/10)===0)
        values.push(ink.bendCount.value?Math.hypot(ink.bends.value[2],ink.bends.value[3]):0)
    }
    assert(values[9]>.05&&values[10]<values[9]&&values.at(-1)===0)
    compare.push(values)
  }
  compare[0].forEach((v,i)=>assert(Math.abs(v-compare[1][i])<1e-5))
  console.log('Palm',locked.size,'fixed vertices,',middle.size,'intermediate weights. Crown, fruit and 60/30 Hz recovery match.')
}

// Every eligible planting must actually have vertices below and within
// its authored arc. Validate the saved profiles, not a list of examples.
export function checkRoots(assets,geometryFor){
  const types=Object.keys(docsRoots)
  assert.equal(types.length,15)
  let variants=0,tiers=0
  for(const kind of types)for(const g of assets[kind]){
    const {root,pivot}=g.userData
    assert.deepEqual(root,docsRoots[kind],g.name)
    const [foot,span,roll]=root
    assert.equal(pivot,foot+span/2)
    const position=g.attributes.position
    let planted=0,curved=0,tip=0
    for(let i=0;i<position.count;i++){
      const p=new Vector3().fromBufferAttribute(position,i)
      const next=vertex(g,i,.21,-.34)
      if(p.y<=foot){
        assert(next.equals(p),g.name+' lifted a root')
        planted++
      }else if(p.y<foot+span)curved++
      else tip++
    }
    assert(planted&&curved&&tip,[g.name,planted,curved,tip])
    const start=section(foot,root,{}),half=section(foot+span/2,root,{})
    const end=section(foot+span,root,{})
    assert(start.turn===0&&start.rise===0)
    assert(Math.abs(half.turn-.5*roll)<1e-8&&half.rise>0&&half.rise<end.rise*.5)
    assert(Math.abs(end.rise-.5*span)<1e-8&&Math.abs(end.turn-roll)<1e-8)
    for(const model of new Set([g,geometryFor(g,true),geometryFor(g,'far'),geometryFor(g,'miniature')])){
      assert.deepEqual(model.userData.root,root)
      assert.equal(model.userData.pivot,pivot)
      tiers++
    }
    variants++
  }
  const mill=assets.mill[0],rotor=assets.sails[0]
  assert.equal(rotor.userData.pivot,mill.userData.pivot)
  assert(rotor.userData.rotor)
  for(const [kind,height] of [['mill',4.71],['lighthouse',6.65]]){
    const {pivot,root}=assets[kind][0].userData
    const socket=section(height,root,{})
    assert(socket.turn===1&&Math.abs(socket.rise-(height-pivot))<1e-6)
  }
  console.log('Anchors and curves:',types.length,'families,',variants,'variants,',tiers,'detail meshes')
}
