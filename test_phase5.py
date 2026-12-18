"""Actual browser pane sizes, theme persistence, keyboard run and small viewport."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_BIN']} if os.getenv('CHROMIUM_BIN') else {}))
    page=browser.new_page(viewport={'width':1440,'height':1000})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://127.0.0.1:8000/#workspace')
    page.locator('#paneSettings summary').click()
    page.locator('#pane-editor').fill('420')
    assert page.evaluate("document.body.style.getPropertyValue('--cg-editor-height')")=='420px'
    page.reload()
    assert page.input_value('#pane-editor')=='420'
    page.select_option('#lang','Python')
    page.evaluate("(s)=>{code.value=s;dirty()}",'print(42)')
    page.keyboard.press('Control+Shift+Enter')
    page.wait_for_function("document.querySelector('#stdout').textContent.trim()==='42'")
    assert page.locator('#editorHost').bounding_box()['height']>=419
    page.click('#theme')
    theme=page.evaluate("document.body.classList.contains('light')")
    page.reload()
    assert page.evaluate("document.body.classList.contains('light')")==theme
    page.locator('#paneSettings summary').click()
    page.click('#resetPaneSizes')
    assert page.input_value('#pane-editor')=='350'
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth+2")
    assert page.is_visible('#editorHost')
    assert not errors,errors
    browser.close()
print('Phase 5 real Chromium: pane resize/persistence, keyboard execution, theme persistence and mobile width passed.')
