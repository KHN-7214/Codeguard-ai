"""Browser tests use real browser sandboxes and a mocked Ollama response."""
import os, json
from unittest.mock import patch
from lab import ai, validate

def check_api():
    job=dict(action='cases',language='Python',entry='main.py',files={'main.py':'print(2)'},input='',question='Print 2.')
    validate(job)
    with patch('lab.generate',return_value=dict(output=json.dumps([dict(input='',expected='2')]),error='')):
        assert ai(job)['cases']==[dict(input='',expected='2')]
    with patch('lab.generate',return_value=dict(output='[{"input":1,"expected":"2"}]',error='')):
        assert ai(job)['error']
    rows=[dict(input='-2',expected='-4'),dict(input='0',expected='0'),dict(input='3',expected='6')]
    with patch('lab.generate',return_value=dict(output=json.dumps({'cases':rows}),error='')) as mocked:
        assert ai(job)['cases']==rows
        schema=mocked.call_args.kwargs['schema']
        assert schema['properties']['cases']['items']['required']==['input','expected']
    for bad in ('{"cases":[{"input":1,"expected":"2"}]}','{"cases":[]}','{"cases":[]}\n[Answer limit reached]'):
        with patch('lab.generate',return_value=dict(output=bad,error='')):
            assert ai(job)['error']
    from lab import generate
    with patch('hosted.enabled',return_value=False),patch('lab.http.client.HTTPConnection') as connection:
        http=connection.return_value
        http.getresponse.return_value.status=200
        http.getresponse.return_value.read.return_value=json.dumps({'response':json.dumps({'cases':rows})}).encode()
        assert not generate('test','payload',schema=schema)['error']
        body=json.loads(http.request.call_args.args[2])
        assert body['format']==schema and body['options']['temperature']==0
    print('Case schema checks passed (model mocked)')

def browser_checks():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}))
        page=b.new_page()
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://127.0.0.1:8000/#workspace')
        page.locator('#qualityPanel summary').first.click()
        page.select_option('#lang','Python')
        original='n=int(input())\nprint(n+1)'
        page.evaluate('(s)=>{code.value=s;dirty();stdin.value="4"}',original)
        page.fill('#customCases',json.dumps([dict(input='4',expected='5'),dict(input='7',expected='14')]))
        page.click('#runCustomCases')
        page.wait_for_function("document.querySelector('#qualityStatus').textContent.startsWith('1/2 passed')",timeout=60000)
        # A syntactically valid but logically wrong model edit must never replace the program.
        page.fill('#customCases',json.dumps([dict(input='4',expected='8'),dict(input='7',expected='14')]))
        page.check('#gateRepair')
        requests=[]
        def model(route):
            job=route.request.post_data_json
            assert job['action']=='repair',job
            requests.append(job)
            old=job['files']['main.py'].splitlines()[-1]
            after='print(n+2)' if len(requests)==1 else 'print(n*2)'
            route.fulfill(json={'output':json.dumps([dict(before=old,after=after)]),'error':''})
        page.route('**/api/lab',model)
        page.click('#fixErrors')
        page.wait_for_function("!document.querySelector('#fixErrors').disabled",timeout=90000)
        assert len(requests)==2 and page.evaluate('code.value')=='n=int(input())\nprint(n*2)',page.inner_text('#repairStatus')
        assert 'Reviewed cases passed' in page.inner_text('#repairStatus')
        page.click('#undoEdit')
        assert page.evaluate('code.value')==original
        page.unroute('**/api/lab')
        page.fill('#caseProblem','Double an integer.')
        page.on('dialog',lambda d:d.accept())
        page.route('**/api/lab',lambda r:r.fulfill(json={'cases':[dict(input='0',expected='0')],'output':'','error':''}))
        page.click('#generateCases')
        page.wait_for_function("document.querySelector('#qualityStatus').textContent.startsWith('AI suggestions')",timeout=30000)
        assert not page.is_checked('#gateRepair')
        page.unroute('**/api/lab')
        from lab_checks import fixture
        from lab import container
        import sys
        trace_runner=container if '--docker' in sys.argv or os.name=='nt' else fixture
        trace_source='def double(n):\n    result=n*2\n    return result\nprint(double(21))'
        page.evaluate('(s)=>{code.value=s;dirty()}',trace_source)
        page.locator('#workspaceTrace summary').click()
        page.route('**/api/lab',lambda r:r.fulfill(json=trace_runner(r.request.post_data_json)))
        page.click('#workspaceTraceRun')
        page.wait_for_function("document.querySelector('#workspaceTraceStatus').textContent.startsWith('Recorded ')")
        page.fill('#workspaceBreakpoints','3')
        page.click('#traceWorkspaceBreak')
        assert 'Before line 3' in page.inner_text('#workspaceFrame')
        assert 'result = 42' in page.inner_text('#workspaceFrame')
        page.fill('#workspaceWatch','result')
        assert 'result = 42' in page.inner_text('#workspaceFrame')
        assert not errors,errors
        b.close()
    print('Workspace cases, guarded retry, Undo, AI case preview and recorded trace passed (model mocked, actual execution)')

if __name__=='__main__':
    import sys
    check_api()
    if '--browser' in sys.argv:browser_checks()
