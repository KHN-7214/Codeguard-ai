"""Optional browser checks. Install Playwright and its browsers before running."""
import os
import sys
from playwright.sync_api import sync_playwright

def exercise(browser):
    page=browser.new_page(viewport={'width':1366,'height':850},reduced_motion='reduce')
    page.set_default_timeout(25000)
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
    # Exercise real Lab rendering with deterministic compiler output, without Docker.
    page.evaluate("window.prompt=()=> 'helper.py'")
    page.click('#labAdd')
    page.fill('#labCode','a=1\nprint(missing)\n')
    page.select_option('#labFiles','main.py')
    page.route('**/api/lab',lambda r:r.fulfill(json={
        'output':'File "/work/helper.py", line 2\nmain.py:1\nhelper.py:2\nother.py:4',
        'error':'NameError','ms':2}))
    page.click('[data-lab=run]')
    page.click('#errorLocations button:text("helper.py:2")')
    assert page.locator('#errorLocations button').count()==2
    assert page.input_value('#labFiles')=='helper.py'
    assert page.eval_on_selector('#labCode','e=>e.value.slice(e.selectionStart,e.selectionEnd)')=='print(missing)'
    page.fill('#labCode','print(42)')
    assert not page.is_visible('#errorLocations')
    page.unroute('**/api/lab')
    page.click('#labClose')
    page.select_option('#lang','C++')
    page.click('#loadNative')
    page.evaluate(r"()=>{code.value+='\n// long file'.repeat(130);dirty()}")
    page.fill('#stdin','')
    page.click('#executeJS')
    page.wait_for_function("document.querySelector('#execState').textContent==='Needs input'")
    for selector in ['#stdin','#textView']:
        box=page.locator(selector)
        box.scroll_into_view_if_needed()
        assert box.evaluate('''e=>{
            const r=e.getBoundingClientRect()
            return r.height>=90 && e.contains(document.elementFromPoint(r.x+20,r.y+20))
        }'''),selector
    page.fill('#stdin','10 20')
    page.click('#runAgain')
    page.wait_for_function("document.querySelector('#stdout').textContent.includes('Product = 200')")
    page.click('#expandOutput')
    page.keyboard.press('Escape')
    assert not page.locator('#outputPanel.expanded').count()
    for language,src in [('JavaScript','let a=1;\nconsole.log(b)\nlet c=4;'),('Python','a=1\nprint(a/0)')]:
        page.select_option('#lang',language)
        page.evaluate('(s)=>{code.value=s;dirty()}',src)
        page.click('#executeJS')
        page.click('.debugLinks button:text("Go to line 2")')
        assert page.inner_text('#position').startswith('Ln 2,')
    # Workspace regression tests
    for language in ['JavaScript','TypeScript','Java','C','C++','C#','Go','PHP','JSON']:
        page.select_option('#lang',language)
        src={'JavaScript':'a = 10\nb = 0\nprint(a / b)','TypeScript':'const b=0; console.log(10/b)',
             'Go':'b := 0\nfmt.Println(10/b)','PHP':'$b=0; echo 10/$b;', 'JSON':'{"bad":}'}.get(language,'int b=0; int c=10/b;')
        page.evaluate('(s)=>{code.value=s;dirty()}',src)
        page.click('#run')
        page.wait_for_selector('#list article')
        assert 'How to avoid it' in page.inner_text('#list'),language
        if language=='JavaScript':
            assert 'Unknown print function' in page.inner_text('#list')
            page.click('#executeJS')
            page.wait_for_selector('#review .badge:text("Last run")')
            assert 'Unknown print function' in page.inner_text('#list')
    page.select_option('#lang','Python')
    page.evaluate(r"()=>{code.value='a=10\nb=int(0)\nprint(a/b)';dirty()}")
    page.click('#executeJS')
    page.wait_for_selector('#list article.Error')
    page.click('#run')
    page.wait_for_selector('#review .badge:text("Last run")')
    page.wait_for_selector('#list article.Error:has-text("ZeroDivisionError")')
    assert 'ZeroDivisionError' in page.inner_text('#list')
    page.select_option('#lang','Python')
    page.evaluate(r"()=>{code.value='a = 10\nb = 0\nprint(a / b)';dirty()}")
    page.click('#run')
    page.wait_for_selector('#list article.Error')
    assert 'Zero divisor' in page.inner_text('#list')
    assert 'How to avoid it' in page.inner_text('#list')
    page.click('#executeJS')
    page.wait_for_selector('#runtimeError')
    page.wait_for_selector('#review .badge:text("Last run")')
    assert page.locator('#list article.Error').count()==1
    page.evaluate(r"()=>{code.value='a = 10\nb = 2\nprint(a / b)';dirty()}")
    page.click('#run')
    page.wait_for_selector('#checkSummary')
    assert not page.locator('#list article.Error').count()
    page.evaluate(r"()=>{code.value='try:\n    foo()\nexcept Exception:\n    pass';dirty()}")
    page.click('#run')
    page.wait_for_selector('#list article.Warning')
    assert 'How to avoid it' in page.inner_text('#list')
    page.fill('#stdin','1,2,3\n4,5,6')
    page.click('[data-view=chart]')
    page.select_option('#dataSource','input')
    for kind in ['line','bar','pie','scatter','area','horizontal','doughnut','radar','polarArea','step','bubble']:
        page.select_option('#chartKind',kind)
        assert page.is_visible('#sheet canvas'),(kind,page.inner_text('#dataNote'))
    page.fill('#stdin','7 2 4')
    page.goto(base+'visualizer')
    page.click('#visualPage button:text("Use input")')
    assert page.is_visible('#outputPanel .viz-stage svg')
    assert page.input_value('#visualPage input[maxlength="320"]')=='7 2 4'
    assert page.url.endswith('#workspace')
    for w in [360,768,1366]:
        page.set_viewport_size({'width':w,'height':850})
        for screen in ['home','workspace','dashboard','projects','history','settings']:
            page.goto(base+screen)
            page.wait_for_selector('body[data-page='+screen+']')
            page.wait_for_timeout(150)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,screen)
        page.click('#theme')
    assert not errors,errors
    page.goto('http://127.0.0.1:8000/?verify=workspace#workspace')
    page.wait_for_selector('#workspaceCheck[data-result=passed]',timeout=25000)
    assert 'ZeroDivisionError' in page.inner_text('#runtimeError')
    assert page.locator('#list article.Error').count()==1
    page.click('#workspaceCheck button')
    page.goto(base+'workspace')
    page.select_option('#lang','Python')
    original='a = 10\nb = 0\nprint(a / b)'
    page.evaluate('(s)=>{code.value=s;dirty()}',original)
    page.click('#fixErrors')
    page.wait_for_function("!fixErrors.disabled")
    assert page.evaluate('code.value')=='a = 10\nb = 0\nif b == 0:\n    print("Cannot divide by zero")\nelse:\n    print(a / b)'
    # Mock only Ollama. Both proposed programs run in the real browser sandbox.
    import json
    requests=[]
    def propose(route):
        job=route.request.post_data_json
        requests.append(job)
        assert job['action']=='repair' and job['input']=='0'
        old=job['files']['main.py'].splitlines()[-1]
        new='print(10 / n)' if len(requests)==1 else 'print(20 / n)'
        route.fulfill(json={'output':json.dumps([dict(before=old,after=new)]),'error':''})
    page.route('**/api/lab',propose)
    original='n = int(input())\nprint(missing)'
    page.evaluate('(s)=>{code.value=s;dirty();stdin.value="0"}',original)
    page.click('#fixErrors')
    page.wait_for_function("!fixErrors.disabled")
    assert len(requests)==2 and page.evaluate('code.value')==original
    assert 'Unverified' in page.inner_text('#repairStatus')
    page.unroute('**/api/lab')
    def stale(route):
        page.evaluate('code.value="print(123)";dirty()')
        route.fulfill(json={'output':json.dumps([dict(before='print(missing)',after='print(n)')]),'error':''})
    page.route('**/api/lab',stale)
    page.click('#fixErrors')
    page.wait_for_function("!fixErrors.disabled")
    assert page.evaluate('code.value')=='print(123)'
    page.unroute('**/api/lab')
    requests.clear()
    def retry(route):
        job=route.request.post_data_json
        requests.append(job)
        old=job['files']['main.py'].splitlines()[-1]
        new='print(10 / n)' if len(requests)==1 else 'print(n)'
        route.fulfill(json={'output':json.dumps([dict(before=old,after=new)]),'error':''})
    page.route('**/api/lab',retry)
    page.evaluate('(s)=>{code.value=s;dirty();stdin.value="0"}',original)
    page.click('#fixErrors')
    page.wait_for_function("!fixErrors.disabled")
    assert len(requests)==2 and page.evaluate('code.value')==original.replace('missing','n')
    assert 'Passed for supplied input' in page.inner_text('#repairStatus')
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
