// Distances are multipliers of the normal walking camera. A spread moves in.
const stops=[.42,.65,1,1.65,2.6,4.25,7]
export const closest=stops[0],overview=stops.at(-1)
const clamp=scale=>Math.max(closest,Math.min(overview,scale))

export function nextZoom(scale,out){
  if(out)return stops.find(x=>x>scale+.001)??overview
  for(let i=stops.length-1;i>=0;i--)if(stops[i]<scale-.001)return stops[i]
  return closest
}
export function wheelZoom(scale,{deltaY,deltaMode,ctrlKey},height){
  // A trackpad pinch usually emits short Ctrl+wheel pixel deltas.
  const unit=deltaMode===1?16:deltaMode===2?height:1
  return clamp(scale*Math.exp(deltaY*unit*(ctrlKey?.009:.0026)))
}
export function framing(scale){
  if(scale<.8)return 'Close-up'
  if(scale<2)return 'Walking view'
  if(scale<5.5)return 'Explore'
  return 'Island view'
}

// Only contacts captured by the canvas participate. A second thumb on
// the movement pad must remain independent of a camera drag.
export function cameraGesture(camera,zoom){
  let first,second,drag,pinch
  const point=e=>({id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY})
  const span=()=>Math.max(16,Math.hypot(first.x-second.x,first.y-second.y))
  function clear(){
    first=second=drag=pinch=null
  }
  function down(e,skip){
    if(e.button!==0||second)return false
    if(!first){
      first=point(e)
      drag={x:first.x,y:first.y,a:camera.angle,moved:false,skip}
      return true
    }
    if(e.pointerId===first.id||first.type!=='touch'||e.pointerType!=='touch')return false
    second=point(e)
    drag=null
    pinch={initial:span(),last:span(),zoom:camera.zoom}
    return true
  }
  function move(e){
    const p=first?.id===e.pointerId?first:second?.id===e.pointerId?second:null
    if(!p)return false
    p.x=e.clientX;p.y=e.clientY
    if(pinch){
      const d=span()
      if(Math.abs(d-pinch.last)<1.5)return false
      pinch.last=d
      const scale=clamp(pinch.zoom*pinch.initial/d)
      // Reverse immediately even after pushing past a zoom limit.
      if(scale===closest||scale===overview){pinch.initial=d;pinch.zoom=scale}
      zoom(scale)
    }else if(drag){
      const x=p.x-drag.x,y=p.y-drag.y
      if(!drag.moved&&x*x+y*y<64)return false
      drag.moved=true
      camera.angle=drag.a-x*.008
    }
    return true
  }
  function end(e,cancelled=false){
    if(first?.id!==e.pointerId&&second?.id!==e.pointerId)return false
    if(second){
      // Keep the remaining finger captured but inert until it lifts or
      // a new pair forms. Neither release can become a walk command.
      if(first.id===e.pointerId)first=second
      second=pinch=null
      return false
    }
    if(!cancelled)move(e)
    const tap=!cancelled&&!!drag&&!drag.moved&&!drag.skip
    clear()
    return tap
  }
  return {clear,down,move,end,
    get turning(){return !!(drag?.moved||pinch)},
    follow(){if(drag&&!drag.moved)drag.a=camera.angle}
  }
}
