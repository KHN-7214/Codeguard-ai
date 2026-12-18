"""Run actual workspace cases against the local server. No mocks or cloud requests."""
import os, sys, json
from playwright.sync_api import sync_playwright
from lab_checks import build_cases
bad={'Python':'print("broken)','JavaScript':'const x = ;','TypeScript':'const x: = ;',
     'C':'int main(){return return 1;}','C++':'int main(){return return 1;}',
     'Java':'public class Main { public static void main(String[] args){ int n = ; } }',
     'C#':'class Program { static void Main(){ int x=; } }',
     'Go':'package main\nfunc main(){x := }','PHP':'<?php $x = ;','JSON':'{"x":1,}'}
repair_cases={
 'Python':('print("broken)','print("broken")'),
 'JavaScript':('print(readline())','console.log(readline())'),
 'TypeScript':('print(42)','console.log(42)'),
 'JSON':('{"x":[1,],}','{"x":[1]}')}
for key,good in {
 'C':'int main(void){return 0;}',
 'C++':'int main(){return 0;}',
 'Java':'public class Main { public static void main(String[] args){ return; } }',
 'C#':'class Program { static void Main(){ return; } }',
 'Go':'package main\nfunc main(){return}',
 'PHP':'<?php function value(){return 42;} echo value();'
}.items():
    repair_cases[key]=(good.replace('return','return return'),good)

def check_repair(page,language):
    original,expected=repair_cases[language]
    page.select_option('#lang',language)
    page.evaluate('(s)=>{code.value=s;dirty()}',original)
    page.evaluate("document.querySelector('#stdin').value='42'")
    page.click('#fixErrors')
    page.wait_for_function("!document.querySelector('#fixErrors').disabled",timeout=300000)
    status=page.inner_text('#repairStatus')
    assert page.evaluate('code.value')==expected,(status,page.evaluate('code.value'))
    assert ('JSON validated' if language=='JSON' else 'Passed for supplied input') in status,status
    assert not page.locator('#list article.Error').count()
    page.click('#repairStatus button')
    for selector,text in [('#oldDoc',original),('#newDoc',expected)]:
        assert page.locator(selector+' span').all_text_contents()==[
            f'{i}  {line}' for i,line in enumerate(text.split('\n'),1)]
    page.keyboard.press('Escape')
    page.click('#undoEdit')
    assert page.evaluate('code.value')==original,'Undo failed'
    print(language,'repair, compare and undo PASS',flush=True)

def check_build(page,language):
    pair=build_cases.get(language,('{"x":1}','{"x":1,}'))
    page.select_option('#lang',language)
    for valid,source in zip((True,False),pair):
        page.evaluate('(s)=>{code.value=s;dirty()}',source)
        before=page.text_content('#stdout')
        page.click('#checkBuild')
        page.wait_for_function("!document.querySelector('#checkBuild').disabled",timeout=130000)
        status=page.inner_text('#buildStatus')
        expected=('Valid JSON.' if valid else 'Invalid JSON.') if language=='JSON' else ('Build check passed' if valid else 'Build failed')
        assert status.startswith(expected),status
        assert page.evaluate('code.value')==source
        assert page.text_content('#stdout')==before
    print(language,'build button valid/invalid PASS',flush=True)

def check_case_runner(page,language):
    if language=='JSON':return
    _,correct=repair_cases[language]
    expected={'Python':'broken','JavaScript':'42','TypeScript':'42','PHP':'42'}.get(language,'')
    page.select_option('#lang',language)
    page.evaluate('(s)=>{code.value=s;dirty()}',correct)
    page.evaluate("document.querySelector('#qualityPanel').open=true")
    page.fill('#customCases',json.dumps([dict(input='42',expected=expected)]))
    page.click('#runCustomCases')
    page.wait_for_function("!document.querySelector('#runCustomCases').disabled",timeout=90000)
    assert page.inner_text('#qualityStatus').startswith('1/1 passed'), page.inner_text('#qualityResult')
    assert page.evaluate('code.value')==correct
    print(language,'custom case runner PASS',flush=True)
    page.evaluate("document.querySelector('#qualityPanel').open=false")

fail=[]
with sync_playwright() as p:
    opts={'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}
    browser=p.chromium.launch(**opts)
    page=browser.new_page(reduced_motion='reduce')
    page.on('dialog',lambda d:d.accept())
    page.set_default_timeout(60000)
    page.goto('http://127.0.0.1:8000/#workspace')
    def wait():
        page.wait_for_function("!['Running…','Ready'].includes(document.querySelector('#execState').textContent)")
        return page.inner_text('#execState')
    for language,invalid in bad.items():
        for valid in [True,False]:
            try:
                page.select_option('#lang',language)
                assert page.is_visible('#fixErrors') and page.is_visible('#executeJS')
                if valid:
                    page.click('#chartExample')
                    state=wait()
                    assert state in ('Finished','Valid JSON'),page.text_content('#runtimeError')
                    assert page.is_visible('#sheet canvas') and '5 rows' in page.inner_text('#dataNote')
                else:
                    page.evaluate('(s)=>{code.value=s;dirty()}',invalid)
                    page.click('#executeJS')
                    state=wait()
                    assert state in ('Error','Invalid JSON'),(state,page.text_content('#runtimeError'))
                    page.wait_for_selector('#list article.Error',timeout=10000)
                print(language,'valid' if valid else 'invalid','PASS',flush=True)
            except Exception as e:
                fail.append(language)
                print(language,'valid' if valid else 'invalid','FAIL',str(e)[:160],flush=True)
        try:
            check_repair(page,language)
            check_build(page,language)
            check_case_runner(page,language)
        except Exception as e:
            fail.append(language)
            print(language,'repair FAIL',str(e)[:250],flush=True)
    browser.close()
if fail:sys.exit('Failed or unavailable: '+', '.join(sorted(set(fail))))
