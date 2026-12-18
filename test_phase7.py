"""Real browser diagnostics and offline cache/update checks."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    options={'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}
    browser=p.chromium.launch(**options)
    context=browser.new_context(viewport={'width':1440,'height':1000})
    page=context.new_page()
    # No live account requests are needed.
    context.route('https://**.neon.tech/**',lambda route:route.abort())
    page.goto('http://127.0.0.1:8000/#settings')
    page.locator('summary',has_text='Connection checks').click()
    page.click('#pingAPI')
    page.wait_for_function("document.querySelector('#localStats').textContent.startsWith('Server connected')")
    with page.expect_response(lambda r:r.url.endswith('/api/local-status')) as response:
        page.click('#checkLocalTools')
    assert response.value.status==200
    page.wait_for_selector('#localToolStatus dt')
    assert 'Project Lab' in page.inner_text('#localToolStatus')
    assert 'Docker Linux engine' in page.inner_text('#localToolStatus')
    assert 'Ollama model' in page.inner_text('#localToolStatus')
    page.click('#offlineSave')
    page.wait_for_function("document.querySelector('#offlineState').textContent.startsWith('Offline copy ready')",timeout=120000)
    page.wait_for_function('Boolean(navigator.serviceWorker.controller)')
    assert page.evaluate("""async()=>{const keys=(await caches.keys()).filter(k=>k.startsWith('cg-shell-'));if(keys.length!==1)return false;const cache=await caches.open(keys[0]);return !!(await cache.match('/diagnostics.js'))}""")
    # Reload the actual cached shell, then execute a browser-only JavaScript program.
    page.evaluate("location.hash='#workspace'")
    page.wait_for_selector('#lang')
    context.set_offline(True)
    page.wait_for_function('!navigator.onLine')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#lang')
    assert page.evaluate('!navigator.onLine')
    page.select_option('#lang','JavaScript')
    page.evaluate("(s)=>{code.value=s;dirty()}","console.log(42)")
    page.click('#executeJS')
    page.wait_for_function("document.querySelector('#stdout').textContent.trim()==='42'",timeout=30000)
    context.set_offline(False)
    page.evaluate("location.hash='#settings'")
    page.wait_for_selector('#offlineRemove')
    page.click('#offlineRemove')
    page.wait_for_function("document.querySelector('#offlineState').textContent.startsWith('Offline copy removed')")
    assert not page.evaluate("async()=> (await caches.keys()).some(k=>k.startsWith('cg-shell-'))")
    browser.close()
print('Phase 7 real Chromium: local readiness response, offline shell cache, offline JavaScript execution and cache removal passed.')
