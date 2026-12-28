"""Check the real media streams, Web Audio output and stored paper controls."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch
with sync_playwright() as p:
    browser=launch(p)
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
    page.on('pageerror',lambda e:print('Error',str(e)[:300]))
    page.on('console',lambda m:print(m.text[:350]) if m.type=='error' else None)
    page.add_init_script("""
    let pending=[],t=0
    window.requestAnimationFrame=f=>pending.push(f)
    window.tick=()=>{t+=100;pending.splice(0).forEach(f=>f(t))}
    window.streams=[]
    window.Audio=class extends Audio{constructor(...args){super(...args);streams.push(this)}}
    window.AudioContext=class extends AudioContext{
      constructor(...args){super(...args);window.ac=this;window.meter=this.createAnalyser()}
      createGain(){const g=super.createGain();if(!window.mainOut){window.mainOut=g;g.connect(meter)}return g}
    }
    window.energy=()=>{const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs))}
    """)
    page.goto(os.getenv('ISLAND_URL','http://127.0.0.1:8044/'),timeout=90000)
    def wait(condition):page.wait_for_function(condition,polling=180,timeout=60000)
    def click(name):page.locator('#'+name).evaluate('b=>b.click()')
    wait("!!document.querySelector('#start:enabled')")
    click('start')
    page.evaluate('tick()')
    wait("streams.some(s=>s.currentTime>.15) && energy()>.0001")
    assert page.evaluate('streams.length')==2
    click('settings')
    page.locator('#mix summary').evaluate('b=>b.click()')
    assert page.locator('#mix input').count()==5
    page.locator('#mix input').evaluate_all("a=>a.forEach((e,i)=>{e.value=10+i;e.dispatchEvent(new Event('input'))})")
    assert page.evaluate("Object.values(JSON.parse(localStorage['lantern.options']).levels)")==[.1,.11,.12,.13,.14]
    if os.getenv('ISLAND_REVIEW'):page.screenshot(path=os.getenv('ISLAND_REVIEW')+'/mix.png')
    click('audio')
    wait("streams.every(s=>s.paused)&&mainOut.gain.value===0")
    click('audio')
    wait("streams.some(s=>!s.paused)&&mainOut.gain.value===1")
    click('back')
    page.keyboard.press('m')
    page.evaluate('tick()')
    wait('ac.currentTime>23')
    page.evaluate('tick()')
    page.wait_for_timeout(3300)
    page.evaluate('tick()')
    wait("streams.some(s=>s.src.includes('score6.mp3')&&s.currentTime>.1)")
    wait("streams.filter(s=>!s.paused).length===1")
    page.reload(timeout=90000)
    wait("!!document.querySelector('#start:enabled')")
    click('start');click('settings')
    assert page.locator('#mix input').first.input_value()=='10'
    click('restoreSound')
    assert page.locator('#mix input').first.input_value()=='55'
    print('Real audio, two decks, map transition, mute, five gains, reload and reset passed')
    browser.close()
