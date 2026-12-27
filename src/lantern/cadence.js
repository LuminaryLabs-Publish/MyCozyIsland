// Nexus always advances at 60 Hz. Display deadlines advance by whole
// multiples, keeping fractional refresh intervals on 90/120/144 Hz panels.
export function displayClock(hz){
  const interval=1000/hz
  let next
  return {
    reset(){next=undefined},
    due(ms){
      if(next===undefined||ms-next>interval*3)next=ms
      if(ms+1<next)return false
      next+=interval*Math.max(1,Math.floor((ms+1-next)/interval)+1)
      return true
    }
  }
}
export function frameBudget(touch){
  const target=touch?30:60
  const scales=[touch?.56:.60,.69,.79,.9,1]
  let mode,level,sum,count,misses,recover,delay
  function clear(){sum=count=misses=0}
  function reset(quality){
    mode=quality;level=mode==='high'?4:mode==='low'?1:touch?2:3
    clear();recover=delay=0
  }
  reset('auto')
  return {
    target, reset,
    get scale(){return scales[level]},
    get compact(){return level<=1},
    // Canvas and world have separate budgets. Preserve paper grain and the
    // DOM at the output resolution while reducing 3D fragment work first.
    size(w,h,deviceRatio){
      const high=mode==='high',pixels=w*h
      const ceiling=high?2050000:touch?760000:1650000
      const base=Math.min(deviceRatio,high?1.7:touch?1.55:1.4,Math.sqrt(ceiling/pixels))
      // Never reset the visible canvas in the middle of an automatic
      // quality change. Only the offscreen target changes dimensions.
      const ratio=base*(high?1:mode==='low'?.80:touch?.79:.88)
      return {ratio,worldWidth:Math.max(1,Math.floor(w*base*scales[level])),
        worldHeight:Math.max(1,Math.floor(h*base*scales[level])),samples:high?4:0}
    },
    sample(seconds,stats){
      if(mode!=='auto'||!(seconds>0))return false
      // Bound one long interruption. Sustained missed presents must still count.
      const interval=Math.min(seconds,5/target)
      sum+=interval;count++
      if(interval*target>1.42)misses++
      if(sum<.94)return false
      const rate=count/sum,slow=rate<target*.925||misses/count>.12
      const stable=rate>=target*.976&&misses/count<.045
      stats.fps=+rate.toFixed(1);stats.missed=misses
      clear()
      const before=level
      recover=stable?recover+1:0
      if(delay>0)delay--
      if(slow&&level>0){
        level=Math.max(0,level-(rate<target*.60?2:1))
        // Do not alternate tiers on a device at its limit.
        delay=12
      }else if(!delay&&recover>=6&&level<4){
        level++;recover=0
      }
      return before!==level
    }
  }
}

// Opt-in field measurement. Intervals are between actual game draws on this
// browser, never the synthetic simulation clock. No readback or network I/O.
export function frameHistory(){
  const values=new Float32Array(600)
  let previous,index=0,count=0
  return {
    pause(){previous=undefined},
    clear(){previous=undefined;count=index=0},
    record(now){
      if(previous!==undefined&&now>previous){
        values[index]=now-previous
        index=(index+1)%values.length
        count=Math.min(values.length,count+1)
      }
      previous=now
    },
    report(){
      if(!count)return null
      const sorted=values.slice(0,count).sort()
      const ms=sorted.reduce((a,b)=>a+b,0)
      return {count,fps:1000*count/ms,p95:sorted[Math.ceil(.95*count)-1]}
    }
  }
}
