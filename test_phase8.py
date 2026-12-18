"""Real Chromium: example chooser, opt-in recovery, portable editor JSON and privacy."""
import json,os,sys
from playwright.sync_api import sync_playwright

live='--docker' in sys.argv
with sync_playwright() as p:
    options={'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}
    browser=p.chromium.launch(**options)
    context=browser.new_context(accept_downloads=True,viewport={'width':1440,'height':1000})
    context.route('https://**.neon.tech/**',lambda route:route.abort())
    page=context.new_page()
    page.on('dialog',lambda d:d.accept())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://127.0.0.1:8000/#workspace')
    page.locator('#workspaceSamples summary').click()
    languages=['Python','JavaScript','TypeScript','C','C++','Java','C#','Go','PHP','JSON']
    for lang in languages:
        page.select_option('#lang',lang)
        page.select_option('#workspaceSampleKind','valid')
        page.click('#loadWorkspaceSample')
        assert page.evaluate('Boolean(code.value.trim())')
        if live or lang in ('Python','JavaScript','TypeScript','JSON'):
            page.click('#executeJS')
            page.wait_for_function("!['Ready','Running…','Waiting for input'].includes(document.querySelector('#execState').textContent)",timeout=120000)
            if lang=='JSON':assert page.inner_text('#execState')=='Valid JSON'
            else:
                assert page.inner_text('#execState')=='Finished',(lang,page.inner_text('#runtimeError'))
                assert page.inner_text('#stdout').strip()=='42',lang
    page.select_option('#lang','Python')
    page.select_option('#workspaceSampleKind','broken')
    page.click('#loadWorkspaceSample')
    page.click('#executeJS')
    page.wait_for_function("document.querySelector('#execState').textContent==='Error'")
    page.wait_for_selector('#list article.Error')
    # Default is opt-out. Protect a known source and stdin, then reload.
    assert page.evaluate("sessionStorage.getItem('cg.workspace.recovery.v1')===null")
    page.evaluate("(s)=>{code.value=s;dirty()}","print(input())")
    page.fill('#stdin','saved input')
    page.locator('#workspaceRecovery summary').click()
    page.check('#protectWorkspace')
    page.wait_for_function("JSON.parse(sessionStorage.getItem('cg.workspace.recovery.v1')).source==='print(input())'")
    page.reload()
    page.wait_for_selector('#restoreWorkspaceDraft')
    page.evaluate("(s)=>{code.value=s;dirty()}","print('new edit')")
    page.wait_for_timeout(1200)
    assert page.evaluate("JSON.parse(sessionStorage.getItem('cg.workspace.recovery.v1')).source==='print(input())'")
    page.click('#restoreWorkspaceDraft')
    assert page.evaluate('code.value')=='print(input())'
    assert page.input_value('#stdin')=='saved input'
    with page.expect_download() as downloaded:
        page.click('#exportWorkspaceDraft')
    payload=json.loads(downloaded.value.path().read_text())
    assert payload['language']=='Python' and payload['source']=='print(input())' and payload['input']=='saved input'
    page.locator('#workspaceDraftFile').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"kind":"wrong"}'})
    page.wait_for_function("document.querySelector('#workspaceRecoveryStatus').textContent.startsWith('Invalid')")
    assert page.evaluate('code.value')=='print(input())'
    page.locator('#workspaceDraftFile').set_input_files({'name':'editor.json','mimeType':'application/json','buffer':json.dumps({**payload,'source':'print(123)','input':''}).encode()})
    page.wait_for_function("code.value==='print(123)'")
    page.evaluate("location.hash='#settings'")
    page.wait_for_selector('#clearLocalWorkspace',state='attached')
    page.locator('summary',has_text='Local workspace privacy').click()
    page.click('#clearLocalWorkspace')
    page.wait_for_function("sessionStorage.getItem('cg.workspace.recovery.v1')===null")
    assert not errors,errors
    browser.close()
print('Phase 8 Chromium: examples, '+('all valid programs' if live else 'Python/JS/TS/JSON execution, other sample loading')+', opt-in recovery, invalid import protection, editor export/import and privacy passed.')
