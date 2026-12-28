from playwright.sync_api import sync_playwright
from playcheck import launch
import os
with sync_playwright() as p:
 b=launch(p)
 page=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("let frames=[],tm=0;window.requestAnimationFrame=f=>frames.push(f);window.pump=()=>{tm+=200;const list=frames;frames=[];for(const f of list)f(tm)}")
 page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'));page.wait_for_function('!document.getElementById("start").disabled',polling=150)
 page.evaluate("document.fonts.ready")
 def test(items):
  return page.evaluate("""(items)=>{
   const boxes=items.map(x=>document.querySelector(x).getBoundingClientRect()),issues=[]
   boxes.forEach((a,i)=>{
    if(a.left<0||a.top<0||a.bottom>innerHeight||a.right>innerWidth)issues.push([items[i],"clipped"])
    boxes.slice(i+1).forEach((b,j)=>{
      if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)issues.push([items[i],items[i+j+1],"overlap"])
    })
   })
   for(const el of document.querySelectorAll('nav button,#start,#journal,#seeds button,#action,#pad')){
    const r=el.getBoundingClientRect()
    if(r.width&&(el.offsetWidth<48||el.offsetHeight<48))issues.push([el.id||el.className,'small target',el.offsetWidth,el.offsetHeight])
   }
   return issues
  }""",items)
 for mode,items in [('menu',['h1','#start','nav']),('play',['#journal','nav','#pad','#action','#seeds','#toast'])]:
  if mode=='play':page.evaluate('document.querySelector("#start").click();document.querySelector("#land").click();window.pump()')
  for w,h in [(320,568),(360,640),(390,844),(568,320),(667,375),(844,390),(768,1024),(1280,720),(1920,1080)]:
   page.set_viewport_size({'width':w,'height':h})
   result=test(items)
   print(mode,w,h,result,flush=True)
   if result:errors.append(result)
 assert not errors,errors
