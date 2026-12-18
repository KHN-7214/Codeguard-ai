"""The public shell contract used for local startup and release smoke checks."""
from pathlib import Path
import re

ASSETS=tuple('index.html manifest.webmanifest guard.svg app-icon.svg sw.js app.js lab.js console.js cloud.js review.js runner.js format.js data-tools.js home.css lab.css polish.css visual.css workspace.css offline.js quality.js advanced.css structured.js panes.js diagnostics.js workspace-tools.js'.split())

def check_shell(root=Path('frontend')):
    """Reject partial builds and stale service-worker asset lists."""
    root=Path(root)
    for name in ASSETS:
        path=root/name
        if not path.is_file() or path.is_symlink() or path.stat().st_size==0:
            raise RuntimeError('Missing or empty public asset: '+name)
    worker=(root/'sw.js').read_text(encoding='utf-8')
    match=re.search(r'const PUBLIC=\[(.*?)\]',worker,re.S)
    if not match:
        raise RuntimeError('Offline asset list is missing.')
    actual=re.findall(r"'([^']+)'",match.group(1))
    expected={'/'+name for name in ASSETS if name not in ('index.html','sw.js')}|{'/'}
    if set(actual)!=expected or len(actual)!=len(expected):
        raise RuntimeError('Offline asset list does not match the public shell contract.')
    page=(root/'index.html').read_text(encoding='utf-8')
    for asset in re.findall(r'<script\s+src=["\']([^"\']+)["\']',page):
        if asset.lstrip('/') not in ASSETS:
            raise RuntimeError('Unlisted script: '+asset)
    return ASSETS
