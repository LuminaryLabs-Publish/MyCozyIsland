// Cut-paper silhouettes for the Model factory. Each petal, reed and leaf is
// folded along the first diagonal of its quad. Detail pieces share the same
// seed and attachment points as their parent, so either mesh can be rebuilt.
import {random} from './world.js'
const {sin,cos,PI}=Math,turn=2*PI
const jade=0x197953,fern=0x579833,lime=0xa7c743,deep=0x195749
const chalk=0xffedbc,sun=0xffb51d,peach=0xff8759,clay=0x9a5031
const move=([x,y,z],a,r,h=0)=>[x+cos(a)*r,y+h,z+sin(a)*r]
const around=(n,fn,phase=0)=>{for(let i=0;i<n;i++)fn(phase+turn*i/n,i)}

export function wildSculpt({family,variant:v,seed}){
  const pieces=[],rand=random(seed+v*1063+family.length*7)
  // Keep the distant shapes in the same factory receipt. Capture anchors
  // while sculpting so no lower tier rolls a new branch, colour or flower.
  const distant=[],miniature=[]
  function silhouette(fn){
    const i=pieces.length
    fn()
    for(let j=i;j<pieces.length;j++)distant.push(pieces[j])
    pieces.length=i
  }
  let micro=false
  function add(part){
    if(micro){
      while(part.length<15)part.push(0)
      part.push(1)
    }
    pieces.push(part)
  }
  function detail(draw){
    const previous=micro
    micro=true
    draw()
    micro=previous
  }
  const quad=(c,a,b,d,e=d)=>add(['quad',c,...a,...b,...d,...e])
  const facet=(c,p,x,y,z,a=0)=>add(['stone',c,...p,x,y,z,0,a,0])
  const leaf=(c,base,a,r,h,w,lift)=>{
    const mid=move(base,a,r*.49,h*.51+lift)
    quad(c,base,move(mid,a+PI/2,w),move(base,a,r,h),move(mid,a-PI/2,w,-lift*.27))
  }
  function flower(base,a,r,c,inside=chalk,petals=5){
    around(petals,(p,i)=>{
      const mid=move(base,p,r*.59,r*.39)
      const edge=r*(petals>5?.35:.466)
      quad(i%3===1?inside:c,base,move(mid,p+PI/2,edge),move(base,p,r,r*.26),move(mid,p-PI/2,edge))
    },a)
    // Preserve every flower centre and hue at the scale of a pencil mark.
    if(family==='shrub'||family==='blossom'){
      silhouette(()=>{
        const tip=move(base,0,0,r*.57),rim=i=>move(base,a+turn*i/4,r,r*.16)
        for(let i=0;i<4;i++)quad(i===1?inside:c,tip,rim(i+1),rim(i))
      })
    }
    const dot=[base[0],base[1]+r*.22,base[2]]
    quad(sun,...[0,3,2,1].map(k=>move(dot,k*PI/2+a,r*.37)))
    detail(()=>{
      const tip=move(dot,0,0,r*.26)
      around(4,p=>quad(0xffc537,move(dot,p,r*.33),move(dot,p+PI/2,r*.33),tip),a)
      for(const t of [a,a+2.58,a+4.31])leaf(inside,base,t,r*.46,r*.55,r*.106,.008)
    })
  }
  // A hollow taper has no end caps. Each end is buried in a root, branch
  // joint or crown, or narrowed into a point for the reed tips.
  function taper(p,q,base,tip,c,n=4,phase=0){
    // Give planted stems a curved silhouette between their two end rings.
    if((family==='reeds'||family==='blossom')&&p[1]<.06&&q[1]>.23){
      const mid=p.map((x,i)=>x+(q[i]-x)*.42),r=base+(tip-base)*.42
      taper(p,mid,base,r,c,n,phase)
      taper(mid,q,r,tip,c,n,phase)
      return
    }
    const point=(v,a,r)=>move(v,a+phase,r)
    around(n,(a,i)=>{
      const b=a+turn/n
      quad(Array.isArray(c)?c[i%c.length]:c,
        point(p,a,base),point(q,a,tip),point(q,b,tip),point(p,b,base))
    })
  }

  if(family==='banyan'){
    const palettes=[
      [0x155d4c,0x268253,0x439b50,0x8fbe3c,0xff9740],
      [0x224e4d,0x256d61,0x279467,0x6db344,0xffcb3e],
      [0x366437,0x508d39,0x7eb43d,0xbec94c,0xee6c37],
      [0x15524a,0x207c58,0x34964c,0x84b63d,0xffb51d]
    ]
    const [shade,under,green,lit,fruit]=palettes[v]
    const bark=[0x674032,0x904932,0xac5f36,0x85422d,0x74362a]
    const phase=rand()*turn,scale=[.96,1.09,1,.92][v]
    const trunk=move([0,0,0],phase,.109,.52)
    const fork=move(trunk,phase+.39,.214,1.21*scale)
    const elbow=move(fork,phase+3.56,.36,.737*scale)
    const head=move(elbow,phase+4.28,.333,1.96*scale)
    silhouette(()=>{
      taper([0,-.094,0],fork,.385,.225,bark,4,phase)
      taper(fork,elbow,.225,.19,bark,4,phase)
      taper(elbow,head,.19,.105,bark,4,phase)
    })
    // Keep the entire bent trunk on the chart. Branches use a single
    // connected paper fold per bough, anchored inside the same crown.
    miniature.push(...distant)
    taper([0,-.094,0],trunk,.419,.285,bark,7,phase)
    taper(trunk,fork,.285,.215,bark,7,phase)
    taper(fork,elbow,.215,.186,bark,7,phase)
    taper(elbow,head,.186,.105,bark,6,phase)
    around(5,(a,i)=>{
      const root=move([0,-.037,0],a,.587+.143*rand())
      quad(bark[i],move(trunk,a,.133,.131),move(root,a+.5,-.26),root,move(root,a-.5,-.26))
      detail(()=>{
        const foot=move([0,0,0],a,.356)
        for(let j=0;j<3;j++)leaf(j===1?lit:under,foot,a-.56+j*.47,.31,.27+.19*rand(),.081,.115)
      })
    },phase)
    // Offset low boughs alternate with raised ones to open sky holes. Dark
    // under-lobes remain visible below the crown in the walking camera.
    around(v===1?4:5,(a,i)=>{
      const node=i%2?elbow:fork,span=(v===1?.94:1.15)+rand()*.39
      const bend=move(node,a,span*.66,.603*scale)
      const bough=move(bend,a+.28,span*.37,.74*scale)
      const size=.87+rand()*.25
      silhouette(()=>taper(node,bough,.147,.09,bark,3))
      miniature.push(['quad',bark[i],...move(node,a+PI/2,.147),...move(node,a-PI/2,.147),
        ...move(bough,a-PI/2,.09),...move(bough,a+PI/2,.09)])
      taper(node,bend,.163,.118,bark)
      taper(bend,bough,.118,.079,bark)
      facet(i%2?green:under,bough,1.19*size,.91*size,1.12*size,a)
      const cap=()=>facet(i%2?lit:green,move(bough,a,-.066,.484),.961*size,.796*size,1.01*size,a+.52)
      if(i===1)cap()
      else detail(cap)
      detail(()=>{
        const fringe=move(bough,a,.458,-.274)
        facet(shade,fringe,.765,.563,.743,a+.33)
        around(6,(p,k)=>{
          const bud=move(fringe,p,.52,.068)
          leaf(k%2?under:green,bud,p,.47,-.338,.142,.101)
        },a)
        for(const j of (i%2?[1]:[-1,1])){
          const hook=move(fringe,a+j*.567,.496,-.212)
          const mango=move(hook,a,.113,-.376+.099*j)
          taper(hook,mango,.017,.011,clay,3)
          facet(fruit,mango,.133,.181,.126,a)
          leaf(lit,move(mango,a,.083,.06),a+.59,.131,.037,.045,.036)
        }
        // Fine aerial roots hang from the sheltered inner edge of the fork.
        for(const j of [-1,1]){
          const from=move(bend,a+.17*j,.057)
          const end=move(from,a+j*.281,.07,.49*rand()-1.263)
          taper(from,end,.028,.006,bark,3)
        }
      })
    },phase+.3)
    facet(green,head,1.35,.927,1.306,phase)
    facet(lit,move(head,phase,.225,.352),1.02,.741,1.077,phase+.67)
    detail(()=>around(9,(a,i)=>{
      const tip=move(head,a,.53,.417)
      leaf(i%2?lime:lit,tip,a,.754,-.106,.219,.124)
    },phase))
  }

  if(family==='shrub'){
    const colours=[0xed5344,0xffba31,0xf3bdcf]
    const fill=[0x349654,0x51913c,0x148169][v]
    const root=[0,.265,0]
    facet(deep,root,.621,.41,.59,v)
    facet(fill,[0,.529,0],.536,.365,.509,v+.4)
    around(7,(a,i)=>{
      const bud=move(root,a,.334,.067+.084*(i%2))
      leaf(i%2?fern:jade,bud,a,.434,.005,.181,.171)
      leaf(i%2?fill:fern,bud,a+.31,.267,.312,.138,.148)
      const top=move(bud,a,.058,.372+rand()*.111)
      if(i%2===0){
        // The stem joins the bloom even when the twig detail is absent.
        silhouette(()=>quad(jade,move(bud,a+.7,.024),move(bud,a+3.84,.024),top))
        taper(bud,top,.015,.011,jade,3)
        flower(top,a,.143,colours[v],v===1?peach:chalk)
      }
      detail(()=>{
        leaf(i%2?lime:fern,bud,a-.594,.515,.077,.117,.182)
        const berry=move(bud,a,.189,.166)
        quad(deep,move(bud,a+PI/2,.018),move(bud,a-PI/2,.018),berry)
        facet(colours[v],berry,.067,.079,.069,a)
      })
    },v)
  }

  if(family==='reeds'){
    around(7,(a,i)=>{
      const p=move([0,-.087,0],a,.076+.143*rand())
      const h=(v?.863:1.061)*(.76+.414*rand())
      leaf(i%2?fern:jade,p,a,.19+rand()*.306,h*.856,.068,.172)
      if(i%3===0){
        const tip=move(p,a,.173,h)
        taper(p,tip,.019,.015,fern,3)
        taper(tip,move(tip,a,.065,.289),.048,.041,0x8d4224,5)
        taper(move(tip,a,.065,.289),move(tip,a,.08,.36),.04,.002,sun,5)
      }
      detail(()=>leaf(lime,p,a+.489,.328,h*.69,.046,.142))
    },v*1.9)
  }

  if(family==='lily'){
    const origin=[0,.019,0]
    function pad(base,r,a){
      const rim=i=>move(base,a+i*turn/12,r,.004*sin(i*2.15))
      // The angular notch gives each pad its characteristic profile.
      for(let i=0;i<11;i++)quad(i%3?jade:0x389751,base,rim(i+1),rim(i))
      detail(()=>{for(let i=1;i<11;i+=2){
        const c=move(base,0,0,.006)
        quad(0x81b449,c,move(c,a+i*turn/12+.049,r*.804),move(c,a+i*turn/12,r*.805))
      }})
    }
    pad(origin,.375,v+.57)
    pad(move(origin,v+.22,.525,.006),.208,v+1.28)
    flower(origin,v,.222,v?0xff819a:chalk,v?0xffb3a1:0xfffbdd,8)
    detail(()=>flower(move(origin,.67,.02,.028),v+.41,.135,chalk,sun,6))
  }

  if(family==='blossom'){
    const colors=[0xff6d4f,0xffc836,0xe779a5]
    around(3,(a,i)=>{
      const base=move([0,-.025,0],a,.098)
      const bud=move(base,a,.114,.324+.123*i+rand()*.072)
      silhouette(()=>{
        quad(deep,move(base,a+.82,.035),move(base,a+3.96,.035),bud)
        leaf(fern,base,a,.26,.179,.067,.061)
      })
      taper(base,bud,.011,.008,deep,3)
      leaf(fern,base,a,.26,.179,.067,.061)
      leaf(jade,base,a+2.3,.203,.149,.086,.087)
      flower(bud,a,.109+i*.012,colors[v],v===2?0xffc5db:chalk)
      detail(()=>leaf(lime,move(base,a,.114*.43,(bud[1]-base[1])*.43),a-.76,.149,.046,.053,.063))
    },1.79*v)
  }

  if(family==='butterfly'){
    const ink=0x182f42,primary=v?0x29c7cc:0xff8720,lower=v?0x2879ab:0xdb3649
    facet(ink,[0,0,0],.016,.017,.103)
    for(const s of [-1,1]){
      const wing=(x,z,dy=0)=>[x*s,x*.39+dy,z]
      // Thin margins remain connected along the wing's vein network.
      const root=wing(.003,.024),top=wing(.204,.151),tip=wing(.221,.066)
      const waist=wing(.142,-.033),tail=wing(.134,-.127),end=wing(.062,-.141)
      quad(ink,root,top,tip,waist)
      quad(ink,root,waist,tail,end)
      quad(primary,wing(.016,.025,.004),wing(.192,.132,.004),wing(.203,.069,.004),wing(.138,-.016,.004))
      quad(lower,wing(.017,.01,.004),wing(.129,-.037,.004),wing(.119,-.106,.004),wing(.064,-.121,.004))
      detail(()=>{
        quad(ink,wing(.008,.019,.008),wing(.195,.08,.008),wing(.193,.088,.008))
        quad(chalk,wing(.151,.065,.009),wing(.169,.101,.009),wing(.188,.083,.009),wing(.168,.052,.009))
        quad(chalk,wing(.075,-.087,.009),wing(.091,-.101,.009),wing(.102,-.086,.009),wing(.091,-.07,.009))
        quad(ink,wing(.002,.07),wing(.009,.07),wing(.056,.157,.01))
      })
    }
  }
  if(!pieces.length)throw Error('Unknown landscape model '+family)
  if(family==='banyan'||family==='shrub'){
    for(const p of pieces)if(p[0]==='stone'&&!p[15]){
      distant.push(p)
      if(family==='banyan')miniature.push(p)
    }
  }
  return {geometry:{family,variant:v,pieces,...(distant.length?{distant}:{}),...(miniature.length?{miniature}:{})}}
}
