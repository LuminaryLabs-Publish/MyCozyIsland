import {displayClock,frameHistory,travelPose} from './cadence.js'
import {zoomControls} from './zoom-input.js'
import {sceneInputBindings} from './vendor/services.js'
import {createGame,nearest,prompt,hint,crops,items,orders,recipe,castProgress} from './game.js'
import {maps} from './atlas.js'
import {names,direction,studio} from './studio.js'
import {atelier} from './models.js'
import {createView} from './view.js'
import {createNavigator} from './navigation.js'
import {audioKit} from './audio.js'
import {icon,produce,stamp} from './icons.js'
import {distance} from './world.js'
import {defineDomainServiceKit} from './vendor/core.js'
const el=id=>document.getElementById(id)
const canvas=el('island'),panel=el('panel'),start=el('start'),action=el('action'),summary=el('summary')
for(const b of document.querySelectorAll('[data-icon]'))b.innerHTML=icon(b.dataset.icon)
for(const b of document.querySelectorAll('[data-stamp]'))b.innerHTML=stamp(b.dataset.stamp)
const fetchDoc=async name=>{
  const response=await fetch(new URL('factories/'+name+'.nexus',import.meta.url))
  if(!response.ok)throw Error(name+' could not load')
  return response.text()
}
let store
try{store=window.localStorage}catch{}
const prefKey='lantern.options'
let prefs={sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,quality:'auto'}
try{const p=JSON.parse(store.getItem(prefKey));if(p&&typeof p.sound==='boolean'&&typeof p.reduced==='boolean'&&['auto','high','low'].includes(p.quality))prefs=p}catch{}
function paperMotion(){document.body.classList.toggle('still',prefs.reduced)}
paperMotion()
function remember(){paperMotion();try{store.setItem(prefKey,JSON.stringify(prefs))}catch{}}
function fail(e){
  console.error(e);start.disabled=false;start.textContent='Try again'
  start.onclick=()=>location.reload()
  summary.textContent='The island could not load. Check WebGL 2 and refresh.'
}
async function boot(){
  const files=['Atoll','Model',...maps,...names]
  const docs=Object.fromEntries(await Promise.all(files.map(async n=>[n,await fetchDoc(n)])))
  const models=docs.Model
  const game=await createGame(docs.Atoll,{storage:store,models:[...atelier,...direction],docs})
  game.book=await studio(game.engine,docs)
  const {api,map,engine}=game
  function install(name,services,api){
    engine.installKit(defineDomainServiceKit({id:'lantern-'+name,domain:name,domainPath:'n:'+name,apiName:name,
      version:'1.0.0',stability:'stable',services,createApi:()=>api}))
    return engine.n[name]
  }
  const view=install('seaside',['camera','render','picking','quality'],await createView(game,canvas,models,prefs.quality))
  const audio=install('soundscape',['music','surf','feedback'],audioKit(game.book,map,view.renderStats.target===30))
  const defaults=game.book.audiomix.defaults
  prefs.levels=audio.mix(prefs.levels)
  function mixer(){
    return '<details id="mix"><summary>Sound levels</summary>'+Object.entries(game.book.accessibility.labels).map(([key,label])=>
      '<label class="row">'+label+'<input aria-label="'+label+'" data-bus="'+key+'" type="range" min="0" max="100" value="'+Math.round(prefs.levels[key]*100)+'"></label>').join('')+
      button('restoreSound','Reset levels')+'</details>'
  }
  function bindLevels(){
    const sliders=panel.querySelectorAll('[data-bus]')
    for(const slider of sliders){
      slider.oninput=()=>{
        prefs.levels[slider.dataset.bus]=Number(slider.value)/100
        audio.mix(prefs.levels);remember()
      }
      slider.onchange=()=>audio.fx('tap')
    }
    el('restoreSound').onclick=()=>{
      prefs.levels=audio.mix(defaults)
      for(const slider of sliders)slider.value=Math.round(prefs.levels[slider.dataset.bus]*100)
      remember();audio.fx('tap')
    }
  }
  const nav=install('trails',['request','advance','cancel','warm'],createNavigator(map))
  const cs=view.cameraState
  const display=displayClock(view.renderStats.target)
  const meter=new URLSearchParams(location.search).get('performance')==='1'?frameHistory():null
  function timingNote(){
    if(!meter)return ''
    const sample=meter.report(),stats=view.renderStats
    const rate=sample?sample.fps.toFixed(1)+' fps · '+sample.p95.toFixed(1)+' ms at the 95th percentile over '+sample.count+' frame intervals.':'Walk around, then open Settings again.'
    const detail=sample?'<p>Scene '+stats.worldWidth+' × '+stats.worldHeight+' · '+stats.detail+' · '+stats.calls+' draws on the last frame.</p>':''
    const travel=[[1,'Walking'],[2,'Turning'],[3,'Walking and turning'],[4,'Zooming'],
      ['tour','Walking, turning and zooming'],['island','Turning over the island']].map(([key,label])=>{
      const m=meter.report(key)
      return m?'<p>'+label+' · '+m.fps.toFixed(1)+' fps · p95 '+m.p95.toFixed(1)+' ms · '+m.count+' intervals</p>':''
    }).join('')
    return '<details id="timing"><summary>Frame rate · '+stats.target+' fps target</summary><p>'+rate+'</p>'+travel+detail+'</details>'
  }
  cs.reduced=prefs.reduced
  let mode='menu',returnTo='menu',saved=['saved','backup'].includes(game.status),saving=true
  let lastSave=0,last=0,acc=0,toastTime=0,endingTime=0,path=[],stuck=0,lastGoal='',lastAction=null,lastSeed=-1
  const bindings=sceneInputBindings({keyboard:{activate:['KeyE','Space'],restart:[],jump:[]}})
  let down=false
  const held=new Set(),axis={x:0,z:0}
  const pad=el('pad'),knob=pad.firstElementChild
  const notice=el('toast'),gauge=el('catch'),needle=gauge.querySelector('i')
  const pose={}
  let padBounds,padId,previous,yawStep=0,turn=0,moveX=0,moveZ=0
  const here=el('here'),lens=el('lens'),readout=el('framing'),atlas=el('atlas')
  const overlay=el('hud'),land=el('land')
  land.onclick=()=>{cs.intro=false;canvas.focus({preventScroll:true})}
  function showLanding(){
    if(document.activeElement===land)canvas.focus({preventScroll:true})
    overlay.classList.remove('arriving')
  }
  const closer=el('closer'),farther=el('farther')
  const {closest,walk,explore,overview,framing,nextZoom,wheelZoom,cameraGesture}=zoomControls(game.book.camera)
  let frameTimer,previousView=walk,lastMap,lastMin
  function setZoom(scale,silent=false){
    if(mode!=='play'||api.read().cast)return
    if(!silent)cs.intro=false
    cs.zoom=scale
    const map=scale===overview
    if(lastMap!==map){
      lastMap=map
      atlas.setAttribute('aria-pressed',String(map))
      atlas.title=map?'Return to the path (M)':'Island map (M)'
      farther.setAttribute('aria-disabled',String(map))
    }
    if(lastMin!==(scale===closest)){
      lastMin=scale===closest
      closer.setAttribute('aria-disabled',String(lastMin))
    }
    if(scale<=explore)previousView=scale
    if(silent)return
    const label=framing(scale)
    if(readout.textContent!==label)readout.textContent=label
    if(readout.hidden)readout.hidden=false
    clearTimeout(frameTimer)
    frameTimer=setTimeout(()=>{readout.hidden=true},950)
  }
  const mapView=()=>setZoom(cs.zoom===overview?previousView:overview)
  closer.onclick=()=>setZoom(nextZoom(cs.zoom,false))
  farther.onclick=()=>setZoom(nextZoom(cs.zoom,true))
  atlas.onclick=mapView
  const gesture=cameraGesture(cs,setZoom)
  let lastPin
  function showPosition(){
    const pin=cs.pin
    if(here.hidden===!!pin){
      here.hidden=!pin
      el('hud').classList.toggle('chart',!!pin)
    }
    if(pin){
      const move='translate3d('+pin.x.toFixed(2)+'px,'+pin.y.toFixed(2)+'px,0)'
      if(move!==lastPin){here.style.transform=move;lastPin=move}
    }
  }
  function toast(text,time=2.5,announceOnly=false){
    // A bite already lights the ticket and changes the journal. Keep the
    // live announcement without drawing the same message over the water.
    notice.classList.toggle('announce-only',announceOnly)
    notice.textContent=text;toastTime=time
  }
  function cancelTrip(){
    nav.cancel()
    path.length=0
    stuck=0
  }
  const wipe=()=>{
    previous=padId=undefined;yawStep=acc=0
    gesture.clear();readout.hidden=true;held.clear();axis.x=axis.z=0;knob.style.transform='';cancelTrip();api.move(0,0)
  }
  function save(){
    if(mode==='menu'||mode==='panel'&&returnTo==='menu')return
    const ok=api.save()
    if(saving&&!ok)toast(api.conflict()?'Another tab saved first. This tab is now session only.':'Storage unavailable · Progress lasts this session',5)
    el('session').hidden=ok
    saving=ok;saved=true;lastSave=api.read().time
  }
  function title(){
    audio.pause(false)
    cs.intro=false
    start.innerHTML=icon('play')+(saved?'Continue':'Play')
    start.disabled=false
    summary.textContent=!saving?'Session only':saved?(api.read().lit?'Lantern lit · '+api.read().meals+' served':'Lantern supper in progress'):''
    el('hud').hidden=true;el('cover').hidden=false;el('shade').hidden=false;mode='menu'
  }
  const setAudio=()=>{
    el('sound').innerHTML=icon(prefs.sound?'sound':'mute')
    el('sound').setAttribute('aria-pressed',String(prefs.sound))
  }
  setAudio()
  el('sound').onclick=()=>{prefs.sound=!prefs.sound;setAudio();remember();audio.toggle(prefs.sound)}
  function play(){
    panel.close();mode='play';el('cover').hidden=el('shade').hidden=true;el('hud').hidden=false
    cs.intro=!cs.reduced;setZoom(walk,true)
    overlay.classList.toggle('arriving',cs.intro)
    audio.pause(false);audio.toggle(prefs.sound);wipe();canvas.focus({preventScroll:true})
    if(!saved)toast('Grow food for the sailors. Open the journal for directions.',5)
    else if(game.status==='backup')toast('Restored your last good save')
    save()
  }
  start.onclick=play
  function close(){
    panel.close();audio.pause(false);wipe();audio.fx('cover')
    if(returnTo==='menu')title()
    else{mode='play';canvas.focus({preventScroll:true})}
  }
  function dialog(heading,body,label='My Cozy Island',kind='note',focus=''){
    cs.intro=false
    showLanding()
    audio.fx(mode==='panel'?'paper':'cover')
    if(mode!=='panel')returnTo=mode==='menu'?'menu':'play'
    audio.pause(true);mode='panel';meter?.pause();wipe()
    panel.className=kind
    const title='<h2 id="heading">'+heading+'</h2>'
    const content=kind==='book'?body.replace('<!--title-->',title):'<span class="label">'+label+'</span>'+title+body
    panel.innerHTML='<button class="close round" aria-label="Close">'+icon('close')+'</button>'+content
    if(!panel.open)panel.showModal()
    const cross=panel.querySelector('.close')
    cross.onclick=close
    const target=el(focus)||cross
    target.focus({preventScroll:true})
    panel.scrollTop=0
  }
  // WebKit can present an empty canvas on the first composite after a
  // viewport resize. Prime it immediately, then refresh once on the next
  // presented frame while the book is paused. Never advance the simulation.
  let waitingForCanvas=false,pendingDetail=false
  function paintPaused(){
    if(mode==='panel'&&!document.hidden&&!el('reload')){
      view.draw(api.read(),returnTo,0,[])
      showPosition()
    }
  }
  let lastWidth=innerWidth,lastHeight=innerHeight,lastRatio=devicePixelRatio
  function repaintBackdrop(){
    // A duplicate viewport notification can arrive between the two contacts
    // of a pinch. Only a new layout invalidates the gesture's coordinates.
    if(innerWidth===lastWidth&&innerHeight===lastHeight&&devicePixelRatio===lastRatio)return
    lastWidth=innerWidth;lastHeight=innerHeight;lastRatio=devicePixelRatio
    display.reset();meter?.clear();padBounds=undefined;gesture.clear()
    if(mode!=='panel'||waitingForCanvas)return
    paintPaused()
    waitingForCanvas=true
    requestAnimationFrame(()=>{waitingForCanvas=false;paintPaused()})
  }
  addEventListener('resize',repaintBackdrop)
  panel.oncancel=e=>{e.preventDefault();close()}
  const button=(id,text,style='secondary')=>'<button class="'+style+'" id="'+id+'">'+text+'</button>'
  function settings(){
    if(mode==='ending')return
    const live=mode==='play'||mode==='panel'&&returnTo==='play'
    if(live&&mode==='play')save()
    dialog('Island settings',
      '<label class="row">Detail<select id="quality"><option value="auto">Automatic</option><option value="high">High</option><option value="low">Eco</option></select></label>'+
      '<div class="row">Reduce motion'+button('motion',prefs.reduced?'On':'Off')+'</div>'+
      '<div class="row">Sound'+button('audio',prefs.sound?'On':'Off')+'</div>'+
      mixer()+timingNote()+'<details><summary>How to play</summary><p>Tap the island to skip the opening flight. Walk with WASD, arrow keys or the thumbstick. Tap a destination to walk there. Turn by dragging, using Q / R or moving the right stick.</p>'+
      '<p>Pinch, scroll or use + and − to zoom. Tap the folded map or press M for the whole island. The red pin marks your spot. Tap the map again to return, or press 0 for walking distance.</p>'+
      '<p>Open Island walks in the journal to explore. Your first visit to each place adds a sketch to the page.</p>'+
      '<p>Use E or Space to act, 1–4 to choose a crop, J for the journal and Esc to pause. Seeds and water are unlimited. Opening the journal puts your fishing line away.</p></details>'+
      button('back',live?'Resume':'Back','primary wide')+
      (live?button('home',saving?'Save & return to title':'Return to title','secondary wide'):'')+
      (saved?button('reset','Start a new island','link'):''),'Field notes','options')
    bindLevels()
    el('quality').value=prefs.quality
    // Keep the last complete frame behind the modal. Changing the WebGL
    // buffer size mid-pause can leave a blank composited layer on WebKit.
    el('quality').onchange=e=>{
      prefs.quality=e.target.value;pendingDetail=cs.quality!==prefs.quality
      meter?.clear();remember()
      if(meter)el('timing').outerHTML=timingNote()
    }
    el('motion').setAttribute('aria-pressed',String(prefs.reduced))
    el('audio').setAttribute('aria-pressed',String(prefs.sound))
    el('motion').onclick=e=>{cs.reduced=prefs.reduced=!prefs.reduced;remember();e.currentTarget.setAttribute('aria-pressed',String(prefs.reduced));e.currentTarget.textContent=prefs.reduced?'On':'Off'}
    el('audio').onclick=e=>{el('sound').click();e.currentTarget.setAttribute('aria-pressed',String(prefs.sound));e.currentTarget.textContent=prefs.sound?'On':'Off'}
    el('back').onclick=close
    if(live)el('home').onclick=()=>{panel.close();title()}
    if(api.conflict()){
      panel.insertAdjacentHTML('beforeend','<p>Another tab has changed this garden. Reload to open the latest save. Changes in this tab will be lost.</p>'+button('latest','Load latest save','secondary wide'))
      el('latest').onclick=()=>location.reload()
      el('reset')?.remove()
    }
    if(saved&&!api.conflict())el('reset').onclick=()=>{
      dialog('Start over?','<p>This replaces the current garden, supplies and lantern supper progress. You cannot undo this.</p>'+button('keep','Keep this island','primary wide')+button('replace','Replace this island','link'),'Whole island','warning','keep')
      el('keep').onclick=close
      el('replace').onclick=()=>{
        saving=api.restart();saved=false;lastSeed=-1;lastGoal='';hintRevision=-1;cs.angle=0;play()
      }
    }
  }
  el('settings').onclick=settings
  function go(o){
    cancelTrip()
    api.move(0,0)
    if(!o){toast('Nothing ready nearby yet');return}
    nav.request(api.read(),o)
  }
  // The ink changes to colour as each location is discovered. Indexing the
  // stamps in survey order keeps this page tied to the saved discovery bits.
  const sketches={
    cottage:['Lantern Cottage','#d75d31','M17 23L39 5 65 22 62 24 62 40 19 40ZM32 40V28H42V40M49 28H56V34H49Z','M12 25L39 4 69 25M51 11V5H57V15'],
    woodland:['West Woods','#589454','M14 29Q3 24 15 17Q11 5 28 9Q36 0 44 10Q59 6 64 20Q77 29 58 32Q46 34 38 29Q26 36 14 29Z','M24 20L28 40M19 23L26 28M49 38L53 17M57 23L51 29'],
    pond:['Mirror Pond','#43a7aa','M8 28Q24 14 63 23Q90 32 54 39Q10 44 8 28Z','M20 30L16 11M16 15L15 8M24 29L27 8M30 30Q36 27 41 30T56 30M47 35H60'],
    cliffs:['Gull Cliffs','#cf8e52','M12 39L15 20 40 10 53 16 45 26 51 39Z','M23 20L19 36M36 17L31 32M53 31Q61 28 69 31M47 6Q55 5 57 11Q61 6 68 8'],
    grove:['Coconut Grove','#6f9f37','M38 17Q24 10 13 21Q15 7 30 10Q27 2 18 4Q35 0 40 12Q52 1 64 8Q52 8 48 13Q64 11 66 25Q55 15 44 18Q52 26 44 31Q43 23 38 17Z','M38 17Q29 24 28 40L35 39Q33 29 40 19M29 33L34 34'],
    harbor:['Homeward Pier','#d65d35','M9 30L69 29 59 39 22 40ZM37 5L36 25 14 24ZM43 10L43 25 60 26Z','M39 4V29M21 35H46'],
    cove:['Shell Cove','#e99160','M33 39Q-1 16 17 14Q17 3 30 9Q38 0 47 9Q62 3 63 14Q81 18 46 39Z','M37 35L18 15M40 31L31 10M43 33L47 10M46 34L62 14'],
    meadow:['Flower Meadow','#da5848','M37 13C26 0 16 13 24 18C10 22 25 34 33 24C35 37 47 30 44 24C58 29 63 17 51 15C58 3 42 2 37 13Z','M38 29L39 41M37 37Q20 26 19 35Q25 40 37 37M42 39Q50 28 60 30Q58 37 42 39M33 18a5 4 0 1 0 10 0a5 4 0 1 0 -10 0'],
    orchard:['Sunset Orchard','#da9223','M29 39C19 32 16 16 32 16L45 15C62 15 56 32 46 39Z','M33 15L26 6 35 10 40 3 44 11 55 6 46 15M25 21L41 38M34 17L50 32M28 32L44 16M37 39L52 23']
  }
  const regions=map.terrain.regions
  function walks(){
    const s=api.read()
    let count=0
    const cards=regions.map((site,i)=>{
      const [name,colour,shape,lines]=sketches[site.id]
      const visited=(s.sketches??0)&(1<<i)
      if(visited)count++
      const tag=visited?'Sketched':'Unvisited'
      const metres=Math.round(distance(s,site))
      const image='<svg class="drawing" viewBox="0 0 80 46" aria-hidden="true">'+
        '<path d="M6 40Q35 43 73 39" stroke="#226453" opacity=".6"/>'+
        '<path d="'+shape+'" fill="'+colour+'"/><path d="'+lines+'"/></svg>'
      return '<button id="visit'+i+'" class="ticket'+(visited?' collected':'')+'" aria-label="Walk to '+name+', '+metres+' metres, '+tag+'">'+
        image+'<b>'+name+'</b><small>'+metres+' m</small>'+(visited?icon('check'):'')+'</button>'
    }).join('')
    dialog('Island walks','<p>Pick a place to walk there and sketch it.</p><div class="postcards">'+cards+'</div>'+
      button('backJournal','Back to journal','secondary wide'),'Sketchbook · '+count+' / '+regions.length,'walkbook')
    regions.forEach((site,i)=>el('visit'+i).onclick=()=>{
      close()
      go(site)
      toast('Walking to '+sketches[site.id][0])
    })
    el('backJournal').onclick=journal
  }
  function beds(){
    const s=api.read(),o=nearest(s,map)
    const cells=s.beds.map((b,i)=>{
      const label=['Empty','Tilled','Water',Math.ceil(b.wait)+'s','Ready'][b.stage]
      const pic=b.crop<0?'<span class="earth"></span>':produce(b.crop)
      const here=o?.kind==='plot'&&o.id===i?' aria-current="location"':''
      return '<button'+here+' class="tile stage'+b.stage+'" id="bed'+i+'" aria-label="Bed '+(i+1)+' '+(crops[b.crop]||'')+' '+label+'"><small>'+(i+1)+'</small>'+pic+label+'</button>'
    }).join('')
    const clear=o?.kind==='plot'&&s.beds[o.id].stage>=2
    dialog('Your garden','<p>Choose a bed to walk to it. Stand near a planted bed to clear it.</p><div class="garden">'+cells+'</div>'+
      (clear?button('clear','Clear bed '+(o.id+1),'link'):'')+button('done','Back to island','primary wide'),'Garden map')
    s.beds.forEach((_,i)=>el('bed'+i).onclick=()=>{close();go(map.plots[i])})
    el('done').onclick=close
    if(clear)el('clear').onclick=()=>{
      dialog('Clear bed '+(o.id+1)+'?','<p>Remove the '+crops[s.beds[o.id].crop].toLowerCase()+' plant without harvesting. Your other beds will stay as they are.</p>'+
        button('keepPlant','Keep growing','primary wide')+button('uproot','Remove plant','link'),'One plant','warning','keepPlant')
      el('keepPlant').onclick=beds
      el('uproot').onclick=()=>{api.command({type:'clear',id:o.id,revision:s.revision});close()}
    }
  }
  function journal(){
    if(mode!=='play'&&!(mode==='panel'&&el('backJournal')))return
    if(api.read().cast)api.command('cancel')
    const s=api.read(),r=recipe(s),light=s.meals&&!s.lit
    const rows=items.map((name,i)=>{
      const n=light?(i===5?3:0):r.need[i]
      if(light&&i!==5)return ''
      const done=s.bag[i]>=n
      return '<div class="ingredient">'+produce(i)+'<span>'+name+'</span><b>'+s.bag[i]+(n?' / '+n:'')+'</b>'+
        '<span class="mark"'+(n?' role="img" aria-label="'+(done?'Enough':'Needed')+'"':'')+'>'+(n?icon(done?'check':'penned'):'')+'</span></div>'
    }).join('')
    const tips=light?'Collect three shells along the tide line. Bring them and the lantern oil to the tower.':
      s.lit?(s.meals<4?'Cook at the cottage for '+r.reward.toLowerCase()+'.':'Cook another dish at the cottage.') :
      'Cook at the cottage to earn lantern oil.'
    const places=['garden','palm','pier','cottage','beach','tower']
    const routes=['Garden','Wild palm','Fishing pier','Cottage','Beach shell','Lighthouse'].map((name,i)=>
      button('way'+i,'<span class="vignette">'+stamp(places[i])+'</span>'+name,'ticket')).join('')
    const provision=light?'<div class="oil">'+stamp('tower')+'</div>':''
    // The first four orders are fixed. Repeated suppers keep the earned stamps.
    const served=orders.slice(0,s.meals)
    const seal=served.length?'<div class="served" aria-label="Dishes served">'+served.map((dish,i)=>
      '<span class="impression" role="img" title="'+dish.name+'" aria-label="'+dish.name+' served">'+
        stamp(['fish','taro','pineapple','coconut'][i])+icon('check')+'</span>').join('')+
      '<b>'+(served.length===orders.length?'All four served':served.length+' / '+orders.length+' served')+'</b></div>':stamp('soup')
    panel.dataset.page='ways'
    dialog(light?'Light the tower':r.name,
      '<div class="tabs" role="group" aria-label="Journal pages">'+button('recipeTab',light?'Supplies':'Recipe')+button('walkTab','Walk to')+'</div>'+
      '<div class="leaves"><div class="leaf recipe" id="provisions"><span class="pressed">'+stamp('flower')+'</span><!--title-->'+
      provision+rows+'<div class="memo">'+seal+'<p>'+tips+'</p></div></div>'+
      '<div class="leaf ways" id="directions"><h2>Walk to</h2><div class="route">'+routes+'</div><div class="bookmarks">'+
      button('beds','Garden beds','primary')+button('walks','Island walks','secondary')+'</div>'+
      '<small class="save">'+(saving?'Saved on this device':'Session only · Storage unavailable')+'</small></div></div>','Island journal','book')
    function turn(next){
      panel.dataset.page=next
      el('recipeTab').setAttribute('aria-pressed',next==='recipe')
      el('walkTab').setAttribute('aria-pressed',next==='ways')
      panel.scrollTop=0
    }
    turn('ways')
    el('recipeTab').onclick=()=>{turn('recipe');audio.fx('paper')}
    el('walkTab').onclick=()=>{turn('ways');audio.fx('paper')}
    el('beds').onclick=beds
    el('walks').onclick=walks
    const closest=arr=>arr.sort((a,b)=>distance(s,a)-distance(s,b))[0]
    const targets=[map.plots[9],closest(map.palms.filter(p=>!s.palm[p.id])),map.stations[2],map.stations[0],closest(map.stations.filter(o=>o.kind==='shell'&&!s.shell[o.id])),map.stations[1]]
    targets.forEach((p,i)=>el('way'+i).onclick=()=>{close();go(p)})
  }
  el('journal').onclick=()=>{save();journal()}
  function ending(){
    if(api.read().meals===4){
      dialog('A table for everyone',stamp('soup')+'<p>Four dishes, four stories. The crew has hung lanterns on the pier so no one has to walk home in the dark.</p><p>Your garden stays open. Revisit the cottage to cook for another crossing.</p>'+button('stay','Stay on the island','primary wide'),'All recipes complete','letter')
      el('stay').onclick=close
      return
    }
    dialog('Welcome home',stamp('tower')+'<p>The light guides the sailboat into the cove. The first supper is on the table, and someone has left a note under your bowl.</p><p>“Keep a place for us tomorrow. We’ll bring the stories.”</p><p>'+api.read().harvest.reduce((a,b)=>a+b,0)+' crops gathered · 1 lantern restored</p>'+button('stay','Keep gardening','primary wide')+button('exit','Return to title','link'),'Lantern supper complete','letter')
    el('stay').onclick=close;el('exit').onclick=()=>{panel.close();title()}
  }
  function use(){if(mode==='play'){cs.intro=false;cancelTrip();api.command('act');canvas.focus({preventScroll:true})}}
  action.onclick=use
  el('seeds').innerHTML=crops.map((name,i)=>'<button class="seed" aria-keyshortcuts="'+(i+1)+'" aria-pressed="false"><span class="fold"></span><b aria-hidden="true">'+(i+1)+'</b>'+produce(i)+'<span class="cropname">'+name+'</span>'+icon('check')+'</button>').join('')
  const seeds=[...document.querySelectorAll('.seed')]
  seeds.forEach((b,i)=>b.onclick=()=>{if(mode==='play'){cs.intro=false;api.command(i);canvas.focus()}})
  let hintBeds=null,hintRevision=-1,priorSite,priorSecond=-1,priorSeed=-1,priorBite=false,priorCast=false
  function hud(s){
    const n=nearest(s,map)
    const bite=!!s.cast&&s.cast>=1.6&&s.cast<=2.95
    const remaining=n?.kind==='plot'?s.beds[n.id].wait:n?.kind==='palm'?s.palm[n.id]:0
    const second=Math.ceil(remaining)
    // Time-dependent labels change on whole seconds. The float is the
    // only HUD element that must move on every presentation.
    if(gauge.hidden===!!s.cast)gauge.hidden=!s.cast
    if(s.cast)needle.style.transform='translateX('+castProgress(s)*100+'%)'
    const casting=!!s.cast
    if(lens.hidden!==casting)lens.hidden=casting
    let key=0
    for(let i=0;i<s.beds.length;i++)key=key*5+s.beds[i].stage
    if(n===priorSite&&second===priorSecond&&s.seed===priorSeed&&bite===priorBite&&
      hintBeds===key&&hintRevision===s.revision&&casting===priorCast)return n
    priorSite=n;priorSecond=second;priorBite=bite;priorSeed=s.seed;priorCast=casting
    hintBeds=key;hintRevision=s.revision
    const verb=prompt(s,n),goal=verb.startsWith('Water ')?'Water the '+verb.slice(6).toLowerCase():hint(s)
    if(goal!==lastGoal){
      lastGoal=goal;el('goal').textContent=goal;el('chapter').textContent=s.lit?'Island journal':s.meals?'The homecoming':'Lantern supper'
    }
    if(verb!==lastAction){
      action.classList.toggle('ripe',bite||n?.kind==='plot'&&s.beds[n.id].stage===4)
      lastAction=verb;action.hidden=!verb;action.setAttribute('aria-label',verb);action.innerHTML='<kbd>E</kbd>'+verb
    }
    if(s.seed!==lastSeed){
      if(lastSeed!==-1)audio.fx('tap')
      lastSeed=s.seed;seeds.forEach((b,i)=>b.setAttribute('aria-pressed',i===s.seed))
    }
    return n
  }
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase()
    if(mode==='ending'&&['escape',' ','enter'].includes(k)){e.preventDefault();endingTime=0;return}
    if(mode==='menu'&&e.key==='Enter'&&document.activeElement.tagName!=='BUTTON'){start.click();return}
    if(mode==='panel'&&k==='j'&&(el('way0')||el('backJournal'))){close();return}
    if(mode!=='play'||e.ctrlKey||e.altKey||e.metaKey)return
    if((e.key===' '||e.key==='Enter')&&document.activeElement.tagName==='BUTTON')return
    if(['+','=','-','0','m'].includes(k)){
      e.preventDefault()
      if(k==='m'){if(!e.repeat)mapView()}
      else setZoom(k==='0'?walk:nextZoom(cs.zoom,k==='-'))
      return
    }
    if(cs.intro&&e.key==='Enter'){cs.intro=false;e.preventDefault();return}
    if(!['w','s','a','d','q','r','e',' ','1','2','3','4','j','escape','arrowleft','arrowright','arrowup','arrowdown'].includes(k))return
    e.preventDefault();if(e.repeat)return
    cs.intro=false
    held.add(e.code);held.add(k)
    if(bindings.keyboard.activate.includes(e.code))use()
    if('1234'.includes(k))api.command(+k-1)
    if(k==='j'){save();journal()}
    if(k==='escape')settings()
  })
  addEventListener('keyup',e=>{held.delete(e.code);held.delete(e.key.toLowerCase())})
  addEventListener('blur',wipe)
  addEventListener('pagehide',()=>{if(mode==='play')save()})
  document.addEventListener('visibilitychange',()=>{
    display.reset()
    if(document.hidden){if(mode==='play')settings();audio.toggle(false);wipe()}
    else {last=performance.now();if(mode!=='menu')audio.toggle(prefs.sound)}
  })
  canvas.onpointerdown=e=>{
    if(mode==='ending'){endingTime=0;return}
    if(mode!=='play'||!gesture.down(e,cs.intro))return
    cs.intro=false
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(gesture.move(e))yawStep=0
  }
  canvas.onpointerup=e=>{
    if(gesture.end(e)&&mode==='play'&&!api.read().cast){
      const o=view.hit(e.clientX,e.clientY)
      if(o)go(o)
    }
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>gesture.end(e,true)
  canvas.onwheel=lens.onwheel=e=>{
    if(mode!=='play'||!e.deltaY)return
    e.preventDefault()
    setZoom(wheelZoom(cs.zoom,e,innerHeight))
  }
  function padMove(e){
    if(padId!==e.pointerId||!pad.hasPointerCapture(e.pointerId))return
    const r=padBounds??=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,d=Math.max(25,Math.hypot(x,z))
    axis.x=x/d;axis.z=z/d;knob.style.transform='translate('+axis.x*24+'px,'+axis.z*24+'px)'
  }
  pad.onpointerdown=e=>{
    if(padId!==undefined||mode!=='play')return
    cs.intro=false
    padId=e.pointerId;padBounds=undefined;pad.setPointerCapture(padId);padMove(e)
  }
  pad.onpointermove=padMove
  pad.onpointercancel=pad.onlostpointercapture=pad.onpointerup=e=>{
    if(padId!==e.pointerId)return
    padId=undefined;axis.x=axis.z=0;knob.style.transform=''
  }
  const isHeld=k=>held.has(k)
  const key=a=>Number(bindings.keyboard[a].some(isHeld))
  const {gamepad:g}=bindings
  const stick=(controller,id)=>Math.abs(controller?.axes[id])>g.deadZone?controller.axes[id]:0
  function sampleInput(){
    let controller
    try{controller=navigator.getGamepads?.()[0]}catch{}
    const pressed=!!controller?.buttons[g.activate]?.pressed
    if(pressed&&!down)use()
    down=pressed
    const pan=controller?.mapping==='standard'?stick(controller,2):0
    turn=gesture.turning?0:Math.max(-1,Math.min(1,Number(held.has('q'))-Number(held.has('r'))-pan))*1.9
    moveX=axis.x+key('right')-key('left')+stick(controller,g.x)
    moveZ=axis.z+key('back')-key('forward')+stick(controller,g.y)
    if(turn||moveX||moveZ)cs.intro=false
    if(moveX*moveX+moveZ*moveZ>.0016){
      cancelTrip()
      return
    }
    // A late display can require several fixed ticks. Only spend the
    // navigation budget once, and never reuse a superseded destination.
    const result=nav.advance()
    if(result===null)toast('Choose a spot on the island')
    else if(result)path=result
  }
  function motion(dt){
    yawStep=turn*dt
    cs.angle+=yawStep
    gesture.follow()
    const s=api.read()
    while(path.length&&distance(s,path[0])<.00075)path.shift()
    if(!path.length){
      if(!moveX&&!moveZ)return api.move(0,0)
      const c=Math.cos(cs.angle),r=Math.sin(cs.angle)
      return api.move(moveX*c+moveZ*r,moveZ*c-moveX*r)
    }
    if((stuck+=dt)>1){cancelTrip();toast('Path blocked · Walk around the obstacle');return api.move(0,0)}
    const p=path[0],k=Math.max(4.5*dt,distance(s,p))
    api.move((p.x-s.x)/k,(p.z-s.z)/k)
  }
  let warming=true
  function loop(ms){
    if(mode==='panel'||document.hidden){
      display.reset();last=ms;requestAnimationFrame(loop);return
    }
    // Skipped presentations do not drain commands, advance the previous
    // time, or discard the remainder of a fixed simulation step.
    if(!display.due(ms)){requestAnimationFrame(loop);return}
    if(pendingDetail){view.quality(prefs.quality);pendingDetail=false}
    const elapsed=Math.max(0,(ms-last)/1000);last=ms
    const dt=Math.min(.25,elapsed)
    let feedback=[],near
    if(mode==='play'){
      acc+=dt
      if(acc>=1/60)sampleInput()
      while(acc>=1/60){
        previous=api.read()
        motion(1/60);engine.tick(1/60)
        if(api.read().steps-previous.steps>.001)stuck=0
        acc-=1/60
      }
      feedback=api.drain()
      if(!cs.intro&&toastTime>0&&(toastTime-=dt)<=0)notice.textContent=''
      for(const event of feedback){
        if(event.type==='discover'){
          if(!api.read().cast&&feedback.every(f=>f.type==='discover')){
            audio.fx('pencil')
            toast(sketches[regions[event.index].id][0]+' · '+event.text,3.5)
          }
          continue
        }
        audio.fx(event.type);toast(event.text,event.type==='info'?3.5:2.2,event.type==='bite')
        if(event.type==='ending'||event.type==='festival'){
          wipe();mode='ending';endingTime=cs.reduced?.1:4.2
          el('hud').hidden=true
        }
      }
      const s=api.read();near=hud(s)
      if(feedback.length||s.time-lastSave>6)save()
    }else if(mode==='ending'&&(endingTime-=dt)<=0){
      el('hud').hidden=false;ending()
    }
    const state=api.read(),smooth=mode==='play'&&!cs.reduced&&!feedback.length
    const frame=smooth?travelPose(pose,previous,state,acc*60):state
    audio.update(frame,cs,mode)
    view.draw(frame,mode,elapsed,feedback,near,cs.angle+(smooth?yawStep*acc*60:0))
    if(mode==='play'){
      if(!cs.intro&&overlay.classList.contains('arriving'))showLanding()
      showPosition()
    }
    // One short search slice after a title draw, only with 3 ms to spare.
    // play() calls wipe(), discarding unfinished work even on an early start.
    if(mode==='menu'&&warming&&performance.now()-ms<1000/view.renderStats.target-3)
      warming=nav.warm(state)
    if(meter){
      if(mode==='play')meter.record(performance.now(),view.renderStats.motion,cs.zoom===overview&&view.renderStats.distance>=100)
      else meter.pause()
    }
    requestAnimationFrame(loop)
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();if(mode==='play')save()
    dialog('Graphics paused','<p>Reload to reconnect to the island.</p>'+button('reload','Reload','primary wide'))
    el('reload').onclick=()=>location.reload()
  })
  view.draw(api.read(),'menu',0,[])
  title();hud(api.read());requestAnimationFrame(loop)
}
boot().catch(fail)
