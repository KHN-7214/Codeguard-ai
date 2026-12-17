"""Optional browser checks. Install Playwright and its browsers before running."""
import os
import sys
from playwright.sync_api import sync_playwright

def exercise(browser):
    page=browser.new_page(viewport={'width':1366,'height':850},reduced_motion='reduce')
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://*.neon.tech/**',lambda route:route.abort())
    page.on('dialog',lambda dialog:dialog.accept())
    base='http://127.0.0.1:8000/#'
    page.goto(base+'home')
    page.click('#previewFix')
    page.click('#tryDemo')
    page.wait_for_selector('#studio')
    assert page.input_value('#lang')=='Python'
    page.click('#save')
    page.fill('#projectName','Browser check')
    page.press('#projectName','Enter')
    page.wait_for_selector('#cards article')
    assert 'Browser check' in page.inner_text('#cards')
    page.reload()
    page.click('#cards article button:first-child')
    page.click('#run')
    page.wait_for_selector('#checkSummary')
    page.click('#focusEditor')
    assert not page.is_visible('#review')
    page.keyboard.press('Escape')
    assert page.is_visible('#review')
    page.click('#labOpen')
    page.wait_for_selector('.projectTree button')
    page.click('#labClose')
    for w in [360,768,1366]:
        page.set_viewport_size({'width':w,'height':850})
        for screen in ['home','workspace','dashboard','projects','history','settings','visualizer']:
            page.goto(base+screen)
            page.wait_for_selector('body[data-page='+screen+']')
            page.wait_for_timeout(150)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,screen)
        page.click('#theme')
    assert not errors,errors
    page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        for name in sys.argv[1:] or ['chromium','firefox','webkit']:
            options={}
            if name=='chromium' and os.getenv('CHROMIUM_BIN'):
                options['executable_path']=os.environ['CHROMIUM_BIN']
            browser=getattr(p,name).launch(**options)
            try:exercise(browser)
            finally:browser.close()
            print(name,'passed')
