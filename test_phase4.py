"""Actual browser project controls; benchmark uses a fixture unless --docker is given."""
import os,sys
from playwright.sync_api import sync_playwright
live='--docker' in sys.argv
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}))
    page=browser.new_page(accept_downloads=True,viewport={'width':1440,'height':1000})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept('helper.py') if d.type=='prompt' else d.accept())
    page.goto('http://127.0.0.1:8000/#workspace')
    page.select_option('#lang','Python')
    page.evaluate("(s)=>{code.value=s;dirty()}","print('old')")
    page.click('#labOpen')
    page.click('#labAdd')
    page.fill('#labCode',"# old")
    page.locator('details').filter(has=page.locator('summary',has_text='Search & replace in project')).locator('summary').click()
    page.fill('#projectFind','old');page.fill('#projectReplace','new')
    page.click('#previewProjectMatches')
    assert 'main.py: 1 matches' in page.inner_text('#projectMatches')
    page.click('#replaceProjectMatches')
    assert page.input_value('#labCode')=='# new'
    page.select_option('#labFiles','main.py')
    assert page.input_value('#labCode')=="print('new')"
    page.locator('summary',has_text='Versions').click()
    page.locator('select[aria-label="Project versions"]').select_option('0')
    page.click('#restoreVersion')
    page.select_option('#labFiles','main.py')
    assert page.input_value('#labCode')=="print('old')"
    page.locator('summary',has_text='Input files & version export').click()
    page.locator('#projectDataFile').set_input_files({'name':'data.csv','mimeType':'text/csv','buffer':b'a,b\n1,2'})
    page.wait_for_function("document.querySelector('#labFiles').value==='data.txt'")
    page.click('#dataAsStdin')
    assert page.input_value('#labInput')=='a,b\n1,2'
    page.select_option('#labEntry','main.py')
    if not live:
        def fixture(route):
            job=route.request.post_data_json
            assert job['action']=='run' and job['entry']=='main.py'
            route.fulfill(json={'output':'old\n','error':'','ms':120,'programMs':10})
        page.route('**/api/lab',fixture)
    page.locator('summary',has_text='Execution benchmark').click()
    page.select_option('#benchmarkRuns','2')
    page.click('#benchmarkProject')
    page.wait_for_function("document.querySelector('#benchmarkResult').textContent.startsWith('Completed 2 runs')",timeout=120000)
    assert 'Median:' in page.inner_text('#benchmarkResult')
    page.reload()
    page.click('#labOpen')
    assert page.input_value('#labInput')=='a,b\n1,2'
    assert not errors,errors
    browser.close()
print('Phase 4 real browser search, replace, restore, data input and reload passed; benchmark '+('real Docker' if live else 'fixture (not Docker timing)')+'.')
