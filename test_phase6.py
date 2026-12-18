"""Real browser local backup/restore/erase; remote Neon calls deliberately blocked."""
import json,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}))
    page=browser.new_page(accept_downloads=True,viewport={'width':1440,'height':1000})
    page.route('https://**.neon.tech/**',lambda route:route.abort())
    page.on('dialog',lambda d:d.accept())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://127.0.0.1:8000/#workspace')
    page.evaluate("""()=>{localStorage.setItem('cgSnapshots',JSON.stringify([{src:'print(42)',name:'test',l:'Python',time:'now'}]));localStorage.setItem('cgPaneSizes',JSON.stringify({editor:400,input:110,output:200}));sessionStorage.setItem('cg.lab.history.v1',JSON.stringify([{label:'test',files:{'main.py':'print(42)'},entry:'main.py',current:'main.py'}]));localStorage.setItem('unrelated-test-key','keep')}""")
    page.evaluate("location.hash='#settings'")
    page.wait_for_selector('#clearLocalWorkspace',state='attached')
    page.wait_for_function("!document.querySelector('#exportLocal').disabled")
    with page.expect_download() as saved:
        page.click('#exportLocal')
    payload=json.loads(saved.value.path().read_text())
    assert payload['version']==2 and json.loads(payload['cgPaneSizes'])['editor']==400
    assert json.loads(payload['labHistory'])[0]['label']=='test'
    page.locator('summary',has_text='Local workspace privacy').click()
    page.click('#clearLocalWorkspace')
    page.wait_for_function("localStorage.getItem('cgSnapshots')===null")
    page.wait_for_load_state('load')
    assert page.evaluate("localStorage.getItem('unrelated-test-key')")=='keep'
    assert page.evaluate("sessionStorage.getItem('cg.lab.history.v1')") is None
    page.wait_for_selector('#clearLocalWorkspace',state='attached')
    page.wait_for_function("!document.querySelector('#exportLocal').disabled")
    page.locator('#backupFile').set_input_files({'name':'restore.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
    page.wait_for_function("localStorage.getItem('cgSnapshots')!==null")
    page.wait_for_load_state('load')
    assert page.evaluate("JSON.parse(sessionStorage.getItem('cg.lab.history.v1'))[0].label")=='test'
    assert not errors,errors
    browser.close()
print('Phase 6 actual browser local backup, erase, restore and unrelated storage preservation passed; Neon network blocked.')
