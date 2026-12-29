// The survey supplies a single surface to the pen, walker, depth picker,
// vegetation and water. A positive bank measurement points towards dry land.
export const pond={x:-22,z:-20,rx:7,rz:5}
export const regions=[
  ['cottage',-6,-.85], ['woodland',-34,-9], ['pond',-22,-13],
  ['cliffs',8,-35], ['grove',26,-21], ['harbor',15,1.5],
  ['cove',32,16], ['meadow',7,31], ['orchard',-23,20]
].map(([id,x,z])=>({id,x,z}))
const {abs,min,max,sin,cos,sqrt}=Math
const clamp=t=>max(0,min(1,t))
const ease=t=>{const u=clamp(t);return u*u*(3-2*u)}
const roundMax=(a,b,r=4)=>max(a,b)+max(0,r-abs(b-a))**2/(4*r)
const roundMin=(a,b,r=4)=>-roundMax(-a,-b,r)
const range=(x,z)=>sqrt(x*x+z*z)
function cutBank(x,z){
  const a=Math.atan2(z,x)
  const shore=44.3-range(x,z)+1.85*sin(5*a)+2.3*cos(7*a)+1.6*sin(12*a)+.61*sin(21*a)
  // Leave the north and west points, and two sheltering hook-shaped spits
  // around the harbour. Each head is circular where it meets the chart edge.
  let bank=roundMax(shore,12-range(x+38,z+6))
  bank=roundMax(bank,13-range(x-6,z+37))
  bank=roundMax(bank,14-range(x-6,z-36))
  bank=roundMax(bank,12-range(x-38,z-21))
  bank=roundMax(bank,10-range(x-32,z+25))
  bank=roundMin(bank,range((x+45)*.77,z-7)-7.7)
  bank=roundMin(bank,range(x+14,(z-44)*.83)-7.6)
  bank=roundMin(bank,range((x+30)*.86,z+33)-5)
  bank=roundMin(bank,range((x-43)*.84,z-13)-5.4)
  const variation=.43*sin(.79*z+.33*x)+.25*cos(1.19*x-.34*z)+.118*sin(2.1*x+1.8*z)
  bank+=variation*ease((49-max(abs(x),abs(z)))/4)
  bank=min(bank,50-abs(x),50-abs(z))

  // A gradually broadening inlet leaves water under both the hull's
  // approach and the float. The pier shoulders stay within walking reach.
  if(x>0){
    const south=7.9+.093*x+1.28*sin(.393*x+1)+.35*cos(.93*x)
    const north=7.18+.116*x+.68*sin(.67*x)+1.25*cos(.41*x-.9)
    const mouth=roundMax(z-south,-z-north)
    const stern=11.83+.049*(z+.5)**2-.16*cos(z*1.58)
    bank=roundMin(bank,roundMax(mouth,stern-x,5),3)
  }
  if(x<0&&z<0){
    const u=(x-pond.x)/pond.rx,v=(z-pond.z)/pond.rz
    const water=(range(u,v)-1)*5.8+.32*sin(.85*x+.42*z)+.23*sin(1.4*z)
    bank=min(bank,water)
  }
  return bank
}

// The same small survey supplies both a reusable CPU sampler and the GPU
// tide atlas. Cubic height variation is evaluated only above the tide line.
const edge=64,res=2.5,side=2*edge*res+1
const banks=new Float32Array(side*side)
for(let j=0;j<side;j++)for(let i=0;i<side;i++)
  banks[j*side+i]=cutBank(i/res-edge,j/res-edge)
export function shoreDistance(x,z){
  if(abs(x)>=edge||abs(z)>=edge)return 50-range(x,z)
  const a=(x+edge)*res,b=(z+edge)*res,i=Math.floor(a),j=Math.floor(b)
  const k=i+j*side,l=k+side,f=a-i,g=b-j
  return (banks[k]*(1-f)+banks[k+1]*f)*(1-g)+(banks[l]*(1-f)+banks[l+1]*f)*g
}
export function tideAtlas(){
  // One filtered byte per cell. Beyond 20 m offshore only the deep wash
  // remains. Clamp the sample position to a fully submerged outer frame.
  const data=Uint8Array.from(banks,d=>Math.round(255*clamp((d+20)/26)))
  return {data,side,metres:side/res}
}
export function radius(x,z){return 1-shoreDistance(x,z)/50}
const hill=(dx,dz,rx,rz)=>ease(1-(dx/rx)**2-(dz/rz)**2)
// Independent upper bound even if all five hills, ripples and bluff
// peaked at once. The pier blend cannot raise this upper bound.
export const surfaceCeiling=.74+.354+6.21+2.72+1.47+1.28+1.52+.15
export function ground(x,z,bank=shoreDistance(x,z)){
  if(bank<=0)return max(-1.8,bank*.31)
  const inland=ease((bank-.1)/6),dune=ease((x*x+z*z-104)/218)
  const strand=.74*(1-max(0,1-bank/3.5)**1.48)
  const ripples=.12*sin(.38*x+.22*z)+.17*cos(.45*z-.14*x)+.064*sin(.93*x+.98*z)
  // A gentle northern ascent ends in a steep seaward scarp. Standable
  // terrain stops before the break of slope, never down the cliff face.
  const rock=cliff(x,z)
  const bluff=rock*ease((bank-.5)/2.55)
  const ridge=6.21*hill(x-7,z+36,20,24)+2.72*hill(x+32,z+9,16,18)
  const downs=1.47*hill(x+25,z-22,17,16)+1.28*hill(x-25,z-24,18,19)+1.52*hill(x-29,z+21,17,20)
  const land=strand+dune*((inland*(downs+ripples)+ridge*ease((bank-.48)/(5.8-3.25*rock)))+.15*bluff*sin(x*2.2))
  // Ease the approach flush with the first plank, across both deck edges.
  const join=ease((x-7.9)/1.25)*ease((1.85-abs(z-1.5))/.64)
  return land+(.63-land)*join*ease(bank/2.25)
}
export function cliff(x,z){
  if(z< -26)return ease((-z-26)/8)*ease((26-abs(x-6))/8)
  return ease((-x-38)/4)*ease((12-abs(z+8))/4)
}
const deck=(x,z)=>x>9.35&&x<16.45&&abs(z-1.5)<1.07
export function floor(x,z){return deck(x,z)?max(.63,ground(x,z)):ground(x,z)}
export function onLand(x,z){
  if(x>9.2&&x<15.9&&abs(z-1.5)<.85)return true
  const bank=shoreDistance(x,z)
  return bank>.32+cliff(x,z)*3.30
}

// Author strokes from waypoint knots. Subdivide once to keep the curves
// identical for the painted path and the tree placement exclusion test.
export const trails=[
  [[-6,-.85],[-5.1,.4],[-5.35,3],[-4.45,5.45],[-1.3,5.31],[2.7,5.65],[5.2,5.27],[5.3,3.4],[5.5,1.5],[5.15,-.7],[6,-3.65]],
  [[3.72,1.54],[5.5,1.5],[7.8,1.27],[9.42,1.55]],
  [[-5.35,3],[-9.6,3.56],[-14.9,1.1],[-21,.6],[-26.6,-3],[-29,-6.5],[-34,-9],[-34.8,-15.7],[-32.7,-22],[-27.5,-27.2],[-18,-29.3],[-12,-26.7]],
  [[-21,.6],[-19,-5.5],[-20.4,-10.45],[-22,-13],[-26.5,-14.3],[-30.9,-16.9],[-34.8,-15.7]],
  [[-.66,-1.13],[-.9,-4.95],[-5,-8.9],[-9,-13.9],[-11.6,-21.7],[-12,-26.7],[-8.6,-32.5],[.74,-31.7],[8,-35],[14.6,-32.6],[15,-27.9],[20.5,-23.7],[26,-21],[32,-23.9],[34.6,-28.5]],
  [[-20.4,-10.45],[-14.2,-11.6],[-9,-13.9],[1.8,-17.9],[10.7,-15.7],[18.3,-19.7],[26,-21]],
  [[6,-3.65],[8.7,-6.55],[11.5,-10.5],[10.7,-15.7]],
  [[2.7,5.65],[1,10.6],[4,15.6],[7,17.3],[6,23.3],[8.5,26.6],[7,31],[8.5,38.7]],
  [[7,17.3],[14,14.2],[21,16.6],[26.5,16.9],[32,16],[38.8,22],[32,25.4],[25,27.5],[17.6,32.3],[7,31]],
  [[-14.9,1.1],[-18,5.75],[-21.4,10.1],[-20.9,16.2],[-23,20],[-30,20.6],[-34.7,17.6]],
  [[-23,20],[-18.5,25.5],[-11,23.9],[-6.8,25.6],[2,25.8],[6,23.3]],
  [[-20.9,16.2],[-14.7,17.5],[-7.7,14.1],[1,10.6]]
]
const lanes=[]
for(const knots of trails){
  let [x,z]=knots[0]
  for(let k=1;k<knots.length;k++){
    const a=knots[max(0,k-2)],b=knots[k-1],c=knots[k],d=knots[min(k+1,knots.length-1)]
    for(let j=1;j<=5;j++){
      const t=j/5
      const mix=i=>b[i]+.5*t*((c[i]-a[i])+t*(2*a[i]-5*b[i]+4*c[i]-d[i]+t*(3*(b[i]-c[i])+d[i]-a[i])))
      const u=mix(0),v=mix(1),dx=u-x,dz=v-z
      lanes.push({x,z,dx,dz,inverse:1/(dx*dx+dz*dz)})
      x=u;z=v
    }
  }
}
// Keep only nearby strokes in each 5 m bin. Distance saturates beyond
// the 5 m planting margin so phone startup never scans every path.
const bins=Array.from({length:22*22},()=>[])
for(const s of lanes)for(let j=0;j<22;j++)for(let i=0;i<22;i++){
  if(abs(s.x+s.dx*.5-((i-11)*5+2.5))<=7.5+abs(s.dx*.5)&&
     abs(s.z+s.dz*.5-((j-11)*5+2.5))<=7.5+abs(s.dz*.5))bins[i+22*j].push(s)
}
export function pathDistance(x,z){
  let best=25
  const strokes=bins[11+Math.floor(x/5)+(11+Math.floor(z/5))*22]
  if(!strokes)return 5
  for(const s of strokes){
    const u=x-s.x,v=z-s.z,t=clamp((s.dx*u+s.dz*v)*s.inverse)
    best=min(best,(u-s.dx*t)**2+(v-s.dz*t)**2)
  }
  return sqrt(best)
}
