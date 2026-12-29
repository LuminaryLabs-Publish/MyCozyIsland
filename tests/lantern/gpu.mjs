// Injected by profile.py only for a separate ISLAND_GPU=1 diagnostic run.
// A pending query belongs to one route. Never wait for the final frames or
// carry a result across resets. Lose the whole outstanding set on disjoint.
export function measurePasses(renderer,scene,camera){
  const gl=renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return {begin(){},end(){return {supported:false}}}
  const draw=renderer.render.bind(renderer)
  let stats
  const pending=[]
  function clear(){
    for(const row of pending)gl.deleteQuery(row.q)
    pending.length=0
  }
  function poll(){
    if(!pending.length)return
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
      stats.discarded+=pending.length
      clear()
      return
    }
    while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,key}=pending.shift()
      stats[key].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      gl.deleteQuery(q)
    }
  }
  renderer.render=(s,c)=>{
    if(!stats)return draw(s,c)
    const key=s===scene&&c===camera?'world':s===scene||s.name==='island-actor-shadow'?'actor':'paper'
    if(key==='world')poll()
    if(pending.length>=24){stats.skipped++;return draw(s,c)}
    const q=gl.createQuery()
    if(!q){stats.skipped++;return draw(s,c)}
    gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    try{return draw(s,c)}
    finally{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({q,key})}
  }
  return {
    begin(){
      clear()
      gl.getParameter(ext.GPU_DISJOINT_EXT)
      stats={supported:true,actor:[],world:[],paper:[],skipped:0,discarded:0}
    },
    end(){
      poll()
      const result={...stats,unfinished:pending.length}
      clear()
      stats=undefined
      return result
    }
  }
}
