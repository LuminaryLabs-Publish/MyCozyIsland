"""Compare 30 rendered pairs. Run separately from frame timing. Needs Pillow."""
from io import BytesIO
from pathlib import Path
import json
import os
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from camera_cost import init, instrument, base, candidate
from playcheck import launch

def capture(browser, root, phone):
    page=browser.new_page(viewport={'width':390 if phone else 1280,'height':844 if phone else 720},
                          device_scale_factor=2 if phone else 1,has_touch=phone,is_mobile=phone)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:260]) if m.type=='error' else None)
    page.add_init_script(init)
    page.route('**/src/lantern/view.js*',instrument)
    frames={}
    try:
        page.goto(root,timeout=90000)
        page.locator('#start:enabled').wait_for(timeout=90000)
        page.evaluate("document.querySelector('#start').click();advance(14,150)")
        for z in [1,.42,2.6,4,7]:
            for i,yaw in enumerate([-.92,0,2]):
                page.evaluate('a=>takePose(a)',[yaw,z])
                frames[f'{z}-{i}.png']=page.screenshot(timeout=90000)
        assert not errors,errors
        return frames
    finally:
        page.close()

def compare(before,after):
    with Image.open(BytesIO(before)) as a, Image.open(BytesIO(after)) as b:
        assert a.size==b.size
        diff=ImageChops.difference(a.convert('RGB'),b.convert('RGB'))
        r,g,blue=diff.split()
        hist=ImageChops.lighter(r,ImageChops.lighter(g,blue)).histogram()
        return dict(meanAbsRGB=sum(ImageStat.Stat(diff).mean)/3,
                    over8Percent=100*sum(hist[9:])/sum(hist))

if __name__=='__main__':
    with sync_playwright() as playwright:
        browser=launch(playwright)
        for device in ('desktop','mobile'):
            ref=os.getenv('ISLAND_REFERENCE_FRAMES')
            first=({p.name:p.read_bytes() for p in (Path(ref)/device/'base').glob('*.png')}
                   if ref else capture(browser,base,device=='mobile'))
            second=capture(browser,candidate,device=='mobile')
            assert first.keys()==second.keys() and len(first)==15
            if os.getenv('ISLAND_REVIEW'):
                for label,frames in [('base',first),('new',second)]:
                    out=Path(os.environ['ISLAND_REVIEW'])/device/label
                    out.mkdir(parents=True,exist_ok=True)
                    for name,data in frames.items():
                        (out/name).write_bytes(data)
            print(json.dumps(dict(device=device,frames={n:compare(first[n],second[n]) for n in first})),flush=True)
        browser.close()
