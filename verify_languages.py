"""Run actual workspace cases against the local server. No mocks or cloud requests."""
import os, sys
from playwright.sync_api import sync_playwright
bad={'Python':'print("broken)','JavaScript':'const x = ;','TypeScript':'const x: = ;',
     'C':'int main(){return return 1;}','C++':'int main(){return return 1;}',
     'Java':'public class Main { public static void main(String[] args){ int n = ; } }',
     'C#':'class Program { static void Main(){ int x=; } }',
     'Go':'package main\nfunc main(){x := }','PHP':'<?php $x = ;','JSON':'{"x":1,}'}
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
    browser.close()
if fail:sys.exit('Failed or unavailable: '+', '.join(sorted(set(fail))))
