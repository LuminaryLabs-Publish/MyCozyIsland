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
export function frameBudget(touch,targets=[30,60],pressure,eco){
  const target=touch?targets[0]:targets[1]
  // The last-resort tier is only used under severe sustained pressure.
  // The paper and text are always composed at their original resolution.
  const rescue=pressure?.[touch?'touch':'desktop']
  const scales=[rescue?.floor??(touch?.47:.5),touch?.56:.60,.69,.79,.9,1]
  let mode,level,sum,elapsed,count,misses,recover,delay,retained
  function clear(){sum=elapsed=count=misses=retained=0}
  function reset(quality){
    mode=quality;level=mode==='high'?5:mode==='low'?2:touch?3:4
    clear();recover=delay=0
  }
  reset('auto')
  return {
    target, reset,
    get scale(){return scales[level]},
    get compact(){return level<=2},
    // Canvas and world have separate budgets. Preserve paper grain and the
    // DOM at the output resolution while reducing 3D fragment work first.
    size(w,h,deviceRatio){
      const high=mode==='high',pixels=w*h
      const ceiling=high?2050000:touch?760000:1650000
      const base=Math.min(deviceRatio,high?1.7:touch?1.55:1.4,Math.sqrt(ceiling/pixels))
      // Never reset the visible canvas in the middle of an automatic
      // quality change. Only the offscreen target changes dimensions.
      const ratio=base*(high?1:mode==='low'?(eco?.output??.80):touch?.79:.88)
      // Keep native paper grain and ink coverage when a sustained miss
      // exhausts the ordinary tiers. Avoid scaling a small screen twice.
      const scene=base*(mode==='low'&&eco?eco.world:scales[level])
      let factor=scene
      if(level===0&&rescue){
        const shortest=Math.max(1,Math.min(w,h))
        const legible=Math.min(1,base)*Math.min(.47,240/shortest)
        const cap=Math.min(scene,Math.sqrt(rescue.pixels/pixels))
        factor=Math.min(base*scales[1],Math.max(legible,cap))
      }
      return {ratio,worldWidth:Math.max(1,Math.floor(w*factor)),
        worldHeight:Math.max(1,Math.floor(h*factor)),samples:high?4:0}
    },
    sample(seconds,stats){
      if(mode!=='auto'||!(seconds>0))return false
      // Bound one long interruption. Sustained missed presents must still count.
      const interval=Math.min(seconds,5/target)
      sum+=interval;elapsed+=seconds;count++
      if(interval*target>1.42)misses++
      if(stats.retained)retained++
      // Respond within eight draws to sustained travel overload. Isolated
      // hitches and uneven refresh ratios still get a full sample window.
      const overloaded=stats.motion&&count>=8&&misses>=count*.75&&count<sum*target*.7
      if(sum<.94&&!overloaded)return false
      // 60 on a 75 Hz display necessarily includes 26.7 ms intervals.
      // Use throughput for detail decisions, keep long intervals visible.
      const rate=count/sum,slow=rate<target*.925
      // A fast retained image says little about the next full orbit.
      const stable=rate>=target*.976&&retained<count*.5
      stats.fps=+(count/elapsed).toFixed(1);stats.missed=misses
      clear()
      const before=level
      recover=stable?recover+1:0
      if(delay>0)delay--
      if(slow&&level>0){
        // A single small miss should never take the last detail step.
        const severe=rate<target*.68
        // Collapse repeated allocation and re-upload on large misses.
        // Climb back one rung at a time only on sustained full draws.
        level=rate<target*.38?0:Math.max(severe?0:1,level-(rate<target*.60?2:1))
        // Do not alternate tiers on a device at its limit.
        delay=12
      }else if(!delay&&recover>=6&&level<5){
        level++;recover=0
      }
      return before!==level
    }
  }
}

// Opt-in field measurement. Intervals are between actual game draws on this
// browser, never the synthetic simulation clock. No readback or network I/O.
export function frameHistory(){
  const values=new Float32Array(600),kinds=new Uint8Array(values.length)
  let previous,index=0,count=0
  return {
    pause(){previous=undefined},
    clear(){previous=undefined;count=index=0},
    record(now,motion=0,overview=false){
      if(previous!==undefined&&now>previous){
        kinds[index]=motion|(overview?8:0)
        values[index]=now-previous
        index=(index+1)%values.length
        count=Math.min(values.length,count+1)
      }
      previous=now
    },
    report(motion){
      if(!count)return null
      const all=values.subarray(0,count)
      // Keep the existing overlapping groups. Break out simultaneous travel
      // and island turns separately so a fast zoom cannot hide a slow orbit.
      const sorted=(motion===undefined?all.slice():all.filter((_,i)=>{
        const kind=kinds[i]
        if(motion==='tour')return (kind&7)===7
        if(motion==='island')return kind===10 // overview + turn only
        return motion===4?!!(kind&4):(kind&3)===motion
      })).sort()
      const n=sorted.length
      if(!n)return null
      const ms=sorted.reduce((a,b)=>a+b,0)
      return {count:n,fps:1000*n/ms,p95:sorted[Math.ceil(.95*n)-1]}
    }
  }
}

// The previous and current Nexus snapshots stay authoritative and immutable.
// Interpolate just the presented travel between them, including gait phase.
export function travelPose(out,previous,s,fraction){
  if(!previous||previous.steps===s.steps)return s
  Object.assign(out,s)
  out.x=previous.x+(s.x-previous.x)*fraction
  out.z=previous.z+(s.z-previous.z)*fraction
  out.steps=previous.steps+(s.steps-previous.steps)*fraction
  return out
}

// Rotate both ends of the damped camera boom about the same anchor.
// Damping absolute positions during a turn cuts inside the intended orbit.
export function orbitPoint(p,x,z,c,d){
  const dx=p.x-x,dz=p.z-z
  p.x=x+dx*c+dz*d
  p.z=z+dz*c-dx*d
}
