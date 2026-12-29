// Root measurements are in factory metres. Integrating smoothstep gives
// the displacement of each ring. At either boundary the tangent matches
// the adjoining rigid region. Above the arc the whole crown moves as one.

export function bindRoot(geo,asset){
  if(!asset.root)return
  const [foot,span]=asset.root
  geo.userData.root=asset.root
  geo.userData.pivot=foot+span*.5
  geo.userData.rotor=asset.family==='sails'
}

// Broad clumps slide their sections along the curve. Rolling the outer
// edges of a clump like a narrow trunk would push them into the soil.
export function section(y,root,out){
  const [foot,span,turn]=root
  const u=Math.min(1,Math.max(0,(y-foot)/span))
  out.turn=turn*u*u*(3-2*u)
  out.rise=u===1?y-foot-.5*span:span*u*u*u*(1-.5*u)
  return out
}

// Apply (rotation - identity) to a weighted lever. The same expression
// is used by the vertex shader and by the inverse camera test.
export function displace(p,x,z,cos,rx,ry,rz){
  const run=x*rx+z*rz,side=ry-run/(1+cos)
  p.x+=x*side;p.z+=z*side
  p.y+=(cos-1)*ry-run
  return p
}
