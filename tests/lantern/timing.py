"""Check the optional local settings meter, including pause and quality handoffs."""
import os
from playwright.sync_api import sync_playwright
from playcheck import launch

with sync_playwright() as p:
    browser=launch(p)
    for touch in (False,True):
        page=browser.new_page(viewport={'width':390 if touch else 800,'height':844 if touch else 480},
                              is_mobile=touch,has_touch=touch)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
        page.goto(os.environ.get('ISLAND_URL','http://127.0.0.1:8044/')+'?performance=1')
        page.wait_for_function("!document.querySelector('#start').disabled",polling=150,timeout=60000)
        def click(name):
            page.locator('#'+name).evaluate('b=>b.click()')
        click('start')
        page.keyboard.down('w')
        page.keyboard.down('q')
        # A software browser may submit very few draws during startup.
        # Wait for real animation frames and both rendered chart states.
        def observe_frames():
            page.evaluate('''async()=>{for(let i=0;i<12;i++)
                await new Promise(resolve=>requestAnimationFrame(resolve))}''')
        observe_frames()
        page.keyboard.press('m')
        page.locator('#here svg').wait_for(state='visible',timeout=45000)
        page.keyboard.press('m')
        page.locator('#here svg').wait_for(state='hidden',timeout=45000)
        observe_frames()
        page.keyboard.up('w')
        page.keyboard.up('q')
        click('settings')
        check=page.locator('#timing')
        assert str(30 if touch else 60)+' fps target' in check.text_content()
        assert 'percentile' in check.text_content(),check.text_content()
        assert 'Walking and turning' in check.text_content(),check.text_content()
        assert 'Zooming' in check.text_content(),check.text_content()
        check.locator('summary').evaluate('b=>b.click()')
        assert check.locator('p').first.is_visible()
        for mode in ('high','auto','low'):
            page.locator('#quality').evaluate("(e,m)=>{e.value=m;e.dispatchEvent(new Event('change'))}",mode)
            assert 'Walk around' in check.text_content()
        click('back')
        observe_frames()
        click('settings')
        assert 'percentile' in check.text_content(),check.text_content()
        assert "compact" in check.text_content(),check.text_content()
        assert not errors, errors
        print('Local meter and detail reset passed', 'touch' if touch else 'desktop',flush=True)
        page.close()
    browser.close()
