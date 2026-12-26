"""Run from the repository root, with Playwright and a local Chromium."""
import http.server,os,threading
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
root=f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    page.route('https://**',lambda r:r.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(18000)
    def goto(target):
        page.goto(root+target,wait_until='domcontentloaded')
        page.wait_for_selector('#deg')
    goto('#shoulder-flexion')
    page.wait_for_selector('#dv video')
    page.route('**/regions/leg.json',lambda r:r.abort(),times=1)
    page.evaluate("location.hash='hip-abduction'")
    page.wait_for_selector('[data-retry]')
    assert page.locator('#deg').count()==0
    page.click('[data-retry]')
    page.wait_for_selector('#dv video')
    assert '고관절' in page.inner_text('#head')
    page.evaluate("document.querySelector('video').play()")
    page.evaluate("location.hash='plan'")
    page.wait_for_function("document.querySelector('video').paused")
    print('Load failure, retry and pause passed',flush=True)
    for name in page.evaluate('Movements.LIST.map(m=>m.id)'):
        page.evaluate('id=>location.hash=id',name)
        page.wait_for_function("id=>document.querySelector('[data-m][aria-pressed=true]')?.dataset.m===id && !!document.querySelector('#deg')",arg=name)
        assert page.evaluate('document.body.scrollWidth')<=390,name
    print('Routes passed',flush=True)
    goto('?fit=1#hip-external-rotation')
    page.wait_for_selector('#dv video')
    assert '시험' in page.inner_text('#fitbox')
    assert page.locator('#move video').count()==3
    page.evaluate("document.querySelectorAll('video')[0].play()")
    page.evaluate("document.querySelectorAll('video')[1].play()")
    assert page.evaluate("document.querySelector('video').paused")
    print('Preview + playback passed',flush=True)
    page.evaluate("location.hash='study/notes'")
    page.fill('#qf textarea','저장 시험')
    page.click('#qf button')
    page.evaluate("location.hash='study/'+JSON.parse(localStorage['mca-notes-v2']).own[0].id")
    for k,v in [('why','가설'),('alt','A\nB'),('test','비교'),('unit','도'),('cond','a,b')]:
        page.fill('#nf [name='+k+']',v)
    page.evaluate('()=>{window.orig=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error("test")}}')
    page.click('#nf button')
    page.wait_for_selector('#saveIssue')
    assert page.input_value('#nf [name=unit]')=='도'
    assert page.evaluate("JSON.parse(localStorage['mca-notes-v2']).own[0].cond.length")==0
    page.evaluate('()=>{Storage.prototype.setItem=window.orig}')
    page.locator('#saveIssue button').first.click()
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#lf')
    assert page.evaluate("JSON.parse(localStorage['mca-notes-v2']).own[0].cond.length")==2
    assert not errors,errors
    print('Notes passed')
    browser.close()
srv.shutdown()
