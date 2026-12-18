"""Project audit and AI edit contract tests. Browser fixture runs trusted Python code."""
import json,os,sys
from unittest.mock import patch
from project_audit import audit_project
from lab import ai,validate,container
from lab_checks import fixture

def checks():
    result=audit_project({'main.py':'import subprocess as s\ns.run(x,shell=True)\nfrom .missing import a','app.js':'import x from "./missing.js";\neval(x);','main.c':'#include "helper.h"\ngets(buf);'})
    assert len(result['findings'])==6,result
    assert not audit_project({'main.py':'# eval(x)\nprint("eval(x)")','src/main.js':'import x from "./helper.js";','src/helper.js':'export default 1'})['findings']
    job=dict(action='project_patch',entry='main.py',language='Python',files={'main.py':'print(1)','helper.py':'value=1'},input='',question='Print 2')
    validate(job)
    edits=[dict(file='helper.py',before='value=1',after='value=2')]
    with patch('lab.generate',return_value=dict(output=json.dumps(edits),error='')):
        assert ai(job)['edits']==edits
    with patch('lab.generate',return_value=dict(output=json.dumps([dict(file='../bad.py',before='a',after='b')]),error='')):
        assert ai(job)['error']
    with patch('lab.generate',return_value=dict(output=json.dumps({'edits':edits}),error='')) as mocked:
        assert ai(job)['edits']==edits
        assert mocked.call_args.kwargs['schema']['properties']['edits']['items']['properties']['file']['enum']==list(job['files'])
    for invalid in ([*edits,*edits],[dict(file='helper.py',before=' value=1',after='value=2')]):
        with patch('lab.generate',return_value=dict(output=json.dumps({'edits':invalid}),error='')):
            assert ai(job)['error']
    alt=dict(job,action='alternatives')
    source='n=int(input())\nprint(n*(n+1)//2)'
    with patch('lab.generate',return_value=dict(output=json.dumps({'code':source,'comparison':'Loop O(n); formula O(1).'}),error='')) as mocked:
        result=ai(alt)
        assert not result['error'] and result['output'].startswith(chr(96)*3+'python')
        assert source in result['output']
        assert 'unprompted reads' in mocked.call_args.args[0]
        assert 'code' in mocked.call_args.kwargs['schema']['properties']
    for invalid in ({'code':'print(', 'comparison':'Bad syntax'},{'code':'','comparison':'Empty'}):
        with patch('lab.generate',return_value=dict(output=json.dumps(invalid),error='')):
            assert ai(alt)['error']
    print('Audit and model edit schema passed (model mocked)')

def browser_checks():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}))
        page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://127.0.0.1:8000/#workspace')
        page.select_option('#lang','Python')
        page.evaluate('(s)=>{code.value=s;dirty()}', 'from helper import twice\nprint(twice(int(input())))')
        page.click('#labOpen')
        page.evaluate("window.prompt=()=> 'helper.py'")
        page.click('#labAdd')
        page.fill('#labCode','def twice(n):\n    return n + 1')
        page.select_option('#labEntry','main.py')
        page.locator('#projectQuality summary').click()
        page.fill('#projectCases',json.dumps([dict(input='4',expected='8'),dict(input='7',expected='14')]))
        page.fill('#labQuestion','Double the integer. The helper returns n + 1.')
        def reply(route):
            j=route.request.post_data_json
            if j['action']=='project_patch':
                data=dict(output='',error='',edits=[dict(file='helper.py',before='    return n + 1',after='    return n * 2')])
            elif j['action']=='audit':data=audit_project(j['files'])
            else:
                assert j['action'] in ('run','check')
                assert set(j['files'])=={'main.py','helper.py'}
                data=(container if '--docker' in sys.argv or os.name=='nt' else fixture)(j)
            route.fulfill(json=data)
        page.route('**/api/lab',reply)
        page.click('#testProjectCases')
        page.wait_for_function("document.querySelector('#projectQualityStatus').textContent.startsWith('0/2 passed')",timeout=90000)
        page.click('#verifyProjectPatch')
        page.wait_for_function("!document.querySelector('#applyProjectPatch').disabled",timeout=90000)
        assert page.input_value('#labCode')=='def twice(n):\n    return n + 1'
        page.click('#applyProjectPatch')
        assert page.input_value('#labCode')=='def twice(n):\n    return n * 2'
        page.click('#undoProjectPatch')
        page.select_option('#labFiles','helper.py')
        assert page.input_value('#labCode')=='def twice(n):\n    return n + 1'
        assert not errors,errors
        b.close()
    print('Project test mismatch, verified multi-file edits and Undo passed (model mocked; actual trusted Python execution)')

if __name__=='__main__':
    import sys
    checks()
    if '--browser' in sys.argv:browser_checks()
