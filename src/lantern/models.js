import {random,op} from './world.js'
const {sin,cos,PI}=Math, tau=2*PI
const cream=0xffebbd, pine=0x195850, wood=0x995338, bark=0x693c31, gold=0xffb433,red=0xe5533b, jade=0x248779,black=0x302f3c
const greens=[0x409350,0x287f51,0x86ba3b,0xa4cf48,0x62af42],boards=[0xbe7142,0xd99357,0xe1a562,0xbb7748]
const roof=[0xbf402c,0xe45731,0xf17840,0xd84b2e,0xf38a4c]
export function sculpt({family,variant:v,seed}){
  const pieces=[],rand=random(seed+v*333),pick=a=>a[Math.floor(rand()*a.length)]
  const add=(kind,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>pieces.push([kind,c,x,y,z,w,h,d,rx,ry,rz])
  const box=(...a)=>add('box',...a),ball=(...a)=>add('oval',...a),rock=(...a)=>add('stone',...a)
  const tub=(c,x,y,z,r,h,t=r,rx=0,ry=0,rz=0)=>add('round',c,x,y,z,r,h,t,rx,ry,rz)
  const rod=(color,a,b,w)=>pieces.push(['beam',color,...a,...b,w])
  const leaf=(x,y,z,a,l,w,rise,c,cuts=0)=>pieces.push(['frond',c,x,y,z,a,l,w,rise,cuts])
  const circle=(n,fn)=>{for(let i=0;i<n;i++)fn(i*tau/n,i)}
  function bloom(x,y,z,size,c){
    circle(5,a=>ball(c,x+cos(a)*size*.55,y+.014,z+sin(a)*size*.55,size*.52,size*.31,size*.54))
    ball(gold,x,y+.045,z,size*.47,size*.36,size*.47)
  }
  function bulb(x,y,z){
    tub(bark,x,y+.13,z,.12,.06,.04);tub(0xffd66b,x,y,z,.095,.23,.115);tub(bark,x,y-.13,z,.105,.04)
  }
  if(family==='palm'){
    let h=3.45+rand()*.6,bend=.56+rand()*.7
    const at=t=>[bend*t*t,h*t,.18*sin(t*PI)]
    for(let i=0;i<15;i++){
      const [x,y,z]=at((i+.5)/15),r=.225-.094*i/15
      tub(i%3===1?0x9a5436:0xb66e3f,x,y,z,r,h/15+.05,r+.028,0,0,-Math.atan((2*i+1)*bend/15/h))
      tub(0xd48b52,x,y+.10,z,r+.03,.046,r+.012,0,0,-Math.atan((2*i+1)*bend/15/h))
    }
    circle(6,a=>rod(wood,[0,.45,0],[cos(a)*.44,.02,sin(a)*.44],.095))
    ball(pine,bend,h,0,.27,.32,.27)
    circle(14,(a,i)=>{const low=i%2===0
      leaf(bend,h,0,a+rand()*.18,low?2.42+rand()*.55:1.52+rand()*.7,low?.53:.42,low?-.92-rand()*.53:.36+rand()*.74,low?pick(greens.slice(0,3)):pick(greens.slice(2)),1)
    })
    circle(4,a=>leaf(bend,h,0,a+.33,.74,.18,1.42,pick(greens.slice(2))))
  }
  if(family==='coconuts'){
    const height=3.45+rand()*.6,bend=.56+rand()*.7
    circle(5,(a,i)=>ball(i%2?0x8d4827:0xaa6430,bend+cos(a)*.24,height-.22-(i%2)*.14,sin(a)*.24,.18,.23,.18))
  }
  if(family==='lighthouse'){
    tub(0x675651,0,.18,0,1.55,.45,1.43)
    for(let i=0;i<5;i++)tub(i%2?red:cream,0,.4+(i+.5)*1.08,0,1.32-i*.105,1.082,1.32-(i+1)*.105)
    tub(pine,0,5.86,0,.89,.28,1.2);tub(black,0,6.04,0,1.24,.12)
    tub(cream,0,6.16,0,.75,.21)
    circle(16,a=>{rod(pine,[1.13*cos(a),6.1,1.13*sin(a)],[1.13*cos(a),6.65,1.13*sin(a)],.024)
      rod(pine,[1.13*cos(a),6.65,1.13*sin(a)],[1.13*cos(a+PI/8),6.65,1.13*sin(a+PI/8)],.034)})
    circle(8,a=>rod(pine,[.7*cos(a),6,.7*sin(a)],[.7*cos(a),7.22,.7*sin(a)],.044))
    tub(0x4c9c9a,0,6.63,0,.52,1);tub(pine,0,7.18,0,.98,.15);tub(red,0,7.54,0,1.03,.65,.13)
    tub(gold,0,8,0,.052,.44);ball(gold,0,8.2,0,.107,.107,.107)
    for(let i=0;i<3;i++){const a=i*.58-.83,r=1.09-i*.106
      box(pine,sin(a)*r,2.4+i*1.05,cos(a)*r,.33,.61,.095,0,a)
      box(0xffc35a,sin(a)*(r+.055),2.4+i*1.05,cos(a)*(r+.055),.17,.44,.04,0,a)}
    box(pine,0,.98,1.27,.91,1.67,.14)
    for(let i=-2;i<3;i++)box(0x2e807a,i*.14,.96,1.35,.129,1.45,.1)
    ball(gold,.22,1.02,1.45,.065,.065,.062)
    box(red,0,1.91,1.45,1.28,.12,.66,.17);bulb(.72,1.43,1.19)
    for(let i=0;i<3;i++)box(0xc99567,0,.08+i*.112,1.98-i*.22,1.54,.18,.47)
  }
  if(family==='cottage'){
    box(bark,0,1.4,0,4.1,2.58,3.3)
    for(let j=0;j<10;j++)box(j%2?0xffcc7c:0xffd68f,0,.39+.23*j,0,4.15,.217,3.34)
    for(let i=0;i<8;i++)box(cream,0,2.65+i*.198,0,4.19-i*.53,.22,3.36)
    for(let s of [-1,1]){
      for(let t of [-1,1])box(wood,s*2,1.42,t*1.64,.17,2.69,.2)
      box(bark,1.2*s,3.29,0,3.14,.19,4.31,0,0,-s*.648)
      for(let j=0;j<7;j++)for(let k=-6;k<=6;k++){
        const x=.075+.361*j
        box(pick(roof),s*x,4.32-x*.74,k*.328,.56,.14,.315,0,0,-s*.54)
      }
      rod(cream,[0,4.36,2.2],[s*2.53,2.45,2.2],.112)
      for(const t of [-1,1])box(bark,s*2.28,2.54,t*1.94,.22,.18,.21)
      const x=s*1.24
      box(pine,x,1.53,1.73,1.02,1.12,.13)
      for(let i of [-1,1])for(let j of [-1,1])box(i===j?0xffac42:0xffdc68,x+i*.21,1.53+j*.235,1.805,.36,.411,.05)
      box(wood,x,.9,1.88,1.12,.26,.41)
      for(let k=-2;k<=2;k++){
        ball(0x41904e,x+k*.19,1.11,1.92,.15,.15,.145)
        ball(k%2?red:cream,x+k*.195,1.23+rand()*.1,1.97,.093,.099,.104)}
      box(pine,s*2.11,1.42,0,.1,1.34,1.23)
      for(let i of [-1,1])box(gold,s*2.18,1.42,i*.26,.05,1.13,.43)
    }
    tub(0xa43d27,0,4.34,0,.125,4.48,.125,PI/2)
    box(0xc45a39,1.4,3.77,-.86,.62,1.76,.59)
    box(wood,1.4,4.65,-.86,.78,.2,.73)
    box(cream,0,1.29,1.74,1.15,2.22,.17)
    for(let k=-3;k<=3;k++)box(jade,k*.14,1.21,1.88,.134,2,.09)
    tub(cream,0,1.73,1.93,.287,.1,.287,PI/2);tub(0x2d6270,0,1.73,1.99,.22,.06,.22,PI/2)
    ball(gold,.29,1.15,1.99,.078,.078,.07)
    for(let i=0;i<4;i++)box(boards[i],0,.07+i*.056,2.85-.3*i,3.65,.13,.32)
    for(let i=-4;i<=4;i++)box(i%2?red:cream,i*.385,2.43,2.23,.391,.105,1.16,.22)
    for(const s of [-1,1]){tub(wood,s*1.62,1.26,2.68,.063,2.48);bulb(s*1.4,2.03,2.56)}
    tub(pine,0,3.26,1.74,.39,.1,.39,PI/2);tub(gold,0,3.26,1.81,.28,.1,.28,PI/2)
  }
  if(family==='pier'){
    for(let i=0;i<20;i++){
      box(pick(boards),i*.365,-.079,0,.351,.16,2.08+rand()*.12,0,rand()*.028)
      for(let j of [-1,1])tub(black,i*.365,.005,j*.83,.023,.012)
    }
    for(let s of [-1,1]){
      box(bark,3.4,-.27,s*.72,7.2,.25,.21)
      for(let i=0;i<5;i++){
        const x=i*1.65+.21
        tub(wood,x,-.36,s, .118,1.61)
        for(let j=0;j<3;j++)tub(cream,x,.22+j*.055,s,.136,.043)
        tub(boards[1],x,.46,s,.14,.07)
        if(i===4)bulb(x,.67,s)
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
      for(let i=0;i<20;i++){
        const a=i*.1-1,b=a+.1
        for(const [y,z,w,h,c] of [[-.24,.62,.19,1,jade],[.19,1,.33,1,cream],[.33,1,.48,1,pine],[.48,1,.48,0,wood]])
          pieces.push(['quad',c,...rail(a,y,z),...rail(b,y,z),...rail(b,w,h),...rail(a,w,h)])
        rod(boards[1],rail(a,.48,1),rail(b,.48,1),.047)
      }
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
    }
    box(red,-.32,3.86,0,.66,.24,.04)
  }
  if(family==='farmer'){
    tub(0x258d87,0,.69,0,.334,.52,.245)
    tub(cream,0,.92,0,.26,.10,.205)
    ball(0xad5934,0,1.255,-.047,.419,.43,.394)
    ball(0xf4b17a,0,1.236,.06,.387,.378,.384)
    for(let s of [-1,1]){
      ball(black,s*.144,1.224,.412,.035,.056,.024)
      ball(0xffffff,s*.15,1.24,.433,.012,.017,.007)
      ball(0xee8468,s*.244,1.156,.343,.07,.04,.049)
      ball(0x6e3927,s*.364,1.32,.03,.091,.21,.18)
      ball(0x6e3927,s*.366,1.05,-.14,.105,.19,.116)
      box(0x733b25,s*.162,.73,-.258,.065,.44,.065)
    }
    box(wood,0,.712,-.29,.435,.46,.21)
    box(0xb66c34,0,.83,-.415,.445,.175,.082)
    box(gold,0,.76,-.458,.08,.09,.04)
    for(let k=0;k<5;k++)tub(k%2?0xffcf65:0xeaa44c,0,1.51+k*.036,0,.624-k*.061,.046)
    tub(0xffc456,0,1.753,0,.375,.247,.307)
    tub(red,0,1.692,0,.39,.087,.37)
    bloom(.369,1.65,.154,.122,cream)
  }
  if(family==='leg'){
    tub(0x385272,0,-.133,0,.105,.29)
    ball(bark,0,-.301,.042,.124,.124,.177)
    ball(wood,0,-.268,.073,.123,.093,.142)
  }
  if(family==='arm'){
    tub(cream,0,-.09,0,.12,.208,.096)
    ball(0xf3ac70,0,-.261,0,.09,.166,.101)
  }
  if(family==='crop'){
    let c=v%4
    if(c===3){
      tub(wood,0,.54,0,.127,1.09,.085)
      circle(9,(a,i)=>leaf(0,1.05,0,a,.85,.186,i%2?.22:-.31,pick(greens),1))
      circle(4,a=>ball(wood,.15*cos(a),.94,.15*sin(a),.124,.15,.121))
    }else{
      circle(12,(a,i)=>{
        const l=c===2?.59:.51+rand()*.26
        leaf(0,.035,0,a,l,c===2?.086:c===0?.236:.196,(i%2?.19:.48)+(c===0?.265:0),pick(greens))
      })
      if(c===2){
        ball(gold,0,.52,0,.244,.365,.248)
        circle(8,a=>{for(let i=0;i<3;i++)ball(0xd97c15,cos(a)*.216,.4+i*.11,sin(a)*.216,.046,.049,.047)})
        circle(8,a=>leaf(0,.845,0,a,.178,.071,.26,pick(greens)))
      }else circle(4,a=>ball(c?0xe77735:0xb177ad,.23*cos(a),.164,.23*sin(a),.166,.185,.17))
    }
  }
  if(family==='bed'){
    box(v===0?0xba773e:v===3?0x63412e:0x8d4c2b,0,.022,0,1.73,.08,1.73)
    for(let side of [-1,1]){
      box(wood,side*.866,.084,0,.085,.135,1.81)
      box(boards[2],0,.081,side*.866,1.67,.139,.078)
      for(let i of [-1,1])tub(bark,side*.86,.095,i*.86,.081,.228)
    }
    for(let i=-3;i<=3;i++)rock(v===3?0x714533:v?0xaa6432:0xce8a4b,0,.079,i*.227,.81,.081,.13)
  }
  if(family==='flowers'){
    circle(8,a=>leaf(0,0,0,a,.26+rand()*.17,.067,.18+rand()*.21,pick(greens)))
    for(let i=-1;i<=1;i++){
      const y=.29+rand()*.24
      rod(0x497e32,[0,0,0],[i*.17,y,0],.014)
      bloom(i*.17,y,0,.102,[0xff6254,0xfff4d5,0xffba19,0xfe8861][v%4])
    }
  }
  if(family==='shell'){
    for(let i=-4;i<=4;i++)ball(i%2?0xff9076:0xffdfb4,i*.046,.09,-Math.cos(i*.31)*.084,.065,.081,.212,0,-i*.16)
    ball(cream,0,.07,.135,.118,.072,.07)
  }
  if(family==='grass')circle(8,a=>leaf(0,0,0,a,.14+rand()*.19,.04,.1+rand()*.23,pick(greens.slice(2))))
  if(family==='boulder'){
    rock(0x736765,0,.21,0,.81,.57,.68,.22,v*.4,.1)
    rock(0xa49a86,.3,.26,.21,.53,.52,.49,.13,.83,.21)
    rock(0xa08b77,-.43,.1,.38,.43,.32,.31)
  }
  if(family==='step')rock(v%2?0xffdb94:0xeac285,0,.01,0,.36,.04,.27,.05,v*.37)
  if(family==='gull'){
    ball(cream,0,0,0,.09,.092,.25)
    for(let s of [-1,1]){rod(cream,[0,0,0],[s*.4,.16,0],.068);rod(pine,[s*.4,.16,0],[s*.76,.038,-.05],.035)}
  }
  if(family==='cloud')for(let i=-3;i<=3;i++)ball(0xfff1d7,i*1.3,rand()*.6,rand(),2.6,1.1+rand()*1.6,1.9)
  if(family==='pennant')add('round',[gold,red,cream,jade][v%4],0,-.21,0,.005,.45,.22)
  if(family==='garland'){
    const pos=i=>[-4.2+i*.47,4.06-.86*sin(i/19*PI),-3.26]
    for(let i=0;i<19;i++)rod(bark,pos(i),pos(i+1),.018)
    for(let i of [0,19]){
      let [x,y,z]=pos(i)
      rod(wood,[x,.65,z],[x,y+.18,z],.057)
      ball(gold,x,y+.2,z,.093,.09,.093)
    }
  }
  if(family==='ray')tub(0xffe69e,0,0,0,3.2,21,.13)
  if(family==='lamp')bulb(0,0,0)
  return {geometry:{family,variant:v,pieces}}
}
export const atelier=[op('atelier.sculpt',{family:'string',variant:'integer',seed:'integer'},{geometry:'geometry'},sculpt),
  op('atelier.inspect',{geometry:'geometry'},{asset:'geometry'},({geometry})=>{
    if(!geometry.pieces.length||geometry.pieces.some(p=>p.slice(1).some(n=>!Number.isFinite(n))))throw Error('Invalid model '+geometry.family)
    return {asset:geometry}
  })]
