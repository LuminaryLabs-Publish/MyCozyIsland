import {wildSculpt} from './wild-models.js'
import {random,op} from './world.js'
const {sin,cos,PI}=Math, tau=2*PI
const cream=0xffebbd, pine=0x195850, wood=0x995338, bark=0x693c31, gold=0xffb433,red=0xe5533b, jade=0x248779,black=0x302f3c
const greens=[0x409350,0x287f51,0x86ba3b,0xa4cf48,0x62af42],boards=[0xbe7142,0xd99357,0xe1a562,0xbb7748]
const roof=[0xbf402c,0xe45731,0xf17840,0xd84b2e,0xf38a4c]
export function sculpt({family,variant:v,seed}){
  if(['banyan','shrub','reeds','lily','blossom','butterfly'].includes(family))
    return wildSculpt({family,variant:v,seed})
  const pieces=[],rand=random(seed+v*333),pick=a=>a[Math.floor(rand()*a.length)]
  const add=(kind,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>pieces.push([kind,c,x,y,z,w,h,d,rx,ry,rz])
  const distant=[]
  const box=(...a)=>add('box',...a),ball=(...a)=>add('oval',...a),rock=(...a)=>add('stone',...a)
  const tub=(c,x,y,z,r,h,t=r,rx=0,ry=0,rz=0)=>add('round',c,x,y,z,r,h,t,rx,ry,rz)
  const rod=(color,a,b,w)=>pieces.push(['beam',color,...a,...b,w])
  const leaf=(x,y,z,a,l,w,rise,c,cuts=0)=>pieces.push(['frond',c,x,y,z,a,l,w,rise,cuts])
  const circle=(n,fn)=>{for(let i=0;i<n;i++)fn(i*tau/n,i)}
  // Chart parts use the same modelling tools without adding them to
  // either existing close mesh or advancing the paint seed.
  function stamp(draw){
    const start=pieces.length
    draw()
    distant.push(...pieces.splice(start))
  }
  const panel=(c,a,b,d,e=d)=>pieces.push(['quad',c,...a,...b,...d,...e])
  // A continuous surface preserves the stripes without hidden caps.
  function tower(y,r,bands){
    const at=(i,h,radius)=>[radius*sin(i*PI/4),h,radius*cos(i*PI/4)]
    for(const [colour,top,width] of bands){
      for(let i=0;i<8;i++)panel(colour,at(i,y,r),at(i+1,y,r),at(i+1,top,width),at(i,top,width))
      y=top;r=width
    }
  }
  // Field 14 carries a rigid sheet ID, followed by the close-detail bit.
  // Numeric tuples stay portable through Nexus Sequence and its receipts.
  function sheet(id,draw,detail=false){
    const first=pieces.length
    draw()
    for(let i=first;i<pieces.length;i++){
      const piece=pieces[i]
      while(piece.length<14)piece.push(0)
      piece.push(id,Number(detail))
    }
  }
  function bloom(x,y,z,size,c){
    circle(5,a=>ball(c,x+cos(a)*size*.55,y+.014,z+sin(a)*size*.55,size*.52,size*.31,size*.54))
    ball(gold,x,y+.045,z,size*.47,size*.36,size*.47)
  }
  function bulb(x,y,z){
    tub(pine,x,y+.13,z,.137,.082,.044)
    tub(0xffd66b,x,y,z,.095,.23,.115)
    tub(bark,x,y-.13,z,.115,.04)
    for(const side of [-1,1])rod(pine,[x+side*.083,y-.111,z+.052],[x+side*.092,y+.112,z+.053],.013)
  }
  if(family==='mill'){
    // A broad scuffed stone skirt sinks into the uneven cliff top.
    tub(bark,0,.07,0,1.9,.67,1.78)
    tub(cream,0,2.54,0,1.79,4.82,1.24)
    for(const y of [.36,3.17,4.87]){
      const r=1.85-.11*y
      tub(y===3.17?jade:wood,0,y,0,r,.17)
    }
    tub(red,0,5.84,0,1.65,1.93,.15);ball(gold,0,6.88,0,.18,.21,.18)
    box(pine,0,1.28,1.67,1.12,1.96,.19)
    for(let i=-2;i<=2;i++)box(jade,.2*i,1.28,1.78,.166,1.88,.035)
    box(bark,0,2.27,1.63,1.43,.13,.65)
    for(let i=0;i<3;i++)box(boards[i],0,i*.114+.016,2.03-.143*i,1.54,.197,.39)
    for(const side of [-1,1]){
      box(pine,side*1.52,2.61,0,.16,.91,.73)
      box(gold,side*1.62,2.61,0,.04,.76,.59)
      box(cream,side*1.66,2.61,0,.07,.93,.068)
    }
    rod(wood,[0,4.71,1.1],[0,4.71,2.12],.19)
    // Keep the same spindle under the independently rotating sail hub.
    distant.push(pieces.at(-1))
    stamp(()=>{
      tower(-.265,1.9,[[bark,.42,1.8],[cream,3.08,1.46],[jade,3.255,1.44],
        [cream,4.79,1.27],[wood,4.875,1.65],[red,6.805,.15],[gold,7.09,0]])
      box(jade,0,1.28,1.67,1.12,1.96,.25)
      box(bark,0,2.27,1.63,1.43,.13,.65)
      box(boards[1],0,.08,1.9,1.54,.32,.65)
      for(const x of [-1.5,1.5])box(gold,x,2.61,0,.26,.76,.59)
    })
  }
  if(family==='sails'){
    circle(4,a=>{
      const p=(r,s,z)=>[cos(a)*r-sin(a)*s,sin(a)*r+cos(a)*s,z]
      rod(bark,p(0,0,0),p(3.74,0,0),.067)
      for(let j=0;j<5;j++){
        const u=.89+j*.55
        pieces.push(['quad',j===4?red:cream,...p(u,.01,0),...p(u+.55,.01,0),...p(u+.55,.65,.11),...p(u,.65,.11)])
        rod(wood,p(u,0,0),p(u,.71,.105),.025)
      }
      rod(wood,p(.89,.65,.11),p(3.65,.65,.11),.041)
    })
    ball(jade,0,0,.056,.285,.285,.197);ball(gold,0,0,.22,.127,.127,.104)
  }
  if(family==='stall'){
    for(const x of [-1.22,1.22])for(const z of [-.71,.71])box(wood,x,1,z,.13,2.73,.15)
    box(bark,0,.59,0,2.57,.64,1.4)
    for(let j=0;j<9;j++){
      const x=(j-4)*.322
      box(j%2?cream:jade,x,2.35,0,.326,.114,2.13,.13)
      box(j%2?cream:jade,x,2.09,1.018,.319,.31,.09)
      box(boards[j%4],x*.83,.625,.716,.251,.75,.055)
    }
    box(cream,0,.963,0,2.75,.13,1.61)
    for(let i=0;i<3;i++){
      const x=(i-1)*.832
      box(boards[0],x,1.113,.125,.77,.23,.94)
      for(let j=0;j<9;j++)ball([gold,red,greens[3]][i],x+(j%3-1)*.228,1.266+rand()*.062,.13+(Math.floor(j/3)-1)*.261,.124,.15,.129)
    }
    for(let i=0;i<4;i++)bulb((i-1.5)*.59,1.62,1)
  }
  if(family==='umbrella'){
    tub(wood,0,1,0,.056,2.58)
    circle(12,(a,i)=>{
      const k=a+tau/12,c=i%2?0xff6654:cream
      const tip=b=>[cos(b)*1.69,1.89,sin(b)*1.69]
      pieces.push(['quad',c,0,2.61,0,...tip(a),...tip(k),0,2.61,0])
      pieces.push(['quad',c,...tip(a),...tip(k),cos(k)*1.69,1.64,sin(k)*1.69,cos(a)*1.69,1.64,sin(a)*1.69])
      rod(gold,[0,2.56,0],tip(a),.018)
    })
    ball(gold,0,2.629,0,.103,.127,.103)
  }
  if(family==='sign'){
    tub(bark,0,.776,0,.079,1.91)
    for(let i=0;i<2;i++){
      const y=.94+i*.445,q=i?1:-1,c=i?jade:gold
      box(c,0,y,.09,1.07,.368,.103)
      pieces.push(['quad',c,.51*q,y+.189,.14,.80*q,y,.14,.51*q,y-.189,.14,.51*q,y-.189,.14])
      for(let k=0;k<3;k++)box(cream,(k-1)*.166,y,.152,.116,.043,.022)
    }
    ball(red,0,1.727,0,.122,.113,.116)
  }
  if(family==='fan'){
    const h=3.24+v*.405
    rod(wood,[0,-.08,0],[.22,h*.58,0],.18)
    rod(wood,[.22,h*.56,0],[.75,h,0],.137)
    circle(11,(a,i)=>leaf(.75,h,0,a,1.9+rand()*.74,.35+rand()*.18,i%2?.02:-.94,greens[i%5]))
    for(let i=0;i<3;i++)rock(0x8c6427,.50+.25*i,h-.24,-.08+.14*i,.23,.27,.24)
  }
  if(family==='palm'){
    let h=3.45+rand()*.6,bend=.56+rand()*.7
    const at=t=>[bend*t*t,h*t,.18*sin(t*PI)]
    // Reuse the same bent centreline for the distant trunk.
    for(let i=0;i<4;i++)distant.push(['beam',i%2?0x9a5436:0xb66e3f,...at(i/4),...at((i+1)/4),.23-i*.024])
    for(let i=0;i<15;i++){
      const [x,y,z]=at((i+.5)/15),r=.225-.094*i/15
      tub(i%3===1?0x9a5436:0xb66e3f,x,y,z,r,h/15+.05,r+.028,0,0,-Math.atan((2*i+1)*bend/15/h))
      tub(0xd48b52,x,y+.10,z,r+.03,.046,r+.012,0,0,-Math.atan((2*i+1)*bend/15/h))
    }
    circle(6,a=>rod(wood,[0,.45,0],[cos(a)*.44,.02,sin(a)*.44],.095))
    ball(pine,bend,h,0,.27,.32,.27)
    circle(14,(a,i)=>{const low=i%2===0
      const yaw=a+rand()*.18,span=low?2.09+rand()*.61:1.57+rand()*.75
      const drape=low?-.77-rand()*.477:.37+rand()*.711
      const width=low?.517:.414
      leaf(bend,h,0,yaw,span,width,drape,low?pick([0x32843a,0x177446,0x5aa42d]):pick(greens.slice(2)),1)
      // The rib is one curved stroke with one paper seed from root to tip.
      pieces.push(['vein',low?0x92be3e:0xcddd51,bend,h,0,yaw,span,.033,drape,0])
      // Stroke along the existing fold triangles, tapering short of each
      // notch. The central crease and painted marks sway as a single blade.
      sheet(1,()=>{
        const stripe=(i,t)=>{
          const u=i/24,arc=sin(PI*u),w=t*width*Math.pow(arc,.66)
          return [bend+span*u*cos(yaw)-w*sin(yaw),h+drape*u+span*.29*arc-.52*Math.abs(w)+.009,span*u*sin(yaw)+w*cos(yaw)]
        }
        for(const side of [-1,1])for(const k of [8,11,16]){
          const tip=stripe(k+1,.82*side)
          pieces.push(['quad',low?0x82b235:0xc8d644,...stripe(k,side*.068),...tip,...tip,...stripe(k+.24,side*.069)])
        }
      },true)
    })
    circle(4,a=>leaf(bend,h,0,a+.33,.74,.18,1.42,pick(greens.slice(2))))
  }
  if(family==='coconuts'){
    const height=3.45+rand()*.6,bend=.56+rand()*.7
    circle(5,(a,i)=>{
      const px=bend+cos(a)*.263,py=height-.21-(i%2)*.163,pz=sin(a)*.263
      rod(0x9a6d1e,[bend,height,0],[px,py+.104,pz],.047)
      ball(i%2?0x924624:0xb65c25,px,py,pz,.188,.236,.187)
      rock(0xdb8336,px+.126*cos(a),py-.022,pz+.126*sin(a),.066,.133,.069,0,a)
    })
  }
  if(family==='lighthouse'){
    tub(0x675651,0,.18,0,1.55,.45,1.43)
    for(let i=0;i<5;i++)tub(i%2?red:cream,0,.4+(i+.5)*1.08,0,1.32-i*.105,1.082,1.32-(i+1)*.105)
    tub(pine,0,5.86,0,.89,.28,1.2);tub(black,0,6.04,0,1.24,.12)
    tub(cream,0,6.16,0,.75,.21)
    circle(16,a=>{rod(pine,[1.13*cos(a),6.1,1.13*sin(a)],[1.13*cos(a),6.65,1.13*sin(a)],.024)
      rod(pine,[1.13*cos(a),6.65,1.13*sin(a)],[1.13*cos(a+PI/8),6.65,1.13*sin(a+PI/8)],.034)})
    circle(8,a=>rod(pine,[.7*cos(a),6,.7*sin(a)],[.7*cos(a),7.22,.7*sin(a)],.044))
    tub(0x56b1a7,0,6.63,0,.52,1)
    // Dark rail and a brass reflector around the glass keep the beacon
    // legible against both pink clouds and the evening blue.
    tub(0xf6b443,0,6.246,0,.635,.056)
    tub(0x123f44,0,7.18,0,.98,.15);tub(red,0,7.54,0,1.03,.65,.13)
    circle(8,a=>rod(0xb2341d,[.929*cos(a),7.284,.929*sin(a)],[.125*cos(a),7.872,.125*sin(a)],.023))
    tub(gold,0,8,0,.052,.44);ball(gold,0,8.2,0,.107,.107,.107)
    tub(0xf8c981,0,.407,0,1.452,.114,1.367)
    for(const side of [-1,1]){
      box(bark,side*.412,1.013,1.372,.089,1.62,.121)
      rod(pine,[side*.53,1.575,1.176],[side*.53,1.853,1.692],.045)
    }
    for(let i=0;i<3;i++){const a=i*.58-.83,r=1.09-i*.106
      box(pine,sin(a)*r,2.4+i*1.05,cos(a)*r,.33,.61,.095,0,a)
      box(0xffc35a,sin(a)*(r+.055),2.4+i*1.05,cos(a)*(r+.055),.17,.44,.04,0,a)}
    box(pine,0,.98,1.27,.91,1.67,.14)
    for(let i=-2;i<3;i++)box(0x2e807a,i*.14,.96,1.35,.129,1.45,.1)
    ball(gold,.22,1.02,1.45,.065,.065,.062)
    box(red,0,1.91,1.45,1.28,.12,.66,.17)
    box(wood,0,1.834,1.765,1.353,.075,.073)
    rod(pine,[.589,1.604,.952],[.72,1.604,1.186],.033)
    bulb(.72,1.43,1.19)
    for(let i=0;i<3;i++)box(0xc99567,0,.08+i*.112,1.98-i*.22,1.54,.18,.47)
    stamp(()=>{
      const bands=[[0x675651,.405,1.43]]
      for(let i=1;i<=5;i++)bands.push([i%2?cream:red,.4+i*1.08,1.32-i*.105])
      tower(-.045,1.55,[...bands,[pine,5.98,1.24],[black,6.10,1.24],[cream,6.21,.72],
        [0x56b1a7,7.105,.69],[0x123f44,7.215,1.03],[red,7.865,.13],[gold,8.307,0]])
      box(pine,0,.98,1.27,.91,1.67,.18)
      box(red,0,1.91,1.45,1.28,.12,.66,.17)
      box(0xc99567,0,.13,1.82,1.54,.28,.79)
    })
  }
  if(family==='cottage'){
    // Retain the separate sheets on a solid plinth. The wall IDs describe
    // outward normals in cottage space, so a camera can approach any side.
    const room=5,lid=8,front=9,back=10,left=11,right=12
    const butter=0xffda91,apricot=0xf3a358,pool=0x3d9b92,cedar=0x743e2f
    const ink=0x173f4e,lagoon=0x13797b,carmine=0xbf3931
    const triangle=(c,a,b,d)=>pieces.push(['quad',c,...a,...b,...d,...d])
    // Keep the threshold, steps and stove at their contact heights even
    // when a sheet is turned. Guests eat on the left half of the porch.
    sheet(room,()=>{
      box(cedar,0,.102,0,4.19,.244,3.41)
      box(boards[1],0,.256,0,4.16,.07,3.4)
      for(let i=0;i<4;i++)box(boards[i],0,.07+i*.056,2.85-.3*i,3.65,.13,.32)
      box(boards[1],1.23,.753,2.324,1.06,.094,.598)
      for(const x of [.842,1.53]){
        box(wood,x,.455,2.403,.076,.534,.092)
        rod(bark,[x,.303,2.409],[x,.717,2.091],.042)
      }
      // Cedar bed, patchwork coverlet, bolsters and a low storage drawer.
      box(bark,-1.24,.491,-.36,1.15,.41,2.11)
      box(wood,-1.24,.764,-1.39,1.19,.962,.096)
      box(cream,-1.24,.736,-.36,1.124,.147,2.056)
      ball(0xffedcf,-1.24,.85,-1.121,.48,.138,.267)
      box(pool,-1.24,.796,-.043,1.18,.14,1.482)
      box(butter,-1.24,.893,-.68,1.194,.088,.209)
      // A little stove sits below the stack, beside a painted sideboard.
      box(ink,1.4,.685,-.86,.742,.79,.816)
      box(cedar,1.4,1.088,-.86,.818,.102,.89)
      tub(ink,1.4,1.27,-.78,.212,.276,.228)
      tub(gold,1.4,1.414,-.78,.213,.052,.087)
      box(cedar,.042,.65,-1.24,1.46,.722,.466)
      box(boards[2],.042,1.034,-1.24,1.511,.093,.53)
      for(const x of [-.293,.375]){
        box(lagoon,x,.67,-.99,.62,.506,.057)
        ball(gold,x,.81,-.95,.035,.035,.028)
      }
      // Braided round mat and breakfast table with one folded letter.
      tub(carmine,.39,.304,.58,.86,.018)
      tub(butter,.39,.318,.58,.752,.013)
      tub(apricot,.39,.331,.58,.66,.014)
      tub(cedar,.39,.60,.58,.084,.561)
      tub(bark,.39,.359,.58,.295,.065,.123)
      tub(wood,.39,.891,.58,.499,.105)
      tub(boards[2],.39,.95,.58,.488,.033)
      box(cream,.36,.98,.68,.441,.024,.235,0,.18)
      tub(carmine,.36,.999,.68,.044,.02)
      tub(lagoon,.624,1.05,.377,.073,.174,.104)
    })
    sheet(room,()=>{
      for(let i=-4;i<=4;i++)box(0xae6645,0,.293,i*.339,3.983,.003,.012)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const x=-1.24+i*.354,z=.038+j*.396
        box(i===j||i===-j?cream:pine,x,.875,z,.343,.025,.379)
        box(i===j||i===-j?red:apricot,x,.892,z,.162,.009,.162,0,PI/4)
      }
      for(let i=0;i<5;i++){
        const x=-.46+i*.138,h=.253+rand()*.17
        box([pine,red,cream,apricot,pool][i],x,1.081+h/2,-1.272,.127,h,.194)
        box(butter,x,1.145,-1.167,.119,.026,.025)
      }
      tub(lagoon,.462,1.213,-1.305,.141,.266,.106)
      for(let i=-1;i<=1;i++){
        const x=.464+.107*i,y=1.665-i*i*.093
        rod(pine,[.462,1.3,-1.305],[x,y,-1.305],.014)
        ball(i?red:gold,x,y,-1.305,.081,.11,.078)
      }
      box(black,1.4,.693,-.441,.548,.421,.043)
      box(0xff9031,1.4,.641,-.413,.451,.245,.025)
      for(let i=-1;i<=1;i++)box(ink,1.4+i*.121,.67,-.385,.027,.329,.038)
      circle(18,a=>box(carmine,.39+.709*cos(a),.326,.58+.709*sin(a),.043,.009,.089,0,-a))
    },true)
    for(const s of [-1,1]){
      const end=s===1?front:back,side=s===1?right:left
      sheet(end,()=>{
        box(butter,0,1.454,1.622*s,4.105,2.384,.108)
        triangle(cream,[-2.06,2.621,1.67*s],[2.06,2.621,1.67*s],[0,4.192,1.67*s])
        box(cedar,0,2.598,1.699*s,4.249,.14,.139)
        for(const k of [-1,1]){
          box(wood,k*2.002,1.48,1.636*s,.173,2.51,.179)
          rod(wood,[0,4.193,1.7*s],[k*2.075,2.615,1.7*s],.061)
        }
        tub(pine,0,3.232,1.74*s,.407,.112,.407,PI/2)
        tub(gold,0,3.232,1.813*s,.30,.061,.30,PI/2)
        box(pine,0,3.232,1.857*s,.055,.609,.041)
        box(pine,0,3.232,1.857*s,.608,.055,.041)
      })
      sheet(end,()=>{
        for(let i=0;i<9;i++)box(0xe6a663,0,.483+.244*i,1.679*s,3.867,.024,.012)
        for(const k of [-1,1])rod(wood,[.63*k,2.64,1.723*s],[.99*k,3.36,1.723*s],.041)
      },true)
      sheet(side,()=>{
        box(butter,s*2.009,1.454,0,.126,2.385,3.207)
        box(cedar,s*2.045,2.648,0,.215,.187,4.204)
        for(const k of [-1,1]){
          box(wood,s*2.201,2.565,k*2.057,.494,.162,.178)
          tub(gold,s*2.42,2.562,k*2.057,.083,.154,.083,0,0,PI/2)
        }
        box(pine,s*2.104,1.499,0,.099,1.244,1.191)
        for(const i of [-1,1])for(const j of [-1,1])
          box(i===j?gold:butter,s*2.164,1.51+i*.27,j*.253,.034,.482,.449)
        box(cedar,s*2.153,.871,0,.311,.105,1.325)
        for(const k of [-1,1]){
          box(lagoon,s*2.122,1.511,k*.822,.088,1.185,.377)
          for(const h of [1.082,1.913])box(pool,s*2.176,h,k*.822,.038,.082,.351)
        }
      })
      sheet(side,()=>{
        for(let i=0;i<9;i++)box(0xe6a663,s*2.074,.483+.244*i,0,.019,.022,3.101)
        for(const k of [-1,1])for(let i=0;i<6;i++)
          box(pine,s*2.176,1.196+i*.118,k*.822,.031,.03,.312)
        // Keep the inside faces for oblique views through the window.
        box(wood,s*1.924,1.499,0,.074,1.242,1.193)
        for(const i of [-1,1])for(const j of [-1,1])
          box(i===j?0xffce68:cream,s*1.883,1.51+i*.27,j*.253,.036,.482,.449)
        box(boards[2],s*1.882,.872,0,.166,.08,1.292)
        for(const k of [-1,1])box(pool,s*1.867,1.491,k*.561,.061,1.168,.178,0,0,.024)
      },true)
      const x=s*1.253
      sheet(front,()=>{
        box(pine,x,1.587,1.739,.889,1.034,.111)
        for(const i of [-1,1])for(const j of [-1,1])
          box(i===j?0xffac42:0xffdc68,x+i*.183,1.585+j*.217,1.806,.301,.38,.049)
        for(const k of [-1,1])box(lagoon,x+k*.565,1.58,1.721,.202,1.003,.073)
        box(wood,x,.946,1.867,1.14,.225,.386)
        box(boards[2],x,1.051,2.043,1.18,.067,.077)
        for(let k=-2;k<=2;k++){
          ball(k%2?pine:0x56a44c,x+k*.198,1.113,1.885,.152,.136,.143)
          ball(k%2?red:cream,x+k*.193,1.202+rand()*.104,1.962,.097,.099,.092)
        }
      })
      sheet(front,()=>{
        for(const k of [-1,1])for(let i=0;i<7;i++)
          box(pool,x+k*.565,1.187+i*.127,1.764,.179,.069,.044,.251)
        for(let k=-2;k<=2;k++){
          const xx=x+k*.202
          rod(pine,[xx,1.11,1.969],[xx+.052*s,1.216,2.122],.023)
          ball(k%2?0xff9484:gold,xx+.05*s,1.227,2.114,.046,.049,.046)
        }
      },true)
    }
    sheet(back,()=>{
      box(wood,0,1.682,-1.734,1.764,1.228,.154)
      box(cream,0,1.682,-1.831,1.677,1.152,.061)
      for(let k=-1;k<=1;k++)box(k===0?gold:0xffc969,k*.491,1.671,-1.864,.444,.938,.041)
      box(cedar,0,1.692,-1.906,1.621,.067,.068)
      box(bark,0,1.077,-1.782,1.913,.127,.46)
      box(cream,0,1.789,-1.533,1.727,1.063,.07)
      box(pool,0,1.789,-1.489,1.581,.95,.038)
      tub(butter,-.418,1.983,-1.454,.166,.034,.166,PI/2)
      triangle(pine,[-.793,1.334,-1.428],[.516,1.334,-1.428],[.054,1.941,-1.428])
      triangle(jade,[-.335,1.334,-1.41],[.79,1.334,-1.41],[.627,1.782,-1.41])
    })
    sheet(front,()=>{
      box(cream,0,1.329,1.744,1.184,2.146,.162)
      box(pine,0,1.316,1.845,1.04,2.062,.088)
      for(let k=-3;k<=3;k++)box(jade,k*.14,1.312,1.906,.131,2,.062)
      tub(cream,0,1.612,1.942,.256,.093,.256,PI/2)
      tub(0x2d6270,0,1.612,2.003,.196,.061,.196,PI/2)
      box(0xa1d6ba,-.056,1.637,2.039,.022,.224,.013,0,0,-.62)
      ball(gold,.314,1.129,1.985,.076,.077,.074)
      for(let i=-4;i<=4;i++){
        const shade=i%2?red:cream
        box(shade,i*.385,2.432,2.235,.385,.105,1.157,.22)
        box(shade,i*.385,2.223,2.788,.385,.17,.074)
        tub(shade,i*.385,2.181,2.788,.191,.07,.191,PI/2)
      }
      for(const s of [-1,1]){
        tub(wood,s*1.62,1.246,2.68,.063,2.187)
        rod(bark,[s*1.62,1.866,2.68],[s*1.616,2.459,1.881],.041)
        rod(bark,[s*1.62,2.053,2.68],[s*1.22,2.307,2.68],.04)
        rod(pine,[s*1.4,2.03,2.56],[s*1.4,2.353,2.56],.012)
        bulb(s*1.4,2.03,2.56)
      }
    })
    // The pitched roof shares the building’s ground pivot.
    // Painted rows carry the broad colour bands even on a reduced mesh.
    sheet(lid,()=>{
      for(const s of [-1,1]){
        box(cedar,s*1.249,3.369,0,3.127,.172,4.268,0,0,-s*Math.atan(.75))
        for(let j=0;j<7;j++){
          const x=.179+.356*j
          box(roof[(j*3+1)%5],s*x,4.453-x*.75,0,.478,.103,4.188,0,0,-s*.644)
        }
        for(const k of [-1,1]){
          rod(bark,[0,4.383,k*2.13],[s*2.51,2.496,k*2.13],.137)
          rod(cream,[0,4.387,k*2.2],[s*2.51,2.504,k*2.2],.102)
        }
        for(const z of [-1.614,0,1.614])
          box(boards[2],s*1.201,3.211,z,2.978,.102,.135,0,0,-s*Math.atan(.75))
        box(cream,s*2.473,2.492,0,.112,.182,4.27)
      }
      box(wood,0,4.155,0,.142,.176,4.183)
      tub(carmine,0,4.462,0,.137,4.472,.137,PI/2)
      // Scribe the stack's foot to the roof pitch. A square-ended block
      // would punch through the painted underside when the lid lifts.
      const brick=0xc45a39
      box(brick,1.4,4.167,-.86,.605,.856,.581)
      const foot=x=>4.303-x*.75
      for(const s of [-1,1]){
        const z=-.86+s*.2905,x=1.4+s*.3025,l=1.0975,r=1.7025
        pieces.push(['quad',brick,l,foot(l),z,r,foot(r),z,r,3.74,z,l,3.74,z])
        pieces.push(['quad',brick,x,foot(x),-1.151,x,foot(x),-.569,x,3.74,-.569,x,3.74,-1.151])
      }
      box(cedar,1.4,3.18,-.86,.826,.079,.693,0,0,-Math.atan(.75))
      box(wood,1.4,4.648,-.86,.739,.181,.713)
      box(cedar,1.4,4.744,-.86,.508,.024,.467)
    })
    sheet(lid,()=>{
      for(const s of [-1,1])for(let j=0;j<7;j++){
        const x=.191+.356*j
        for(let k=-6;k<=6;k++)
          box(pick(roof),s*x,4.515-x*.75,k*.322,.475,.091,.313,0,0,-s*.566)
      }
      for(let j=0;j<3;j++){
        const y=3.94+.214*j
        box(0xf08f55,1.4,y,-.86,.618,.039,.594)
        box(0xf08f55,1.256+.244*(j%2),y+.106,-.564,.029,.189,.027)
      }
    },true)
    stamp(()=>{
      sheet(room,()=>{
        box(cedar,0,.102,0,4.19,.244,3.41)
        box(boards[1],0,.125,2.33,3.65,.25,1.36)
      })
      for(const s of [-1,1]){
        sheet(s>0?front:back,()=>{
          const z=s*1.675
          panel(butter,[-2.06,.215,z],[2.06,.215,z],[2.06,2.64,z],[-2.06,2.64,z])
          triangle(cream,[-2.06,2.64,z],[2.06,2.64,z],[0,4.26,z])
          box(cedar,0,2.598,s*1.7,4.249,.14,.139)
          panel(pine,[-.4,3.23,s*1.74],[0,2.83,s*1.74],[.4,3.23,s*1.74],[0,3.63,s*1.74])
        })
        sheet(s>0?right:left,()=>{
          const x=s*2.06
          panel(butter,[x,.215,-1.675],[x,.215,1.675],[x,2.64,1.675],[x,2.64,-1.675])
          box(lagoon,x,1.5,0,.14,1.24,1.99)
          box(gold,x,1.5,0,.18,.96,1.02)
        })
        sheet(front,()=>{
          box(wood,s*1.62,1.25,2.68,.126,2.19,.126)
          box(lagoon,s*1.253,1.58,1.72,1.33,1.03,.12)
          box(gold,s*1.253,1.58,1.8,.73,.82,.06)
        })
      }
      sheet(front,()=>{
        box(jade,0,1.316,1.79,1.09,2.08,.26)
        for(let i=-4;i<=4;i++){
          const l=(i-.5)*.385,r=l+.385,c=i%2?red:cream
          panel(c,[l,2.61,1.67],[r,2.61,1.67],[r,2.36,2.82],[l,2.36,2.82])
          panel(c,[l,2.36,2.82],[r,2.36,2.82],[r,2.13,2.82],[l,2.13,2.82])
        }
      })
      sheet(lid,()=>{
        for(const s of [-1,1]){
          box(cedar,s*1.249,3.369,0,3.127,.226,4.268,0,0,-s*Math.atan(.75))
          const tile=(j,z)=>[s*j*.356,4.46-j*.267,z]
          for(let j=0;j<7;j++)panel(roof[(j*3+1)%5],tile(j,-2.13),tile(j,2.13),tile(j+1,2.13),tile(j+1,-2.13))
          for(const z of [-2.2,2.2])rod(cream,[0,4.387,z],[s*2.51,2.504,z],.102)
        }
        box(0xc45a39,1.4,3.86,-.86,.605,1.47,.581)
        box(wood,1.4,4.648,-.86,.739,.181,.713)
      })
    })
  }
  if(family==='pier'){
    for(let i=0;i<20;i++){
      box(pick(boards),i*.365,-.079,0,.351,.16,2.08+rand()*.12,0,rand()*.028)
      for(let j of [-1,1])tub(black,i*.365,.005,j*.83,.023,.012)
      if(i%2===0)box(0xac6431,i*.365+.077,.002,-.31,.013,.009,.82,0,.043)
    }
    for(let s of [-1,1]){
      box(bark,3.4,-.27,s*.72,7.2,.25,.21)
      for(let i=0;i<5;i++){
        const x=i*1.65+.21
        // The water surface is at -.63 in pier space. Keep a wet tide
        // mark above it and continue the post below the water plane.
        tub(wood,x,.0075,s,.118,.875)
        tub(0x674137,x,-.65,s,.119,.448)
        tub(0x558377,x,-.444,s,.122,.052)
        for(let j=0;j<3;j++)tub(cream,x,.22+j*.055,s,.136,.043)
        tub(boards[1],x,.46,s,.14,.07)
        if(i===4)bulb(x,.644,s)
        if(i!==4)rod(bark,[x,-.782,s],[x+.627,-.201,s*.77],.069)
        if(i<4)for(let j=0;j<7;j++){
          const p=n=>[x+n*1.65/7,.26-.18*sin(n*PI/7),s]
          rod(cream,p(j),p(j+1),.026)
        }
      }
    }
  }
  if(family==='boat'){
    // Cross sections share their outer rail so the bow closes at both ends.
    for(const side of [-1,1]){
      const rail=(t,y,scale)=>[t*2.08,y+.13*t*t,side*.84*(1-t*t)*scale]
      const hull=(a,b)=>{
        for(const [y,z,w,h,c] of [[-.24,.62,.19,1,jade],[.19,1,.33,1,cream],[.33,1,.48,1,pine],[.48,1,.48,0,wood]])
          pieces.push(['quad',c,...rail(a,y,z),...rail(b,y,z),...rail(b,w,h),...rail(a,w,h)])
      }
      for(let i=0;i<20;i++){
        const a=i/10-1,b=(i+1)/10-1
        hull(a,b)
        rod(boards[1],rail(a,.48,1),rail(b,.48,1),.047)
      }
      stamp(()=>{for(let i=0;i<6;i++)hull(i/3-1,(i+1)/3-1)})
    }
    for(let i of [-1,1])box(boards[2],i*.83,.56,0,.37,.095,1.29)
    tub(bark,0,2.16,0,.058,3.65,.043)
    rod(wood,[-1.6,1,0],[1.4,1,0],.05)
    for(const s of [-1,1]){
      const sail=(u,v)=>[s*(.093+u*(1-v)*(s<0?1.68:1.38)),1.087+(s<0?2.73:2.12)*v,.29*sin(u*PI)*(1-v)]
      for(let j=0;j<12;j++)for(let i=0;i<9;i++){
        const u=i/9,v=j/12,r=(i+1)/9,q=(j+1)/12
        pieces.push(['quad',s<0?cream:j%4<2?red:0xffd568,...sail(u,v),...sail(r,v),...sail(r,q),...sail(u,q)])
      }
      rod(cream,sail(1,0),sail(1,1),.012)
      rod(cream,[0,3.66,0],[s*1.91,.56,0],.013)
      // Sample the actual sail curve. The jib keeps every painted band.
      stamp(()=>{
        const rows=s<0?1:6
        for(let j=0;j<rows;j++)for(let i=0;i<3;i++){
          const a=i/3,b=(i+1)/3,k=j/rows,l=(j+1)/rows
          panel(s<0?cream:j%2?0xffd568:red,sail(a,k),sail(b,k),sail(b,l),sail(a,l))
        }
      })
    }
    box(red,-.32,3.86,0,.66,.24,.04)
    distant.push(pieces.at(-1))
    stamp(()=>{
      rod(bark,[0,.34,0],[0,3.985,0],.058)
      rod(wood,[-1.6,1,0],[1.4,1,0],.05)
    })
    for(const s of [-1,1]){
      tub(cream,s*1.481,.676,0,.045,.29)
      rod(bark,[s*1.481,.814,-.132],[s*1.481,.814,.132],.043)
      rod(cream,[s*1.481,.721,0],[s*1.93,.507,0],.021)
    }
  }
  if(family==='farmer'){
    // Bib, pocket, twin stitched straps, a soft day pack and a plaited hat.
    const hair=0x653326,ocean=0x117970
    tub(ocean,0,.668,0,.301,.477,.244)
    tub(cream,0,.865,0,.256,.167,.205)
    box(ocean,0,.731,.218,.315,.244,.084)
    box(0x23978a,0,.704,.263,.165,.093,.019)
    ball(hair,0,1.259,-.053,.431,.422,.414)
    ball(0xffb673,0,1.226,.069,.389,.378,.382)
    for(const s of [-1,1]){
      ball(black,s*.146,1.213,.406,.046,.066,.032,0,s*.31)
      ball(0xfffcdd,s*.137,1.239,.431,.013,.018,.008)
      ball(0xe87354,s*.238,1.141,.353,.056,.038,.014,0,s*.69)
      ball(hair,s*.342,1.38,.137,.086,.156,.164,0,0,-s*.391)
      ball(hair,s*.309,1.13,-.131,.12,.15,.133)
      ball(0xffb574,s*.389,1.207,.082,.064,.083,.069)
      ball(0xf18755,s*.428,1.208,.109,.019,.045,.035)
      rod(bark,[s*.176,.784,.231],[s*.198,.953,.135],.043)
      rod(bark,[s*.198,.953,.135],[s*.214,.934,-.198],.042)
      ball(gold,s*.149,.798,.254,.026,.026,.014)
      rod(wood,[s*.212,.931,-.194],[s*.173,.621,-.299],.049)
      rod(bark,[s*.182,.621,-.291],[s*.29,.634,-.095],.026)
      rod(bark,[s*.29,.634,-.095],[s*.289,.635,.035],.026)
      rod(bark,[s*.289,.635,.035],[s*.251,.636,.153],.026)
      rod(0x97402a,[0,1.105,.418],[s*.041,1.116,.417],.009)
    }
    for(let k=-2;k<=2;k++)ball(hair,k*.124,1.483-.04*Math.abs(k),.296-.026*k*k,.109,.112,.091,0,0,-.47)
    box(0x754021,0,.709,-.325,.453,.406,.19)
    box(0xae622e,0,.69,-.361,.414,.382,.155)
    box(bark,0,.82,-.411,.464,.183,.091)
    box(0xc77437,0,.842,-.425,.452,.152,.078)
    for(const s of [-1,1]){
      tub(bark,s*.211,.684,-.403,.031,.309)
      for(let j=0;j<4;j++)rod(0xffc574,[s*(.023+j*.05),.787,-.467],[s*(.048+j*.05),.787,-.467],.005)
    }
    box(bark,0,.709,-.463,.093,.158,.026)
    box(gold,0,.736,-.478,.093,.097,.031)
    box(wood,0,.743,-.496,.042,.05,.01)
    tub(0xc07726,0,1.493,0,.642,.047,.627)
    tub(0xffbd40,0,1.551,0,.631,.098,.392)
    tub(0xfbc452,0,1.72,0,.391,.298,.338)
    tub(0xffdd79,0,1.876,0,.336,.038,.284)
    tub(0xcf3825,0,1.657,0,.402,.114,.385)
    tub(0xec5831,0,1.697,0,.392,.021,.386)
    for(let k=0;k<3;k++)tub(0xffdf77,0,1.517+.031*k,0,.621-.075*k,.009,.603-.075*k)
    // Folded tails break up the broad back of the brim in the travel view.
    for(const s of [-1,1])box(s>0?0xb72f24:red,s*.071,1.613,-.421,.092,.173,.031,.86,0,s*.57)
    ball(gold,0,1.661,-.405,.053,.051,.034)
    circle(22,(a,i)=>{
      const p=(r,h,j)=>[cos(a+j)*r,h,sin(a+j)*r]
      rod(i%2?0xef9927:0xffda76,p(.525,1.555,0),p(.596,1.53,.051),.009)
      rod(i%2?0xf2a635:0xffdc6e,p(.377,1.744,0),p(.35,1.842,.064),.009)
    })
    bloom(.364,1.641,.162,.108,cream)
  }
  if(family==='leg'){
    tub(0x16645d,0,-.087,0,.118,.201,.102)
    tub(0xf7b165,0,-.19,0,.097,.107)
    tub(bark,0,-.296,0,.109,.199,.117)
    tub(wood,0,-.227,0,.119,.052,.128)
    ball(0x442719,0,-.396,.048,.127,.068,.174)
    ball(wood,0,-.348,.074,.126,.091,.148)
  }
  if(family==='arm'){
    ball(cream,0,-.052,0,.112,.139,.114)
    tub(0xfbe4ba,0,-.166,0,.095,.17,.109)
    ball(0xf3bb79,0,-.247,0,.091,.079,.097)
  }
  // All implements face +Z. The can, hoe and rod have grip points in their
  // local coordinates so a turning farmer and both wrists share the same pose.
  if(family==='can'){
    const enamel=0x177ca8,rim=0x92dceb,dark=0x104160
    tub(enamel,0,0,0,.196,.322,.181)
    tub(dark,0,-.155,0,.201,.032)
    tub(rim,0,.155,0,.194,.025)
    tub(dark,0,.168,0,.16,.009)
    tub(0x47c7e5,0,.173,0,.139,.007)
    for(const s of [-1,1]){
      rod(rim,[s*.177,-.119,-.045],[s*.163,.134,-.051],.009)
      rod(dark,[s*.174,.056,-.012],[s*.188,.192,-.069],.026)
      ball(rim,s*.18,.068,0,.022,.028,.028)
    }
    // Rolled bail, cork grip, brass ferrule and a flared sprinkler rose.
    const bail=t=>[.188*cos(t),.192+.135*sin(t),-.069+.057*sin(t)]
    for(let i=0;i<10;i++)rod(i>=3&&i<=6?wood:rim,bail(i*PI/10),bail((i+1)*PI/10),.023)
    rod(enamel,[0,-.085,.11],[0,.146,.408],.045)
    rod(rim,[0,-.089,.154],[0,.124,.428],.01)
    tub(gold,0,.128,.388,.054,.035,.054,.91)
    tub(enamel,0,.166,.432,.043,.091,.105,.91)
    tub(rim,0,.193,.47,.105,.014,.106,.91)
    circle(6,a=>ball(dark,cos(a)*.069,.20+sin(a)*.052,.48-sin(a)*.043,.014,.012,.014))
  }
  if(family==='hoe'){
    rod(wood,[0,0,-.23],[0,0,.79],.035)
    rod(boards[2],[0,0,-.23],[0,0,-.04],.044)
    rod(0x335664,[0,0,.702],[0,0,.827],.046)
    tub(gold,0,0,.70,.045,.024,.045,PI/2)
    box(0x355064,0,-.095,.795,.304,.192,.036,.12)
    box(0xb4d0ca,0,-.183,.784,.316,.04,.042,.12)
  }
  if(family==='pouch'){
    ball(0xeaab49,0,0,0,.178,.156,.113)
    tub(0xffce73,0,.121,0,.102,.076,.152)
    tub(wood,0,.095,0,.118,.024)
    tub(bark,0,.16,0,.137,.006)
    circle(7,a=>ball(cream,.087*cos(a),.161,.087*sin(a),.032,.028,.031))
    for(let s of [-1,1])ball(pine,s*.038,-.012,.105,.031,.063,.011,0,0,-s*.78)
  }
  if(family==='rod'){
    rod(bark,[0,0,-.242],[0,0,.84],.024)
    rod(boards[2],[0,0,-.228],[0,0,.151],.036)
    rod(red,[0,0,.65],[0,0,.72],.027)
    for(const z of [-.17,.132,.79])tub(gold,0,0,z,.04,.019,.04,PI/2)
    tub(pine,0,-.071,-.06,.076,.106,.076,0,0,PI/2)
    for(const s of [-1,1])tub(gold,s*.057,-.071,-.06,.052,.016,.052,0,0,PI/2)
  }
  if(family==='thread'){
    // Unit-length segments use the Y axis and share a mesh across all links.
    rod(v?0xfff3cf:0x874132,[0,-.5,0],[0,.5,0],v?.006:.017)
  }
  if(family==='float'){
    tub(bark,0,.032,0,.022,.36)
    tub(cream,0,.023,0,.036,.172,.093)
    tub(0xf23f24,0,.182,0,.092,.15,.041)
    tub(0x193c43,0,.113,0,.101,.031)
    rod(bark,[0,.216,0],[0,.326,0],.013)
    ball(gold,0,.32,0,.03,.031,.031)
  }
  if(family==='oil'){
    tub(0x156f69,0,.095,0,.083,.19,.09)
    tub(jade,0,.203,0,.09,.062,.036)
    tub(pine,0,.249,0,.045,.058)
    tub(boards[2],0,.29,0,.033,.043)
    tub(0xfabe41,0,.101,0,.093,.082)
    ball(cream,0,.11,.09,.028,.033,.009)
  }
  if(family==='pot'){
    tub(0x193d45,0,.122,0,.176,.254,.253)
    tub(wood,0,.248,0,.258,.036)
    tub(0xf0a131,0,.266,0,.231,.012)
    circle(6,(a,i)=>ball([red,jade,cream][i%3],.157*cos(a),.269,.157*sin(a),.045,.023,.04))
    for(const s of [-1,1])rod(bark,[s*.222,.19,0],[s*.338,.218,0],.034)
    rod(boards[2],[-.068,.23,.07],[-.293,.51,.133],.02)
  }
  if(family==='table'){
    for(const s of [-1,1])for(const k of [-1,1])box(wood,s*.53,.382,k*.239,.091,.765,.095)
    box(bark,0,.696,0,1.31,.091,.618)
    for(let i=-2;i<=2;i++)box(boards[(i+2)%4],0,.765,i*.142,1.47,.079,.14)
    for(let i=-4;i<=4;i++)box(i%2?cream:red,i*.064,.813,0,.065,.017,.731)
    for(const s of [-1,1])for(const k of [-1,1]){
      const x=s*.44,z=k*.178
      tub(cream,x,.821,z,.089,.035,.147)
      tub(jade,x,.87,z,.074,.073,.104)
      tub(cream,x,.903,z,.109,.016)
      tub(0xf49733,x,.914,z,.089,.012)
      rod(cream,[x+s*.171,.82,z-.093],[x+s*.171,.82,z+.098],.011)
    }
    tub(pine,0,.872,0,.066,.099,.102)
    tub(gold,0,.975,0,.077,.152)
    tub(pine,0,1.063,0,.101,.064,.034)
  }
  if(family==='forearm'){
    tub(0xffdf9a,0,-.056,0,.107,.119,.095)
    tub(cream,0,-.102,0,.113,.043)
    tub(0xf1a05a,0,-.168,0,.073,.126,.084)
    ball(0xffb472,0,-.255,0,.089,.092,.094)
    ball(0xf2955b,0,-.219,.067,.051,.057,.044)
  }
  if(family==='drop'){
    ball(0x44d7ff,0,0,0,.04,.064,.04)
    ball(0xfffced,0,.021,0,.031,.042,.036)
  }
  if(family==='ripple'){
    // Gaps in the ring are deliberately uneven, like a broken wax line.
    for(let i=0;i<28;i++)if(![1,2,10,14,22].includes(i)){
      const at=n=>[cos(n*tau/28),0,sin(n*tau/28)]
      rod(i%5===0?0xfff5dd:0x48dbff,at(i),at(i+1),.041)
    }
  }
  if(family==='ripe'){
    // An amber diamond and a geometric tick remain legible at grazing angles.
    for(const s of [-1,1]){
      tub(0xffba16,0,s*.085,0,s<0?.012:.139,.18,s<0?.139:.012)
      rod(cream,[0,-.045,s*.116],[s*.061,.043,s*.116],.019)
      rod(cream,[0,-.045,s*.116],[-s*.032,.005,s*.116],.019)
    }
  }
  if(family==='crop'){
    const c=v%4
    if(c===0){
      // Leaf tips, rounded lobes and a central notch survive even at sprout scale.
      const blade=(x,y,z,angle,size,lean,tint)=>{
        const at=(u,r,q=0)=>{
          const f=size*((.41-r)*lean+.105*(1-3*u*u)+q)
          return [x+size*u*cos(angle)+f*sin(angle),y+size*r,z-size*u*sin(angle)+f*cos(angle)]
        }
        const edge=[[.006,0],[.258,.224],[.469,.477],[.522,.666],[.464,.851],[.316,.934],[.153,.911],[.025,.806]]
        rod(0x58862d,[0,.023,0],at(0,.63,-.025),size*.035)
        for(const side of [-1,1]){
          for(let i=0;i<edge.length-1;i++){
            const [u,r]=edge[i],[w,t]=edge[i+1]
            const h=i*.805/7,j=(i+1)*.805/7
            pieces.push(['quad',side<0?tint:0x78ae27,...at(0,h),...at(side*u,r),...at(side*w,t),...at(0,j)])
          }
          rod(0xb5ce3c,at(0,.606,.012),at(side*.341,.751,.012),size*.014)
          rod(0x9ecd2a,at(0,.544,.012),at(side*.36,.456,.012),size*.014)
        }
        rod(0xacc831,at(0,.088,.011),at(0,.805,.011),size*.016)
      }
      blade(-.305,.092,-.061,-1.56,.57,.74,0x468331)
      blade(.289,.087,-.094,1.37,.52,.69,0x398638)
      blade(.026,.138,.054,.036,.905,.41,0x538e1d)
    }
    if(c===1){
      for(let k=0;k<3;k++){
        const a=.41+k*tau/3
        const at=t=>[.724*t*cos(a+.512*sin(t*PI)),.072+.056*sin(t*PI),.724*t*sin(a+.512*sin(t*PI))]
        for(let j=0;j<5;j++){
          const [x,y,z]=at(j/5)
          rod(0x597c27,[x,y,z],at((j+1)/5),.026)
          leaf(x,y,z,a+(j%2?.82:-.78),.296,.113,.104+.094*rand(),pick(greens))
        }
        ball(k%2?0xb04459:0x9b3f6b,.239*cos(a),.076,.239*sin(a),.097,.128,.206,0,a,.11)
      }
      rod(pine,[0,.11,0],[0,.523,0],.026)
      bloom(0,.507,0,.164,0xfde1af)
    }
    if(c===2){
      circle(13,(a,i)=>leaf(0,.025,0,a,i%2?.396:.644,.091,i%2?.485:.205,pick(greens)))
      ball(gold,0,.516,0,.254,.359,.252)
      circle(8,a=>{
        for(let i=0;i<4;i++){
          const b=a+i*.39,r=.241-.013*(1.5-i)**2
          for(let s of [-1,1])rod(0xd37416,[r*cos(b),.358+i*.112,r*sin(b)],
            [(r-.018)*cos(b+s*.205),.406+i*.112,(r-.018)*sin(b+s*.205)],.018)
        }
        leaf(0,.816,0,a,.203,.075,.216+.157*rand(),pick(greens))
      })
    }
    if(c===3){
      tub(wood,0,.54,0,.127,1.09,.085)
      for(let j=0;j<5;j++)tub(boards[1],0,.141+j*.195,0,.134-j*.008,.043,.121-j*.008)
      circle(9,(a,i)=>leaf(0,1.05,0,a,.827,.177,i%2?.221:-.314,pick(greens),1))
      circle(4,a=>ball(wood,.15*cos(a),.944,.15*sin(a),.124,.15,.121))
    }
  }
  if(family==='bed'){
    // Low irregular ridges replace the straight planks. A dry bed, a hoed
    // furrow, a planted patch and a saturated patch remain distinct in silhouette.
    const dry=[0xad6333,0x874124,0x94452a,0x512b22][v]
    const soil=[[0xc27540,0xba6b37,0xc17745],[0xa7572b,0xae572b,0xb85b30],
      [0xac582b,0xb86635,0x9f4b2a],[0x673628,0x763e29,0x793c25]][v]
    box(dry,0,.045,0,1.73,.101,1.73)
    for(let side of [-1,1]){
      box(wood,side*.866,.084,0,.097,.137,1.81)
      box(boards[0],0,.081,side*.866,1.67,.151,.083)
      for(let i of [-1,1]){
        tub(bark,side*.86,.095,i*.86,.079,.228)
        tub(0xda9457,side*.86,.212,i*.86,.059,.011)
      }
    }
    const n=8,rows=v?12:6
    // Cluster the outside sample rows against the boards. A raised roll
    // of earth slopes back down where it meets the inside of the frame.
    const station=(i,n)=>i===0?-.832:i===n?.832:.706*(2*(i-1)/(n-2)-1)
    const surface=Array.from({length:rows+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
      const x=station(i,n),z=station(j,rows)
      const edge=i===0||i===n||j===0||j===rows
      const lip=i===1||i===n-1||j===1||j===rows-1
      const height=.098+(edge?0:lip?.031+(v?.009:0):j%2&&v?.037:.005)+rand()*.013
      return [x,height,i===0||i===n?z:z+.021*sin(i*1.13+j*8.2)]
    }))
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const color=j%2&&v?dry:pick(soil)
      pieces.push(['quad',color,...surface[j][i],...surface[j+1][i],...surface[j+1][i+1],...surface[j][i+1]])
    }
    for(let k=0;k<(v?12:24);k++){
      const x=rand()*1.5-.75,z=rand()*1.5-.75
      rock(k%3?pick(soil):dry,x,.113,z,.045+.049*rand(),.02+.024*rand(),.056,0,.416*rand())
    }
    if(v>=2){
      rock(v===3?0x4c261d:0x894329,0,.123,0,.426,.043,.334)
      if(v===3)for(const z of [-.33,.29])rock(0x8d7550,.13,.145,z,.117,.005,.021)
    }
  }
  if(family==='flowers'){
    circle(7,a=>{
      leaf(0,0,0,a,.24+rand()*.185,.078,.17+rand()*.21,pick(greens))
      distant.push(pieces.at(-1))
    })
    for(let i=-1;i<=1;i++){
      const y=.302+rand()*.21
      rod(0x497e32,[0,0,0],[i*.17,y,0],.014)
      distant.push(pieces.at(-1))
      const radius=i===0?.149:.106,color=[0xfb4129,0xfff4d5,0xffba19,0xff5943][v%4]
      bloom(i*.17,y,0,radius,color)
      // At a few pixels across the five petals can share their inner
      // edges. Retain the rise, actual stem, scallops and yellow centre.
      stamp(()=>{
        const x=i*.17,h=y+.014
        const point=(a,r,lift)=>[x+cos(a)*r*radius,h+lift*radius,sin(a)*r*radius]
        circle(5,a=>panel(color,point(a-.2*PI,.74,-.12),point(a,1.08,.04),
          point(a+.2*PI,.74,-.12),[x,h+.23*radius,0]))
        ball(gold,x,y+.045,0,radius*.47,radius*.36,radius*.47)
      })
    }
  }
  if(family==='shell'){
    // Individual curved ribs fan from one hinge rather than parallel slats.
    for(let i=-5;i<=5;i++){
      const a=i*.197,l=.228-.023*Math.abs(i)/5
      ball(i%2?0xff7955:0xffe7b6,l*sin(a),.077+.006*cos(a),.18-l*cos(a),.059,.086,l,.034,-a)
    }
    ball(cream,0,.07,.132,.127,.072,.075)
    for(const side of [-1,1])rod(0xff9976,[side*.054,.073,.198],[side*.2,.054,.124],.034)
    ball(cream,.046,.169,-.094,.028,.018,.026)
    // Five alternating ribs still meet at the hinge under the pearl.
    for(const i of [0,3,5,7,10,11,14])distant.push(pieces[i])
  }
  if(family==='grass')circle(v?7:6,(a,i)=>{
    const size=v?.215:.128
    leaf(0,0,0,a+.214*rand(),size+.109*rand(),v?.047:.053,(i%2?.064:.14)+rand()*size,pick(greens.slice(v?1:2)))
  })
  if(family==='boulder'){
    rock([0x786157,0x65505a,0x92664f][v],0,.21,0,.81,.57,.68,.22,v*.4,.1)
    rock(0xa48c76,.3,.26,.21,.53,.52,.49,.13,.83,.21)
    rock(0xa98065,-.43,.1,.38,.43,.32,.31)
    rock(0xd1a774,-.101,.643,.087,.375,.072,.253,.256,v*.4,.124)
    for(let i=0;i<3;i++)rock(0x55475b,-.612+i*.157,.318,.327,.083,.039,.082,0,i*.31)
  }
  if(family==='step'){
    rock(v%2?0xeab675:0xd68b4a,0,-.01,0,.366,.063,.279,.052,v*.37)
    rock(v%2?0xffdb94:0xeac285,0,.011,0,.345,.047,.257,.051,v*.37)
  }
  if(family==='gull'){
    ball(cream,0,0,0,.086,.087,.261)
    ball(cream,0,.052,.164,.082,.089,.099)
    rod(gold,[0,.045,.224],[0,.042,.349],.025)
    for(const side of [-1,1]){
      const wing=(x,y,z)=>[side*x,y,z]
      pieces.push(['quad',cream,...wing(.012,.004,-.092),...wing(.401,.181,-.085),
        ...wing(.401,.181,.094),...wing(.012,.004,.103)])
      pieces.push(['quad',0xffefc9,...wing(.401,.181,-.085),...wing(.622,.076,-.116),
        ...wing(.632,.076,-.017),...wing(.401,.181,.094)])
      pieces.push(['quad',pine,...wing(.622,.076,-.116),...wing(.809,.033,-.196),
        ...wing(.806,.037,-.159),...wing(.632,.076,-.017)])
      rod(cream,wing(.017,.014,-.017),wing(.401,.181,.064),.032)
      rod(pine,wing(.628,.076,-.017),wing(.804,.032,-.162),.023)
      rock(black,.068*side,.071,.208,.013,.012,.012)
    }
  }
  if(family==='cloud'){
    const billows=[.58,1.02,1.41,1.64,1.02,1.11,.67]
    for(let k=0;k<7;k++){
      const h=billows[k]*(1+rand()*.68)
      ball(0xfff1d7,(k-3)*1.48,h-.764,rand()*.615,1.882+rand()*.521,h,1.396+rand()*.448)
    }
    ball(0xf4c1b8,.194,-.437,-.19,5.68,.512,1.29)
  }
  if(family==='pennant'){
    const c=[gold,red,cream,jade][v%4]
    box(cream,0,-.012,0,.407,.049,.059)
    pieces.push(['quad',c,-.201,-.018,0,.196,-.018,0,.137,-.224,.058,-.104,-.218,.061])
    pieces.push(['quad',c,-.104,-.218,.061,.137,-.224,.058,.044,-.486,.014,.033,-.484,.021])
    rod(cream,[-.129,-.197,.057],[.146,-.199,.059],.011)
  }
  if(family==='garland'){
    const pos=i=>[-4.2+i*.47,4.06-.86*sin(i/19*PI),-3.26]
    for(let i=0;i<19;i++)rod(bark,pos(i),pos(i+1),.018)
    for(let i of [0,19]){
      let [x,y,z]=pos(i)
      rod(wood,[x,.627,z],[x,y+.18,z],.057)
      tub(0xf3ae54,x,y-.043,z,.076,.142)
      ball(gold,x,y+.2,z,.093,.09,.093)
    }
  }
  if(family==='ray')tub(0xffe69e,0,0,0,3.2,21,.13)
  if(family==='lamp')bulb(0,0,0)
  // Reuse the authored panels, joints and paint seeds. At chart scale
  // the small ribs and raised lettering fall inside one sample.
  if(family==='sails')distant.push(...pieces.filter(p=>p[0]!=='beam'||p[8]>.05))
  if(family==='sign')distant.push(...pieces.filter(p=>p[0]!=='box'||p[5]>.5))
  if(family==='gull')distant.push(...pieces.filter(p=>p[0]==='quad'||p[0]==='oval'||p[1]===gold))
  if(['leg','arm','forearm','step'].includes(family))distant.push(...pieces)
  if(family==='palm'||family==='fan'){
    for(const p of pieces)if(p[0]==='frond'||p[0]==='beam'&&family==='fan')distant.push(p)
  }
  if(family==='coconuts'){
    // A narrow stem still joins each distant coconut to the crown.
    for(const p of pieces){
      if(p[0]==='oval')distant.push(p)
      if(p[0]==='beam'){
        const [,c,x,y,z,a,b,d]=p
        distant.push(['quad',c,x-.036,y,z,x+.036,y,z,a,b,d,a,b,d])
      }
    }
  }
  // At chart scale the soil clumps, rivets and individual fruit are
  // subpixel. Retain the planks, stage colour, borders and silhouettes.
  if(family==='bed'){
    const soil=pieces.find(p=>p[0]==='quad')
    for(const p of pieces)if(p[0]==='box')distant.push(p)
    distant.push(['quad',soil[1],-.824,.126,-.824,-.824,.126,.824,.824,.126,.824,.824,.126,-.824])
    if(v>=2)for(const p of pieces)if(p[0]==='stone'&&p[5]>.25)distant.push(p)
  }
  if(family==='pier'){
    for(const p of pieces){
      if(p[0]==='box'&&p[5]>.12||p[0]==='round'&&p[5]>.11&&(p[6]>.4||p[3]>.43))distant.push(p)
    }
  }
  if(family==='stall'){
    for(const p of pieces)if(p[0]==='box'||p[0]==='oval')distant.push(p)
  }
  if(family==='farmer'){
    for(const p of pieces){
      const [kind,,,,,w,h,d]=p
      if(kind==='round'&&w>.2&&h>.025||kind==='oval'&&w>.25||kind==='box'&&d>.08)distant.push(p)
    }
  }
  // Keep the two main rock masses, shoulder and sunlit cap.
  if(family==='boulder')distant.push(...pieces.slice(0,4))
  return {geometry:{family,variant:v,pieces,...(distant.length?{distant}:{})}}
}
export const atelier=[op('atelier.sculpt',{family:'string',variant:'integer',seed:'integer'},{geometry:'geometry'},sculpt),
  op('atelier.inspect',{geometry:'geometry',roots:'object'},{asset:'geometry'},({geometry,roots})=>{
    if(!geometry.pieces.length||[geometry.pieces,geometry.distant].some(list=>list?.some(p=>p.slice(1).some(n=>!Number.isFinite(n)))))throw Error('Invalid model '+geometry.family)
    // Keep metre measurements identical on every detail tier and companion.
    const family=geometry.family
    const root=roots[family==='coconuts'?'palm':family==='sails'?'mill':family]
    if(!root)return {asset:geometry}
    if(!Array.isArray(root)||root.length!==3||![0,1].includes(root[2])||!root.every(Number.isFinite)||root[0]<0||root[1]<=0)
      throw Error('Invalid root profile '+family)
    return {asset:{...geometry,root}}
  })]
