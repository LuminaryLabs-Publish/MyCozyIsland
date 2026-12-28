// Bind once to the same compiled camera stops as the scene. Halving the
// logarithmic distance gives one intermediate button step per composition.
export function zoomControls({stops:[closest,walk,explore,overview],outerSpeed=.5}){
  const steps=[closest,Math.sqrt(closest*walk),walk,Math.sqrt(walk*explore),explore,Math.sqrt(explore*overview),overview]
  const clamp=scale=>Math.max(closest,Math.min(overview,scale))
  function nextZoom(scale,out){
    if(out)return steps.find(x=>x>scale+.001)??overview
    for(let i=steps.length-1;i>=0;i--)if(steps[i]<scale-.001)return steps[i]
    return closest
  }
  // Integrate in a continuous coordinate so crossing Explore in one event
  // consumes exactly the same motion as crossing it in many small ones.
  function travel(scale,delta){
    const from=Math.log(scale/explore)
    const to=(from>0?from/outerSpeed:from)+delta
    return explore*Math.exp(to>0?to*outerSpeed:to)
  }
  function wheelZoom(scale,{deltaY,deltaMode,ctrlKey},height){
    // A trackpad pinch usually emits short Ctrl+wheel pixel deltas.
    const unit=deltaMode===1?16:deltaMode===2?height:1
    return clamp(travel(scale,deltaY*unit*(ctrlKey?.009:.0026)))
  }
  function framing(scale){
    if(scale<steps[1])return 'Close-up'
    if(scale<steps[3])return 'Walking view'
    if(scale<steps[5])return 'Explore'
    return 'Island view'
  }
  return {closest,walk,explore,overview,nextZoom,wheelZoom,framing,
    cameraGesture:(camera,zoom)=>cameraGesture(camera,zoom,clamp,travel)}
}

// Only contacts captured by the canvas participate. A second thumb on
// the movement pad must remain independent of a camera drag.
function cameraGesture(camera,zoom,clamp,travel){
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
      const desired=travel(pinch.zoom,Math.log(pinch.initial/d)),scale=clamp(desired)
      // Reverse immediately even after pushing past a zoom limit.
      if(scale!==desired){pinch.initial=d;pinch.zoom=scale}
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
